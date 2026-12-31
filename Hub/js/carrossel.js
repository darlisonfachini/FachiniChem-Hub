// A fileira de quadros da página inicial, que gira em círculo: cada clique em uma seta anda um quadro.
// Quantos quadros cabem na tela vem de --cabem, em estilo/entrada.css. No celular (--cabem: 0) eles ficam empilhados, sem setas.
// js/pagina.js monta os quadros e pede traz(quadro) quando precisa de um deles à vista.
const CARROSSEL = grade => {
  const quadros = [...grade.children], n = quadros.length, RITMO = 8; // RITMO maior, giro mais rápido
  let lugar = 0, alvo = 0, veloz = 0, antes = 0, pedido = 0; // lugar: qual quadro está na ponta esquerda; no giro, tem casas decimais
  const cabem = () => +getComputedStyle(grade).getPropertyValue('--cabem'), volta = v => ((v % n) + n) % n;

  // Parado, a ordem dos quadros é a do próprio CSS, e o texto fica nítido. No giro, cada um anda por cima dessa ordem.
  function assenta() {
    cancelAnimationFrame(pedido); pedido = 0; lugar = alvo = volta(Math.round(alvo)); veloz = 0;
    const empilhados = !cabem();
    quadros.forEach((q, i) => { q.style.transform = q.style.willChange = ''; q.style.order = empilhados ? '' : volta(i - lugar); });
  }
  function passo(agora) {
    const dt = Math.min(.05, (agora - antes) / 1000), c = cabem(); antes = agora;
    if (MOVIMENTO.reduzido || !c) return assenta();
    // Mola sem balanço: parte e chega devagar. Outro clique no meio só muda o alvo, sem tranco.
    const falta = lugar - alvo, impulso = veloz + RITMO * falta, some = Math.exp(-RITMO * dt);
    lugar = alvo + (falta + impulso * dt) * some; veloz = (veloz - RITMO * impulso * dt) * some;
    if (Math.abs(lugar - alvo) < .001 && Math.abs(veloz) < .02) return assenta();
    const largura = (grade.clientWidth + 1) / c; // o 1 é a linha entre os quadros
    // De -1 (saindo pela esquerda) até n - 1: quem sai por um lado entra pelo outro, fora da vista.
    quadros.forEach((q, i) => { q.style.transform = `translateX(${(volta(i - lugar + 1) - 1 - q.style.order) * largura}px)`; });
    pedido = requestAnimationFrame(passo);
  }
  function gira(quantos, comMovimento = true) {
    alvo += quantos;
    if (!comMovimento || MOVIMENTO.reduzido || !cabem()) return assenta();
    if (!pedido) { quadros.forEach(q => { q.style.willChange = 'transform'; }); antes = performance.now(); pedido = requestAnimationFrame(passo); }
  }
  // Gira o mínimo para o quadro ficar inteiro à vista, pelo lado mais perto.
  function traz(quadro, comMovimento) {
    const c = cabem(), onde = volta(quadros.indexOf(quadro) - alvo);
    gira(!c || onde < c ? 0 : onde - c + 1 <= n - onde ? onde - c + 1 : onde - n, comMovimento);
  }

  grade.parentElement.querySelectorAll('.gira').forEach(b => b.addEventListener('click', () => gira(b.classList.contains('antes') ? -1 : 1)));
  // Quem anda pelo teclado chega também aos quadros que estão fora da vista.
  grade.addEventListener('focusin', e => { const q = e.target.closest('.quadro'); if (q?.matches(':focus-visible')) traz(q); });
  addEventListener('resize', () => { if (!pedido) assenta(); });
  assenta();
  return { traz };
};
