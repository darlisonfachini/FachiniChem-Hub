// Corrente alternada em regime: fasores, impedância, potência e varredura. Amplitudes, com a fase em relação ao seno.
const Alternada = (() => {
  const { mais, menos, vezes, sobre, escala, conjugado, modulo, fase, polar } = Complexo;

  function preparar(desenho, letras) {
    const lida = Ligacoes.ler(desenho, { separa: true });
    if (lida.erros.length) return { erro: lida.erros[0].texto, ids: lida.erros.map(e => e.id) };
    const elementos = Eletrica.comNumeros(lida, letras);
    const fontes = elementos.filter(e => e.tipo === "CA");
    if (!fontes.length) return { erro: "Ponha uma fonte alternada.", ids: [] };
    const outras = elementos.filter(e => e.tipo === "V" || e.tipo === "I");
    if (outras.length) return { erro: "Há fonte contínua junto com a alternada: as duas juntas, só no tempo.", ids: outras.map(e => e.id) };
    if (new Set(fontes.map(e => e.frequencia)).size > 1) return { erro: "As fontes têm frequências diferentes: juntas, só no tempo. Para a impedância, deixe todas com a mesma frequência.", ids: fontes.map(e => e.id) };
    const anel = Eletrica.anelIdeal(lida.nos, elementos, e => (e.tipo === "CA" ? e.valor : e.tipo === "amperimetro" ? 0 : undefined));
    if (anel) return { erro: "Há um caminho sem impedância entre os polos de uma fonte. A corrente não teria limite.", ids: anel.ids };
    const blocos = elementos.filter(e => e.tipo === "semFim");
    let infinito = null;
    if (blocos.length > 1) return { erro: "Use um bloco ∞ só.", ids: blocos.map(e => e.id) };
    if (blocos.length) {
      const passivos = elementos.filter(e => Eletrica.CARGA[e.tipo] && e.a !== e.b);
      const rede = { nos: lida.nos, elementos: passivos.map(e => ({ id: e.id, tipo: Eletrica.CARGA[e.tipo], a: e.a, b: e.b, valor: exato(e, letras) })) };
      const achado = Nucleo.repeticao(rede, fontes[0].a, fontes[0].b, blocos[0].a, blocos[0].b);
      if (!achado) return { erro: Mensagens.semCelula, ids: [blocos[0].id] };
      infinito = { rede, achado };
    }
    return { lida, elementos, fontes, infinito, frequencia: fontes[0].frequencia };
  }
  const exato = (e, letras) => {
    const f = Valores.fracao(e.peca.valor);
    return e.peca.valor.letra ? f.vezes(Nucleo.Fracao.de(String(letras[e.peca.valor.letra]))) : f;
  };

  function impedanciaDe(e, w, infinito) {
    if (e.tipo === "R" || e.tipo === "lampada") return [e.valor, 0];
    if (e.tipo === "L") return [0, w * e.valor];
    if (e.tipo === "C") return [0, -1 / (w * e.valor)];
    if (e.tipo === "semFim") return Infinito.impedancia(infinito.rede, infinito.achado, w)?.resto ?? null;
    return [0, 0];
  }

  // Resolve em uma frequência. Só as fontes de "ligadas" (índices) entram; as outras valem 0 V.
  function resolver(pronto, frequencia = pronto.frequencia) {
    const w = 2 * Math.PI * frequencia;
    const ativos = pronto.elementos.filter(e => e.tipo !== "voltimetro" && e.tipo !== "chave");
    const ramos = [];
    for (const e of ativos) {
      const z = impedanciaDe(e, w, pronto.infinito);
      if (!z) return { erro: Mensagens.semCelula, ids: [e.id] };
      ramos.push({ a: e.a, b: e.b, z });
    }
    const sistema = Matriz.preparar(pronto.lida.nos, ramos, true);
    if (!sistema) return { erro: "Nesta frequência, uma parte do circuito está em ressonância sem nenhuma resistência: a corrente não teria limite.", ids: [] };
    const solucao = sistema.resolver(ativos.map(e => (e.tipo === "CA" ? polar(e.valor, e.fase) : [0, 0])));
    const porId = new Map();
    for (const e of pronto.elementos) porId.set(e.id, { v: menos(solucao.v[e.a], solucao.v[e.b]), i: [0, 0], z: null });
    ativos.forEach((e, k) => porId.set(e.id, { v: menos(solucao.v[e.a], solucao.v[e.b]), i: solucao.i[k], z: ramos[k].z }));
    const fonte = pronto.fontes[0];
    const daFonte = porId.get(fonte.id);
    // A corrente que a fonte entrega sai pela primeira ponta.
    const entregue = escala(daFonte.i, -1);
    const S = escala(vezes(daFonte.v, conjugado(entregue)), 0.5);
    const Z = modulo(entregue) > 1e-15 * modulo(daFonte.v) ? sobre(daFonte.v, entregue) : null;
    return { frequencia, porId, Z: pronto.fontes.length === 1 ? Z : null, corrente: entregue, tensao: daFonte.v, S, v: solucao.v };
  }

  // |Z|, a parte real e |I| de f/100 a 100·f, em passos iguais no logaritmo.
  function varrer(pronto, centro, pontos = 400) {
    const saida = [];
    for (let n = 0; n < pontos; n++) {
      const f = centro * 10 ** (-2 + 4 * n / (pontos - 1));
      const r = resolver(pronto, f);
      if (!r.erro && r.Z) saida.push({ f, z: modulo(r.Z), re: r.Z[0], im: r.Z[1], i: modulo(r.corrente) });
    }
    return saida;
  }

  // Frequências em que a parte reativa de Z passa por zero, refinadas por bisseção.
  function ressonancias(pronto, curva) {
    const reativa = f => resolver(pronto, f).Z?.[1] ?? NaN;
    const achadas = [];
    for (let n = 1; n < curva.length; n++) {
      const [antes, agora] = [curva[n - 1], curva[n]];
      const pequeno = 1e-6 * Math.max(antes.z, agora.z);
      if (!(antes.im * agora.im < 0) || Math.abs(antes.im) < pequeno || Math.abs(agora.im) < pequeno) continue;
      let [a, b] = [antes.f, agora.f];
      const sinal = Math.sign(antes.im);
      for (let volta = 0; volta < 50; volta++) {
        const meio = Math.sqrt(a * b);
        if (Math.sign(reativa(meio)) === sinal) a = meio;
        else b = meio;
      }
      achadas.push(Math.sqrt(a * b));
    }
    return achadas;
  }

  // Uma volta só, com R, L e C e uma fonte: devolve as somas, ou null.
  function rlcSerie(elementos) {
    const usados = elementos.filter(e => !["voltimetro", "chave"].includes(e.tipo) && e.a !== e.b);
    const graus = new Map();
    for (const e of usados) for (const no of [e.a, e.b]) graus.set(no, (graus.get(no) || 0) + 1);
    if (!usados.length || [...graus.values()].some(grau => grau !== 2) || graus.size !== usados.length) return null;
    if (Eletrica.caminho(usados.slice(1), usados[0].a, usados[0].b).length !== usados.length - 1) return null;
    const [Ls, Cs] = ["L", "C"].map(tipo => usados.filter(e => e.tipo === tipo));
    if (Ls.length !== 1 || Cs.length !== 1 || usados.some(e => e.tipo === "I" || e.tipo === "semFim")) return null;
    const R = usados.reduce((soma, e) => soma + (e.tipo === "R" || e.tipo === "lampada" ? e.valor : e.tipo === "V" ? e.interna : 0), 0);
    const [L, C] = [Ls[0].valor, Cs[0].valor];
    const w0 = 1 / Math.sqrt(L * C);
    return { R, L, C, w0, f0: w0 / (2 * Math.PI), Q: R ? w0 * L / R : Infinity, banda: R / (2 * Math.PI * L), alfa: R / (2 * L), indutor: Ls[0], capacitor: Cs[0], elementos: usados };
  }

  return { preparar, resolver, varrer, ressonancias, rlcSerie, exato };
})();
