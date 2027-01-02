const Tela = (() => {
  const buscar = id => document.getElementById(id);
  const seletor = buscar("reacao");
  const tipo = buscar("tipo");
  const especie = buscar("especie");
  const equacao = buscar("equacao");
  const novo = buscar("novo");
  let manual = false;
  let termos;
  let original;
  let memoria;
  let lista = null; // ΔH°, ΔG° e K da lista, enquanto a pessoa não muda K nem ΔH°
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

  const formula = Equacao.bonita;
  const expoente = n => Number.isInteger(n) ? [...String(n)].map(d=>d==="-" ? "⁻" : "⁰¹²³⁴⁵⁶⁷⁸⁹"[d]).join("") : "^("+numero(n)+")";
  const entre = valor => valor<0 ? "("+numero(valor)+")" : numero(valor);
  const sinal = n => (n>0 ? "+" : "")+numero(n);
  const ler = id => Calculo.numero(buscar(id).value,id);
  function nomeReacao(lista) {
    const lados = [[],[]];
    for (const {nome,nu} of lista) {
      const n = Math.abs(nu);
      lados[nu>0 ? 1 : 0].push((n===1 ? "" : numero(n)+" ")+formula(nome));
    }
    return lados.map(lado=>lado.join(" + ")).join(" ⇌ ");
  }
  function limparNovo() {
    novo.replaceChildren();
    buscar("falha").textContent = "";
    buscar("valor").removeAttribute("aria-invalid");
  }
  function limpar() {
    original = null;
    limparNovo();
    for (const id of ["resultado","passos","tabela","erro"]) buscar(id).replaceChildren();
    for (const id of ["laboratorio","composicao","conta"]) buscar(id).hidden = true;
    buscar("base").querySelectorAll(".aviso").forEach(no=>no.remove());
    buscar("base").querySelectorAll("[aria-invalid]").forEach(no=>no.removeAttribute("aria-invalid"));
  }
  function falhar(erro) {
    const campo = buscar(erro.campo);
    if (!campo || campo.closest("[hidden]")) {
      buscar("erro").textContent = erro.message;
      return;
    }
    campo.setAttribute("aria-invalid","true");
    const aviso = criar(campo.parentElement,"span",erro.message);
    aviso.className = "aviso";
    aviso.setAttribute("role","alert");
    campo.focus();
  }
  function quantidades(lista,valores) {
    termos = lista;
    const grupo = buscar("quantidades");
    grupo.replaceChildren();
    especie.replaceChildren();
    lista.forEach(({nome,nu},i)=>{
      const campo = criar(criar(grupo,"label",formula(nome)),"input");
      campo.id = "n"+i;
      campo.value = numero(valores ? valores[i] : Math.max(0,-nu),9);
      campo.inputMode = "decimal";
      criar(especie,"option",formula(nome)).value = String(i);
    });
  }
  function lerEquacao() {
    let novos;
    try {
      novos = Calculo.ler(equacao.value);
    } catch (erro) {
      throw Object.assign(erro,{campo:"equacao"});
    }
    equacao.value = Equacao.reescrever(equacao.value).replace("→","⇌");
    quantidades(novos);
    preencher();
  }
  // Põe nos campos o K e o ΔH° da lista. O que a lista não tem fica em branco, com o pedido ao lado.
  function preencher() {
    const d = Calculo.daLista(termos);
    lista = d.k0>0 && Number.isFinite(d.k0) ? d : null;
    buscar("k").value = lista ? numero(d.k0) : "";
    buscar("h").value = d.h===null ? "" : numero(d.h,9);
    const nomes = semDado => semDado.map(formula).join(", ");
    buscar("origem").textContent = lista ? "K e ΔH° calculados com a lista da NBS. Você pode trocar os dois." :
      d.semG.length ? "Falta o dado de "+nomes(d.semG)+" na lista. Informe o K"+(d.semH.length ? " e, se mudar a temperatura, o ΔH°." : ". O ΔH° veio da lista.") :
      "O K da lista sai da faixa de cálculo. Informe o K.";
  }
  function tabela(pai,r) {
    const titulos = ["Espécie","Inicial (mol)","Variação (mol)","Equilíbrio (mol)","mol/L","Pressão (bar)"];
    const grade = criar(pai,"table");
    const topo = criar(criar(grade,"thead"),"tr");
    for (const titulo of titulos) criar(topo,"th",titulo);
    const corpo = criar(grade,"tbody");
    r.termos.forEach(({nome,nu},i)=>{
      const linha = criar(corpo,"tr");
      const valores = [formula(nome),numero(r.n[i]),sinal(nu*r.xi),numero(r.final[i]),numero(r.final[i]/r.v),numero(r.pressoes[i])];
      valores.forEach((texto,j)=>{ criar(linha,"td",texto).dataset.titulo = titulos[j]; });
    });
  }
  function quociente(r) {
    if (r.inicial===Infinity) return "Q → ∞ (reagente ausente)";
    if (r.inicial===-Infinity) return "Q = 0 (produto ausente)";
    if (!Number.isFinite(r.q) || !r.q) return "ln Q = "+numero(r.inicial);
    return "Q = "+numero(r.q);
  }
  function sentido(pai,r) {
    criar(pai,"p",quociente(r)+" · K = "+numero(r.k));
    const texto = r.sentido===0 ? "Q ≈ K · Sem deslocamento" : r.sentido>0 ?
      "Q < K · Avanço para os produtos" : "Q > K · Avanço para os reagentes";
    criar(pai,"p",texto).className = "direcao";
    criar(pai,"p","Avanço ξ = "+sinal(r.xi)+" mol · Pressão total no equilíbrio = "+numero(r.total)+" bar");
  }
  function avisos(pai,r) {
    const aviso = texto => { criar(pai,"p",texto).className = "aviso"; };
    if (r.t<273.15 || r.t>323.15) aviso("Temperatura longe de 298,15 K. Com ΔH° constante, K é uma estimativa.");
    if (r.total>10) aviso("Pressão total acima de 10 bar. Os gases podem se afastar do modelo ideal.");
    if (r.final.some(n=>n<1/6.02214076e23)) aviso("Resta menos de uma molécula de uma das espécies. Na prática, a reação é completa.");
  }
  function conta(pai,r) {
    const N = numero;
    const R = N(Calculo.R,10);
    if (r.g!==undefined) {
      for (const chave of ["h","g"]) {
        const soma = r.termos.map(({nu},i)=>entre(nu)+" × "+entre(r.fichas[i][chave])).join(" + ");
        criar(pai,"p","Δ"+chave.toUpperCase()+"° = "+soma+" = "+N(r[chave],8)+" kJ/mol");
      }
      criar(pai,"p","ln K₀ = −1000 × "+entre(r.g)+" / ("+R+" × 298,15) = "+N(Math.log(r.k0)));
    }
    criar(pai,"p","K₀ a 298,15 K = "+N(r.k0));
    if (r.t!==Calculo.t0) criar(pai,"p","ln K = ln K₀ − 1000 × "+entre(r.h)+" / "+R+" × (1/"+N(r.t)+" − 1/298,15) = "+N(r.lnK)+" · K = "+N(r.k));
    const termosQ = r.termos.map(({nome,nu})=>"(p["+formula(nome)+"]/p°)"+expoente(nu));
    criar(pai,"p","Q = "+termosQ.join(" × ")+" · p° = 1 bar. Q e K são adimensionais.");
    criar(pai,"p","nᵢ = nᵢ₀ + νᵢξ · pᵢ = nᵢ × "+R+" × "+N(r.t)+" / (100 × "+N(r.v)+") bar, com nᵢ em mol.");
    criar(pai,"p","Com nᵢ ≥ 0, ξ vai de "+N(r.minimo)+" a "+N(r.maximo)+" mol.");
    criar(pai,"p","Resolver ln Q(ξ) = ln K por bisseção · "+r.iteracoes+" iterações. ξ = "+sinal(r.xi)+" mol.");
    const produto = r.pressoes.map((p,i)=>"("+N(p)+")"+expoente(r.termos[i].nu)).join(" × ");
    criar(pai,"b","Q no equilíbrio ≈ "+produto+" ≈ "+N(r.qFinal)+" ≈ K");
  }
  function configurar() {
    limparNovo();
    const acao = tipo.value;
    buscar("qual").hidden = ["volume","temperatura"].includes(acao);
    buscar("rotulo").textContent = {volume:"Novo volume (L)",temperatura:"Nova temperatura (K)",adicionar:"Adicionar (mol)",retirar:"Retirar (mol)"}[acao];
    const disponivel = original.final[especie.selectedIndex];
    const sugestao = {volume:original.v*2,temperatura:original.t<=950 ? original.t+50 : 900,
      adicionar:Math.max(...original.n)/2,retirar:disponivel/2};
    buscar("valor").value = numero(sugestao[acao],acao==="retirar" ? 4 : 9);
  }
  function calcular() {
    limpar();
    try {
      if (!termos) {
        lerEquacao();
        buscar("erro").textContent = "Confira as quantidades iniciais"+(lista ? "" : " e o K")+" e pressione Calcular novamente.";
        return;
      }
      const dados = !manual ? Calculo.exemplo(seletor.selectedIndex) :
        lista ? {termos,...lista} : {termos,k0:ler("k"),h:buscar("h").value.trim() ? ler("h") : null};
      original = Calculo.resolver({...dados,t:ler("t"),v:ler("v"),n:termos.map((item,i)=>ler("n"+i))});
      const painel = buscar("resultado");
      criar(painel,"strong",nomeReacao(termos));
      sentido(painel,original);
      avisos(painel,original);
      if ([...buscar("base").querySelectorAll("input")].some(c=>!c.closest("[hidden]") && /\d+\.\d{3}\b/.test(c.value))) criar(painel,"p","O ponto foi interpretado como separador decimal.");
      tabela(buscar("tabela"),original);
      conta(buscar("passos"),original);
      for (const id of ["laboratorio","composicao","conta"]) buscar(id).hidden = false;
      tipo.value = "volume";
      configurar();
    } catch (erro) {
      limpar();
      falhar(erro);
    }
  }
  function barras(r) {
    const maximo = Math.max(...original.final,...r.n,...r.final);
    criar(novo,"p","Escala comum das barras de 0 a "+numero(maximo)+" mol.");
    r.termos.forEach(({nome,nu},i)=>{
      criar(novo,"h3",formula(nome));
      const estados = [["Antes",original.final[i],""],["Logo após",r.n[i],"imediato"],["Novo equilíbrio",r.final[i],"final"]];
      for (const [titulo,valor,classe] of estados) {
        const linha = criar(novo,"div",titulo);
        linha.className = "barra";
        const trilho = criar(linha,"div");
        trilho.className = "trilho";
        const barra = criar(trilho,"div");
        barra.className = classe;
        barra.style.width = (valor/maximo*100)+"%";
        criar(linha,"b",numero(valor)+" mol");
      }
      criar(novo,"p","Alteração externa "+sinal(r.n[i]-original.final[i])+" mol · Pela reação "+sinal(nu*r.xi)+" mol");
    });
  }
  function aplicar() {
    limparNovo();
    try {
      const r = Calculo.alterar(original,tipo.value,ler("valor"),especie.selectedIndex);
      criar(novo,"h3","Logo após a alteração · "+numero(r.t)+" K · "+numero(r.v)+" L");
      sentido(novo,r);
      avisos(novo,r);
      criar(novo,"p",r.t===original.t ? "A temperatura foi mantida, portanto K não mudou." :
        "A nova temperatura entra no cálculo de Q pelas pressões parciais e no de K pela equação de van ’t Hoff.");
      if (["volume","temperatura"].includes(tipo.value)) criar(novo,"p","Avanço total desde a mistura inicial = "+sinal(original.xi+r.xi)+" mol.");
      barras(r);
      criar(novo,"h3","Do estado imediatamente após a alteração ao novo equilíbrio");
      tabela(novo,r);
      criar(novo,"h3","Conferência do novo equilíbrio");
      conta(novo,r);
    } catch (erro) {
      limparNovo();
      buscar("falha").textContent = erro.message;
      buscar("valor").setAttribute("aria-invalid","true");
      buscar("valor").focus();
    }
  }
  function carregar() {
    const dados = Calculo.exemplo(seletor.selectedIndex);
    quantidades(dados.termos,dados.n);
    buscar("t").value = "298,15";
    buscar("v").value = numero(dados.v,9);
    calcular();
  }
  function modo(ativo) {
    if (manual===ativo) return;
    if (manual) memoria = {campos:[...buscar("base").querySelectorAll("input")].map(c=>[c.id,c.value]),termos,lista,origem:buscar("origem").textContent};
    manual = ativo;
    limpar();
    buscar("auto").setAttribute("aria-pressed",String(!ativo));
    buscar("manual").setAttribute("aria-pressed",String(ativo));
    buscar("catalogo").hidden = ativo;
    buscar("proprios").hidden = !ativo;
    if (!ativo) carregar();
    else if (memoria) {
      if (memoria.termos) quantidades(memoria.termos);
      else {
        termos = null;
        buscar("quantidades").replaceChildren();
      }
      for (const [id,valor] of memoria.campos) buscar(id).value = valor;
      lista = memoria.lista;
      buscar("origem").textContent = memoria.origem;
      if (termos && equacao.value.trim()) calcular();
    } else {
      equacao.value = Calculo.reacoes[seletor.selectedIndex];
      preencher();
      calcular();
    }
  }
  for (const [titulo,equacoes] of Object.entries(Exemplos)) {
    const grupo = criar(seletor,"optgroup");
    grupo.label = titulo;
    for (const texto of equacoes) criar(grupo,"option",nomeReacao(Calculo.ler(texto)));
  }
  buscar("manual").onclick = ()=>modo(true);
  buscar("auto").onclick = ()=>modo(false);
  seletor.onchange = carregar;
  buscar("base").oninput = evento=>{
    limpar();
    if (evento.target===equacao) {
      termos = null;
      lista = null;
      buscar("quantidades").replaceChildren();
      buscar("k").value = "";
      buscar("h").value = "";
      buscar("origem").textContent = "Pressione Ler equação para buscar K e ΔH° na lista.";
    }
    if ((evento.target.id==="k" || evento.target.id==="h") && manual) {
      lista = null;
      buscar("origem").textContent = "K e ΔH° informados por você.";
    }
  };
  buscar("ler").onclick = ()=>{
    limpar();
    try {
      lerEquacao();
    } catch (erro) {
      falhar(erro);
    }
  };
  buscar("base").onsubmit = evento=>{
    evento.preventDefault();
    calcular();
  };
  buscar("perturbar").oninput = limparNovo;
  tipo.onchange = configurar;
  especie.onchange = configurar;
  buscar("restaurar").onclick = configurar;
  buscar("perturbar").onsubmit = evento=>{
    evento.preventDefault();
    aplicar();
  };
  carregar();
})();
