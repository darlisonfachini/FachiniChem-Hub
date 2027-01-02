// Desenha os estados do filme da redução: no palco, com movimento, e nas miniaturas da conta.
const FilmeTela = (() => {
  const D = Desenho;
  const { suave } = Ciclo;
  const UM = Nucleo.Fracao.de(1);
  const entre = (a, b, parte) => a + (b - a) * parte;
  const valorDe = (e, info) => (info.tipo === "C" ? UM.sobre(e.z) : e.z);
  const escrito = (e, info) => Valores.rotulo(valorDe(e, info), info.tipo, info.letra);

  // Quanto cada componente sai da reta, em quadrados: os que ligam os mesmos pontos se abrem em leque.
  function desvios({ elementos, lugar }) {
    const saida = new Map();
    const grupos = new Map();
    const chave = no => lugar.get(no).map(valor => valor.toFixed(3)).join(",");
    for (const e of elementos) {
      const par = [chave(e.a), chave(e.b)].sort().join(" ");
      grupos.set(par, [...(grupos.get(par) || []), e]);
    }
    const nos = [...new Set(elementos.flatMap(e => [e.a, e.b]))];
    for (const lista of grupos.values()) {
      const [p, q] = [lugar.get(lista[0].a), lugar.get(lista[0].b)];
      const laco = Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.01;
      const passaPorNo = !laco && nos.some(no => {
        const { t, d } = Circuito.aoSegmento(...lugar.get(no), p, q);
        return d < 0.4 && t > 0.02 && t < 0.98;
      });
      lista.forEach((e, k) => {
        const lado = chave(e.a) <= chave(e.b) ? 1 : -1;
        const sai = laco ? 1.5 + 1.3 * k : (k - (lista.length - 1) / 2) * 1.5 + (passaPorNo ? (lista.length % 2 ? 1.5 : 0) : 0);
        saida.set(e.id, laco ? sai : sai * lado);
      });
    }
    return saida;
  }

  // op: { cor(id), apagada(id), posicao(nó), desvio(id), u(id), semRotulo }
  function estado(g, vista, { elementos, lugar }, info, op = {}) {
    const abertos = op.desvio ? null : desvios({ elementos, lugar });
    const posicao = op.posicao || (no => lugar.get(no));
    const feitos = [];
    for (const e of elementos) {
      const [p, q] = [vista.paraTela(...posicao(e.a)), vista.paraTela(...posicao(e.b))];
      const desvio = (op.desvio ? op.desvio(e.id) : abertos.get(e.id)) * vista.px;
      g.globalAlpha = op.apagada?.(e.id) ?? 1;
      const cor = op.cor?.(e.id) || D.BRANCO;
      const m = D.componente(g, info.tipo, p, q, vista.escala, { cor, desvio: Math.abs(desvio) > 1 ? desvio : 0, u: op.u?.(e.id), largura: cor === D.LARANJA ? 2.8 : 2.2 });
      feitos.push([e, m, cor, g.globalAlpha]);
    }
    g.globalAlpha = 1;
    for (const no of new Set(elementos.flatMap(e => [e.a, e.b]))) {
      if (no === info.a || no === info.b) continue;
      D.disco(g, ...vista.paraTela(...posicao(no)), Math.max(2.5, 4.5 * vista.escala), D.BRANCO);
    }
    for (const [no, nome] of [[info.a, "A"], [info.b, "B"]]) D.terminal(g, ...vista.paraTela(...lugar.get(no)), nome, vista.escala);
    for (const [e, m, cor, alfa] of feitos) {
      g.globalAlpha = alfa;
      D.rotulo(g, m, vista.escala, [escrito(e, info)], { cor: cor === D.BRANCO ? D.SUAVE : cor, tamanho: op.tamanho || 13 * Math.max(0.85, Math.min(1.2, vista.escala)) });
    }
    g.globalAlpha = 1;
  }

  // Um quadro do filme com o movimento em "parte" (0 a 1).
  function quadro(g, vista, atual, parte, info) {
    const { antes, depois, usados, novos, regra } = atual;
    const usado = id => usados.includes(id);
    if (regra === "inicio") return estado(g, vista, depois, info);
    if (atual.destinos) {
      const t = suave(parte);
      const destino = no => depois.lugar.get(atual.destinos.get(no) ?? no);
      const [de, ate] = [desvios(antes), desvios(depois)];
      const mortos = new Set(atual.mortos);
      const u = new Map(antes.elementos.map(e => {
        const [p, q] = [antes.lugar.get(e.a), antes.lugar.get(e.b)];
        const d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
        return [e.id, [(q[0] - p[0]) / d, (q[1] - p[1]) / d]];
      }));
      return estado(g, vista, antes, info, {
        posicao: no => antes.lugar.get(no).map((valor, k) => entre(valor, destino(no)[k], t)),
        desvio: id => entre(de.get(id), ate.get(id), t),
        u: id => u.get(id),
        apagada: id => (mortos.has(id) ? 1 - 0.72 * t : 1),
        cor: id => (usado(id) && !mortos.has(id) && parte < 1 ? D.LARANJA : D.BRANCO)
      });
    }
    // Primeiro os antigos se aproximam; depois dão lugar ao novo.
    const t = suave(parte / 0.65);
    const troca = suave((parte - 0.6) / 0.4);
    if (troca < 1) {
      const de = desvios(antes);
      const meio = regra === "serie" ? noDoMeio(atual) : null;
      const alvo = meio === null ? null : pontoDoMeio(atual, meio);
      estado(g, vista, antes, info, {
        posicao: no => (no === meio ? antes.lugar.get(no).map((valor, k) => entre(valor, alvo[k], t)) : antes.lugar.get(no)),
        desvio: id => (usado(id) && regra === "paralelo" ? de.get(id) * (1 - t) : de.get(id)),
        cor: id => (usado(id) ? D.LARANJA : D.BRANCO),
        apagada: id => (usado(id) ? 1 - troca : 1)
      });
    }
    if (troca > 0) {
      const novo = id => novos.includes(id);
      const abertos = desvios(depois);
      if (troca < 1) return estado(g, vista, { ...depois, elementos: depois.elementos.filter(e => novo(e.id)) }, info, { cor: () => D.LARANJA, apagada: () => troca, desvio: id => abertos.get(id) });
      return estado(g, vista, depois, info, { cor: id => (novo(id) ? D.LARANJA : D.BRANCO) });
    }
    return undefined;
  }
  const noDoMeio = ({ partes: [x, y] }) => [x.a, x.b].find(no => no === y.a || no === y.b);
  function pontoDoMeio({ antes, partes }, meio) {
    const [p, q] = partes.map(e => antes.lugar.get(e.a === meio ? e.b : e.a));
    return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  }

  // Miniatura do estado depois do quadro, para a conta.
  function miniatura(atual, info) {
    const tela = document.createElement("canvas");
    const [largura, altura] = [280, 170];
    tela.width = largura * 2;
    tela.height = altura * 2;
    tela.className = "miniatura";
    tela.setAttribute("role", "img");
    tela.setAttribute("aria-label", `Circuito com ${atual.depois.elementos.length === 1 ? "um componente" : `${atual.depois.elementos.length} componentes`}`);
    const g = tela.getContext("2d");
    g.scale(2, 2);
    const vista = Vista.criar();
    Object.assign(vista, { largura, altura });
    const { elementos, lugar } = atual.depois;
    const lugares = [...new Set([info.a, info.b, ...elementos.flatMap(e => [e.a, e.b])])].map(no => lugar.get(no));
    const [xs, ys] = [0, 1].map(k => lugares.map(ponto => ponto[k]));
    const folga = Math.max(0, ...[...desvios(atual.depois).values()].map(Math.abs));
    const caixa = { x0: Math.min(...xs) - folga / 2, x1: Math.max(...xs) + folga / 2, y0: Math.min(...ys) - folga, y1: Math.max(...ys) + folga };
    vista.px = Math.min((largura - 60) / (caixa.x1 - caixa.x0 || 1), (altura - 50) / (caixa.y1 - caixa.y0 || 1), 26);
    vista.ox = largura / 2 - (caixa.x0 + caixa.x1) / 2 * vista.px;
    vista.oy = altura / 2 - (caixa.y0 + caixa.y1) / 2 * vista.px;
    const novo = id => atual.novos.includes(id);
    const mortos = new Set(atual.mortos);
    estado(g, vista, atual.depois, info, { tamanho: 10.5, cor: id => (novo(id) ? D.LARANJA : D.BRANCO), apagada: id => (mortos.has(id) ? 0.3 : 1) });
    return tela;
  }

  // R/3 + R/6 + R/3 = 5/6 R: a soma do primeiro estado em que só resta uma fila de A até B. Null se não houver ou se for capacitor.
  function somaEmFila({ quadros, final }, info) {
    if (info.tipo === "C") return null;
    for (const { depois } of quadros) {
      const resto = [...depois.elementos];
      const fila = [];
      let no = info.a;
      while (resto.length) {
        const ligados = resto.filter(e => e.a === no || e.b === no);
        if (ligados.length !== 1 || (no === info.b && fila.length)) break;
        const [e] = ligados;
        fila.push(e);
        resto.splice(resto.indexOf(e), 1);
        no = e.a === no ? e.b : e.a;
      }
      if (!resto.length && no === info.b && fila.length > 1) return `${fila.map(e => exato(e.z, info)).join(" + ")} = ${exato(final, info)}`;
    }
    return null;
  }
  const exato = (z, info) => {
    const { exato: certo, perto } = Valores.mostrar(z, info.tipo, info.letra);
    return certo || perto;
  };

  return { quadro, miniatura, somaEmFila, valorDe, exato };
})();
