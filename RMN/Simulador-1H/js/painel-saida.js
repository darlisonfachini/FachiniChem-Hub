// Painel "Listagem de sinais": texto, copiar e arquivos.
const PainelSaida = (() => {
  const { por, elemento } = Pagina;
  const ESCALA_DO_PNG = 3;

  function baixar(conteudo, nome) {
    const endereco = URL.createObjectURL(conteudo);
    const link = elemento("a", { href: endereco, download: nome });
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(endereco), 10000);
  }

  // O navegador desenha o SVG em uma tela maior, para a imagem sair nítida no papel.
  function emPng(svg) {
    return new Promise((resolver, recusar) => {
      const imagem = new Image();
      imagem.onload = () => {
        const tela = elemento("canvas", { width: imagem.width * ESCALA_DO_PNG, height: imagem.height * ESCALA_DO_PNG });
        tela.getContext("2d").drawImage(imagem, 0, 0, tela.width, tela.height);
        tela.toBlob((blob) => (blob ? resolver(blob) : recusar(new Error("sem imagem"))), "image/png");
      };
      imagem.onerror = recusar;
      imagem.src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
    });
  }

  function criar() {
    let dados = null; // { sinais, linhas, campo, largura, de, ate, svg }

    function escrever() {
      const lista = Saida.listar(dados.sinais, dados.linhas, dados.campo);
      por("texto").value = Saida.texto(lista, { campo: dados.campo, idioma: por("idioma").value });
      por("aviso-copia").textContent = "";
    }

    function atualizar(novos) {
      dados = novos;
      escrever();
    }

    const nome = (final) => `simulado-1H-${dados.campo}MHz.${final}`;
    const avisar = (texto) => (por("aviso-copia").textContent = texto);

    por("idioma").addEventListener("change", escrever);
    por("copiar").addEventListener("click", async () => {
      let copiou = true;
      try {
        await navigator.clipboard.writeText(por("texto").value);
      } catch { // sem permissão para a área de transferência
        por("texto").select();
        copiou = document.execCommand("copy");
      }
      avisar(copiou ? "Copiado." : "O navegador não deixou copiar. Selecione o texto e use Ctrl+C.");
    });
    por("baixar-csv").addEventListener("click", () => baixar(new Blob([Saida.csv(dados.sinais)], { type: "text/csv" }), nome("csv")));
    por("baixar-svg").addEventListener("click", () => baixar(new Blob([Saida.imagem(dados.svg())], { type: "image/svg+xml" }), nome("svg")));
    por("baixar-dx").addEventListener("click", () => baixar(new Blob([Saida.jcamp(dados.linhas, dados)], { type: "chemical/x-jcamp-dx" }), nome("dx")));
    por("baixar-png").addEventListener("click", async () => {
      try {
        baixar(await emPng(Saida.imagem(dados.svg())), nome("png"));
      } catch {
        avisar("Não consegui criar o PNG. A imagem SVG continua disponível.");
      }
    });

    return { atualizar };
  }

  return { criar };
})();
