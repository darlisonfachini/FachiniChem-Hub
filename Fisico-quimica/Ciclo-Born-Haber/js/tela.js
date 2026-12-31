const Tela = (() => {
  const buscar = id => document.getElementById(id);
  const formulario = document.querySelector("form");
  const seletor = buscar("exemplo");
  const incognita = buscar("incognita");
  const resultado = buscar("resultado");
  const passos = buscar("passos");
  const legenda = buscar("legenda");
  let automatico = true;
  let memoria = null;
  let comPonto = false;
  let anterior = "NaCl"; // último sal completo mostrado
  const indice = n => n === 1 ? "" : "₀₁₂₃"[n];
  const formula = nome => nome.replace(/[23]/g,indice);
  const ion = (nome,n,sinal) => nome + (n ? (n===1 ? "" : "⁰¹²³"[n]) + sinal : "") + "(g)";
  const termo = (n,texto) => (n===1 ? "" : n + " ") + texto;
  const titulo = (id,d) => ({
    am:"Atomização de " + d.m, ax:"Atomização de " + d.x, sal:"Formação do sal",
    rede:"Formação da rede", i1:"1ª ionização", i2:"2ª ionização", i3:"3ª ionização",
    e1:"1ª captura", e2:"2ª captura", e3:"3ª captura"
  })[id];
  function criar(pai, tipo, texto = "") {
    const elemento = document.createElement(tipo);
    elemento.textContent = texto;
    pai.append(elemento);
    return elemento;
  }
  function numero(valor, precisao = 8) {
    if (!valor) return "0";
    if (Math.abs(valor) >= 1e6 || Math.abs(valor) < 0.001) {
      const [parte, expoente] = valor.toExponential(precisao - 1).split("e");
      const potencia = [...String(Number(expoente))].map(d => d === "-" ? "⁻" : "⁰¹²³⁴⁵⁶⁷⁸⁹"[d]).join("");
      return parte.replace(".", ",").replace("-", "−") + " × 10" + potencia;
    }
    return valor.toLocaleString("pt-BR", { maximumSignificantDigits:precisao, useGrouping:false }).replace("-", "−");
  }

  // Energias da mesma lista saem com as mesmas casas, até três.
  const inteiro = valor => Number(valor.toPrecision(12)); // tira o resíduo das somas do computador
  const alinhar = valores => Numeros.alinhar(valores.map(inteiro)).map((texto,i) => (valores[i] > 0 ? "+" : "") + texto);
  const sinal = valor => alinhar([valor])[0];
  const unidade = valor => sinal(valor) + " kJ/mol";
  const lado = valor => Numeros.alinhar([inteiro(valor)])[0]; // sem o "+"
  // "=" só quando a conta com os números escritos dá o resultado escrito.
  const igual = (escrito,valor) => Math.abs(escrito - Numeros.ler(sinal(valor).replace("+",""))) <= 1e-9 * Math.max(1,Math.abs(escrito)) ? " = " : " ≈ ";
  const escrito = valor => Numeros.ler(lado(valor));
  const entrada = valor => typeof valor === "string" ? valor : Numeros.fixar(valor,3);
  function linha(pai,nome,valor) {
    const item = criar(pai,"div",nome);
    item.className = "linha";
    criar(item,"b",valor);
  }
  function limpar() {
    for (const item of [resultado,passos,legenda,buscar("erro")]) item.replaceChildren();
    for (const campo of formulario.querySelectorAll("[aria-invalid]")) campo.removeAttribute("aria-invalid");
    formulario.querySelectorAll(".aviso").forEach(no => no.remove());
    buscar("diagrama").hidden = true;
    buscar("conta").hidden = true;
  }
  function lerIons() {
    return {m:buscar("m").value.trim(),x:buscar("x").value.trim(),p:Number(buscar("p").value),q:Number(buscar("q").value)};
  }
  function atualizarFormula() {
    const d = lerIons();
    const painel = buscar("formula");
    painel.textContent = "";
    try {
      const {a,b,nome} = Calculo.estrutura(d);
      painel.textContent = termo(a,ion(d.m,d.p,"⁺")) + " + " + termo(b,ion(d.x,d.q,"⁻")) + " → " + formula(nome) + "(s)";
    } catch {
      painel.textContent = "Confira os símbolos dos dois elementos.";
    }
    for (const id of ["am","ax"]) {
      buscar("rotulo"+id).textContent = titulo(id,d);
      incognita.querySelector('[value="'+id+'"]').textContent = titulo(id,d);
    }
  }
  function salvar() {
    const dados = lerIons();
    for (const campo of buscar("campos").querySelectorAll("input")) dados[campo.id] = campo.dataset.anterior ?? campo.value;
    return { dados, chave:incognita.value };
  }
  function bloquear() {
    for (const campo of buscar("campos").querySelectorAll("input")) {
      if (campo.disabled && campo.id === incognita.value) continue; // já guardado
      campo.disabled = campo.id === incognita.value;
      if (campo.disabled) {
        campo.dataset.anterior = campo.value;
        campo.value = "";
        campo.placeholder = "A calcular";
      } else if (campo.dataset.anterior !== undefined) {
        campo.value = campo.dataset.anterior;
        delete campo.dataset.anterior;
      }
    }
  }
  // Diz o que a NBS não traz e a pessoa precisa informar.
  function orientar() {
    if (automatico) return;
    const d = lerIons();
    const faltam = [...buscar("campos").querySelectorAll("input")].filter(c => !c.disabled && !c.value.trim()).map(c => titulo(c.id,d));
    const texto = faltam.length ? "Falta informar: " + faltam.join(", ") + ". Não achei " + (faltam.length > 1 ? "esses valores" : "esse valor") + " na NBS. " : "";
    const captura = faltam.some(nome => /[23]ª captura/.test(nome));
    buscar("orientacao").textContent = texto +
      (captura ? "Íons 2− e 3− não existem isolados em fase gasosa, então o valor da captura é estimado e muda entre os livros. Se o seu livro der só a soma das capturas, escreva a soma na 1ª e 0 nas outras. " : "") +
      "Ao trocar um íon, os campos dele são preenchidos com a NBS, e você pode editar tudo. Para a rede, use o sentido de formação.";
  }
  // Preenche os campos de um lado (cátion ou ânion) e o do sal com o que a NBS traz.
  function completar(metal) {
    const d = lerIons();
    const dados = Calculo.conhecidos(d.m,d.x,d.p,d.q);
    for (const campo of buscar("campos").querySelectorAll("input")) {
      const deste = campo.id === "sal" || campo.id === (metal ? "am" : "ax") || new RegExp(metal ? "^i\\d" : "^e\\d").test(campo.id);
      if (!deste) continue;
      const valor = dados[campo.id] === undefined ? "" : entrada(dados[campo.id]);
      if (campo.disabled) campo.dataset.anterior = valor;
      else campo.value = valor;
    }
  }
  function preencher(d,chave = "rede") {
    limpar();
    for (const id of ["m","x","p","q"]) buscar(id).value = d[id];
    buscar("campos").replaceChildren();
    incognita.replaceChildren();
    const ids = ["rede","sal","am","ax"];
    for (let i=1;i<=d.p;i++) ids.push("i"+i);
    for (let i=1;i<=d.q;i++) ids.push("e"+i);
    for (const id of ids) {
      criar(incognita,"option",titulo(id,d)).value = id;
      const label = criar(buscar("campos"),"label");
      criar(label,"span",titulo(id,d)).id = "rotulo"+id;
      const campo = criar(label,"input");
      campo.id = id;
      campo.readOnly = automatico;
      campo.value = d[id] === undefined ? "" : entrada(d[id]);
      campo.addEventListener("change",() => {
        campo.value = Numeros.escrever(Numeros.semUnidade(campo.value,"kJ/mol","kJ·mol⁻¹","kJ mol⁻¹"));
      });
      if (id === "e1") criar(label,"small","Afinidade publicada como +349 entra aqui como −349.");
    }
    incognita.value = ids.includes(chave) ? chave : "rede";
    bloquear();
    atualizarFormula();
    if (automatico) buscar("orientacao").textContent = "Dados NBS · linha " + d.linha + " do sólido. Para editar, escolha Dados próprios.";
    else orientar();
  }
  function equacoes(r) {
    const {a,b,d} = r;
    const metal = n => ion(d.m,n,"⁺");
    const ametal = n => ion(d.x,n,"⁻");
    const origemM = automatico ? d.m+(d.m==="Hg" ? "(l)" : "(s)") : d.m+" (padrão, por mol de átomos)";
    const origemX = automatico ? "½ "+d.x+"₂"+(d.x==="Br" ? "(l)" : d.x==="I" ? "(s)" : "(g)") : d.x+" (padrão, por mol de átomos)";
    const textos = {
      am:origemM+" → "+metal(0), ax:origemX+" → "+ametal(0),
      rede:termo(a,metal(d.p))+" + "+termo(b,ametal(d.q))+" → "+formula(r.nome)+"(s)"
    };
    for (let i=1;i<=d.p;i++) textos["i"+i] = metal(i-1)+" → "+metal(i)+" + e⁻";
    for (let i=1;i<=d.q;i++) textos["e"+i] = ametal(i-1)+" + e⁻ → "+ametal(i);
    return textos;
  }
  function mostrar(r) {
    const {d,a,b,fatores,valor} = r;
    const chave = incognita.value;
    criar(resultado,"p",titulo(chave,d)+" · "+formula(r.nome)+"(s)");
    const destaque = criar(resultado,"strong",unidade(valor));
    if (r.avisos.length) destaque.className = "atencao";
    for (const aviso of r.avisos) criar(resultado,"p",aviso).className = "aviso";
    const energias = alinhar([d.rede,r.dissociacao,d.sal]);
    ["Rede · formação","Rede · dissociação","Formação do sal"].forEach((nome,i) => linha(resultado,nome,energias[i]+" kJ/mol"));
    const sal = Calculo.sais.find(item => item.m === d.m && item.x === d.x && item.p === d.p && item.q === d.q);
    if (sal?.covalente) criar(resultado,"p","Este sólido tem forte caráter covalente. A entalpia de rede do ciclo inclui essa parte, e não só a atração entre íons.");
    if (!automatico && comPonto) {
      criar(resultado,"p","O ponto foi interpretado como separador decimal.");
    }
    buscar("diagrama").hidden = false;
    Grafico.desenhar(buscar("grafico"),r,numero);
    buscar("conta").hidden = false;
    criar(passos,"h3","1. Equilibrar as cargas");
    criar(passos,"p",a+" × ("+sinal(d.p)+") + "+b+" × ("+sinal(-d.q)+") = 0. A ionização libera "+r.eletrons+" mol de elétrons por mol de sal. As capturas consomem a mesma quantidade.");
    criar(passos,"h3","2. Somar as contribuições por mol de sal");
    const textos = equacoes(r);
    const termos = [];
    let soma = 0;
    let i = 0;
    const ids = Object.keys(fatores).filter(id => id !== "sal");
    const contribuicoes = alinhar(ids.map(id => fatores[id]*d[id]));
    for (const [id,fator] of Object.entries(fatores)) {
      const contribuicao = fator*d[id];
      if (id !== chave) {
        termos.push("("+numero(fator)+") × ("+lado(d[id])+")");
        soma += contribuicao;
      }
      if (id === "sal") continue;
      i++;
      linha(legenda,i+". "+titulo(id,d),contribuicoes[i-1]+" kJ/mol");
      criar(passos,"b",i+". "+textos[id]);
      criar(passos,"p",titulo(id,d)+" · "+fator+" × ("+lado(d[id])+")"+igual(fator*escrito(d[id]),contribuicao)+unidade(contribuicao));
    }
    criar(passos,"h3","3. Isolar a incógnita pela lei de Hess");
    criar(passos,"p","ΔfH° do sal = atomizações + ionizações + capturas + formação da rede. Para igualar a soma a zero, subtraia ΔfH° do sal.");
    criar(passos,"p",termos.join(" + ")+" + (" + numero(fatores[chave]) + ") × X = 0");
    criar(passos,"b",titulo(chave,d)+" · X = −("+lado(soma)+") / ("+numero(fatores[chave])+")"+igual(-escrito(soma)/fatores[chave],valor)+unidade(valor));
    criar(passos,"p","Conferência · via dos íons "+unidade(r.niveis.at(-1))+igual(escrito(r.niveis.at(-1)),d.sal)+"formação direta "+unidade(d.sal)+".");
  }
  function calcular() {
    limpar();
    try {
      const d = lerIons();
      const {fatores} = Calculo.estrutura(d);
      for (const id of Object.keys(fatores)) {
        if (id !== incognita.value) d[id] = Calculo.numero(buscar(id).value,id);
      }
      mostrar(Calculo.resolver(d,incognita.value));
    } catch (erro) {
      limpar();
      const campo = buscar(erro.campo);
      if (!campo || automatico) {
        buscar("erro").textContent = erro.message;
        return;
      }
      campo.setAttribute("aria-invalid","true");
      const aviso = criar(campo.parentElement,"span",erro.message);
      aviso.className = "aviso";
      aviso.setAttribute("role","alert");
      campo.focus();
    }
  }
  function carregar() {
    const d = Calculo.exemplo(seletor.value);
    // Óxidos e sulfetos: a NBS não traz a 2ª captura. Abre os dados próprios com o resto pronto e pede só o que falta.
    if (d.rede === undefined) {
      const chave = incognita.value === "e2" ? "rede" : incognita.value;
      seletor.value = anterior;
      memoria = null;
      modo(false,d,chave);
      buscar("e2").focus();
      return;
    }
    anterior = seletor.value;
    preencher(d,incognita.value);
    calcular();
  }
  function modo(ativo,dados,chave) {
    if (automatico === ativo) return;
    if (!automatico) memoria = salvar();
    automatico = ativo;
    buscar("auto").setAttribute("aria-pressed",String(ativo));
    buscar("manual").setAttribute("aria-pressed",String(!ativo));
    buscar("catalogo").hidden = !ativo;
    buscar("ions").hidden = ativo;
    if (ativo) carregar();
    else if (dados) preencher(dados,chave);
    else if (memoria) preencher(memoria.dados,memoria.chave);
    else preencher(Calculo.exemplo(seletor.value),incognita.value);
  }
  // Um grupo por cátion, com os quarenta sais de dados.js antes dos outros.
  const grupos = new Map();
  for (const sal of Calculo.sais) {
    const chave = sal.m + sal.p;
    if (!grupos.has(chave)) grupos.set(chave,[]);
    grupos.get(chave).push(sal);
  }
  const ORDEM = "Li Na K Rb Cs Be Mg Ca Sr Ba Al Ga In Tl Sn Pb Sb Bi".split(" ");
  const lugar = m => ORDEM.includes(m) ? ORDEM.indexOf(m) : ORDEM.length + Object.keys(ELEMENTOS).indexOf(m);
  for (const lista of [...grupos.values()].sort((a,b) => lugar(a[0].m)-lugar(b[0].m) || a[0].p-b[0].p)) {
    const grupo = criar(seletor,"optgroup");
    grupo.label = ELEMENTOS[lista[0].m]+" · "+ion(lista[0].m,lista[0].p,"⁺");
    for (const sal of lista) {
      const forma = sal.nome==="SrCl2" ? "α" : sal.forma;
      criar(grupo,"option",formula(sal.nome)+"(s)"+(forma ? " · "+forma : "")+(sal.q > 1 ? " · pede a 2ª captura" : "")).value = sal.nome;
    }
  }
  const completos = Calculo.sais.filter(sal => sal.q === 1).length;
  buscar("quantos").textContent = completos + " sais completos e " + (Calculo.sais.length - completos) + " óxidos e sulfetos";
  seletor.value = "NaCl";
  buscar("manual").onclick = () => modo(false);
  buscar("auto").onclick = () => modo(true);
  seletor.onchange = carregar;
  incognita.onchange = () => {
    limpar();
    bloquear();
    if (automatico) calcular();
  };
  formulario.oninput = evento => {
    if (automatico) return;
    limpar();
    comPonto = [...buscar("campos").querySelectorAll("input")].some(c => /\d+\.\d{3}\b/.test(c.value));
    const id = evento.target.id;
    if (["m","x","p","q"].includes(id)) {
      const metal = id === "m" || id === "p";
      for (const campo of buscar("campos").querySelectorAll("input")) {
        if (campo.id !== "rede") continue;
        campo.value = "";
        delete campo.dataset.anterior;
      }
      completar(metal);
      atualizarFormula();
    }
    orientar();
  };
  for (const id of ["p","q"]) buscar(id).onchange = () => {
    const antes = salvar();
    preencher(antes.dados,antes.chave);
    completar(id === "p");
    orientar();
  };
  // Mg^{2+} no campo do íon vira o símbolo e a carga.
  for (const [id,carga,certo] of [["m","p","+"],["x","q","-"]]) buscar(id).addEventListener("change",() => {
    const lido = Calculo.ion(buscar(id).value);
    if (!lido || lido.simbolo === buscar(id).value) return;
    if (lido.sinal && lido.sinal !== certo) return;
    buscar(id).value = lido.simbolo;
    if (lido.carga) buscar(carga).value = lido.carga;
    limpar();
    buscar(carga).onchange();
    atualizarFormula();
  });
  formulario.onsubmit = evento => {
    evento.preventDefault();
    calcular();
  };
  carregar();
})();
