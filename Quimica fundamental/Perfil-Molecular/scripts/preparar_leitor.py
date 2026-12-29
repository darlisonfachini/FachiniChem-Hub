"""Prepara o leitor de imagem (js/bibliotecas/leitor-*) para abrir sem servidor.

Rodar (só para trocar de versão): python scripts/preparar_leitor.py [pasta-do-modelo]
Sem a pasta, o modelo é baixado do Hugging Face.
Precisa de torch, transformers 5.4.0, timm, onnx e numpy. Baixa cerca de 45 MB.

O modelo MolParser-Mobile-V2 vira dois arquivos ONNX: o "olho" (lê a imagem, uma vez) e a
"escrita" (escreve o SMILES, um símbolo por vez). Os pesos são gravados com 16 bits, para
ocupar metade do espaço, e voltam a 32 bits na hora da conta. Tudo vai embutido em texto
(base64), porque uma página aberta com dois cliques não pode ler outros arquivos.
"""
import base64
import hashlib
import json
import sys
import tempfile
from pathlib import Path

# Com `python -I`, a pasta do script não entra sozinha no caminho de importação.
sys.path.append(str(Path(__file__).resolve().parent))
from preparar_bibliotecas import DESTINO, abrir_pacote, converter

MOTOR = ("onnxruntime-web", "1.31.1")
MODELO = "UniParser/MolParser-Mobile-V2"
REVISAO = "6ee7c0f7e03cde6e5f871f7a764ad4462bb59797"
SHA256_DOS_PESOS = "2204a871f7975780ead6eee8ac354de11f859c4eccc8863c3462e6f9eb110f02"

LICENCA = f"""LEITOR DE IMAGEM

1. Modelo (leitor-modelo.js): MolParser-Mobile-V2
Autores: Xi Fang, Haocheng Lu, Han Lyu, Chengxiang Luo, Linfeng Zhang e Guolin Ke (UniParser).
https://huggingface.co/{MODELO} (revisão {REVISAO})
Licença Creative Commons Atribuição-NãoComercial-CompartilhaIgual 4.0 (CC BY-NC-SA 4.0):
https://creativecommons.org/licenses/by-nc-sa/4.0/
Só para uso não comercial.
Alteração feita aqui: o modelo foi convertido para ONNX com pesos de 16 bits. O modelo
convertido segue a mesma licença.

2. Motor (leitor-motor.js e leitor-wasm.js): {MOTOR[0]} {MOTOR[1]}
https://github.com/microsoft/onnxruntime

MIT License

Copyright (c) Microsoft Corporation

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
"""


def em_base64(dados):
    return base64.b64encode(dados).decode()


