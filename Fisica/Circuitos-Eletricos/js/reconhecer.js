// O que a página reconhece em uma rede de um tipo só, entre A e B: sobra, série e paralelo, simetria, equilíbrio.
// Trabalha com a impedância z de cada elemento, em fração: R ou L; nos capacitores, 1/C.
const Reconhecer = (() => {
  const { Fracao } = Nucleo;
  const UM = Fracao.de(1);
  const zDe = e => (e.tipo === "C" ? UM.sobre(e.valor) : e.valor);

  // Elementos que ficam em algum caminho de a até b: o bloco da aresta (a, b) no grafo. Os outros não têm corrente.
  function uteis(rede, a, b) {
    const arestas = [...rede.elementos.filter(e => e.a !== e.b), { id: "\u0000", a, b }];
    const vizinhos = Array.from({ length: rede.nos }, () => []);
    arestas.forEach((e, n) => {
      vizinhos[e.a].push([e.b, n]);
      vizinhos[e.b].push([e.a, n]);
    });
    const ordem = Array(rede.nos).fill(-1);
    const baixo = Array(rede.nos).fill(-1);
    const pilha = [];
    let contador = 0;
    let bloco = null;
    const visita = (u, veio) => {
      ordem[u] = baixo[u] = contador++;
      for (const [v, n] of vizinhos[u]) {
        if (n === veio) continue;
        if (ordem[v] >= 0) {
          if (ordem[v] < ordem[u]) {
            pilha.push(n);
            baixo[u] = Math.min(baixo[u], ordem[v]);
          }
          continue;
        }
        pilha.push(n);
        visita(v, n);
        baixo[u] = Math.min(baixo[u], baixo[v]);
        if (baixo[v] >= ordem[u]) {
          const parte = pilha.splice(pilha.lastIndexOf(n));
          if (parte.includes(arestas.length - 1)) bloco = parte;
        }
      }
    };
    visita(a, -1);
    return new Set((bloco || []).filter(n => n < arestas.length - 1).map(n => arestas[n].id));
  }
  const semSobra = (rede, a, b) => {
    const servem = uteis(rede, a, b);
    return { nos: rede.nos, elementos: rede.elementos.filter(e => servem.has(e.id)) };
  };

  // Um passo de paralelo ou de série, ou null.
  function paralelo(elementos) {
    const grupos = new Map();
    for (const e of elementos) {
      const par = e.a < e.b ? `${e.a} ${e.b}` : `${e.b} ${e.a}`;
      if (!grupos.has(par)) grupos.set(par, []);
      grupos.get(par).push(e);
    }
    return [...grupos.values()].find(grupo => grupo.length > 1) || null;
  }
  function serie(elementos, a, b) {
    const nos = new Map();
    for (const e of elementos) {
      for (const no of [e.a, e.b]) {
        if (!nos.has(no)) nos.set(no, []);
        nos.get(no).push(e);
      }
    }
    for (const [no, lista] of nos) if (no !== a && no !== b && lista.length === 2 && lista[0] !== lista[1]) return { no, lista };
    return null;
  }

  // Só com série e paralelo sobra um componente?
  function serieParalelo(rede, a, b) {
    let elementos = rede.elementos.map(({ id, a: de, b: para }) => ({ id, a: de, b: para }));
    let novo = 0;
    for (;;) {
      const grupo = paralelo(elementos);
      if (grupo) {
        elementos = [...elementos.filter(e => !grupo.includes(e)), { ...grupo[0], id: `j${novo++}` }];
        continue;
      }
      const passo = serie(elementos, a, b);
      if (!passo) break;
      const pontas = passo.lista.map(e => (e.a === passo.no ? e.b : e.a));
      elementos = elementos.filter(e => !passo.lista.includes(e));
      if (pontas[0] !== pontas[1]) elementos.push({ id: `j${novo++}`, a: pontas[0], b: pontas[1] });
    }
    return elementos.length === 1;
  }

  // Componentes com as duas pontas no mesmo potencial por equilíbrio, e não por simetria.
  function equilibrios(rede, a, b, simetria) {
    const v = Nucleo.potenciais(rede, a, b);
    if (!v) return [];
    const grupoDe = no => simetria.grupos.findIndex(grupo => grupo.includes(no));
    return rede.elementos.filter(e => {
      if (e.a === e.b || !v.has(e.a) || !v.get(e.a).igual(v.get(e.b))) return false;
      if (grupoDe(e.a) >= 0 && grupoDe(e.a) === grupoDe(e.b)) return false;
      return !(simetria.meio.includes(e.a) && simetria.meio.includes(e.b));
    });
  }
  // Uma ponte de cinco: a proporção R₁/R₂ = R₃/R₄. meio: o elemento sem corrente.
  function proporcao(rede, a, b, meio) {
    if (rede.elementos.length !== 5) return null;
    const entre = (u, v) => rede.elementos.find(e => (e.a === u && e.b === v) || (e.a === v && e.b === u));
    const quatro = [entre(a, meio.a), entre(meio.a, b), entre(a, meio.b), entre(meio.b, b)];
    return quatro.every(Boolean) ? quatro : null;
  }

  // Nós juntados: devolve a rede com os representantes, sem mexer na original.
  function juntarNos(rede, grupos) {
    const destino = no => {
      const grupo = grupos.find(lista => lista.includes(no));
      return grupo ? grupo[0] : no;
    };
    return { nos: rede.nos, elementos: rede.elementos.map(e => ({ ...e, a: destino(e.a), b: destino(e.b) })) };
  }

  return { zDe, uteis, semSobra, paralelo, serie, serieParalelo, equilibrios, proporcao, juntarNos };
})();
