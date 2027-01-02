// Peças que os experimentos dividem: campos com unidade, setas da partícula, regra da mão direita e textos.
const Comum = (() => {
  const L = Lorentz;
  const D = Desenho;
  const { criar, botao, deNumero } = Ficha;
  const { formatar } = Unidades;
  const UN = {
    B: [["µT", 1e-6], ["mT", 1e-3], ["T", 1]], E: [["V/m", 1], ["kV/m", 1e3], ["MV/m", 1e6]], V: [["V", 1], ["kV", 1e3], ["MV", 1e6]],
    v: [["m/s", 1], ["km/s", 1e3]], m: [["µm", 1e-6], ["mm", 1e-3], ["cm", 0.01], ["m", 1]], A: [["µA", 1e-6], ["mA", 1e-3], ["A", 1]]
  };
  const limpo = valor => Number(valor.toPrecision(10));
  const campo = (rotulo, base, unidades, [menor, maior], faixa, valor, aoMudar) => deNumero({ rotulo, piso: base === "T" ? 0.1 : 1, base, unidades, menor, maior, faixa, valor, aoMudar: novo => aoMudar(limpo(novo)) });
  const campoB = (valor, aoMudar, rotulo = "Campo magnético, B") => campo(rotulo, "T", UN.B, [1e-6, 20], "de 1 µT a 20 T", valor, aoMudar);
  const campoE = (valor, aoMudar, rotulo = "Campo elétrico, E", menor = 0) => campo(rotulo, "V/m", UN.E, [menor, 1e7], `de ${menor} a 10 MV/m`, valor, aoMudar);
  const vel = v => `${Numeros.formatar(v)} m/s`;
  const metros = valor => Unidades.comprimento(valor, 4);
  const graus = valor => `${Unidades.paraCampo(valor, 4)}°`;
  const eV = joules => formatar(joules / L.CARGA, "eV", 4);
  const cargaDe = q => `${q > 0 ? "+" : "−"}${Unidades.paraCampo(Math.abs(q) / L.CARGA, 4)}<i>e</i>`;

  // Três componentes e seis botões. A direção guarda o que foi digitado; a conta usa o vetor de tamanho 1.
  const LADOS = [["+x", [1, 0, 0]], ["−x", [-1, 0, 0]], ["+y", [0, 1, 0]], ["−y", [0, -1, 0]], ["+z", [0, 0, 1]], ["−z", [0, 0, -1]]];
  function direcao(rotulo, valor, aoMudar) {
    const caixa = criar("fieldset", "direcao");
    caixa.append(criar("legend", "", rotulo));
    const linha = criar("div", "lados");
    const botoes = LADOS.map(([nome, dir]) => [botao(nome, () => aoMudar(dir)), dir]);
    linha.append(...botoes.map(([b]) => b));
    const trio = criar("div", "trio");
    let atual = valor;
    const campos = ["x", "y", "z"].map((nome, k) => campo(nome, "", [["", 1]], [-1000, 1000], "de −1000 a 1000", valor[k], novo => {
      const dir = atual.map((antes, n) => (n === k ? novo : antes));
      if (L.modulo(dir)) aoMudar(dir);
    }));
    campos.forEach(({ entrada }, k) => entrada.setAttribute("aria-label", `${rotulo}: ${"xyz"[k]}`));
    trio.append(...campos.map(cada => cada.caixa));
    caixa.append(linha, trio);
    return {
      caixa,
      atualizar(dir) {
        atual = dir;
        campos.forEach((cada, k) => cada.atualizar(dir[k]));
        for (const [b, lado] of botoes) b.setAttribute("aria-pressed", String(L.modulo(L.soma(L.unitario(dir), L.vezes(lado, -1))) < 1e-9));
      }
    };
  }
  function escolha(rotulo, opcoes, aoMudar) {
    const nome = criar("label", "", rotulo);
    const lista = criar("select");
    for (const [valor, texto] of opcoes) lista.add(new Option(texto, valor));
    lista.addEventListener("change", () => aoMudar(lista.value));
    nome.append(lista);
    return { caixa: nome, lista, atualizar(valor) { lista.value = String(valor); } };
  }

  // Os maiores v e F do caminho, para o tamanho das setas.
  function maiores(caminho) {
    let [v, f, parte] = [0, 0, 0];
    for (let n = 0; n <= 60; n++) {
      const agora = caminho.em(caminho.total * n / 60);
      const forcas = L.forcas(agora.mov, agora.v);
      v = Math.max(v, L.modulo(agora.v));
      f = Math.max(f, L.modulo(forcas.total));
      parte = Math.max(parte, L.modulo(forcas.eletrica), L.modulo(forcas.magnetica));
    }
    return { v, f, parte };
  }
  // As setas da partícula em { r, v, mov }. Devolve pedaços da cena e os textos das pontas.
  function setasDa(agora, grandes, app, { tamanho = 0.85 } = {}) {
    const [setas, textos] = [[], []];
    const por = (vetor, maior, cor, texto, quanto = tamanho) => {
      const parte = maior ? L.modulo(vetor) / maior : 0;
      if (parte < 0.02) return;
      const u = L.unitario(vetor);
      const longe = quanto * (0.25 + 0.75 * parte);
      setas.push({ p: agora.r, u, tamanho: longe, cor });
      textos.push({ p: L.soma(agora.r, L.vezes(u, app.palco.metros(longe + 0.13))), texto, cor, tamanho: 15 });
    };
    const { eletrica, magnetica, total } = L.forcas(agora.mov, agora.v);
    por(agora.v, grandes.v, D.BRANCO, "v");
    if (app.mao && L.modulo(magnetica)) {
      const b = L.unitario(agora.mov.B);
      const cruz = L.unitario(L.vetorial(agora.v, agora.mov.B));
      por(b, 1, "#a3a09b", "B");
      if (agora.mov.q > 0) por(cruz, 1, D.LARANJA, "v × B, e F");
      else {
        por(cruz, 1, "#8a6a5a", "v × B");
        por(L.vezes(cruz, -1), 1, D.LARANJA, "F: carga negativa, vire a força");
      }
    } else if (app.separar) {
      por(eletrica, grandes.parte, D.AZUL, "F elétrica", tamanho * 0.9);
      por(magnetica, grandes.parte, D.LARANJA, "F magnética", tamanho * 0.9);
    } else por(total, grandes.f, D.LARANJA, "F", tamanho * 0.9);
    return { setas, textos };
  }

  const AVISO_RAPIDO = ({ parte, gama }) => `A rapidez chega a ${Numeros.formatar(parte, 3)} da luz. As contas daqui não usam relatividade: o raio e o período certos são ${Unidades.paraCampo((gama - 1) * 100, 3)}% maiores.`;
  const RECUSA = parte => `A rapidez seria de ${Numeros.formatar(parte, 3)} da luz. Acima de 0,3 a conta sem relatividade não serve.`;
  const { fracao, linha, tabela, raiz, cartao } = Formula;
  // Transforma [[título, html, aberto?]] em cartões numerados.
  const cartoes = lista => lista.map(([titulo, conteudo, aberto], n) => cartao(n + 1, titulo, conteudo, aberto));
  const cartaoRapido = r => (r.avisa ? [["A relatividade começa a pesar", `<p>${AVISO_RAPIDO(r)}</p>${linha(`<i>γ</i> = ${fracao("1", raiz("1 − <i>v</i>²/<i>c</i>²"))} = <b>${Numeros.formatar(r.gama, 5)}</b>`)}`]] : []);

  return { UN, limpo, campo, campoB, campoE, vel, metros, graus, eV, cargaDe, direcao, escolha, maiores, setasDa, AVISO_RAPIDO, RECUSA, cartoes, cartaoRapido, fracao, linha, tabela, raiz };
})();
