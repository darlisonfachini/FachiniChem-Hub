// Lê uma expressão em t, como 0,02 sen(100 t) e^(-10 t), calcula, deriva e escreve de volta. Sem eval.
// Um nó é { n: número }, { c: "π" ou "e" }, { t: true }, { k: "+" ou "*", l: [nós] }, { k: "/" ou "^", a, b } ou { f: nome, a }.
const Expressao = (() => {
  const NOMES = { sen: "sen", sin: "sen", cos: "cos", tan: "tan", tg: "tan", exp: "exp", ln: "ln", raiz: "raiz", sqrt: "raiz", abs: "abs" };
  const CONTAS = { sen: Math.sin, cos: Math.cos, tan: Math.tan, exp: Math.exp, ln: Math.log, raiz: Math.sqrt, abs: Math.abs };
  const FIXOS = { π: Math.PI, e: Math.E };
  const num = n => ({ n });
  const eNum = (no, valor) => no.n !== undefined && (valor === undefined || no.n === valor);

  // ---- Leitura
  function pedacos(texto) {
    const limpo = Numeros.limpar(texto).replace(/\{/g, "(").replace(/\}/g, ")").replace(/[·×]/g, "*").replace(/\[/g, "(").replace(/\]/g, ")").replace(/²/g, "^2").replace(/³/g, "^3").replace(/\\/g, "");
    const saida = [];
    let resto = limpo;
    while ((resto = resto.trimStart())) {
      const numero = resto.match(/^(?:\d+(?:[.,]\d+)?|[.,]\d+)(?:[eE][+-]?\d+)?/);
      const nome = resto.match(/^[a-zà-úπ]+/i);
      if (numero) {
        saida.push(num(Number(numero[0].replace(",", "."))));
        resto = resto.slice(numero[0].length);
      } else if (nome) {
        // "tsen" ou "et": separa os nomes colados, do maior para o menor.
        let palavra = nome[0].toLowerCase();
        resto = resto.slice(palavra.length);
        while (palavra) {
          const achado = [...Object.keys(NOMES), "pi", "π", "t", "e"].find(cada => palavra.startsWith(cada));
          if (!achado) throw new Error(`Não conheço “${palavra}”. Use t, π, e, sen, cos, tan, exp, ln, raiz e abs.`);
          saida.push(NOMES[achado] ? { funcao: NOMES[achado] } : achado === "t" ? { t: true } : { c: achado === "pi" ? "π" : achado });
          palavra = palavra.slice(achado.length);
        }
      } else {
        if (!"+-*/^()".includes(resto[0])) throw new Error(`Não entendi “${resto[0]}”.`);
        saida.push({ sinal: resto[0] });
        resto = resto.slice(1);
      }
    }
    return saida;
  }
  function ler(texto) {
    if (!texto.trim()) throw new Error("Escreva uma expressão em t.");
    if (texto.length > 300) throw new Error("A expressão está comprida demais.");
    const lista = pedacos(texto);
    let i = 0;
    const vem = sinal => lista[i]?.sinal === sinal;
    const comeca = () => lista[i] && (!lista[i].sinal || lista[i].sinal === "(");
    function soma() {
      let no = produto();
      while (vem("+") || vem("-")) {
        const menos = lista[i++].sinal === "-";
        const outro = produto();
        no = { k: "+", l: [no, menos ? { k: "*", l: [num(-1), outro] } : outro] };
      }
      return no;
    }
    function produto() {
      let no = comSinal();
      for (;;) {
        if (vem("*")) {
          i++;
          no = { k: "*", l: [no, comSinal()] };
        } else if (vem("/")) {
          i++;
          no = { k: "/", a: no, b: comSinal() };
        } else if (comeca()) no = { k: "*", l: [no, potencia()] };
        else return no;
      }
    }
    function comSinal() {
      if (vem("-")) {
        i++;
        return { k: "*", l: [num(-1), comSinal()] };
      }
      if (vem("+")) {
        i++;
        return comSinal();
      }
      return potencia();
    }
    function potencia() {
      const base = atomo();
      if (!vem("^")) return base;
      i++;
      return { k: "^", a: base, b: comSinal() };
    }
    function entreParenteses() {
      i++;
      const no = soma();
      if (!vem(")")) throw new Error("Falta fechar um parêntese.");
      i++;
      return no;
    }
    function atomo() {
      const este = lista[i];
      if (!este) throw new Error("A expressão termina antes da hora.");
      if (este.sinal === "(") return entreParenteses();
      if (este.sinal) throw new Error(este.sinal === ")" ? "Há um parêntese a mais." : `Falta algo antes de “${este.sinal.replace("-", "−")}”.`);
      i++;
      if (!este.funcao) return este;
      if (vem("(")) return { f: este.funcao, a: entreParenteses() };
      // Sem parênteses, como em sen 100t: vale o que vem colado, até a próxima função.
      if (!comeca() || lista[i].funcao) throw new Error(`Ponha o argumento de ${este.funcao} entre parênteses.`);
      let dentro = potencia();
      while (comeca() && !lista[i].funcao && !lista[i].sinal && !lista[i].c) dentro = { k: "*", l: [dentro, potencia()] };
      return { f: este.funcao, a: dentro };
    }
    const no = soma();
    if (i < lista.length) throw new Error(lista[i].sinal === ")" ? "Há um parêntese a mais." : "Não entendi o fim da expressão.");
    return simples(no);
  }

  // ---- Valor
  function valor(no, t) {
    if (no.n !== undefined) return no.n;
    if (no.t) return t;
    if (no.c) return FIXOS[no.c];
    if (no.f) return CONTAS[no.f](valor(no.a, t));
    if (no.k === "+") return no.l.reduce((total, cada) => total + valor(cada, t), 0);
    if (no.k === "*") return no.l.reduce((total, cada) => total * valor(cada, t), 1);
    if (no.k === "/") return valor(no.a, t) / valor(no.b, t);
    return valor(no.a, t) ** valor(no.b, t);
  }
  const temT = no => Boolean(no.t || (no.l && no.l.some(temT)) || (no.a && temT(no.a)) || (no.b && temT(no.b)));

  // ---- Só o óbvio: junta números, tira 0 e 1.
  function simples(no) {
    if (no.f) {
      const a = simples(no.a);
      return eNum(a) && ["exp", "ln", "raiz", "abs"].includes(no.f) && Number.isInteger(CONTAS[no.f](a.n)) ? num(CONTAS[no.f](a.n)) : { f: no.f, a };
    }
    if (no.k === "+") {
      const l = no.l.map(simples).flatMap(cada => (cada.k === "+" ? cada.l : [cada]));
      const total = l.filter(cada => eNum(cada)).reduce((soma, { n }) => soma + n, 0);
      const outros = l.filter(cada => !eNum(cada));
      if (total) outros.push(num(total));
      return outros.length > 1 ? { k: "+", l: outros } : outros[0] || num(0);
    }
    if (no.k === "*") {
      const l = no.l.map(simples).flatMap(cada => (cada.k === "*" ? cada.l : [cada]));
      const vezes = l.filter(cada => eNum(cada)).reduce((total, { n }) => total * n, 1);
      const outros = l.filter(cada => !eNum(cada));
      if (!vezes) return num(0);
      if (!outros.length) return num(vezes);
      // 20 · (1/x) vira 20/x.
      const divide = outros.findIndex(cada => cada.k === "/");
      if (divide >= 0) {
        const { a, b } = outros[divide];
        return simples({ k: "/", a: { k: "*", l: [num(vezes), ...outros.filter((_, n) => n !== divide), a] }, b });
      }
      if (vezes !== 1) outros.unshift(num(vezes));
      return outros.length > 1 ? { k: "*", l: outros } : outros[0];
    }
    if (no.k === "/") {
      const [a, b] = [simples(no.a), simples(no.b)];
      if (eNum(a, 0) && !eNum(b, 0)) return num(0);
      if (eNum(b, 1)) return a;
      if (eNum(a) && eNum(b) && b.n) return num(a.n / b.n);
      if (eNum(b) && b.n) return simples({ k: "*", l: [num(1 / b.n), a] });
      return { k: "/", a, b };
    }
    if (no.k === "^") {
      const [a, b] = [simples(no.a), simples(no.b)];
      if (eNum(b, 0)) return num(1);
      if (eNum(b, 1)) return a;
      if (eNum(a) && eNum(b) && Number.isFinite(a.n ** b.n)) return num(a.n ** b.n);
      return { k: "^", a, b };
    }
    return no;
  }

  // ---- Derivada em t
  function derivar(no) {
    if (!temT(no)) return num(0);
    if (no.t) return num(1);
    const da = no.a && derivar(no.a);
    if (no.f) {
      const { a } = no;
      const fora = {
        sen: { f: "cos", a }, cos: { k: "*", l: [num(-1), { f: "sen", a }] }, tan: { k: "/", a: num(1), b: { k: "^", a: { f: "cos", a }, b: num(2) } },
        exp: no, ln: { k: "/", a: num(1), b: a }, raiz: { k: "/", a: num(1), b: { k: "*", l: [num(2), no] } }, abs: { k: "/", a, b: no }
      }[no.f];
      return { k: "*", l: [da, fora] };
    }
    if (no.k === "+") return { k: "+", l: no.l.map(derivar) };
    if (no.k === "*") return { k: "+", l: no.l.map((cada, n) => ({ k: "*", l: [derivar(cada), ...no.l.filter((_, m) => m !== n)] })) };
    if (no.k === "/") {
      if (!temT(no.b)) return { k: "/", a: da, b: no.b };
      return { k: "/", a: { k: "+", l: [{ k: "*", l: [da, no.b] }, { k: "*", l: [num(-1), no.a, derivar(no.b)] }] }, b: { k: "^", a: no.b, b: num(2) } };
    }
    if (!temT(no.b)) return { k: "*", l: [no.b, da, { k: "^", a: no.a, b: { k: "+", l: [no.b, num(-1)] } }] };
    const db = derivar(no.b);
    if (!temT(no.a)) return { k: "*", l: [db, ...(no.a.c === "e" ? [] : [{ f: "ln", a: no.a }]), no] };
    return { k: "*", l: [no, { k: "+", l: [{ k: "*", l: [db, { f: "ln", a: no.a }] }, { k: "/", a: { k: "*", l: [no.b, da] }, b: no.a }] }] };
  }
  const derivada = no => simples(derivar(no));

  // ---- Escrita, em português: 2 cos(100 t) e^(−10 t) − 0,2 sen(100 t) e^(−10 t)
  const escreverNumero = n => {
    const m = Math.abs(n);
    if (m && (m < 1e-3 || m >= 1e6)) return Numeros.formatar(n, 4).replace(/,?0+ ×/, " ×");
    return String(Number(n.toPrecision(6))).replace(".", ",").replace("-", "−");
  };
  function escrever(no) {
    if (no.n !== undefined) return escreverNumero(no.n);
    if (no.t) return "t";
    if (no.c) return no.c;
    if (no.f) return `${no.f}(${escrever(no.a)})`;
    if (no.k === "+") {
      return no.l.map(escrever).reduce((tudo, cada) => (cada.startsWith("−") ? `${tudo} − ${cada.slice(1)}` : `${tudo} + ${cada}`));
    }
    const cercar = cada => (cada.k === "+" || cada.k === "/" ? `(${escrever(cada)})` : escrever(cada));
    if (no.k === "*") {
      const partes = no.l.map((cada, n) => (n && cada.n !== undefined ? `(${escrever(cada)})` : cercar(cada)));
      return no.l[0].n === -1 ? `−${partes.slice(1).join(" ")}` : partes.join(" ");
    }
    const cercarTudo = cada => (cada.k || (cada.n !== undefined && cada.n < 0) ? `(${escrever(cada)})` : escrever(cada));
    if (no.k === "/") return `${no.a.k === "*" ? escrever(no.a) : cercarTudo(no.a)}/${cercarTudo(no.b)}`;
    return `${cercarTudo(no.a)}^${cercarTudo(no.b)}`;
  }
  // A derivada escrita bate com a diferença central em 5 pontos?
  function confere(no, dele, de, ate) {
    const h = (ate - de) * 1e-6;
    let maior = 0;
    const pares = [0.1313, 0.3171, 0.4733, 0.7193, 0.9137].map(parte => {
      const t = de + parte * (ate - de);
      const par = [valor(dele, t), (valor(no, t + h) - valor(no, t - h)) / (2 * h)];
      maior = Math.max(maior, ...par.map(Math.abs));
      return par;
    });
    return pares.every(([a, b]) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= 1e-4 * maior + 1e-12);
  }
  return { ler, valor, derivada, escrever, confere, temT };
})();
