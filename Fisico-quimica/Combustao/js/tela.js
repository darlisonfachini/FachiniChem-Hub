const Tela = (() => {
  const buscar = id => document.getElementById(id);
  const seletor = buscar("combustivel");
  const massa = buscar("massa");
  const unidade = buscar("unidade");
  const resultado = buscar("resultado");
  const passos = buscar("passos");
  const grafico = buscar("grafico");
  const formula = nome => nome.replace(/\d/g, d => "₀₁₂₃₄₅₆₇₈₉"[d]);
  const nomeCompleto = nome => Calculo.lista[nome].nome + " · " + formula(Calculo.lista[nome].formula);
  const proprio = buscar("proprio");
  const campos = ["formula","fase","entalpia","nome"].map(buscar);
  function criar(pai, tipo, texto = "") {
    const elemento = document.createElement(tipo);
    elemento.textContent = texto;
    pai.append(elemento);
    return elemento;
  }
  function numero(valor, precisao = 6) {
    if (!valor) return "0";
    if (Math.abs(valor) >= 1e6 || Math.abs(valor) < 0.001) {
      const [parte, expoente] = valor.toExponential(precisao - 1).split("e");
      const potencia = [...String(Number(expoente))].map(d => d === "-" ? "⁻" : "⁰¹²³⁴⁵⁶⁷⁸⁹"[d]).join("");
      return parte.replace(".", ",").replace("-", "−") + " × 10" + potencia;
    }
    return valor.toLocaleString("pt-BR", { maximumSignificantDigits:precisao, useGrouping:false }).replace("-", "−");
  }

  // Casas iguais para números que ficam lado a lado: quatro algarismos no maior deles.
  function pares(valores, algarismos = 4) {
    const maior = Math.max(...valores.map(Math.abs));
    if (!maior || maior >= 1e6 || maior < 0.001) return valores.map(valor => numero(valor, algarismos));
    const casas = Math.max(0, algarismos - 1 - Math.floor(Math.log10(maior)));
    return valores.map(valor => Numeros.fixar(valor, casas));
  }
  // "=" só quando a conta com os números escritos dá o resultado escrito.
  const valorDe = texto => Numeros.ler(texto);
  const igual = (escrito, texto) => Math.abs(escrito - valorDe(texto)) <= 1e-11 * Math.abs(escrito) ? " = " : " ≈ ";

  const grupos = { "Principais":Calculo.combustiveis };
  for (const [chave, item] of Object.entries(Calculo.lista)) if (item.grupo) (grupos[item.grupo] ||= []).push(chave);
  for (const [titulo, chaves] of Object.entries(grupos)) {
    const grupo = criar(seletor,"optgroup");
    grupo.label = titulo;
    for (const chave of chaves) criar(grupo,"option",nomeCompleto(chave)).value = chave;
  }
  const meu = criar(seletor,"optgroup");
  meu.label = "Não está na lista?";
  criar(meu,"option","Outro: digite a fórmula e ΔfH°").value = Calculo.PROPRIO;
  function mostrar() {
    proprio.hidden = seletor.value !== Calculo.PROPRIO;
    const item = Calculo.lista[seletor.value];
    buscar("fonte").textContent = proprio.hidden
      ? "ΔfH° = " + numero(item.h,8) + " kJ/mol · " + (item.linha ? "NBS, linha " + item.linha : "ATcT 1.112") + "."
      : "";
  }
  seletor.addEventListener("change", () => { mostrar(); if (!proprio.hidden) buscar("formula").focus(); });
  mostrar();

  // LaTeX e 1e-3 voltam em escrita comum. "250 g" também muda a unidade.
  let comPonto = false;
  massa.addEventListener("input", () => { comPonto = /\d+\.\d{3}\b/.test(massa.value); });
  massa.addEventListener("change", () => {
    const achada = Numeros.limpar(massa.value).trim().match(/[\d}]\s*(kg|g)$/);
    if (achada) unidade.value = achada[1];
    massa.value = Numeros.escrever(Numeros.semUnidade(massa.value,"kg","g"));
  });
  buscar("entalpia").addEventListener("change", evento => {
    evento.target.value = Numeros.escrever(Numeros.semUnidade(evento.target.value,"kJ/mol","kJ·mol⁻¹","kJ mol⁻¹"));
  });
  buscar("formula").addEventListener("change", evento => {
    try { evento.target.value = formula(Calculo.contar(evento.target.value).formula); } catch { /* o erro aparece ao calcular */ }
  });

  function limpar() {
    for (const bloco of [resultado, passos, grafico, buscar("erro")]) bloco.replaceChildren();
    buscar("conta").hidden = true;
    buscar("comparacao").hidden = true;
    resultado.textContent = "Calcule para ver os resultados da amostra.";
    for (const campo of [massa, ...campos]) campo.removeAttribute("aria-invalid");
  }
  function resumo(r) {
    resultado.replaceChildren();
    const bloco = criar(resultado,"div");
    bloco.className = "resumo";
    for (const texto of ["Poder calorífico","Na amostra"]) criar(bloco,"span",texto);
    const poderes = pares([r.pcs,r.pci]);
    const energias = pares([r.superior,r.inferior]);
    ["PCS","PCI"].forEach((tipo,i) => {
      criar(bloco,"strong",tipo + " " + poderes[i] + " MJ/kg");
      criar(bloco,"strong",energias[i] + " MJ");
    });
    criar(bloco,"b","CO₂ direto");
    criar(bloco,"strong",numero(r.co2,4) + " kg");
    if (!r.agua) criar(resultado,"p","PCS e PCI coincidem porque a reação não forma água.");
    if (r.co2 > r.massa) criar(resultado,"p","O CO₂ inclui oxigênio do comburente e pode pesar mais que a amostra.");
    if (r.nitrogenio) criar(resultado,"p","O nitrogênio sai como N₂. Na prática, parte dele pode formar óxidos (NOₓ), que não entram na conta.");
    if (comPonto) criar(resultado,"p","O ponto foi interpretado como separador decimal.");
  }
  function termo(n, nome) {
    const fator = Number.isInteger(n) ? numero(n) : Number.isInteger(2*n) ? (2*n) + "/2" : (4*n) + "/4";
    return (n === 1 ? "" : fator + " ") + formula(nome);
  }
  function caminho(pai, r, tipo, fase, entalpia, pc, energia) {
    const bloco = criar(pai,"div");
    criar(bloco,"h3",tipo + (r.agua ? " · " + (fase === "H2O(l)" ? "água líquida" : "água como vapor") : " · sem água"));
    const produtos = [];
    const parcelas = [];
    for (const [n,nome] of [[r.carbono,"CO2(g)"],[r.agua,fase]]) {
      if (!n) continue;
      produtos.push(termo(n,nome));
      parcelas.push(numero(n) + " × (" + numero(Dados[nome].h) + ")");
    }
    if (r.nitrogenio) {
      produtos.push(termo(r.nitrogenio,"N2(g)"));
      parcelas.push(numero(r.nitrogenio) + " × 0");
    }
    criar(bloco,"b",formula(r.formula) + " + " + termo(r.oxigenio,"O2(g)") + " → " + produtos.join(" + "));
    criar(bloco,"p","ΔcH° = [" + parcelas.join(" + ") + "] − [(" + numero(r.h,8) + ") + " + numero(r.oxigenio) + " × 0]" + igual(entalpia,numero(entalpia,8)) + numero(entalpia,8) + " kJ/mol");
    criar(bloco,"p",tipo + " = −(" + numero(entalpia,8) + " kJ/mol) / (" + numero(r.m,8) + " g/mol)" + igual(-entalpia / r.m,numero(pc)) + numero(pc) + " MJ/kg");
    criar(bloco,"p","Energia = " + numero(r.massa,10) + " kg × " + numero(pc) + " MJ/kg" + igual(r.massa * valorDe(numero(pc)),numero(energia)) + numero(energia) + " MJ");
  }
  function detalhar(r) {
    criar(passos,"h3","1. Balancear por mol de combustível");
    const { C, H, O, N } = r.atomos;
    criar(passos,"p",nomeCompleto(r.nome) + " · Massa molar " + numero(r.m,8) + " g/mol · Massa da amostra " + numero(r.massa,10) + " kg");
    if (unidade.value === "g") criar(passos,"p",numero(r.massa * 1000,10) + " g ÷ 1000 = " + numero(r.massa,10) + " kg");
    criar(passos,"p","O₂ necessário = C + H/4 − O/2 = " + C + " + " + H + "/4 − " + O + "/2 = " + numero(r.oxigenio) + " mol");
    if (N) criar(passos,"p","N₂ formado = N/2 = " + N + "/2 = " + numero(r.nitrogenio) + " mol");
    criar(passos,"p","ΔfH° do combustível: " + numero(r.h,8) + " kJ/mol, " + (Calculo.lista[r.nome].proprio ? "digitado por você" : Calculo.lista[r.nome].linha ? "NBS, linha " + Calculo.lista[r.nome].linha : "ATcT 1.112") + ".");
    criar(passos,"h3","2. Calcular a entalpia de combustão e a energia liberada");
    criar(passos,"p","ΔcH° = soma das entalpias de formação dos produtos menos a dos reagentes, em kJ/mol. Para converter em poder calorífico, use 1 kJ/g = 1 MJ/kg.");
    const colunas = criar(passos,"div");
    colunas.className = "etapas";
    caminho(colunas,r,"PCS","H2O(l)",r.liquida,r.pcs,r.superior);
    caminho(colunas,r,"PCI","H2O(g)",r.vapor,r.pci,r.inferior);
    criar(passos,"h3","3. Calcular as emissões diretas");
    criar(passos,"p","Massa de CO₂ = " + numero(r.massa,10) + " kg × " + r.carbono + " × (44,0100 / " + numero(r.m,8) + ")" + igual(r.co2,numero(r.co2)) + numero(r.co2) + " kg");
    criar(passos,"p","CO₂ por energia = " + numero(r.co2) + " kg × 1000 g/kg ÷ " + numero(r.inferior) + " MJ" + igual(1000 * valorDe(numero(r.co2)) / valorDe(numero(r.inferior)),numero(Calculo.indicador(r))) + numero(Calculo.indicador(r)) + " g/MJ de PCI");
    buscar("conta").hidden = false;
  }
  function comparar(escolha) {
    const lista = Calculo.comparar(escolha);
    const passo = Math.ceil(lista.at(-1).valor / 40) * 10;
    for (const {nome,valor} of lista) {
      const linha = criar(grafico,"div");
      const ativo = nome === escolha;
      linha.className = ativo ? "barra escolhido" : "barra";
      criar(linha,"span",Calculo.lista[nome].nome + (ativo ? " · selecionado" : ""));
      const trilho = criar(linha,"div");
      trilho.className = "trilho";
      criar(trilho,"div").style.width = (100 * valor / (4 * passo)) + "%";
      criar(linha,"b",Numeros.fixar(valor,2));
    }
    const base = criar(grafico,"div");
    base.className = "barra";
    criar(base,"span");
    const eixo = criar(base,"div");
    eixo.className = "eixo";
    for (const i of [0,1,2,3,4]) criar(eixo,"span",String(i * passo));
    criar(base,"b","g/MJ PCI");
    buscar("comparacao").hidden = false;
  }
  massa.form.addEventListener("input",limpar);
  massa.form.onsubmit = evento => {
    evento.preventDefault();
    limpar();
    let campo = null; // onde está o erro, quando não é na massa
    try {
      if (seletor.value === Calculo.PROPRIO) {
        const [f, fase, h, nome] = campos;
        campo = f;
        Calculo.contar(f.value);
        campo = h;
        Calculo.definir(nome.value, f.value, fase.value, h.value);
      }
      const r = Calculo.resolver(seletor.value,massa.value,unidade.value);
      resumo(r);
      detalhar(r);
      comparar(r.nome);
    } catch (erro) {
      limpar();
      buscar("erro").textContent = erro.message;
      if (!/massa/i.test(erro.message)) campo ||= buscar("entalpia");
      else campo = massa;
      campo.setAttribute("aria-invalid","true");
      campo.focus();
    }
  };
})();
