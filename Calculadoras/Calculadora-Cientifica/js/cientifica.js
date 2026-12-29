// Conta com números da aba Calculadora Científica. Responde na hora, sem esperar o Python.
// Cientifica.calcular(árvore de Escrita.arvore, opções) devolve { valor, constantes, avisos } ou lança Error com a mensagem pronta.
// Opções: angulo "graus" | "radianos" | "grados"; variaveis { A: 2 }; ans; algarismos (null = todos).
const Cientifica = (() => {
  const VOLTA = { graus: 360, radianos: 2 * Math.PI, grados: 400 };
  const falhar = (mensagem) => { throw new Error(mensagem); };

  function calcular(arvore, opcoes = {}) {
    const contexto = { angulo: "graus", variaveis: {}, ans: null, algarismos: null, locais: {}, ...opcoes, constantes: new Map(), avisos: new Set() };
    const valor = avaliar(arvore, contexto);
    return { valor, constantes: [...contexto.constantes.values()], avisos: [...contexto.avisos] };
  }

  function avaliar(no, contexto) {
    const valor = bruto(no, contexto);
    if (Number.isNaN(valor)) falhar("Esta conta não tem resposta nos números reais.");
    if (!Number.isFinite(valor)) falhar("O resultado passa de 10³⁰⁸, o maior número que esta calculadora guarda.");
    return valor;
  }

  function bruto(no, contexto) {
    if (typeof no === "number") return no;
    if (typeof no === "string") return nome(no, contexto);
    if (no && typeof no === "object" && !Array.isArray(no) && "num" in no) return Number(no.num);
    if (!Array.isArray(no)) falhar("Não entendi esta parte da conta.");
    const [operacao, ...partes] = no;
    if (operacao === "InvisibleOperator" || operacao === "Multiply") return multiplicar(partes, contexto);
    if (operacao === "Sum" || operacao === "Product") return repetir(operacao, partes, contexto);
    if (operacao === "Delimiter" || (operacao === "List" && partes.length === 1)) return avaliar(partes[0], contexto);
    if (operacao in TRIGONOMETRICAS || operacao in INVERSAS) return trigonometria(operacao, partes, contexto);
    if (operacao === "Power") return elevar(partes, contexto);
    if (operacao in OPERACOES) {
      const [quantidade, funcao] = OPERACOES[operacao];
      const valores = argumentos(partes).map((parte) => avaliar(parte, contexto));
      if (quantidade && valores.length !== quantidade) {
        falhar(quantidade === 1 ? "Esta função recebe um número só." : "Separe os números com ponto e vírgula, como em mdc(12; 18).");
      }
      return funcao(...valores);
    }
    if (/^[A-Z]$/.test(operacao) || Constantes.codigoDe(operacao)) { // A(2+1): o leitor pensa que A é função
      return multiplicar([operacao, ...partes], contexto);
    }
    if (operacao === "Error" || operacao === "Sequence") falhar("A conta está incompleta. Confira parênteses, frações e sinais.");
    if (operacao === "Equal") falhar("Escreva só a conta, sem o sinal de igual.");
    return falhar(["Integrate", "D", "Derivative", "Limit"].includes(operacao)
      ? "Derivadas, integrais e limites ficam em outras calculadoras."
      : "A conta tem uma parte que esta calculadora não faz.");
  }

  // (12; 18) chega como ["Delimiter", ["Sequence", 12, 18], …]; f(x) com um número chega sem a sequência.
  function argumentos(partes) {
    const [primeira] = partes;
    if (partes.length === 1 && Array.isArray(primeira)) {
      if (primeira[0] === "Sequence") return primeira.slice(1);
      if (primeira[0] === "Delimiter") return argumentos([primeira[1]]);
    }
    return partes;
  }

  function nome(texto, contexto) {
    if (texto in contexto.locais) return contexto.locais[texto];
    if (texto === "Pi") return Math.PI;
    if (texto === "e" || texto === "ExponentialE") return Math.E;
    if (texto === "Nothing") falhar("Escreva uma conta.");
    if (texto === "Ans") return contexto.ans ?? falhar("Ainda não há resposta anterior para usar em Ans.");
    const codigo = Constantes.codigoDe(texto);
    if (codigo) {
      const constante = Constantes.usar(codigo, contexto.algarismos);
      contexto.constantes.set(codigo, constante);
      if (constante.aviso) contexto.avisos.add(constante.aviso);
      return constante.numero;
    }
    if (texto in contexto.variaveis) return contexto.variaveis[texto];
    if (/^[A-Z]$/.test(texto)) falhar(`A variável ${texto} está vazia. Guarde um número nela antes.`);
    return falhar(`Não conheço “${texto}”.`);
  }

  // Funções de dois números escritas por extenso chegam como nome e parênteses, lado a lado.
  function multiplicar(partes, contexto) {
    let total = 1;
    for (let i = 0; i < partes.length; i += 1) {
      const parte = partes[i];
      if (typeof parte === "string" && parte in POR_EXTENSO) {
        const seguinte = partes[i + 1] ?? falhar(`Falta dizer sobre o que ${parte} age.`);
        total *= avaliar([POR_EXTENSO[parte], seguinte], contexto);
        i += 1;
      } else if (partes[i + 1] === "Mod") { // 12 mod 5
        total *= avaliar(["Mod", parte, partes[i + 2] ?? falhar("Falta o número depois de mod.")], contexto);
        i += 2;
      } else {
        total *= avaliar(parte, contexto);
      }
    }
    return total;
  }

  function somar(...valores) {
    const total = valores.reduce((soma, valor) => soma + valor, 0);
    const maior = Math.max(...valores.map(Math.abs));
    return Math.abs(total) <= 4e-16 * maior ? 0 : total; // 0,1 + 0,2 − 0,3 dá zero, e não 5,6 × 10⁻¹⁷
  }

  function elevar([base, expoente], contexto) {
    const inversa = Array.isArray(base) && (base[0] in TRIGONOMETRICAS) && avaliar(expoente, contexto) === -1;
    if (inversa) falhar("O expoente −1 em uma função é ambíguo. Use a tecla arcsen, ou escreva 1/sen(x).");
    const [b, n] = [avaliar(base, contexto), avaliar(expoente, contexto)];
    if (b === 0 && n < 0) falhar("Há uma divisão por zero.");
    if (b === 0 && n === 0) falhar("0⁰ não tem valor definido.");
    if (b < 0 && !Number.isInteger(n)) {
      for (const indice of [3, 5, 7, 9]) { // (−8)^(1/3): raiz de índice ímpar
        const numerador = n * indice;
        if (Math.abs(numerador - Math.round(numerador)) < 1e-14) return raiz(b, indice) ** Math.round(numerador);
      }
    }
    return b ** n;
  }

  function raiz(radicando, indice) {
    if (!Number.isInteger(indice) || indice < 2) falhar("O índice da raiz precisa ser um número inteiro, 2 ou maior.");
    if (radicando < 0 && indice % 2 === 0) falhar("Não há raiz real de índice par para um número negativo.");
    if (indice === 2) return Math.sqrt(radicando);
    if (indice === 3) return Math.cbrt(radicando);
    const modulo = Math.abs(radicando) ** (1 / indice);
    const inteiro = Math.round(modulo);
    return Math.sign(radicando) * (inteiro ** indice === Math.abs(radicando) ? inteiro : modulo);
  }

  // sen 180° e sen π dão 0 exato: nos múltiplos de 15° a conta usa a tabela, sem o resto de π.
  function seno(voltas) {
    const reduzido = voltas - Math.floor(voltas);
    const quinzeGraus = Math.round(reduzido * 24);
    if (Math.abs(reduzido * 24 - quinzeGraus) < 1e-12 * Math.max(1, Math.abs(voltas))) {
      const tabela = { 0: 0, 2: 0.5, 3: Math.SQRT1_2, 4: Math.sqrt(3) / 2, 6: 1 };
      const posicao = quinzeGraus % 24;
      const espelhado = posicao % 12 > 6 ? 12 - (posicao % 12) : posicao % 12;
      if (espelhado in tabela) return (posicao >= 12 ? -1 : 1) * tabela[espelhado] || 0;
    }
    return Math.sin(2 * Math.PI * reduzido);
  }

  const TRIGONOMETRICAS = {
    Sin: (v) => seno(v),
    Cos: (v) => seno(v + 0.25),
    Tan: (v) => dividir(seno(v), seno(v + 0.25), "A tangente não existe neste ângulo."),
    Sec: (v) => dividir(1, seno(v + 0.25), "A secante não existe neste ângulo."),
    Csc: (v) => dividir(1, seno(v), "A cossecante não existe neste ângulo."),
    Cot: (v) => dividir(seno(v + 0.25), seno(v), "A cotangente não existe neste ângulo."),
  };
  const INVERSAS = { Arcsin: Math.asin, Arccos: Math.acos, Arctan: Math.atan };

  function trigonometria(operacao, partes, contexto) {
    const volta = VOLTA[contexto.angulo] ?? falhar("Escolha graus, radianos ou grados.");
    if (operacao in INVERSAS) {
      const valor = avaliar(partes[0], contexto);
      if (operacao !== "Arctan" && Math.abs(valor) > 1) falhar("O argumento precisa ficar entre −1 e 1.");
      const angulo = INVERSAS[operacao](valor) / (2 * Math.PI) * volta;
      const redondo = Number(angulo.toPrecision(14)); // arcsen 0,5 = 30, e não 30,000000000000004
      return contexto.angulo === "radianos" ? angulo : redondo;
    }
    const comGrau = Array.isArray(partes[0]) && partes[0][0] === "Degrees"; // o sinal ° vale em qualquer modo
    const voltas = comGrau ? avaliar(partes[0][1], contexto) / 360 : avaliar(partes[0], contexto) / volta;
    if (Math.abs(voltas) > 1e9) falhar("O ângulo é grande demais para esta conta ter algarismos certos.");
    return TRIGONOMETRICAS[operacao](voltas);
  }

  function dividir(a, b, mensagem = "Há uma divisão por zero.") {
    return b === 0 ? falhar(mensagem) : a / b;
  }

  const natural = (...valores) => valores.every((v) => Number.isInteger(v) && v >= 0);
  function fatorial(n) {
    if (!natural(n)) falhar("O fatorial só existe aqui para inteiros a partir de 0.");
    if (n > 170) falhar("O fatorial passa de 10³⁰⁸ a partir de 171!.");
    let total = 1;
    for (let i = 2; i <= n; i += 1) total *= i;
    return total;
  }
  function permutar(n, r) {
    if (!natural(n, r) || r > n || n > 1e10) falhar("Use inteiros com n maior ou igual a r, como em nPr(5; 2).");
    let total = 1;
    for (let i = 0; i < r && Number.isFinite(total); i += 1) total *= n - i;
    return total;
  }
  function combinar(n, r) {
    if (!natural(n, r) || r > n || n > 1e10) falhar("Use inteiros com n maior ou igual a r, como em nCr(5; 2).");
    let total = 1;
    for (let i = 1; i <= Math.min(r, n - r) && Number.isFinite(total); i += 1) total = total * (n - i + 1) / i;
    return total < 1e15 ? Math.round(total) : total;
  }
  function divisorComum(...valores) {
    if (valores.length < 2 || !valores.every(Number.isSafeInteger)) falhar("Use dois ou mais inteiros, com ponto e vírgula: mdc(12; 18).");
    return valores.map(Math.abs).reduce((a, b) => { while (b) [a, b] = [b, a % b]; return a; });
  }
  function multiploComum(...valores) {
    const maximo = divisorComum(...valores);
    return maximo === 0 ? 0 : valores.map(Math.abs).reduce((a, b) => a / divisorComum(a, b) * b);
  }
  function logaritmo(valor, base) {
    if (valor <= 0) falhar("O logaritmando precisa ser positivo.");
    if (base === undefined || base === 10) return Math.log10(valor);
    if (base <= 0 || base === 1) falhar("A base do logaritmo precisa ser positiva e diferente de 1.");
    const quociente = base === 2 ? Math.log2(valor) : Math.log(valor) / Math.log(base);
    return base ** Math.round(quociente) === valor ? Math.round(quociente) : quociente; // log₃ 81 é 4 exato
  }

  // [quantos números recebe, função]. 0: qualquer quantidade.
  const OPERACOES = {
    Add: [0, somar],
    Subtract: [0, (a, ...resto) => somar(a, ...resto.map((v) => -v))],
    Negate: [1, (a) => -a],
    Divide: [2, (a, b) => dividir(a, b)],
    Rational: [2, (a, b) => dividir(a, b)],
    Square: [1, (a) => a * a],
    Sqrt: [1, (a) => raiz(a, 2)],
    Root: [2, raiz],
    Abs: [1, Math.abs],
    Exp: [1, Math.exp],
    Ln: [1, (a) => (a > 0 ? Math.log(a) : falhar("O logaritmando precisa ser positivo."))],
    Log: [0, logaritmo],
    Lb: [1, (a) => logaritmo(a, 2)],
    Sinh: [1, Math.sinh], Cosh: [1, Math.cosh], Tanh: [1, Math.tanh],
    Arsinh: [1, Math.asinh],
    Arcosh: [1, (a) => (a >= 1 ? Math.acosh(a) : falhar("O argumento precisa ser maior ou igual a 1."))],
    Artanh: [1, (a) => (Math.abs(a) < 1 ? Math.atanh(a) : falhar("O argumento precisa ficar entre −1 e 1."))],
    Factorial: [1, fatorial],
    Binomial: [2, combinar], Choose: [2, combinar], Permutar: [2, permutar],
    MDC: [0, divisorComum], MMC: [0, multiploComum],
    Mod: [2, (a, b) => (b === 0 ? falhar("Há uma divisão por zero.") : a - b * Math.floor(a / b))],
    Inteira: [1, Math.trunc],
    Fracionaria: [1, (a) => a - Math.trunc(a)],
    Degrees: [1, (a) => a],
  };
  const POR_EXTENSO = { mdc: "MDC", mmc: "MMC", nCr: "Choose", nPr: "Permutar", int: "Inteira", frac: "Fracionaria", mod: "Mod" };

  function repetir(operacao, [termo, faixa], contexto) {
    const [, letra, de, ate] = Array.isArray(faixa) ? faixa : [];
    if (!letra || de === undefined || ate === undefined) falhar("Preencha a letra, o começo e o fim da soma.");
    const [inicio, fim] = [avaliar(de, contexto), avaliar(ate, contexto)];
    if (!Number.isInteger(inicio) || !Number.isInteger(fim)) falhar("O começo e o fim precisam ser inteiros.");
    if (fim - inicio > 1e5) falhar("São termos demais. O limite é 100 000.");
    let total = operacao === "Sum" ? 0 : 1;
    let resto = 0; // soma de Kahan: não perde os termos pequenos
    for (let i = inicio; i <= fim; i += 1) {
      const valor = avaliar(termo, Object.assign(Object.create(contexto), { locais: { ...contexto.locais, [letra]: i } }));
      if (operacao === "Product") total *= valor;
      else {
        const corrigido = valor - resto;
        const novo = total + corrigido;
        resto = novo - total - corrigido;
        total = novo;
      }
    }
    return total;
  }

  // Escrita do resultado. modo "normal" (10 algarismos), "fixo" (casas), "cientifico" (algarismos) ou "engenharia" (expoente múltiplo de 3).
  const elevado = (n) => [...String(n)].map((c) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[c] ?? "⁻").join("");
  const virgula = (texto) => texto.replace(".", ",").replace("-", "−");
  function escrever(valor, { modo = "normal", casas = 4 } = {}) {
    if (valor === 0) return modo === "fixo" ? virgula((0).toFixed(casas)) : "0";
    if (modo === "fixo" && Math.abs(valor) < 1e15) return virgula(valor.toFixed(casas));
    if (modo === "cientifico") return cientifico(valor.toExponential(Math.max(0, casas - 1)));
    if (modo === "engenharia") return engenharia(valor);
    const tamanho = Math.abs(valor);
    const curto = Number(valor.toPrecision(10));
    if (tamanho >= 1e-3 && tamanho < 1e10) return virgula(String(curto));
    return cientifico(curto.toExponential());
  }
  function cientifico(texto) {
    const [mantissa, expoente] = texto.split("e");
    return Number(expoente) === 0 ? virgula(mantissa) : `${virgula(mantissa)} × 10${elevado(Number(expoente))}`;
  }
  function engenharia(valor) {
    const [mantissa, expoente] = valor.toExponential(9).split("e");
    const ordem = Math.floor(Number(expoente) / 3) * 3;
    const numero = Number((Number(mantissa) * 10 ** (Number(expoente) - ordem)).toPrecision(10));
    return cientifico(`${numero}e${ordem}`);
  }

  return { calcular, escrever };
})();
