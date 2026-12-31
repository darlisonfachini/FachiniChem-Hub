// Página inicial: um quadro por área, que se abre em uma árvore de ferramentas (js/arvore.js).
// O fim do endereço (#rmn) diz qual quadro está aberto; por isso o Voltar do navegador fecha a árvore.
{
  const casa = document.getElementById('casa'), grade = document.getElementById('areas');
  const voltar = document.querySelector('#arvore .voltar');
  let aberta = null; // a área cuja árvore está na tela
  let rolagem = null, clicado = false, saindo = false, desiste = false; // para voltar ao mesmo ponto da página

  const novo = (tag, classe, texto) => { const e = document.createElement(tag); e.className = classe; if (texto) e.textContent = texto; return e; };

  // As janelas da árvore: as ferramentas da área e, se ela se divide, as áreas de dentro.
  const dentroDe = area => AREAS.filter(a => a.pai === area.id), raiz = area => AREAS.find(a => a.id === (area.pai || area.id));
  const ferramentasDe = area => [
    ...dentroDe(area).map(a => a.emBreve ? { nome: a.nome, resumo: a.frase } : ({ nome: a.nome, resumo: `${conta(FERRAMENTAS.filter(f => f.area === a.id).length)}. ${a.frase}`, endereco: '#' + a.id, arvore: true })),
    ...FERRAMENTAS.filter(f => f.area === area.id)
  ];
  const conta = n => n === 1 ? '1 ferramenta' : `${n} ferramentas`;
  const quantasDe = a => {
    if (a.emBreve) return 'Em breve';
    if (a.endereco) return a.quantas || 'Abrir a ferramenta';
    const partes = dentroDe(a);
    if (partes.length) return `${partes.length} áreas, ${conta(FERRAMENTAS.filter(f => partes.some(p => p.id === f.area)).length)}`;
    return conta(FERRAMENTAS.filter(f => f.area === a.id && f.endereco).length);
  };

  for (const a of AREAS.filter(a => !a.pai)) {
    const q = novo(a.emBreve ? 'div' : 'a', 'quadro' + (a.emBreve ? ' em-breve' : ''));
    if (!a.emBreve) { q.href = a.endereco ? encodeURI(a.endereco) : '#' + a.id; q.innerHTML = '<svg class="seta" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12H20M13 5L20 12L13 19"/></svg>'; }
    q.dataset.area = a.id;
    q.prepend(novo('h2', '', a.nome), novo('span', 'quantas', quantasDe(a)));
    INICIO.daVida(q, a); q.append(novo('p', 'frase', a.frase));
    if (!a.emBreve && !a.endereco) q.addEventListener('click', e => { clicado = !(e.ctrlKey || e.metaKey || e.shiftKey || e.altKey); });
    grade.append(q);
  }
  const carrossel = CARROSSEL(grade);

  // Busca: procura no nome, no resumo e na área, sem ligar para acento nem para índice (3J acha ³J).
  const busca = document.getElementById('busca'), termo = document.getElementById('termo');
  const achados = document.getElementById('achados'), vazio = document.getElementById('vazio'), contagem = document.getElementById('contagem');
  const simples = t => t.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  // Guarda também o singular, para “solução” e “equação diferencial” acharem as ferramentas no plural.
  const comSingular = t => `${t} ${t.replace(/oes\b/g, 'ao').replace(/ais\b/g, 'al').replace(/s\b/g, '')}`;
  const TODAS = [
    ...FERRAMENTAS.filter(f => f.endereco).map(f => ({ ...f, onde: AREAS.find(a => a.id === f.area).nome })),
    ...AREAS.filter(a => a.endereco).map(a => ({ nome: a.nome, resumo: a.frase, endereco: a.endereco, figura: a.figura, onde: '' }))
  ].map(f => ({ ...f, chave: comSingular(simples(`${f.nome} ${f.resumo} ${f.onde} ${f.tambem || ''}`)), chaveNome: simples(f.nome), chaveResumo: comSingular(simples(`${f.nome} ${f.resumo}`)) }));

  function procura() {
    const pedido = termo.value.trim(), palavras = simples(pedido).split(/\s+/).filter(Boolean);
    // Primeiro quem tem o pedido no nome, depois no resumo, por fim nas outras palavras.
    const ordem = f => [f.chaveNome, f.chaveResumo, ''].findIndex(c => !c || palavras.every(p => c.includes(p)));
    const lista = palavras.length ? TODAS.filter(f => palavras.every(p => f.chave.includes(p))).sort((a, b) => ordem(a) - ordem(b)) : [];
    achados.replaceChildren(...lista.map(f => {
      const item = novo('li', ''), a = novo('a', ''), figura = novo('div', 'figura'), texto = novo('div', 'texto');
      a.href = encodeURI(f.endereco); figura.innerHTML = f.figura;
      texto.append(novo('h2', '', f.nome), novo('p', '', f.resumo)); a.append(figura, texto);
      if (f.onde) a.append(novo('span', 'onde', f.onde));
      item.append(a); return item;
    }));
    grade.hidden = palavras.length > 0; achados.hidden = !lista.length; vazio.hidden = !palavras.length || lista.length > 0;
    vazio.querySelector('p').textContent = `Nenhuma ferramenta encontrada para “${pedido}”. Tente outra palavra ou volte às áreas.`;
    contagem.textContent = !palavras.length ? '' : !lista.length ? 'Nenhuma ferramenta encontrada' : lista.length === 1 ? '1 ferramenta encontrada' : `${lista.length} ferramentas encontradas`;
  }
  const limpa = () => { termo.value = ''; procura(); };
  busca.hidden = false;
  termo.addEventListener('input', procura);
  termo.addEventListener('keydown', e => { if (e.key === 'Escape' && termo.value) { e.preventDefault(); limpa(); } });
  busca.addEventListener('submit', e => { e.preventDefault(); achados.querySelector('a')?.click(); });
  vazio.querySelector('button').addEventListener('click', () => { limpa(); termo.focus(); });
  addEventListener('pageshow', procura); // o navegador devolve o texto digitado ao voltar de uma ferramenta

  const quadroDe = id => grade.querySelector(`[data-area="${id}"]`);
  const caixaDe = id => { const r = quadroDe(id).getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };

  // A capa é a cópia do quadro, que vira o centro da árvore. Uma área de dentro não tem quadro: a capa fica vazia.
  function capaDe(area) {
    const capa = novo('div', 'capa quadro'); if (area.pai) return capa;
    capa.append(...quadroDe(area.id).cloneNode(true).children); capa.style.width = caixaDe(area.id).w + 'px'; return capa;
  }
  const mostra = area => { aberta = area; voltar.textContent = area.pai ? '← ' + raiz(area).nome : '← Voltar'; voltar.focus({ preventScroll: true }); };

  function abre(area, comMovimento) {
    if (termo.value) limpa();
    const { id } = raiz(area), quadro = quadroDe(id);
    rolagem = comMovimento ? scrollY : null; carrossel.traz(quadro, false);
    const origem = caixaDe(id), capa = capaDe(area);
    document.documentElement.classList.add('com-arvore'); casa.inert = true; quadro.style.visibility = 'hidden';
    ARVORE.abre({ area, ferramentas: ferramentasDe(area), capa, origem: () => origem, movimento: comMovimento }); mostra(area);
  }

  function fecha(comMovimento) {
    const { id } = raiz(aberta), quadro = quadroDe(id);
    // De volta ao ponto em que a pessoa estava; se ela chegou direto pela árvore, até o quadro.
    if (rolagem === null) quadro.scrollIntoView({ block: 'center' }); else scrollTo(0, rolagem);
    ARVORE.fecha({ origem: () => caixaDe(id), movimento: comMovimento, fim() {
      aberta = null; quadro.style.visibility = ''; casa.inert = false; document.documentElement.classList.remove('com-arvore'); quadro.focus({ preventScroll: true });
    } });
  }

  function segue(comMovimento = true) {
    const area = AREAS.find(a => !a.emBreve && !a.endereco && '#' + a.id === location.hash);
    if (ARVORE.fechando) ARVORE.termina(); // clique no meio da saída
    if (aberta && area && aberta !== area && raiz(aberta) === raiz(area)) { ARVORE.troca({ area, ferramentas: ferramentasDe(area), capa: capaDe(area) }); mostra(area); return; }
    if (aberta && aberta !== area) fecha(comMovimento && !area);
    if (area && !aberta) abre(area, comMovimento);
  }

  // Aberta por um clique aqui, sair é voltar no histórico; assim o Voltar do navegador não a abre de novo.
  // Quem chegou direto a uma área de dentro sai para a árvore que a contém, e só depois para a página inicial.
  function sair() {
    if (saindo || !aberta || ARVORE.fechando) return;
    if (history.state?.daCasa) { saindo = true; history.back(); return; }
    history.replaceState(null, '', location.pathname + location.search + (aberta.pai ? '#' + aberta.pai : '')); segue();
  }
  voltar.addEventListener('click', sair);
  document.getElementById('arvore').addEventListener('click', e => { if (e.target.closest('a.bloco[href^="#"]')) clicado = !(e.ctrlKey || e.metaKey || e.shiftKey || e.altKey); });
  addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (clicado) desiste = true; else if (aberta) sair(); });
  addEventListener('hashchange', () => {
    if (clicado) history.replaceState({ daCasa: true }, '');
    clicado = saindo = false; segue();
    if (desiste) { desiste = false; sair(); } // Esc entre o clique e a abertura
  });
  segue(false);
}
