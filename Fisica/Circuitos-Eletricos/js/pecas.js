// As peças da bancada: nomes, valores iniciais e as mudanças no desenho. Não toca na página.
const Pecas = (() => {
  const de = (n, letra = null) => ({ valor: Valores.novo(n, letra) });
  // tecla: atalho e letra do nome. campos: o que a ficha edita, além do valor.
  const TIPOS = {
    R: { nome: "Resistor", tecla: "R", grandeza: "Resistência", valor: "R", inicial: () => de(1, "R") },
    C: { nome: "Capacitor", tecla: "C", grandeza: "Capacitância", valor: "C", inicial: () => de("0.00001") },
    L: { nome: "Indutor", tecla: "L", grandeza: "Indutância", valor: "L", inicial: () => de("0.01") },
    fio: { nome: "Fio", tecla: "W", inicial: () => ({}) },
    V: { nome: "Bateria", tecla: "V", grandeza: "Tensão", valor: "V", inicial: () => ({ ...de(12), interna: "0" }) },
    CA: { nome: "Fonte alternada", tecla: "F", grandeza: "Amplitude da tensão", valor: "V", inicial: () => ({ ...de(10), frequencia: "60", fase: "0" }) },
    I: { nome: "Fonte de corrente", tecla: "I", grandeza: "Corrente", valor: "I", inicial: () => de(1) },
    lampada: { nome: "Lâmpada", tecla: "K", grandeza: "Resistência", valor: "R", inicial: () => de(100) },
    chave: { nome: "Chave", tecla: "S", inicial: () => ({ fechada: false }) },
    amperimetro: { nome: "Amperímetro", tecla: "A", inicial: () => ({}) },
    voltimetro: { nome: "Voltímetro", tecla: "T", inicial: () => ({}) },
    semFim: { nome: "Sem fim (∞)", tecla: "N", inicial: () => ({}) }
  };
  const LETRAS = { R: 100, C: 1e-5, L: 0.01 };
  const vazio = () => ({ pecas: [], A: null, B: null, letras: { ...LETRAS } });
  const indice = n => [...String(n)].map(algarismo => "₀₁₂₃₄₅₆₇₈₉"[algarismo]).join("");
  const nomeDe = peca => (peca.tipo === "semFim" ? "∞" : `${TIPOS[peca.tipo].tecla}${indice(peca.numero)}`);
  const tituloDe = peca => (peca.tipo === "semFim" || peca.tipo === "fio" ? TIPOS[peca.tipo].nome : `${TIPOS[peca.tipo].nome} ${nomeDe(peca)}`);
  const comprimento = ({ x1, y1, x2, y2 }) => Math.hypot(x2 - x1, y2 - y1);
  const minimo = tipo => (tipo === "fio" ? 1 : 2);
  const cabe = peca => comprimento(peca) >= minimo(peca.tipo) - 1e-9;

  // Dá identidade e número a cada peça de um desenho pronto.
  function numerar(pecas) {
    const contagem = {};
    return pecas.map((peca, n) => ({ s: 0.5, ...peca, id: `p${n + 1}`, numero: peca.numero || (contagem[peca.tipo] = (contagem[peca.tipo] || 0) + 1) }));
  }
  function nova(desenho, tipo, x1, y1, x2, y2) {
    const maior = Math.max(0, ...desenho.pecas.map(peca => Number(peca.id.slice(1)) || 0));
    const numero = 1 + Math.max(0, ...desenho.pecas.filter(peca => peca.tipo === tipo).map(peca => peca.numero));
    const peca = { id: `p${maior + 1}`, tipo, x1, y1, x2, y2, s: 0.5, numero, ...TIPOS[tipo].inicial() };
    // Segue o jeito do resto do circuito: letra com letra, número com número.
    const carga = Eletrica.CARGA[tipo];
    const parecida = carga && desenho.pecas.filter(outra => Eletrica.CARGA[outra.tipo] === carga).at(-1);
    if (parecida && Boolean(parecida.valor.letra) !== Boolean(peca.valor.letra)) {
      peca.valor = parecida.valor.letra ? Valores.novo(1, carga) : Valores.novo({ R: "100", C: "0.00001", L: "0.01" }[carga]);
    }
    return peca;
  }

  // A mesma peça, no mesmo lugar, com outro tipo. O valor fica quando a grandeza é a mesma (resistor e lâmpada, bateria e fonte alternada).
  function trocarTipo(desenho, peca, tipo) {
    const resto = { ...desenho, pecas: desenho.pecas.filter(outra => outra.id !== peca.id) };
    const usados = new Set(resto.pecas.filter(outra => outra.tipo === tipo).map(({ numero }) => numero));
    let numero = 1;
    while (usados.has(numero)) numero++;
    const troca = { ...nova(resto, tipo, peca.x1, peca.y1, peca.x2, peca.y2), id: peca.id, s: peca.s, numero };
    if (TIPOS[tipo].valor && TIPOS[tipo].valor === TIPOS[peca.tipo].valor) troca.valor = peca.valor;
    return troca;
  }
  const comArtigo = tipo => `${Ligacoes.femininos.has(tipo) ? "uma" : "um"} ${Ligacoes.NOMES[tipo]}`;

  const pontas = peca => [[peca.x1, peca.y1], [peca.x2, peca.y2]];
  const naPonta = (peca, x, y) => (peca.x1 === x && peca.y1 === y ? 1 : peca.x2 === x && peca.y2 === y ? 2 : 0);
  // Alguma outra peça encosta nesta?
  function solta(desenho, peca) {
    return !desenho.pecas.some(outra => outra !== peca && (pontas(outra).some(([x, y]) => naPonta(peca, x, y) || Ligacoes.noMeio(peca, x, y)) || pontas(peca).some(([x, y]) => Ligacoes.noMeio(outra, x, y))));
  }
  // Ligada: troca os polos. Solta: gira 90° em volta da primeira ponta.
  function girar(desenho, peca) {
    if (!solta(desenho, peca)) return { ...peca, x1: peca.x2, y1: peca.y2, x2: peca.x1, y2: peca.y1, s: 1 - peca.s };
    return { ...peca, x2: peca.x1 - (peca.y2 - peca.y1), y2: peca.y1 + (peca.x2 - peca.x1) };
  }
  const mover = (peca, dx, dy) => ({ ...peca, x1: peca.x1 + dx, y1: peca.y1 + dy, x2: peca.x2 + dx, y2: peca.y2 + dy });
  const mesmoLugar = (p, q) => (p.x1 === q.x1 && p.y1 === q.y1 && p.x2 === q.x2 && p.y2 === q.y2) || (p.x1 === q.x2 && p.y1 === q.y2 && p.x2 === q.x1 && p.y2 === q.y1);
  // Uma cópia no primeiro lugar livre ali perto.
  function copiar(desenho, peca) {
    const { id, numero } = nova(desenho, peca.tipo, 0, 0, 3, 0);
    for (let passo = 1; passo < 40; passo++) {
      const copia = { ...mover(peca, passo, passo), id, numero };
      const livre = desenho.pecas.every(outra => !mesmoLugar(outra, copia) && !pontas(copia).some(([x, y]) => outra.tipo !== "fio" && Ligacoes.noMeio(outra, x, y)) && !pontas(outra).some(([x, y]) => Ligacoes.noMeio(copia, x, y)));
      if (livre) return copia;
    }
    return { ...mover(peca, 1, 1), id, numero };
  }
  // Leva tudo o que está em (x, y) para (nx, ny), com os terminais. Devolve null se alguma peça ficar curta demais.
  function moverNo(desenho, x, y, nx, ny) {
    const pecas = desenho.pecas.map(peca => {
      const ponta = naPonta(peca, x, y);
      if (!ponta) return peca;
      return ponta === 1 ? { ...peca, x1: nx, y1: ny } : { ...peca, x2: nx, y2: ny };
    });
    if (!pecas.every(cabe)) return null;
    const leva = terminal => (terminal && terminal.x === x && terminal.y === y ? { x: nx, y: ny } : terminal);
    return { ...desenho, pecas, A: leva(desenho.A), B: leva(desenho.B) };
  }

  // Limites do desenho na grade, ou null se vazio.
  function limites(desenho) {
    const pontos = [...desenho.pecas.flatMap(pontas), ...[desenho.A, desenho.B].filter(Boolean).map(({ x, y }) => [x, y])];
    if (!pontos.length) return null;
    const [xs, ys] = [pontos.map(p => p[0]), pontos.map(p => p[1])];
    return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
  }

  // ---- Um desenho que veio de fora: só passa o que a página entende. Devolve { desenho } ou { erro }.
  function conferir(dado) {
    const falha = motivo => ({ erro: `Este arquivo não é um circuito desta página: ${motivo}.` });
    if (!dado || typeof dado !== "object" || !Array.isArray(dado.pecas)) return falha("falta a lista de peças");
    if (dado.pecas.length > Ligacoes.PECAS) return falha(`passa de ${Ligacoes.PECAS} peças`);
    const inteiro = valor => Number.isInteger(valor) && Math.abs(valor) <= 2000;
    const pecas = [];
    for (const [n, peca] of dado.pecas.entries()) {
      const qual = `a peça ${n + 1}`;
      if (!peca || !Object.hasOwn(TIPOS, peca.tipo)) return falha(`${qual} tem um tipo desconhecido`);
      if (![peca.x1, peca.y1, peca.x2, peca.y2].every(inteiro)) return falha(`${qual} está fora da grade`);
      const limpa = { tipo: peca.tipo, x1: peca.x1, y1: peca.y1, x2: peca.x2, y2: peca.y2, s: typeof peca.s === "number" && peca.s > 0 && peca.s < 1 ? peca.s : 0.5 };
      if (!cabe(limpa)) return falha(`${qual} é curta demais`);
      if (Number.isInteger(peca.numero) && peca.numero > 0 && peca.numero < 1000) limpa.numero = peca.numero;
      const { valor: tipoDoValor } = TIPOS[peca.tipo];
      if (tipoDoValor) {
        const lido = lerGuardado(peca.valor, tipoDoValor);
        if (!lido) return falha(`${qual} tem um valor que não dá para ler`);
        limpa.valor = lido;
      }
      const numero = (chave, menor, maior) => {
        if (peca[chave] === undefined) return true;
        const texto = String(peca[chave]);
        const lido = Number(texto);
        if (texto.length > 40 || texto.trim() === "" || !(lido >= menor && lido <= maior)) return false;
        limpa[chave] = texto;
        return true;
      };
      const certos = {
        V: () => numero("interna", 0, 1e9),
        CA: () => numero("frequencia", 1e-3, 1e9) && numero("fase", -360, 360) && limpa.frequencia !== undefined,
        C: () => numero("inicial", -1e6, 1e6),
        L: () => numero("inicial", -1e6, 1e6),
        chave: () => { limpa.fechada = peca.fechada === true; return true; }
      }[peca.tipo];
      if (certos && !certos()) return falha(`${qual} tem uma propriedade fora da faixa`);
      pecas.push(limpa);
    }
    const terminal = ponto => (ponto && inteiro(ponto.x) && inteiro(ponto.y) ? { x: ponto.x, y: ponto.y } : null);
    const letras = { ...LETRAS };
    for (const chave of Object.keys(LETRAS)) {
      const valor = Number(dado.letras?.[chave]);
      const [menor, maior] = Valores.FAIXA[chave];
      if (valor >= menor && valor <= maior) letras[chave] = valor;
    }
    return { desenho: { pecas: numerar(pecas), A: terminal(dado.A), B: terminal(dado.B), letras } };
  }
  function lerGuardado(valor, tipo) {
    if (!valor || typeof valor.n !== "string" || valor.n.length > 80 || !/^\d+(\.\d+)?(e[+-]?\d{1,2})?(\/[1-9]\d*)?$/.test(valor.n)) return null;
    const numero = Valores.fracao(valor).numero;
    if (valor.letra === tipo && "RCL".includes(tipo)) return numero >= 1e-6 && numero <= 1e6 ? { n: valor.n, letra: tipo } : null;
    if (valor.letra !== null && valor.letra !== undefined) return null;
    const [menor, maior] = Valores.FAIXA[tipo];
    return numero >= menor * (1 - 1e-9) && numero <= maior * (1 + 1e-9) ? { n: valor.n, letra: null } : null;
  }

  return { TIPOS, vazio, indice, nomeDe, tituloDe, comprimento, minimo, cabe, numerar, nova, trocarTipo, comArtigo, pontas, naPonta, solta, girar, mover, copiar, moverNo, limites, conferir };
})();
