// Contas de circuitos que já foram testadas: frações exatas, resistência equivalente, simetria e redes infinitas.
// Não toca na página. A rede entra como { nos: n, elementos: [{ id, tipo, a, b, valor }] }, com os nós numerados de 0 a n − 1.
// Os fios já devem ter sido juntados: cada nó é um conjunto de pontos do desenho ligados por fio ideal.
// Nas contas exatas, valor é uma Fracao, sempre positiva: resistência, indutância ou capacitância.
const Nucleo = (() => {
  // ---- Frações exatas
  const mdc = (a, b) => {
    a = a < 0n ? -a : a;
    b = b < 0n ? -b : b;
    while (b) [a, b] = [b, a % b];
    return a;
  };
  class Fracao {
    constructor(cima, baixo = 1n) {
      if (baixo === 0n) throw new Error("divisão por zero");
      const d = (mdc(cima, baixo) || 1n) * (baixo < 0n ? -1n : 1n);
      this.cima = cima / d;
      this.baixo = baixo / d;
    }
    // De um número decimal escrito como texto, com ponto e sem perder algarismos: "4.7", "1e-3", "22/7".
    static de(valor) {
      const texto = String(valor).trim();
      const razao = texto.match(/^([^/]+)\/([^/]+)$/);
      if (razao) return Fracao.de(razao[1]).sobre(Fracao.de(razao[2]));
      const partes = texto.match(/^([+-]?)(\d*)(?:\.(\d*))?(?:e([+-]?\d+))?$/i);
      if (!partes || !(partes[2] || partes[3])) throw new Error("não é número: " + texto);
      const casas = (partes[3] || "").length - Number(partes[4] || 0);
      const cima = BigInt((partes[2] || "") + (partes[3] || "")) * (partes[1] === "-" ? -1n : 1n);
      return casas >= 0 ? new Fracao(cima, 10n ** BigInt(casas)) : new Fracao(cima * 10n ** BigInt(-casas));
    }
    mais(o) { return new Fracao(this.cima * o.baixo + o.cima * this.baixo, this.baixo * o.baixo); }
    menos(o) { return new Fracao(this.cima * o.baixo - o.cima * this.baixo, this.baixo * o.baixo); }
    vezes(o) { return new Fracao(this.cima * o.cima, this.baixo * o.baixo); }
    sobre(o) { return new Fracao(this.cima * o.baixo, this.baixo * o.cima); }
    igual(o) { return this.cima === o.cima && this.baixo === o.baixo; }
    get zero() { return this.cima === 0n; }
    get numero() {
      // Inteiros enormes estouram Number: corta os dois pelo mesmo tanto.
      const sobra = Math.max(this.cima.toString(2).length, this.baixo.toString(2).length) - 1000;
      return sobra > 0 ? Number(this.cima >> BigInt(sobra)) / Number(this.baixo >> BigInt(sobra)) : Number(this.cima) / Number(this.baixo);
    }
    toString() { return this.baixo === 1n ? String(this.cima) : `${this.cima}/${this.baixo}`; }
  }
  const ZERO = new Fracao(0n);
  const UM = new Fracao(1n);

  // ---- Resistência entre pares de nós
  // Peso de cada elemento na matriz: condutância. Só resistores, só indutores ou só capacitores por vez.
  const condutancia = e => e.tipo === "C" ? e.valor : UM.sobre(e.valor);

  // Potenciais, em frações, com 1 A entrando no nó a e saindo no nó b (V = 0 em b). null se não houver caminho.
  // Em redes de capacitores, o "potencial" é o de 1 C posto entre a e b.
  function potenciais(rede, a, b) {
    const alcance = ligados(rede, [a], new Set());
    if (!alcance.has(b)) return null;
    const ordem = [...alcance].filter(no => no !== b);
    const lugar = new Map(ordem.map((no, i) => [no, i]));
    const linhas = ordem.map(no => [...ordem.map(() => ZERO), no === a ? UM : ZERO]);
    for (const e of rede.elementos) {
      if (!alcance.has(e.a) || e.a === e.b) continue;
      const g = condutancia(e);
      for (const [de, para] of [[e.a, e.b], [e.b, e.a]]) {
        if (!lugar.has(de)) continue;
        const linha = linhas[lugar.get(de)];
        linha[lugar.get(de)] = linha[lugar.get(de)].mais(g);
        if (lugar.has(para)) linha[lugar.get(para)] = linha[lugar.get(para)].menos(g);
      }
    }
    const valores = resolver(linhas);
    const saida = new Map([[b, ZERO]]);
    ordem.forEach((no, i) => saida.set(no, valores[i]));
    return saida;
  }
  function resolver(linhas) {
    const n = linhas.length;
    for (let i = 0; i < n; i++) {
      const p = linhas.findIndex((linha, k) => k >= i && !linha[i].zero);
      if (p < 0) throw new Error("sistema sem solução única");
      [linhas[i], linhas[p]] = [linhas[p], linhas[i]];
      for (let k = 0; k < n; k++) {
        if (k === i || linhas[k][i].zero) continue;
        const f = linhas[k][i].sobre(linhas[i][i]);
        for (let j = i; j <= n; j++) if (!linhas[i][j].zero) linhas[k][j] = linhas[k][j].menos(f.vezes(linhas[i][j]));
      }
    }
    return linhas.map((linha, i) => linha[n].sobre(linha[i]));
  }
  // Resistência (ou indutância) equivalente, em fração. Para capacitores, devolve a capacitância equivalente.
  function equivalente(rede, a, b) {
    const v = potenciais(rede, a, b);
    if (!v || a === b) return null;
    return rede.elementos.some(e => e.tipo === "C") ? UM.sobre(v.get(a)) : v.get(a);
  }

  function vizinhanca(rede) {
    const lista = Array.from({ length: rede.nos }, () => []);
    for (const e of rede.elementos) {
      lista[e.a].push([e.b, e]);
      lista[e.b].push([e.a, e]);
    }
    return lista;
  }
  function ligados(rede, inicio, fora) {
    const lista = vizinhanca(rede);
    const vistos = new Set(inicio.filter(no => !fora.has(no)));
    const fila = [...vistos];
    while (fila.length) {
      for (const [outro] of lista[fila.pop()]) {
        if (vistos.has(outro) || fora.has(outro)) continue;
        vistos.add(outro);
        fila.push(outro);
      }
    }
    return vistos;
  }

  // ---- Simetria
  // Tipo, valor e sentido do que liga u a v, escritos sempre na mesma ordem. Fontes têm sentido: a é o polo positivo.
  function etiquetas(rede, inverte) {
    const tabela = new Map();
    const guarda = (u, v, texto) => {
      const chave = u * rede.nos + v;
      if (!tabela.has(chave)) tabela.set(chave, []);
      tabela.get(chave).push(texto);
    };
    for (const e of rede.elementos) {
      const fonte = e.tipo === "V" || e.tipo === "I";
      const troca = fonte && inverte;
      guarda(e.a, e.b, `${e.tipo}${e.valor}${fonte ? (troca ? "-" : "+") : ""}`);
      guarda(e.b, e.a, `${e.tipo}${e.valor}${fonte ? (troca ? "+" : "-") : ""}`);
    }
    return (u, v) => (tabela.get(u * rede.nos + v) || []).slice().sort().join("|");
  }

  // Procura uma troca de nós que deixa a rede igual. fixos: pares [nó, imagem]. inverte: todas as fontes trocam de polo.
  // Devolve o vetor de imagens, null se não existe ou undefined se passou do limite de tentativas.
  function troca(rede, fixos, inverte = false, limite = 200000) {
    const n = rede.nos;
    const [ida, volta] = [etiquetas(rede, false), etiquetas(rede, inverte)];
    const grau = (etiqueta, u) => Array.from({ length: n }, (_, v) => etiqueta(u, v)).filter(Boolean).sort().join(" ");
    const [marca1, marca2] = [ida, volta].map(f => Array.from({ length: n }, (_, u) => grau(f, u)));
    const imagem = Array(n).fill(-1);
    const usado = Array(n).fill(false);
    const cabe = (u, v) => {
      if (usado[v] || marca1[u] !== marca2[v]) return false;
      for (let w = 0; w < n; w++) if (imagem[w] >= 0 && ida(u, w) !== volta(v, imagem[w])) return false;
      return true;
    };
    for (const [u, v] of fixos) {
      if (imagem[u] === v) continue;
      if (imagem[u] >= 0 || !cabe(u, v)) return null;
      imagem[u] = v;
      usado[v] = true;
    }
    // Segue pelos vizinhos dos já resolvidos, para errar cedo.
    let passos = 0;
    const lista = vizinhanca(rede);
    const proximo = () => {
      let melhor = -1;
      let pontos = -1;
      for (let u = 0; u < n; u++) {
        if (imagem[u] >= 0) continue;
        const p = lista[u].filter(([w]) => imagem[w] >= 0).length;
        if (p > pontos) [melhor, pontos] = [u, p];
      }
      return melhor;
    };
    const tenta = () => {
      const u = proximo();
      if (u < 0) return true;
      for (let v = 0; v < n; v++) {
        if (++passos > limite) return undefined;
        if (!cabe(u, v)) continue;
        imagem[u] = v;
        usado[v] = true;
        const deu = tenta();
        if (deu || deu === undefined) return deu;
        imagem[u] = -1;
        usado[v] = false;
      }
      return false;
    };
    const deu = tenta();
    return deu === undefined ? undefined : deu ? imagem.slice() : null;
  }

  // Grupos de nós que têm o mesmo potencial por simetria.
  // a e b: os terminais, em uma rede passiva; null, em um circuito com as próprias fontes.
  // Devolve { grupos: [[nós]], meio: [nós], espelho: imagens ou null, completo }.
  // meio: nós que ficam no ponto médio entre a e b, porque uma simetria troca a por b e não os move.
  function simetrias(rede, a = null, b = null) {
    const n = rede.nos;
    const pai = Array.from({ length: n }, (_, i) => i);
    const raiz = i => { while (pai[i] !== i) i = pai[i]; return i; };
    let completo = true;
    const presos = a === null ? [] : [[a, a], [b, b]];
    for (let u = 0; u < n; u++) for (let v = u + 1; v < n; v++) {
      if (raiz(u) === raiz(v) || u === a || u === b || v === a || v === b) continue;
      const imagem = troca(rede, [...presos, [u, v]]);
      if (imagem === undefined) completo = false;
      if (imagem) imagem.forEach((destino, de) => { pai[raiz(de)] = raiz(destino); });
    }
    const porRaiz = new Map();
    for (let u = 0; u < n; u++) porRaiz.set(raiz(u), [...(porRaiz.get(raiz(u)) || []), u]);
    const grupos = [...porRaiz.values()].filter(grupo => grupo.length > 1);
    let espelho = null;
    const meio = new Set();
    if (a !== null) {
      // Um nó está no meio se alguma simetria que troca os terminais o leva para ele mesmo ou para o próprio grupo.
      espelho = troca(rede, [[a, b], [b, a]], true) || null;
      if (espelho) for (let u = 0; u < n; u++) if (raiz(espelho[u]) === raiz(u)) meio.add(u);
    }
    return { grupos, meio: [...meio], espelho, completo };
  }

  // ---- Redes infinitas
  // O bloco "continua sem fim" é ligado aos nós p e q. Procura, andando de p e q para trás, células iguais (ou cada uma
  // multiplicada pela mesma razão). Devolve null se não achar pelo menos `minimo` células seguidas.
  // { celulas: [[ids], ...] da última para a primeira, portas: [[p, q], ...], razao, porta: impedâncias da célula }
  function repeticao(rede, a, b, p, q, minimo = 2) {
    // O que liga os dois nós da divisa entre duas células pode ser o fim de uma ou o começo da outra. Vale o corte que dá repetição.
    const cortes = [false, true].map(comeca => procurar(rede, a, b, p, q, minimo, comeca)).filter(Boolean);
    const tamanho = achado => achado.celulas.length * achado.celulas[0].length;
    return cortes.sort((x, y) => tamanho(y) - tamanho(x))[0] || null;
  }
  function procurar(rede, a, b, p, q, minimo, comeca) {
    const n = rede.nos;
    const guardado = new Map();
    // Elementos depois do par (u, v), para o lado do bloco. null se o par não separa os terminais do bloco.
    const depois = (u, v) => {
      const chave = Math.min(u, v) * n + Math.max(u, v);
      if (guardado.has(chave)) return guardado.get(chave);
      const fora = new Set([u, v]);
      const lado = ligados(rede, [p, q], fora);
      const antes = ligados(rede, [a, b], fora);
      const resposta = lado.has(a) || lado.has(b) ? null
        : new Set(rede.elementos.filter(e => comeca ? !antes.has(e.a) && !antes.has(e.b) : lado.has(e.a) || lado.has(e.b)));
      guardado.set(chave, resposta);
      return resposta;
    };
    // Com o corte no começo, nada pode ligar p a q diretamente: esse pedaço ficaria sozinho, depois da última célula.
    if (comeca && depois(p, q)?.size) return null;
    const celula = (perto, longe) => {
      const [x, y] = [depois(...perto), depois(...longe)];
      if (!x || !y || y.size >= x.size) return null;
      for (const e of y) if (!x.has(e)) return null;
      return [...x].filter(e => !y.has(e));
    };
    const pares = [];
    for (let u = 0; u < n; u++) for (let v = 0; v < n; v++) if (u !== v && depois(u, v)?.size) pares.push([u, v]);
    pares.sort((x, y) => depois(...x).size - depois(...y).size);
    let melhor = null;
    for (const s1 of pares) {
      const c1 = celula(s1, [p, q]);
      if (!c1) continue;
      for (const s2 of pares) {
        if (depois(...s2).size !== 2 * c1.length + depois(p, q).size) continue;
        const c2 = celula(s2, s1);
        const razao = c2 && razaoEntre(c1, c2);
        if (!razao || !mesmaCelula(c1, [s1, [p, q]], c2, [s2, s1], razao, n)) continue;
        const achado = { celulas: [c1, c2], portas: [[p, q], s1, s2], razao };
        // Segue para trás enquanto houver mais células.
        for (let mais = true; mais;) {
          mais = false;
          const ultima = achado.portas.at(-1);
          for (const s of pares) {
            const c = celula(s, ultima);
            if (!c || c.length !== c1.length || !mesmaCelula(achado.celulas.at(-1), [ultima, achado.portas.at(-2)], c, [s, ultima], razao, n)) continue;
            achado.celulas.push(c);
            achado.portas.push(s);
            mais = true;
            break;
          }
        }
        if (achado.celulas.length >= minimo && (!melhor || achado.celulas.length * c1.length > melhor.celulas.length * melhor.celulas[0].length)) melhor = achado;
      }
      if (melhor) break; // a menor célula que se repete
    }
    if (!melhor) return null;
    const [[p1, q1], [p0, q0]] = [melhor.portas[1], melhor.portas[0]];
    return { ...melhor, celulas: melhor.celulas.map(c => c.map(e => e.id)), porta: porta({ nos: n, elementos: melhor.celulas[0].length ? rede.elementos.filter(e => melhor.celulas[0].includes(e)) : [] }, p1, q1, p0, q0) };
  }
  // Razão entre as impedâncias de duas células: a de fora dividida pela de dentro. Só para um tipo de componente.
  function razaoEntre(c1, c2) {
    if (c1.length !== c2.length) return null;
    const tipos = new Set([...c1, ...c2].map(e => e.tipo));
    if (tipos.size > 1) return UM;
    const soma = c => c.reduce((s, e) => s.mais(e.valor), ZERO);
    const r = soma(c1).sobre(soma(c2));
    return tipos.has("C") ? UM.sobre(r) : r;
  }
  function mesmaCelula(c1, [perto1, longe1], c2, [perto2, longe2], razao, n) {
    const escala = e => e.tipo === "C" ? { ...e, valor: e.valor.sobre(razao) } : { ...e, valor: e.valor.vezes(razao) };
    // Duas células lado a lado em uma rede só: uma troca que leva uma na outra.
    const juntas = { nos: 2 * n, elementos: [...c1.map(e => ({ ...e })), ...c2.map(escala).map(e => ({ ...e, a: e.a + n, b: e.b + n }))] };
    const usados = new Set([...c1.flatMap(e => [e.a, e.b]), ...c2.flatMap(e => [e.a + n, e.b + n]), ...perto1, ...longe1, ...[...perto2, ...longe2].map(x => x + n)]);
    const lugar = new Map([...usados].map((no, i) => [no, i]));
    const rede = { nos: usados.size, elementos: juntas.elementos.map(e => ({ ...e, a: lugar.get(e.a), b: lugar.get(e.b) })) };
    const fixos = [];
    const liga = (x, y) => fixos.push([lugar.get(x), lugar.get(y + n)], [lugar.get(y + n), lugar.get(x)]);
    [0, 1].forEach(i => { liga(perto1[i], perto2[i]); liga(longe1[i], longe2[i]); });
    return Boolean(troca(rede, fixos));
  }
  // Impedâncias de um trecho com entrada (a, b) e saída (p, q): z11, z22 e z12, em frações. null se a saída aberta não deixa passar nada.
  function porta(rede, a, b, p, q) {
    const semC = { nos: rede.nos, elementos: rede.elementos.map(e => e.tipo === "C" ? { ...e, tipo: "R", valor: UM.sobre(e.valor) } : e) };
    const [entrada, saida] = [potenciais(semC, a, b), potenciais(semC, p, q)];
    if (!entrada || !saida) return null;
    const v = no => entrada.get(no) ?? null;
    if (v(p) === null || v(q) === null) return null;
    return { z11: v(a), z22: saida.get(p), z12: v(p).menos(v(q)) };
  }
  // Resistência da rede infinita vista dos terminais a e b, em exato: (x + y·√d), com x e y frações e d inteiro sem quadrados.
  // Para capacitores, a conta é feita com 1/C, e o resultado já volta como capacitância.
  function infinita(rede, a, b, p, q, achado = repeticao(rede, a, b, p, q)) {
    if (!achado) return null;
    if (!achado.porta) return { diverge: true };
    const k = achado.razao;
    const { z11, z22, z12 } = achado.porta;
    const D = z11.vezes(z22).menos(z12.vezes(z12));
    if (z12.zero) return { diverge: false, isolada: true }; // o que vem depois não chega à entrada
    // X é a entrada da última célula desenhada. O resto da rede vale k·X: k·X² + (z22 − k·z11)·X − D = 0, com X > 0.
    const quatro = Fracao.de(4);
    const meio = k.vezes(z11).menos(z22);
    const delta = meio.vezes(meio).mais(quatro.vezes(k).vezes(D));
    const dois = Fracao.de(2);
    const [fora, dentro] = raiz(delta);
    // Resto = k·X = (meio + √delta)/2
    const resto = { x: meio.sobre(dois), y: fora.sobre(dois), d: dentro };
    if (resto.x.numero + resto.y.numero * Math.sqrt(Number(dentro)) < 1e-300) return { diverge: false, nula: true };
    const [pa, qa] = [p, q];
    const inteira = porta(rede, a, b, pa, qa);
    if (!inteira) return { diverge: true };
    const z = subtrai(inteira.z11, dividir(inteira.z12.vezes(inteira.z12), soma(resto, inteira.z22)));
    const capacitores = rede.elementos.some(e => e.tipo === "C");
    return { valor: capacitores ? dividir(UM, z) : z, resto: capacitores ? dividir(UM, resto) : resto, delta, razao: k };
  }
  const soma = (s, f) => ({ ...s, x: s.x.mais(f) });
  const subtrai = (f, s) => ({ x: f.menos(s.x), y: ZERO.menos(s.y), d: s.d });
  function dividir(f, s) {
    const d = new Fracao(s.d);
    const norma = s.x.vezes(s.x).menos(s.y.vezes(s.y).vezes(d));
    return { x: f.vezes(s.x).sobre(norma), y: ZERO.menos(f.vezes(s.y).sobre(norma)), d: s.d };
  }
  // √(fração) = fora·√dentro, com dentro inteiro. Tira os fatores quadrados até 10⁴; o que sobrar continua certo, só menos bonito.
  function raiz(f) {
    let dentro = f.cima * f.baixo;
    let fora = 1n;
    for (let i = 2n; i <= 10000n && i * i <= dentro; i++) while (dentro % (i * i) === 0n) {
      dentro /= i * i;
      fora *= i;
    }
    const r = raizInteira(dentro);
    if (r * r === dentro) return [new Fracao(fora * r, f.baixo), 1n];
    return [new Fracao(fora, f.baixo), dentro];
  }
  function raizInteira(n) {
    if (n < 2n) return n;
    let x = 1n << BigInt((n.toString(2).length + 1) >> 1);
    for (;;) {
      const y = (x + n / x) >> 1n;
      if (y >= x) return x;
      x = y;
    }
  }
  const numero = s => s.x.numero + s.y.numero * Math.sqrt(Number(s.d));

  // Sem o bloco "continua sem fim": o desenho termina em três células iguais ou mais? Devolve o mesmo que repeticao, ou null.
  // Em redes grandes e sem repetição a procura demora: passado o prazo (em ms), devolve o que achou até ali.
  function sugestao(rede, a, b, prazo = 400) {
    const fim = Date.now() + prazo;
    let melhor = null;
    for (let p = 0; p < rede.nos; p++) for (let q = 0; q < rede.nos; q++) {
      if (Date.now() > fim) return melhor;
      if (p === q || p === a || p === b && q === a) continue;
      const achado = repeticao(rede, a, b, p, q, 3);
      if (achado?.porta && (!melhor || achado.celulas.length > melhor.celulas.length)) melhor = achado;
    }
    return melhor;
  }

  // ---- Malhas infinitas, todas de resistores iguais a 1. m e n: passos em cada direção da rede.
  function malha(tipo, m, n) {
    if (tipo === "hexagonal") return malhaHexagonal(m, n, 0);
    const N = 4000;
    let total = 0;
    for (let i = 0; i < N; i++) {
      const y = Math.PI * (i + 0.5) / N;
      if (tipo === "quadrada") {
        const c = 2 - Math.cos(y);
        const s = Math.sqrt(c * c - 1);
        total += (1 - (c - s) ** Math.abs(m) * Math.cos(n * y)) / s;
      } else {
        const c = 3 - Math.cos(y);
        const e = 2 * Math.cos(y / 2);
        const s = Math.sqrt(c * c - e * e);
        total += (1 - ((c - s) / e) ** Math.abs(m) * Math.cos((m / 2 + n) * y)) / s;
      }
    }
    return total / N;
  }
  // Rede do grafeno: cada célula (m, n) tem dois nós, 0 e 1. O nó 1 de (m, n) liga-se aos nós 0 de (m, n), (m + 1, n) e (m, n + 1).
  // Os nós 0 formam uma malha triangular, com três vezes a resistência dela.
  // Índices na base com 60° entre os lados, que é a mesma de malha("triangular").
  function malhaHexagonal(m, n, no) {
    const mesmo = (i, j) => 3 * malha("triangular", i, j);
    return no === 0 ? mesmo(m, n) : (mesmo(m, n) + mesmo(m + 1, n) + mesmo(m, n + 1)) / 3;
  }

  return { Fracao, potenciais, equivalente, simetrias, troca, repeticao, porta, infinita, sugestao, numero, malha, malhaHexagonal };
})();
