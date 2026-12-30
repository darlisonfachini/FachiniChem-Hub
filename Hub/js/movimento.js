// Animações ligadas ou não. Começa pelo que o sistema da pessoa pede; o botão da página muda isso e a escolha fica guardada.
// Desligadas, só a janela sob o mouse se mexe, e nada voa pela tela.
const MOVIMENTO = (() => {
  const sistema = matchMedia('(prefers-reduced-motion: reduce)'), CHAVE = 'fachinichem-animacoes'; let escolha = null;
  try { escolha = localStorage.getItem(CHAVE); } catch { /* sem memória no navegador: vale o sistema */ }
  const reduzido = () => escolha ? escolha === 'nao' : sistema.matches;
  const mostra = () => {
    document.documentElement.classList.toggle('sem-movimento', reduzido());
    document.querySelectorAll('.liga-movimento').forEach(b => { b.textContent = reduzido() ? 'Ligar animações' : 'Desligar animações'; });
    dispatchEvent(new Event('movimento'));
  };
  document.querySelectorAll('.liga-movimento').forEach(b => b.addEventListener('click', () => { escolha = reduzido() ? 'sim' : 'nao'; try { localStorage.setItem(CHAVE, escolha); } catch { /* vale só agora */ } mostra(); }));
  sistema.addEventListener('change', mostra); mostra();
  return { get reduzido() { return reduzido(); } };
})();
