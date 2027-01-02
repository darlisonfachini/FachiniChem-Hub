// O filme da redução: uma lista de quadros, cada um com uma regra aplicada. Não toca na página.
// Um estado: { elementos: [{ id, a, b, z }], lugar: Map nó → [x, y] }. z é R ou L; nos capacitores, 1/C.
const Filme = (() => {
  const { Fracao } = Nucleo;
  const ZERO = Fracao.de(0);
  const UM = Fracao.de(1);
  const inverso = f => UM.sobre(f);
  const soma = lista => lista.reduce((total, f) => total.mais(f), ZERO);
  const ordinal = ["dois", "três", "quatro", "cinco", "seis"];
  const quantos = n => ordinal[n - 2] || String(n);

  // Um ponto livre da grade, o mais perto do pedido.
  function pontoLivre(x, y, ocupados) {
    let melhor = null;
    for (let i = Math.floor(x) - 3; i <= Math.ceil(x) + 3; i++) {
      for (let j = Math.floor(y) - 3; j <= Math.ceil(y) + 3; j++) {
        if (ocupados.some(([a, b]) => Math.hypot(a - i, b - j) < 0.9)) continue;
        const d = Math.hypot(i - x, j - y);
        if (!melhor || d < melhor.d) melhor = { d, ponto: [i, j] };
      }
    }
    return melhor ? melhor.ponto : [x, y];
  }
  const centro = lugares => [0, 1].map(k => lugares.reduce((total, lugar) => total + lugar[k], 0) / lugares.length);

  function montar({ rede, a, b, lugares, simetria, nome = "resistores" }) {
    const valorDe = z => {
      const saida = { nos: rede.nos + 200, elementos: z.map(e => ({ id: e.id, tipo: "R", a: e.a, b: e.b, valor: e.z })) };
      return Nucleo.equivalente(saida, a, b);
    };
    let estado = {
      elementos: rede.elementos.map(e => ({ id: e.id, a: e.a, b: e.b, z: Reconhecer.zDe(e) })),
      lugar: new Map(lugares)
    };
    const alvo = valorDe(estado.elementos);
    const quadros = [{ regra: "inicio", frase: "O circuito, com cada nó em um ponto só. O que os fios ligam é o mesmo nó.", depois: estado, antes: estado, usados: [], novos: [] }];
    let contador = 0;
    let proximoNo = rede.nos;
    const passar = (regra, frase, usados, elementos, novos, extra = {}) => {
      const depois = { elementos, lugar: extra.lugar || estado.lugar };
      quadros.push({ regra, frase, antes: estado, depois, usados, novos, ...extra });
      estado = depois;
    };

    // 1. O que sobra: sem corrente.
    const servem = Reconhecer.uteis(rede, a, b);
    const fora = estado.elementos.filter(e => !servem.has(e.id));
    if (fora.length) {
      passar("sobra", `${fora.length === 1 ? "Este componente não faz" : "Estes componentes não fazem"} parte de nenhum caminho de A até B. Sem corrente, podem sair.`.replace("podem sair", fora.length === 1 ? "pode sair" : "podem sair"),
        fora.map(e => e.id), estado.elementos.filter(e => servem.has(e.id)), []);
    }

    // 2. Nós iguais, se série e paralelo não derem conta sozinhos.
    const limpa = { nos: rede.nos, elementos: rede.elementos.filter(e => servem.has(e.id)) };
    if (!Reconhecer.serieParalelo(limpa, a, b)) {
      const juntar = (grupos, regra, frase) => {
        const { lugar, destinos } = juntarLugares(estado, grupos);
        const trocar = no => destinos.get(no) ?? no;
        const grupo = no => grupos.findIndex(lista => lista.includes(no));
        const mortos = estado.elementos.filter(e => grupo(e.a) >= 0 && grupo(e.a) === grupo(e.b)).map(e => e.id);
        passar(regra, frase, estado.elementos.filter(e => grupo(e.a) >= 0 || grupo(e.b) >= 0).map(e => e.id),
          estado.elementos.map(e => ({ ...e, a: trocar(e.a), b: trocar(e.b) })), [], { lugar, destinos, mortos });
      };
      const grupos = simetria?.grupos.filter(grupo => grupo.every(no => estado.lugar.has(no))) || [];
      if (grupos.length) juntar(grupos, "simetria", "Dobrar: os nós iguais por simetria têm o mesmo potencial e podem se juntar. Nada muda entre A e B.");
      const meio = [...new Set((simetria?.meio || []).filter(no => no !== a && no !== b).map(no => grupos.find(grupo => grupo.includes(no))?.[0] ?? no))];
      if (meio.length > 1) juntar([meio], "simetria", "Estes nós ficam todos na média dos potenciais de A e B. Por isso também podem se juntar.");
      for (let volta = 0; volta < 40; volta++) {
        const v = Nucleo.potenciais({ nos: proximoNo, elementos: estado.elementos.map(e => ({ id: e.id, tipo: "R", a: e.a, b: e.b, valor: e.z })) }, a, b);
        const igual = estado.elementos.find(e => e.a !== e.b && v?.has(e.a) && v.get(e.a).igual(v.get(e.b)));
        if (!igual) break;
        const ordem = [igual.a, igual.b].sort((x, y) => (y === a || y === b) - (x === a || x === b));
        juntar([ordem], "equilibrio", "A ponte está equilibrada: as duas pontas deste componente têm o mesmo potencial. Sem corrente nele, os dois nós se juntam.");
      }
    }

    // 3 a 6, até sobrar um componente.
    for (let volta = 0; volta < 400 && estado.elementos.length > 1; volta++) {
      const { elementos } = estado;
      const lacos = elementos.filter(e => e.a === e.b);
      if (lacos.length) {
        passar("laco", lacos.length === 1 ? "As duas pontas estão no mesmo nó: não passa corrente, e o componente sai." : "Estes têm as duas pontas no mesmo nó: não passa corrente, e eles saem.",
          lacos.map(e => e.id), elementos.filter(e => e.a !== e.b), []);
        continue;
      }
      const grupo = Reconhecer.paralelo(elementos);
      if (grupo) {
        const id = `f${contador++}`;
        const iguais = grupo.every(e => e.z.igual(grupo[0].z));
        passar("paralelo", `Em paralelo: ${quantos(grupo.length)} ${nome} ${iguais ? "iguais " : ""}entre os mesmos dois nós viram um só.`, grupo.map(e => e.id),
          [...elementos.filter(e => !grupo.includes(e)), { id, a: grupo[0].a, b: grupo[0].b, z: inverso(soma(grupo.map(e => inverso(e.z)))) }], [id], { partes: grupo });
        continue;
      }
      const passo = Reconhecer.serie(elementos, a, b);
      if (passo) {
        const id = `f${contador++}`;
        const [p, q] = passo.lista.map(e => (e.a === passo.no ? e.b : e.a));
        passar("serie", `Em série: a mesma corrente passa pelos dois ${nome}, que viram um só.`, passo.lista.map(e => e.id),
          [...elementos.filter(e => !passo.lista.includes(e)), { id, a: p, b: q, z: soma(passo.lista.map(e => e.z)) }], [id], { partes: passo.lista });
        continue;
      }
      const triangulo = melhorTriangulo(elementos, a, b);
      if (triangulo) {
        const no = proximoNo++;
        const { lados, cantos } = triangulo;
        const novos = estrelaDe(lados, cantos, no, () => `f${contador++}`);
        const lugar = new Map(estado.lugar);
        lugar.set(no, pontoLivre(...centro(cantos.map(canto => estado.lugar.get(canto))), ocupadosPor(estado)));
        passar("triangulo", "Não há série nem paralelo. O triângulo vira uma estrela com os mesmos valores entre as pontas.", lados.map(e => e.id),
          [...elementos.filter(e => !lados.includes(e)), ...novos], novos.map(e => e.id), { partes: lados, cantos, lugar });
        continue;
      }
      const malha = estrelaEmMalha(elementos, a, b, () => `f${contador++}`);
      if (!malha) break;
      passar("malha", malha.velhos.length === 3 ? "A estrela vira um triângulo com os mesmos valores entre as pontas." : `A estrela de ${malha.velhos.length} pontas vira uma malha: cada par de pontas ganha um componente.`,
        malha.velhos.map(e => e.id), [...elementos.filter(e => !malha.velhos.includes(e)), ...malha.novos], malha.novos.map(e => e.id), { partes: malha.velhos });
    }

    // Cada quadro tem de valer o mesmo entre A e B. Se não valer, é erro do programa, e o filme não aparece.
    const certo = estado.elementos.length === 1 && quadros.every(quadro => valorDe(quadro.depois.elementos)?.igual(alvo));
    if (!certo) {
      console.error("O filme da redução não conservou o valor entre A e B.");
      return null;
    }
    return { quadros, final: estado.elementos[0].z };
  }

  const ocupadosPor = estado => {
    const usados = new Set(estado.elementos.flatMap(e => [e.a, e.b]));
    return [...estado.lugar].filter(([no]) => usados.has(no)).map(([, lugar]) => lugar);
  };

  // Cada grupo vai para o centro dele. Se cair em cima de outro nó, para o ponto livre mais perto.
  function juntarLugares(estado, grupos) {
    const lugar = new Map(estado.lugar);
    const destinos = new Map();
    const dentro = new Set(grupos.flat());
    const usados = new Set(estado.elementos.flatMap(e => [e.a, e.b]));
    const ocupados = [...lugar].filter(([no]) => usados.has(no) && !dentro.has(no)).map(([, ponto]) => ponto);
    for (const grupo of grupos) {
      const [x, y] = centro(grupo.map(no => estado.lugar.get(no)));
      const livre = ocupados.every(([a, b]) => Math.hypot(a - x, b - y) > 1.4) ? [x, y] : pontoLivre(x, y, ocupados.flatMap(([a, b]) => [[a, b], [a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]]));
      ocupados.push(livre);
      for (const no of grupo) destinos.set(no, grupo[0]);
      lugar.set(grupo[0], livre);
    }
    return { lugar, destinos };
  }

  function estrelaDe(lados, cantos, no, novoId) {
    const total = soma(lados.map(e => e.z));
    return cantos.map(canto => {
      const [x, y] = lados.filter(e => e.a === canto || e.b === canto);
      return { id: novoId(), a: canto, b: no, z: x.z.vezes(y.z).sobre(total) };
    });
  }
  // O triângulo cuja troca deixa menos componentes depois de toda a série e o paralelo possíveis.
  function melhorTriangulo(elementos, a, b) {
    let melhor = null;
    for (let i = 0; i < elementos.length; i++) for (let j = i + 1; j < elementos.length; j++) for (let k = j + 1; k < elementos.length; k++) {
      const lados = [elementos[i], elementos[j], elementos[k]];
      const cantos = [...new Set(lados.flatMap(e => [e.a, e.b]))];
      if (cantos.length !== 3 || cantos.some(canto => lados.filter(e => e.a === canto || e.b === canto).length !== 2)) continue;
      let n = 0;
      const trocados = [...elementos.filter(e => !lados.includes(e)), ...cantos.map(canto => ({ id: `t${n++}`, a: canto, b: -1 }))];
      const resto = quantosSobram(trocados, a, b);
      if (!melhor || resto < melhor.resto) melhor = { lados, cantos, resto };
    }
    return melhor;
  }
  function quantosSobram(lista, a, b) {
    let elementos = lista;
    let n = 0;
    for (;;) {
      elementos = elementos.filter(e => e.a !== e.b);
      const grupo = Reconhecer.paralelo(elementos);
      if (grupo) {
        elementos = [...elementos.filter(e => !grupo.includes(e)), { ...grupo[0], id: `s${n++}` }];
        continue;
      }
      const passo = Reconhecer.serie(elementos, a, b);
      if (!passo) return elementos.length;
      const [p, q] = passo.lista.map(e => (e.a === passo.no ? e.b : e.a));
      elementos = [...elementos.filter(e => !passo.lista.includes(e)), { id: `s${n++}`, a: p, b: q }];
    }
  }
  // Sem triângulo: tira o nó de menos ligações. Rᵢⱼ = Rᵢ·Rⱼ·Σ(1/Rₖ).
  function estrelaEmMalha(elementos, a, b, novoId) {
    const nos = new Map();
    for (const e of elementos) for (const no of [e.a, e.b]) nos.set(no, [...(nos.get(no) || []), e]);
    const [no, velhos] = [...nos].filter(([n]) => n !== a && n !== b).sort((x, y) => x[1].length - y[1].length)[0] || [];
    if (no === undefined) return null;
    const total = soma(velhos.map(e => inverso(e.z)));
    const ponta = e => (e.a === no ? e.b : e.a);
    const novos = [];
    for (let i = 0; i < velhos.length; i++) for (let j = i + 1; j < velhos.length; j++) {
      novos.push({ id: novoId(), a: ponta(velhos[i]), b: ponta(velhos[j]), z: velhos[i].z.vezes(velhos[j].z).vezes(total) });
    }
    return { velhos, novos };
  }

  return { montar, estrelaDe };
})();