def exportar(pasta_do_modelo, destino):
    """Grava olho.onnx e escrita.onnx, com pesos de 16 bits, na pasta `destino`."""
    import numpy as np
    import onnx
    import torch
    import transformers.models.bart.modeling_bart as bart
    from onnx import TensorProto, helper, numpy_helper
    from transformers import AutoModelForImageTextToText

    # As funções de máscara do Transformers não passam pela exportação. A máscara causal é
    # montada à mão, em Escrita, e a da atenção cruzada não é necessária.
    for nome in dir(bart):
        if nome.startswith("create_") and "mask" in nome:
            causal = "causal" in nome
            setattr(bart, nome, lambda *a, _causal=causal, **k: k.get("attention_mask") if _causal else None)

    modelo = AutoModelForImageTextToText.from_pretrained(
        pasta_do_modelo, trust_remote_code=True, attn_implementation="eager"
    ).float().eval()

    class Olho(torch.nn.Module):
        def __init__(self):
            super().__init__()
            self.e = modelo.encoder

        def forward(self, x):
            return self.e(x).last_hidden_state

    class Escrita(torch.nn.Module):
        def __init__(self):
            super().__init__()
            self.d = modelo.decoder

        def forward(self, ids, h):
            n = ids.shape[1]
            mascara = torch.triu(torch.full((n, n), -1e9), 1)[None, None]
            saida = self.d(input_ids=ids, attention_mask=mascara, encoder_hidden_states=h, use_cache=False)
            return saida.logits[:, -1]

    imagem = torch.randn(1, 3, 384, 384)
    h = Olho()(imagem).detach()
    opcoes = {"opset_version": 17, "dynamo": False}
    torch.onnx.export(Olho(), (imagem,), destino / "olho32.onnx", input_names=["x"], output_names=["h"], **opcoes)
    torch.onnx.export(
        Escrita(), (torch.tensor([[0, 5, 6, 7]]), h), destino / "escrita32.onnx",
        input_names=["ids", "h"], output_names=["l"], dynamic_axes={"ids": {1: "n"}}, **opcoes,
    )

    for nome in ("olho", "escrita"):
        grafo = onnx.load(destino / f"{nome}32.onnx")
        conversoes = []
        for peso in list(grafo.graph.initializer):
            if peso.data_type != TensorProto.FLOAT:
                continue
            valores = numpy_helper.to_array(peso)
            if valores.size <= 64:
                continue
            curto = numpy_helper.from_array(valores.astype(np.float16), f"{peso.name}_16")
            grafo.graph.initializer.remove(peso)
            grafo.graph.initializer.append(curto)
            conversoes.append(helper.make_node("Cast", [curto.name], [peso.name], to=TensorProto.FLOAT))
        for i, no in enumerate(conversoes):
            grafo.graph.node.insert(i, no)
        onnx.save(grafo, destino / f"{nome}.onnx")


def vocabulario(pasta_do_modelo):
    """Os símbolos na ordem do tokenizador do modelo: os especiais primeiro, sem repetir."""
    c = json.loads((pasta_do_modelo / "tokenizer_config.json").read_text(encoding="utf-8"))
    todos = [*c["special_tokens"].values(), *c["vocab_list"], *c.get("additional_special_tokens", [])]
    return list(dict.fromkeys(todos))


def main():
    motor = abrir_pacote(*MOTOR)
    if len(sys.argv) > 1:
        pasta = Path(sys.argv[1]).resolve()
    else:
        from huggingface_hub import snapshot_download

        pasta = Path(snapshot_download(MODELO, revision=REVISAO))
    if hashlib.sha256((pasta / "model.safetensors").read_bytes()).hexdigest() != SHA256_DOS_PESOS:
        raise SystemExit("Os pesos baixados não conferem com os publicados")

    with tempfile.TemporaryDirectory() as temporaria:
        onnx = Path(temporaria)
        exportar(pasta, onnx)
        modelo = {nome: em_base64((onnx / f"{nome}.onnx").read_bytes()) for nome in ("olho", "escrita")}
    modelo["vocabulario"] = vocabulario(pasta)

    codigo = motor("dist/ort.wasm.bundle.min.mjs").decode()
    # Numa página aberta com dois cliques, a origem no Firefox é "null", e o motor para ao
    # montar um endereço com ela. O endereço da página serve no lugar.
    origem = 'typeof location>"u"?void 0:location.origin'
    if codigo.count(origem) != 1:
        raise SystemExit("O motor mudou: rever a troca da origem")
    codigo = codigo.replace(origem, "document.baseURI")
    wasm = em_base64(motor("dist/ort-wasm-simd-threaded.wasm"))
    arquivos = {
        "leitor-motor.js": converter(codigo, "ort", f"{MOTOR[0]} {MOTOR[1]}", "preparar_leitor.py"),
        "leitor-wasm.js": f'window.LEITOR_WASM="{wasm}";\n',
        "leitor-modelo.js": f"window.LEITOR_MODELO={json.dumps(modelo, separators=(',', ':'))};\n",
        "leitor-LICENSE.txt": LICENCA,
    }
    for nome, texto in arquivos.items():
        (DESTINO / nome).write_text(texto, encoding="utf-8", newline="\n")
        print(f"{nome}: {len(texto.encode()) // 1024} kB")


if __name__ == "__main__":
    main()
