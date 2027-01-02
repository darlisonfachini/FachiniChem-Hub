// O que o equivalente entende do desenho: rede de um tipo só, terminais, valor exato e tudo o que foi reconhecido.
const Leitura = (() => {
  const { Fracao } = Nucleo;
  const CARGA = Eletrica.CARGA;

  // Não procura simetria nem repetição: isso é lento e fica para reconhecer().
  function rapida(desenho) {
    const lida = Ligacoes.ler(desenho);
    const saida = { lida, erro: null, ids: [], aviso: null, a: null, b: null, valor: null };
    const recusar = (erro, ids = []) => ({ ...saida, erro, ids });
    if (lida.erros.length) return recusar(lida.erros[0].texto, lida.erros.map(e => e.id));
    if (!desenho.pecas.length) return recusar("A bancada está vazia. Escolha uma caixinha e arraste de um ponto a outro.");
    const fontes = lida.elementos.filter(e => ["V", "CA", "I"].includes(e.tipo));
    let [a, b] = [lida.A, lida.B];
    let daBateria = false;
    if (a === null && b === null) {
      if (fontes.length > 1) return recusar("Com mais de uma fonte não há um equivalente só. Marque os terminais A e B em um circuito sem fontes.");
      if (!fontes.length || fontes[0].tipo === "I") return recusar("Marque os terminais A e B: a resistência equivalente é a que se vê entre eles. Ou ponha uma fonte, para ver as correntes.");
      [a, b] = [fontes[0].a, fontes[0].b];
      daBateria = true;
    } else if (a === null || b === null) {
      return recusar(`Falta o terminal ${a === null ? "A" : "B"}. A resistência equivalente é a que se vê entre A e B.`);
    } else if (fontes.some(e => !((e.a === a && e.b === b) || (e.a === b && e.b === a)))) {
      return recusar("Há uma fonte dentro do circuito. Para o equivalente entre A e B, tire as fontes, ou ponha a fonte entre A e B.", fontes.map(e => e.id));
    }
    const passivos = lida.elementos.filter(e => CARGA[e.tipo]);
    const blocos = lida.elementos.filter(e => e.tipo === "semFim");
    Object.assign(saida, { a, b, daBateria, blocos });
    if (a === b) return { ...saida, curto: true };
    // Só conta o que tem ligação com os terminais.
    const partes = Eletrica.conjuntos(lida.nos);
    for (const e of [...passivos, ...blocos]) partes.ligar(e.a, e.b);
    const perto = passivos.filter(e => partes.raiz(e.a) === partes.raiz(a) || partes.raiz(e.a) === partes.raiz(b));
    const tipos = new Set(perto.map(e => CARGA[e.tipo]));
    if (tipos.size > 1) return { ...recusar("O equivalente vale para um tipo por vez: só resistores, só capacitores ou só indutores. Para misturar, ponha uma fonte: alternada, para ver a impedância; ou bateria, para ver o circuito no tempo."), a, b, blocos };
    const tipo = [...tipos][0] || "R";
    const letras = new Set(perto.map(e => e.peca.valor.letra));
    if (letras.size > 1) return { ...recusar(Mensagens.misturado(tipo), perto.filter(e => e.peca.valor.letra === null).map(e => e.id)), a, b, blocos };
    const letra = [...letras][0] || null;
    const elementos = passivos.filter(e => tipos.has(CARGA[e.tipo]) || !tipos.size).map(e => ({ id: e.id, tipo: CARGA[e.tipo], a: e.a, b: e.b, valor: Valores.fracao(e.peca.valor) }));
    const meus = new Set(perto.map(e => e.id));
    const rede = { nos: lida.nos, elementos: elementos.filter(e => e.a !== e.b && meus.has(e.id)) };
    Object.assign(saida, { tipo, letra, rede, lacos: elementos.filter(e => e.a === e.b).map(e => e.id), soltos: passivos.filter(e => !meus.has(e.id)).map(e => e.id) });
    if (blocos.length > 1) return { ...saida, erro: "Use um bloco ∞ só.", ids: blocos.map(e => e.id) };
    const valor = Nucleo.equivalente(rede, a, b);
    if (!blocos.length) {
      if (!valor) return { ...saida, aberto: true };
      return { ...saida, valor };
    }
    return { ...saida, semBloco: valor };
  }

  // O resto: sobra, série e paralelo, simetria, equilíbrio, repetição. Demora até meio segundo em redes grandes.
  function reconhecer(leitura) {
    const { rede, a, b, blocos, erro, curto } = leitura;
    if (erro || curto || !rede) return {};
    if (blocos.length) {
      const [p, q] = [blocos[0].a, blocos[0].b];
      const analise = p === q ? null : Infinito.analisar(rede, a, b, p, q);
      return { infinito: analise, semCelula: !analise };
    }
    if (leitura.aberto) return {};
    const uteis = Reconhecer.uteis(rede, a, b);
    const sobra = [...rede.elementos.filter(e => !uteis.has(e.id)).map(e => e.id), ...leitura.lacos, ...leitura.soltos];
    const limpa = { nos: rede.nos, elementos: rede.elementos.filter(e => uteis.has(e.id)) };
    // A procura de simetria só vê os nós que ainda têm alguma coisa ligada.
    const { compacta, velho } = compactar(limpa, a, b);
    const s = Nucleo.simetrias(compacta, 0, 1);
    const simetria = { grupos: s.grupos.map(grupo => grupo.map(velho)), meio: s.meio.map(velho), espelho: s.espelho, completo: s.completo };
    const sp = Reconhecer.serieParalelo(limpa, a, b);
    const equilibrios = Reconhecer.equilibrios(limpa, a, b, simetria);
    const achado = Nucleo.sugestao(compacta, 0, 1);
    const sugestao = achado && { ...achado, portas: achado.portas.map(porta => porta.map(velho)) };
    return { sobra, limpa, simetria, serieParalelo: sp && limpa.elementos.length > 1, equilibrios, sugestao };
  }
  function compactar(rede, a, b) {
    const nos = [...new Set([a, b, ...rede.elementos.flatMap(e => [e.a, e.b])])];
    const novo = new Map(nos.map((no, n) => [no, n]));
    return { compacta: { nos: nos.length, elementos: rede.elementos.map(e => ({ ...e, a: novo.get(e.a), b: novo.get(e.b) })) }, velho: n => nos[n] };
  }

  const valorDe = fracao => Fracao.de(fracao);
  return { rapida, reconhecer, compactar, valorDe };
})();
