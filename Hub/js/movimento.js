// Animações ligadas ou não. Sempre começam ligadas, mesmo que o sistema peça menos movimento. O botão da página desliga, e a escolha fica guardada.
// Desligadas, só a janela sob o mouse se mexe, e nada voa pela tela.
const MOVIMENTO = (() => {
  const CHAVE = 'fachinichem-animacoes'; let escolha = null;
  try { escolha = localStorage.getItem(CHAVE); } catch { /* sem memória no navegador: ficam ligadas */ }
  const reduzido = () => escolha === 'nao';
  const mostra = () => {
    document.documentElement.classList.toggle('sem-movimento', reduzido());
    document.querySelectorAll('.liga-movimento').forEach(b => { b.textContent = reduzido() ? 'Ligar animações' : 'Desligar animações'; });
    dispatchEvent(new Event('movimento'));
  };
  document.querySelectorAll('.liga-movimento').forEach(b => b.addEventListener('click', () => { escolha = reduzido() ? 'sim' : 'nao'; try { localStorage.setItem(CHAVE, escolha); } catch { /* vale só agora */ } mostra(); }));
  mostra();
  return { get reduzido() { return reduzido(); } };
})();
