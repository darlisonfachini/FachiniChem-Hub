// Descobre quais H são equivalentes, sem olhar para a tela nem para a OpenChemLib.
//
// Uma "troca" é um remapeamento dos átomos que mantém todas as ligações e a
// estereoquímica. Se existe uma troca que leva um H a outro, eles são equivalentes.
const Simetria = (() => {
  const menos = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const escalar = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const vetorial = (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
  const norma = (a) => Math.sqrt(escalar(a, a));

  function listarVizinhos({ atomos, ligacoes }) {
    const vizinhos = atomos.map(() => []);
    for (const [a, b] of ligacoes) {
      vizinhos[a].push(b);
      vizinhos[b].push(a);
    }
    return vizinhos;
  }

  // Lado em que o terceiro vizinho fica, vistos do átomo central: +1 ou -1.
  function sinalDoCentro(xyz, centro, [a, b, c]) {
    const [u, v, w] = [a, b, c].map((i) => menos(xyz[i], xyz[centro]));
    return Math.sign(escalar(u, vetorial(v, w)));
  }

  // +1 se p e q estão do mesmo lado da ligação dupla a=b (cis), -1 se trans.
  function sinalDaDupla(xyz, [p, a, b, q]) {
    const eixo = menos(xyz[b], xyz[a]);
    return Math.sign(
      escalar(vetorial(menos(xyz[p], xyz[a]), eixo), vetorial(menos(xyz[q], xyz[b]), eixo))
    );
  }

  // Tudo o que define a estereoquímica: centros tetraédricos (e S ou P piramidais) e duplas.
  function listarEstereo(mol, vizinhos) {
    const centros = [];
    vizinhos.forEach((v, i) => {
      if (v.length === 4 || (v.length === 3 && ["S", "P"].includes(mol.atomos[i]))) {
        centros.push({ atomos: [i, ...v.slice(0, 3)], proprio: true });
      }
    });
    // Em duplas acumuladas (N=C=N) os átomos ficam em linha e não há cis nem trans.
    const nDuplas = (i) => mol.ligacoes.filter(([a, b, ordem]) => ordem === 2 && (a === i || b === i)).length;
    const duplas = mol.ligacoes
      .filter(([a, b, ordem]) => ordem === 2 && [a, b].every((i) => ["C", "N"].includes(mol.atomos[i])))
      .filter(([a, b]) => nDuplas(a) === 1 && nDuplas(b) === 1)
      .flatMap(([a, b]) => {
        const p = vizinhos[a].find((v) => v !== b);
        const q = vizinhos[b].find((v) => v !== a);
        return p === undefined || q === undefined ? [] : [{ atomos: [p, a, b, q], proprio: false }];
      });
    return [...centros, ...duplas];
  }

  const sinal = ({ proprio }, xyz, atomos) =>
    proprio ? sinalDoCentro(xyz, atomos[0], atomos.slice(1)) : sinalDaDupla(xyz, atomos);

  // Ordem de visita a partir de `inicio`: esqueleto primeiro, H por último.
  // Os H acompanham o fim da fila porque o lugar deles já fica decidido pelo esqueleto.
  function ordemDeVisita(mol, vizinhos, inicio) {
    const ordem = [];
    const visitados = new Set([inicio]);
    const fila = [{ atomo: inicio, pai: -1 }];
    while (fila.length) {
      const atual = fila.shift();
      ordem.push(atual);
      for (const v of vizinhos[atual.atomo]) {
        if (visitados.has(v)) continue;
        visitados.add(v);
        fila.push({ atomo: v, pai: atual.atomo });
      }
    }
    const tardio = ({ atomo }, i) => i > 0 && mol.atomos[atomo] === "H";
    return [...ordem.filter((o, i) => !tardio(o, i)), ...ordem.filter(tardio)];
  }

  // Procura uma troca que leve `fixos` ([[de, para], ...]) e a estereoquímica de xyzA à de
  // xyzB. Com `espelho`, procura a que inverte todos os centros. Devolve null se não houver.
  function acharTroca(mol, xyzA, xyzB, fixos, espelho = false) {
    const vizinhos = listarVizinhos(mol);
    const ordem = ordemDeVisita(mol, vizinhos, fixos.length ? fixos[0][0] : 0);
    const obrigatorio = new Map(fixos);
    const posicao = [];
    ordem.forEach(({ atomo }, i) => (posicao[atomo] = i));
    // Cada regra de estereoquímica é conferida assim que o seu último átomo é mapeado.
    const regras = ordem.map(() => []);
    for (const regra of listarEstereo(mol, vizinhos)) {
      const esperado = sinal(regra, xyzA, regra.atomos) * (espelho && regra.proprio ? -1 : 1);
      regras[Math.max(...regra.atomos.map((a) => posicao[a]))].push({ ...regra, esperado });
    }
    const troca = Array(mol.atomos.length).fill(-1);
    const usados = new Set();

    function serve(i, para) {
      const { atomo } = ordem[i];
      if (usados.has(para) || (obrigatorio.has(atomo) && obrigatorio.get(atomo) !== para)) return false;
      if (mol.atomos[atomo] !== mol.atomos[para]) return false;
      if (vizinhos[atomo].length !== vizinhos[para].length) return false;
      return vizinhos[atomo].every((v) => troca[v] < 0 || vizinhos[para].includes(troca[v]));
    }

    function tentar(i) {
      if (i === ordem.length) return true;
      const { atomo, pai } = ordem[i];
      const candidatos = pai < 0 ? mol.atomos.map((_, k) => k) : [atomo, ...vizinhos[troca[pai]]];
      for (const para of new Set(candidatos)) {
        if (!serve(i, para)) continue;
        troca[atomo] = para;
        usados.add(para);
        const certo = regras[i].every((r) => sinal(r, xyzB, r.atomos.map((a) => troca[a])) === r.esperado);
        if (certo && tentar(i + 1)) return true;
        troca[atomo] = -1;
        usados.delete(para);
      }
      return false;
    }
    return tentar(0) ? troca : null;
  }

  // Renumera uma geometria para que cada H tenha o mesmo papel que na de referência.
  // Sem isto, o "H 12" poderia ser cis num confôrmero e trans em outro.
  // Devolve null se a estereoquímica não for a mesma.
  function uniformizar(mol, xyzReferencia, xyz) {
    const troca = acharTroca(mol, xyzReferencia, xyz, []);
    return troca && troca.map((i) => xyz[i]);
  }

  // Verdadeiro se a molécula é igual à sua imagem no espelho (não é quiral).
  function igualAoEspelho(mol, xyz) {
    return acharTroca(mol, xyz, xyz, [], true) !== null;
  }

  // Junta os itens em grupos de equivalentes, comparando com o primeiro de cada grupo.
  function agrupar(itens, equivalentes) {
    const grupos = [];
    for (const item of itens) {
      const grupo = grupos.find(([primeiro]) => equivalentes(primeiro, item));
      if (grupo) grupo.push(item);
      else grupos.push([item]);
    }
    return grupos;
  }

  // Grupos de H equivalentes, só dos H que podem entrar num par.
  // - grupos: H equivalentes por rotação ou por espelho.
  // - orbitas: pares vicinais dentro de um mesmo grupo, reunidos pelos que são iguais.
  // - gruposDistintos: grupos vizinhos em que nem todos os pares são iguais. Os H são
  //   quimicamente equivalentes, mas não magneticamente (X-CH2-CH2-Y).
  function analisar(mol) {
    const { xyz } = mol.conformeros[0];
    const hs = mol.atomos.map((_, i) => i).filter((i) => Calculo.recusaDoH(mol, i) === null);
    const existe = (fixos, espelhos) => espelhos.some((e) => acharTroca(mol, xyz, xyz, fixos, e));
    const todos = agrupar(hs, (a, b) => existe([[a, b]], [false, true]));
    const grupoDe = new Map(todos.flatMap((g, i) => g.map((h) => [h, i])));

    const pares = hs.flatMap((a) =>
      hs.filter((b) => a < b && Calculo.classificarPar(mol, a, b) === "ok").map((b) => [a, b])
    );
    const iguais = (espelhos) => ([a, b], [c, d]) =>
      existe([[a, c], [b, d]], espelhos) || existe([[a, d], [b, c]], espelhos);
    const mesmoGrupo = ([a, b]) => grupoDe.get(a) === grupoDe.get(b);

    const porGrupos = new Map();
    for (const par of pares.filter((p) => !mesmoGrupo(p))) {
      const chave = par.map((h) => grupoDe.get(h)).sort((a, b) => a - b).join();
      porGrupos.set(chave, [...(porGrupos.get(chave) ?? []), par]);
    }
    const distintos = [...porGrupos].filter(([, lista]) => agrupar(lista, iguais([false, true])).length > 1);
    return {
      grupos: todos.filter((g) => g.length > 1),
      orbitas: agrupar(pares.filter(mesmoGrupo), iguais([false])),
      gruposDistintos: distintos.map(([, lista]) => lista[0]),
    };
  }

  // Quantas rotações do conjunto rígido levam a forma a ela mesma (1 se não há simetria).
  // Cada rotação fica definida pelo destino de dois átomos, a e b.
  function numeroDeSimetria(atomos, xyz) {
    const TOLERANCIA = 0.1; // angstrom
    const centro = [0, 1, 2].map((k) => xyz.reduce((s, p) => s + p[k], 0) / xyz.length);
    const p = xyz.map((v) => menos(v, centro));
    const raio = p.map(norma);
    const perto = (x, y) => Math.abs(x - y) < TOLERANCIA;
    const parecidos = (i) => p.map((_, k) => k).filter((k) => atomos[k] === atomos[i] && perto(raio[k], raio[i]));

    // a e b: fora do centro, não alinhados com ele e com poucos átomos parecidos.
    const ordem = p.map((_, i) => i).filter((i) => raio[i] > 0.5)
      .sort((i, j) => parecidos(i).length - parecidos(j).length);
    const a = ordem[0];
    const b = ordem.find((i) => norma(vetorial(p[a], p[i])) > 0.3 * raio[a] * raio[i]);
    if (b === undefined) return 1;

    const eixos = (u, v) => {
      const e1 = u.map((x) => x / norma(u));
      const n = vetorial(u, v);
      const e3 = n.map((x) => x / norma(n));
      return [e1, vetorial(e3, e1), e3];
    };
    const locais = (base, v) => base.map((e) => escalar(e, v));
    const original = p.map((v) => locais(eixos(p[a], p[b]), v));
    let total = 0;
    for (const a2 of parecidos(a)) {
      for (const b2 of parecidos(b)) {
        if (a2 === b2 || !perto(norma(menos(p[a2], p[b2])), norma(menos(p[a], p[b])))) continue;
        const base = eixos(p[a2], p[b2]);
        const girado = p.map((v) => locais(base, v));
        const coincide = original.every((v, i) =>
          girado.some((w, k) => atomos[k] === atomos[i] && norma(menos(v, w)) < TOLERANCIA)
        );
        if (coincide) total += 1;
      }
    }
    return total;
  }

  return { uniformizar, igualAoEspelho, analisar, numeroDeSimetria };
})();
