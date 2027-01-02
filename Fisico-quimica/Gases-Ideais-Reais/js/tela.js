const Tela = (() => {
  const buscar = id => document.getElementById(id);
  const formulario = document.querySelector("form");
  const gas = buscar("gas");
  const resultado = buscar("resultado");
  const passos = buscar("passos");
  let manual = false;
  let memoria;
  let atual;
  let fator = false;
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

  function limpar() {
    atual = null;
    resultado.replaceChildren();
    passos.replaceChildren();
    buscar("curvas").hidden = true;
    buscar("conta").hidden = true;
    buscar("erro").textContent = "";
    formulario.querySelectorAll(".aviso").forEach(item=>item.remove());
    formulario.querySelectorAll("[aria-invalid]").forEach(item=>item.removeAttribute("aria-invalid"));
  }
  function linha(nome,valor,destaque=false) {
    const no = criar(resultado,"div",nome);
    no.className = "linha";
    criar(no,destaque ? "strong" : "b",valor);
  }
  function aviso(texto) {
    criar(resultado,"p",texto).className = "aviso";
  }
  function grafico(z) {
    fator = z;
    buscar("pressao").setAttribute("aria-pressed",String(!z));
    buscar("fator").setAttribute("aria-pressed",String(z));
    if (!atual || atual.real===null) return;
    buscar("curvas").hidden = false;
    buscar("condicoes").textContent = (manual ? "Dados próprios" : Dados[gas.selectedIndex].nome) +
      " · T = "+numero(atual.t)+" K · Vₘ = "+numero(atual.vm)+" L/mol";
    Grafico.desenhar(atual,z,numero);
  }
  function mostrar(r) {
    linha("Pressão ideal",numero(r.ideal,7)+" bar");
    const passo = texto=>criar(passos,"p",texto);
    buscar("conta").hidden = false;
    criar(passos,"h3","1. Temperatura e volume molar");
    if (buscar("unidade").value==="°C") passo("T = ("+numero(r.t-Calculo.deslocamento)+" + 273,15) K = "+numero(r.t)+" K");
    passo("Vₘ = V/n = "+numero(r.v)+" L / "+numero(r.n)+" mol = "+numero(r.vm)+" L/mol");
    criar(passos,"h3","2. Pressão ideal");
    const R = numero(Calculo.R,11);
    passo("R = "+R+" L·bar/(mol·K)");
    passo("P ideal = RT/Vₘ = "+R+" × "+numero(r.t)+" / "+numero(r.vm)+" = "+numero(r.ideal)+" bar");
    criar(passos,"h3","3. Parâmetros de van der Waals");
    passo("a = 27(RTc)²/(64Pc) = 27 × ("+R+" × "+numero(r.tc,9)+")² / (64 × "+numero(r.pc,9)+") = "+numero(r.a)+" L²·bar/mol²");
    passo("b = RTc/(8Pc) = "+R+" × "+numero(r.tc,9)+" / (8 × "+numero(r.pc,9)+") = "+numero(r.b)+" L/mol");
    if (r.real===null) {
      aviso("Vₘ ≤ b. Para van der Waals, use um volume molar maior que "+numero(r.b,10)+" L/mol. Só a previsão ideal foi mantida.");
      return;
    }
    const valido = r.positivo && r.estado!=="instavel";
    linha("Van der Waals",numero(r.real,7)+" bar",valido);
    linha("Fator Z",numero(r.z),valido);
    linha("Desvio da pressão ideal",(r.desvio>0?"+":"")+numero(r.desvio)+" %");
    if (r.estado==="critico") criar(resultado,"p","Ponto crítico do modelo. A inclinação é nula e Z = 0,375.");
    if (r.estado==="extremo") aviso("Inclinação nula no limite de estabilidade mecânica.");
    if (r.t<r.tc) aviso("T < Tc. Pode haver coexistência de fases ou metaestabilidade.");
    if (!r.positivo) aviso("Pressão não positiva. O resultado matemático não representa um gás estável.");
    if (r.estado==="instavel") aviso("Trecho mecanicamente instável. A pressão cresce com o volume molar.");
    if (valido) criar(resultado,"p",r.desvio===0 ? "Z ≈ 1 · As previsões coincidem na precisão numérica." :
      r.desvio<0 ? "Z < 1 · A pressão prevista é menor que a ideal." : "Z > 1 · A pressão prevista é maior que a ideal.");
    criar(passos,"h3","4. Pressão corrigida e fator de compressibilidade");
    passo("P = RT/(Vₘ − b) − a/Vₘ² = "+R+" × "+numero(r.t)+" / ("+numero(r.vm,10)+" − "+numero(r.b,10)+") − "+numero(r.a)+" / "+numero(r.vm,10)+"² = "+numero(r.real)+" bar");
    passo("Z = PVₘ/(RT) = P/P ideal = "+numero(r.real)+" / "+numero(r.ideal)+" ≈ "+numero(r.z));
    passo("Desvio = 100 × (Z − 1) = 100 × ("+numero(r.z,10)+" − 1) ≈ "+numero(r.desvio)+" %");
    grafico(fator);
  }
  function calcular() {
    limpar();
    try {
      const dados = {unidade:buscar("unidade").value};
      let ponto = false;
      for (const id of ["t","n","v","tc","pc"]) {
        const campo = buscar(id);
        dados[id] = campo.readOnly ? Dados[gas.selectedIndex][id] : Calculo.numero(campo.value,id);
        if (!campo.readOnly && /\d+\.\d{3}\b/.test(campo.value)) ponto = true;
      }
      atual = Calculo.resolver(dados);
      mostrar(atual);
      if (ponto) criar(resultado,"p","O ponto foi interpretado como separador decimal.");
    } catch (erro) {
      limpar();
      const campo = buscar(erro.campo);
      if (!campo) {
        buscar("erro").textContent = erro.message;
        return;
      }
      campo.setAttribute("aria-invalid","true");
      const mensagem = criar(campo.parentElement,"span",erro.message);
      mensagem.className = "aviso";
      mensagem.setAttribute("role","alert");
      campo.focus();
    }
  }
  function carregar() {
    const ficha = Dados[gas.selectedIndex];
    for (const id of ["tc","pc"]) {
      const campo = buscar(id);
      campo.readOnly = !manual;
      campo.value = manual && memoria ? memoria[id] : numero(ficha[id],9);
    }
    calcular();
  }
  function modo(ativo) {
    if (manual===ativo) return;
    if (manual) memoria = {tc:buscar("tc").value,pc:buscar("pc").value};
    manual = ativo;
    buscar("catalogo").hidden = ativo;
    buscar("manual").setAttribute("aria-pressed",String(ativo));
    buscar("auto").setAttribute("aria-pressed",String(!ativo));
    carregar();
  }
  const grupos = new Map();
  for (const {grupo,nome,ficha} of Dados) {
    if (!grupos.has(grupo)) {
      const novo = criar(gas,"optgroup");
      novo.label = grupo;
      grupos.set(grupo,novo);
    }
    criar(grupos.get(grupo),"option",nome).value = ficha;
  }
  gas.onchange = carregar;
  formulario.oninput = limpar;
  formulario.onsubmit = evento => {
    evento.preventDefault();
    calcular();
  };
  buscar("manual").onclick = ()=>modo(true);
  buscar("auto").onclick = ()=>modo(false);
  buscar("pressao").onclick = ()=>grafico(false);
  buscar("fator").onclick = ()=>grafico(true);
  window.addEventListener("resize",()=>grafico(fator));
  carregar();
})();
