const Tela = (() => {
  const buscar = id => document.getElementById(id);
  const formulario = document.querySelector("form");
  const resultado = buscar("resultado");
  const passos = buscar("passos");
  const usar = buscar("usar");
  const campos = new Map();
  let curva = false;
  function criar(pai, tipo, texto = "") {
    const elemento = document.createElement(tipo);
    elemento.textContent = texto;
    pai.append(elemento);
    return elemento;
  }
  function grupo(id, titulo, itens, pai = buscar(id)) {
    if (titulo) criar(pai, "h3", titulo);
    const bloco = criar(pai, "div");
    bloco.className = "grupo";
    for (const [nome, rotulo, inicial] of itens) {
      const etiqueta = criar(bloco, "label", rotulo);
      const campo = criar(etiqueta, nome === "fase" ? "select" : "input");
      campo.id = nome;
      if (nome === "fase") {
        for (const fase of ["Sólido", "Líquido", "Vapor"]) criar(campo, "option", fase);
      } else campo.value = inicial;
      campo.setAttribute("aria-label", (titulo + " " + rotulo).trim());
      if (nome !== "fase") {
        campo.autocomplete = "off";
        campo.addEventListener("change", () => { campo.value = Numeros.escrever(campo.value); }); // LaTeX e 1e-3 voltam em escrita comum
      }
      campos.set(nome, campo);
    }
  }
  // Lista de substâncias de uma amostra. Escolher preenche c. Mudar c à mão volta para "Outra".
  const escolhas = new Map();
  const LETRA = ["A", "B", "C", "D", "E", "F"];
  function amostra(indice, massa, temperatura, c) {
    const id = Calculo.LETRAS[indice];
    const bloco = criar(buscar("amostras"), "div");
    criar(bloco, "h3", "Amostra " + LETRA[indice]);
    const lista = criar(criar(bloco, "label", "Substância"), "select");
    lista.setAttribute("aria-label", "Substância da amostra " + LETRA[indice]);
    criar(lista, "option", "Outra: digite o calor específico").value = "";
    for (const [grupoNome, itens] of Object.entries(Calores)) {
      const pai = criar(lista, "optgroup");
      pai.label = grupoNome;
      for (const [nome, formula, valor] of itens) criar(pai, "option", `${nome} · ${indices(formula)} · ${numero(valor, 4)}`).value = nome;
    }
    grupo("", "", [["m" + id,"Massa (g)",massa], ["t" + id,"T inicial (°C)",temperatura], ["c" + id,"c (J/(g·K))",c]], bloco);
    for (const nome of ["m", "t", "c"]) campos.get(nome + id).setAttribute("aria-label", campos.get(nome + id).getAttribute("aria-label") + " da amostra " + LETRA[indice]);
    const origem = criar(bloco, "p");
    origem.className = "nota";
    escolhas.set(id, lista);
    lista.onchange = () => {
      const item = achar(lista.value);
      campos.get("c" + id).value = item ? numero(item[2], 4) : "";
      origem.textContent = item ? `c a 25 °C = ${numero(item[3])} J/(mol·K) ÷ ${numero(item[4])} g/mol. NBS, linha ${item[5]}.` : "";
      if (!item) campos.get("c" + id).focus();
    };
    campos.get("c" + id).addEventListener("input", () => { lista.value = ""; origem.textContent = ""; });
  }
  const indices = formula => formula.replace(/\d/g, d => "₀₁₂₃₄₅₆₇₈₉"[d]);
  const achar = nome => Object.values(Calores).flat().find(item => item[0] === nome);
  const quantas = () => buscar("amostras").childElementCount;
  // O exemplo inicial: água fria e água quente, com o c da lista.
  amostra(0, 100, 20, "");
  amostra(1, 100, 80, "");
  for (const lista of escolhas.values()) {
    lista.value = "Água";
    lista.onchange();
  }
  function botoes() {
    buscar("mais").disabled = quantas() >= 6;
    buscar("menos").disabled = quantas() <= 2;
  }
  buscar("mais").onclick = () => {
    amostra(quantas(), "", "", "");
    limpar();
    botoes();
    escolhas.get(Calculo.LETRAS[quantas() - 1]).focus();
  };
  buscar("menos").onclick = () => {
    const id = Calculo.LETRAS[quantas() - 1];
    for (const nome of ["m", "t", "c"]) campos.delete(nome + id);
    escolhas.delete(id);
    buscar("amostras").lastElementChild.remove();
    limpar();
    botoes();
    if (buscar("menos").disabled) buscar("mais").focus();
  };
  grupo("calorimetro", "", [["capacidade","Capacidade (J/K)",200],["tc","T do calorímetro (°C)",20]]);
  function numero(valor, precisao = 6) {
    if (!valor) return "0";
    if (Math.abs(valor) >= 1e6 || Math.abs(valor) < 0.001) {
      const [parte, expoente] = valor.toExponential(precisao - 1).split("e");
      const potencia = [...String(Number(expoente))].map(d => d === "-" ? "⁻" : "⁰¹²³⁴⁵⁶⁷⁸⁹"[d]).join("");
      return parte.replace(".", ",").replace("-", "−") + " × 10" + potencia;
    }
    return valor.toLocaleString("pt-BR", { maximumSignificantDigits:precisao, useGrouping:false }).replace("-", "−");
  }
  const calor = q => (q > 0 ? "+" : "") + numero(q) + " J";
  // Uma lista de calores ou de massas com as mesmas casas: seis algarismos no maior valor.
  function alinhados(valores) {
    const maior = Math.max(...valores.map(Math.abs));
    if (!maior || maior >= 1e6 || maior < 0.001) return valores.map(valor => numero(valor));
    const casas = Math.min(6, Math.max(0, 5 - Math.floor(Math.log10(maior))));
    // Só os zeros que sobram em todos saem.
    const textos = valores.map(valor => Numeros.fixar(valor, casas));
    const usadas = Math.max(...textos.map(texto => (texto.split(",")[1] || "").replace(/0+$/, "").length));
    return textos.some(texto => texto.includes("×")) ? textos : valores.map(valor => Numeros.fixar(valor, usadas));
  }
  const comSinal = (valores, unidade) => alinhados(valores).map((texto, i) => (valores[i] > 0 ? "+" : "") + texto + " " + unidade);
  // "=" só quando os números escritos dão mesmo o resultado escrito. Senão, "≈".
  const valorDe = texto => Numeros.ler(texto.replace(/^\+/, "").replace(/ J$/, ""));
  function sinal(resultado, texto, ...usados) {
    const perto = (a, b) => Math.abs(a - b) <= 1e-12 * Math.max(Math.abs(a), Math.abs(b));
    return perto(valorDe(texto), resultado) && usados.every(valor => perto(valorDe(numero(valor, 10)), valor)) ? " = " : " ≈ ";
  }
  const entrada = valor => numero(valor, 10); // os números digitados aparecem inteiros nas contas
  const semUnidade = texto => Numeros.semUnidade(texto, "J/(g·K)", "J/(g K)", "J/g·K", "J/g°C", "J/(g·°C)", "J/K", "J/g", "°C", "J", "g");
  function linha(nome, valor) {
    const item = criar(resultado, "div", nome);
    item.className = "linha";
    criar(item, "b", valor);
  }
  function limpar() {
    resultado.replaceChildren();
    criar(resultado, "p", "Calcule para ver " + (curva ? "a temperatura final, as fases e a curva." : "a temperatura de equilíbrio e os calores trocados."));
    passos.replaceChildren();
    buscar("conta").hidden = true;
    buscar("erro").textContent = "";
    formulario.querySelectorAll(".aviso").forEach(item => item.remove());
    for (const campo of campos.values()) campo.removeAttribute("aria-invalid");
    buscar("calorimetro").hidden = !usar.checked;
    buscar("limites").textContent = "Sistema isolado, sem reação, calor de mistura ou mudança de fase. Calores específicos constantes. Verifique se as amostras permanecem na mesma fase.";
    buscar("figura").hidden = true;
    if (curva) buscar("limites").textContent = "Substância pura a pressão constante, sem perdas. Use propriedades válidas nessa pressão e calores específicos constantes por fase. A fase inicial deve ser pura.";
  }
  // Substância conhecida fora da faixa em que ela continua na mesma fase.
  function avisar(ids, final) {
    const avisos = [];
    ids.forEach((id, i) => {
      const item = achar(escolhas.get(id).value);
      const curvaDela = item && Curvas.find(outra => outra.formula === item[1]);
      if (!curvaDela) return;
      const liquido = Calores["Líquidos"].includes(item);
      const inicio = Calculo.numero(campos.get("t" + id).value, "t" + id);
      const [menor, maior] = liquido ? [curvaDela.fusao, curvaDela.ebulicao] : [-Infinity, curvaDela.fusao];
      for (const [t, quando] of [[inicio, "na temperatura inicial"], [final, "na temperatura calculada"]]) {
        if (t >= menor && t <= maior) continue;
        const outra = t < menor ? "sólida" : liquido ? "vapor" : "líquida";
        avisos.push(`Amostra ${LETRA[i]}: ${item[0].toLowerCase()} seria ${outra} ${quando}. A conta não inclui mudança de fase, então este resultado não vale.`);
        break;
      }
    });
    return avisos;
  }
  function mistura(dados) {
    const r = Calculo.mistura(dados);
    const ids = Calculo.LETRAS.slice(0, quantas());
    const avisos = avisar(ids, r.final);
    const destaque = criar(resultado, "strong", numero(r.final) + " °C");
    if (avisos.length) destaque.className = "duvidoso";
    for (const aviso of avisos) criar(resultado, "p", aviso).className = "aviso";
    const nomes = ids.map((id, i) => "Amostra " + LETRA[i] + (escolhas.get(id).value ? ", " + escolhas.get(id).value.toLowerCase() : ""));
    if (usar.checked) nomes.push("Calorímetro");
    criar(passos, "h3", "1. Calcular as capacidades térmicas");
    ids.forEach((id, i) => {
      const massa = dados["m" + id];
      const c = dados["c" + id];
      const texto = numero(massa * c);
      criar(passos, "p", LETRA[i] + " · " + entrada(massa) + " g × " + entrada(c) + " J/(g·K)" + sinal(massa * c, texto, massa, c) + texto + " J/K");
    });
    if (usar.checked) criar(passos, "p", "Calorímetro · " + entrada(dados.capacidade) + " J/K");
    criar(passos, "h3", "2. Aplicar a conservação de energia");
    criar(passos, "p", "Σq = 0   ·   T final = Σ(C × T inicial) / ΣC");
    const pesos = r.pesos.slice(0, nomes.length);
    const mostrados = pesos.every(peso => sinal(peso, numero(peso)) === " = ");
    const termos = pesos.map((peso, i) => numero(peso) + " × (" + entrada(r.temperaturas[i]) + ")");
    criar(passos, "p", "[" + termos.join(" + ") + "] / " + numero(r.soma) + (mostrados ? sinal(r.final, numero(r.final), r.soma) : " ≈ ") + numero(r.final) + " °C");
    criar(passos, "h3", "3. Conferir cada troca de calor");
    const calores = comSinal(r.calores.slice(0, nomes.length), "J");
    const exata = sinal(r.final, numero(r.final)) === " = ";
    nomes.forEach((nome,i) => {
      const q = r.calores[i];
      linha(nome + (q > 0 ? " · recebeu" : q < 0 ? " · cedeu" : " · não trocou calor"), calores[i]);
      criar(passos, "p", nome + " · " + numero(r.pesos[i]) + " J/K × [" + numero(r.final) + " − (" + entrada(r.temperaturas[i]) + ")] K" +
        (exata && mostrados ? sinal(q, calores[i]) : " ≈ ") + calores[i]);
    });
    linha("Balanço, soma dos calores", (r.saldo ? "≈ " : "") + "0 J");
    criar(passos, "b", calores.map(q => "(" + q + ")").join(" + ") + (r.saldo ? " ≈ 0 J" : exata && mostrados ? " = 0 J" : " ≈ 0 J"));
    if (r.saldo) criar(passos, "p", "Com todos os algarismos guardados, a soma dá " + calor(r.saldo).replace(/(\d,\d)\d*/, "$1") + ". É só o arredondamento do computador.");
  }
  const fases = ["Sólido","Líquido","Vapor"];
  const substancia = buscar("substancia");
  criar(substancia, "option", "Exemplo fictício").value = "exemplo";
  criar(substancia, "option", "Outra: digite as propriedades").value = "";
  for (const item of Curvas) criar(substancia, "option", item.nome + " · " + indices(item.formula) + (item.cs === null ? " · falta c do sólido" : "")).value = item.nome;
  const PROPRIEDADES = ["fusao","ebulicao","cs","cl","cv","lf","lv"];
  const FICTICIO = { fusao:0, ebulicao:100, cs:2, cl:2, cv:2, lf:100, lv:200 };
  substancia.onchange = () => {
    const item = substancia.value === "exemplo" ? FICTICIO : Curvas.find(outra => outra.nome === substancia.value);
    for (const nome of PROPRIEDADES) campos.get(nome).value = item && item[nome] !== null ? numero(item[nome]) : "";
    buscar("fonteCurva").textContent = !item ? "Propriedades que a curva não usar podem ficar em branco."
      : item === FICTICIO ? "Exemplo fictício. Substitua os valores pelos do seu problema." : fonte(item);
    if (!item) { campos.get("fusao").focus(); return; }
    // Um começo que mostra várias etapas: 20 a 30 °C antes da fusão e calor até vaporizar metade.
    const semSolido = item.cs === null;
    const inicial = item === FICTICIO ? -10 : semSolido ? Math.ceil(item.fusao / 10) * 10 + 10 : Math.max(-270, Math.floor(item.fusao / 10) * 10 - 20);
    const massa = 10;
    const total = semSolido ? item.cl * (item.ebulicao - inicial) + item.lv / 2
      : item.cs * (item.fusao - inicial) + item.lf + item.cl * (item.ebulicao - item.fusao) + item.lv / 2;
    campos.get("massa").value = numero(massa);
    campos.get("inicial").value = numero(inicial);
    campos.get("fase").selectedIndex = semSolido ? 1 : 0;
    campos.get("q").value = String(Number((massa * total).toPrecision(2)));
  };
  function fonte(item) {
    const falta = item.cs === null ? " Não achei o c do sólido em fonte aberta: informe se a curva passar por ele." : "";
    if (item.fonte === "agua") return "Gelo: IAPWS R10-06. Líquido e vapor: IAPWS-95, a 1 atm. c é a média de cada fase, e o real varia um pouco.";
    if (item.fonte === "janaf") return `NIST-JANAF, tabela ${item.tabela}, a 1 bar. c é a média de cada fase, e o real varia com a temperatura.`;
    return "Fusão: NIST WebBook. Líquido e vapor: CoolProp, a 1 atm. c é a média de cada fase, e o real varia com a temperatura." + falta;
  }
  grupo("inicialmente","Condições iniciais",[["massa","Massa (g)",10],["inicial","T inicial (°C)",-10],["fase","Fase"]]);
  grupo("inicialmente","",[["q","Calor fornecido (+) ou retirado (−), em J",4200]]);
  grupo("inicialmente","Temperaturas de transição",[["fusao","Fusão (°C)",0],["ebulicao","Ebulição (°C)",100]]);
  grupo("inicialmente","Calores específicos · J/(g·K)",[["cs","Sólido",2],["cl","Líquido",2],["cv","Vapor",2]]);
  grupo("inicialmente","Calores latentes · J/g",[["lf","Fusão",100],["lv","Vaporização",200]]);
  for (const nome of PROPRIEDADES) campos.get(nome).addEventListener("input", () => {
    if (substancia.value === "") return;
    substancia.value = "";
    buscar("fonteCurva").textContent = "Propriedades alteradas por você.";
  });
  function alternar(ativo) {
    curva = ativo;
    buscar("mistura").hidden = ativo;
    buscar("inicialmente").hidden = !ativo;
    buscar("titulo").textContent = ativo ? "Estado final" : "Equilíbrio térmico";
    buscar("modoMistura").setAttribute("aria-pressed", String(!ativo));
    buscar("modoCurva").setAttribute("aria-pressed", String(ativo));
    limpar();
  }
  buscar("modoMistura").onclick = () => alternar(false);
  buscar("modoCurva").onclick = () => alternar(true);
  const maiuscula = texto => texto[0].toUpperCase() + texto.slice(1);
  function simular(dados) {
    const r = Calculo.curva(dados);
    criar(resultado,"strong",numero(r.final) + " °C");
    criar(resultado,"p",maiuscula(Calculo.estado(r,dados)) + ".").className = "estado";
    alinhados(r.massas).forEach((massa,i) => linha(fases[i],massa + " g"));
    const sentido = dados.q > 0 ? "Aquecimento →" : dados.q < 0 ? "← Resfriamento" : "Sem troca de calor";
    buscar("sentido").textContent = sentido;
    buscar("figura").hidden = false;
    Grafico.desenhar(buscar("grafico"),dados,r,numero);
    if (!r.etapas.length) criar(passos,"p","Q = 0 J. A temperatura e a fase permanecem iguais às iniciais.");
    r.etapas.forEach((etapa,i) => {
      criar(passos,"h3",(i+1) + ". " + etapa.nome + " · " + calor(etapa.q));
      if (etapa.latente) {
        criar(passos,"p","Temperatura constante em " + numero(etapa.temperatura) + " °C.");
        criar(passos,"p","m = |q| / L = " + numero(Math.abs(etapa.q)) + " J / " + entrada(etapa.latente) + " J/g" + (Math.abs(valorDe(numero(Math.abs(etapa.q))) / etapa.latente - valorDe(numero(etapa.transformada))) <= 1e-9 * etapa.transformada ? " = " : " ≈ ") + numero(etapa.transformada) + " g");
      } else {
        criar(passos,"p",numero(etapa.anterior) + " °C → " + numero(etapa.temperatura) + " °C");
        criar(passos,"p","q = mcΔT = " + entrada(dados.massa) + " g × " + entrada(etapa.c) + " J/(g·K) × (" + numero(etapa.temperatura - etapa.anterior) + " K)" + relacao(etapa.q, dados.massa * etapa.c, etapa.temperatura - etapa.anterior) + calor(etapa.q));
      }
    });
    if (r.etapas.length) criar(passos,"b","Q = " + r.etapas.map(etapa => "(" + calor(etapa.q) + ")").join(" + ") + (Math.abs(r.etapas.reduce((soma, etapa) => soma + valorDe(calor(etapa.q)), 0) - valorDe(calor(dados.q))) <= 1e-9 * Math.abs(dados.q) ? " = " : " ≈ ") + calor(dados.q));
  }
  // Confere a multiplicação com os números que aparecem escritos.
  function relacao(q, capacidade, diferenca) {
    const escrita = capacidade * valorDe(numero(diferenca));
    return Math.abs(escrita - valorDe(calor(q))) <= 1e-11 * Math.abs(q) ? " = " : " ≈ ";
  }
  formulario.addEventListener("input", limpar);
  formulario.onsubmit = evento => {
    evento.preventDefault();
    limpar();
    resultado.replaceChildren();
    try {
      const dados = { capacidade:0 };
      let ponto = false;
      for (const [id, campo] of campos) {
        if (campo.closest("[hidden]")) continue;
        if (["cs","cl","cv","lf","lv"].includes(id) && !campo.value.trim()) dados[id] = null; // a curva avisa se precisar
        else dados[id] = id === "fase" ? campo.selectedIndex : Calculo.numero(semUnidade(campo.value), id);
        if (/\d+\.\d{3}\b/.test(campo.value)) ponto = true;
      }
      if (curva) simular(dados);
      else mistura(dados);
      if (ponto) criar(resultado, "p", "O ponto foi interpretado como separador decimal.");
      buscar("conta").hidden = false;
    } catch (erro) {
      limpar();
      resultado.replaceChildren();
      const campo = campos.get(erro.campo);
      if (!campo) {
        buscar("erro").textContent = erro.message;
        return;
      }
      campo.setAttribute("aria-invalid", "true");
      const aviso = criar(campo.parentElement, "span", erro.message);
      aviso.className = "aviso";
      aviso.setAttribute("role","alert");
      campo.focus();
    }
  };
  substancia.value = "Água";
  substancia.onchange();
  botoes();
  limpar();
})();
