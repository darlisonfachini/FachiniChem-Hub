// Desfazer e refazer: guarda cópias em texto do que a pessoa montou.
const Historico = (() => {
  const LIMITE = 100;

  function criar(inicial) {
    let estados = [JSON.stringify(inicial)];
    let agora = 0;
    return {
      // Guarda só se algo mudou de fato.
      guardar(estado) {
        const texto = JSON.stringify(estado);
        if (texto === estados[agora]) return false;
        estados = estados.slice(Math.max(0, agora + 2 - LIMITE), agora + 1);
        estados.push(texto);
        agora = estados.length - 1;
        return true;
      },
      desfazer: () => (agora > 0 ? JSON.parse(estados[--agora]) : null),
      refazer: () => (agora < estados.length - 1 ? JSON.parse(estados[++agora]) : null),
      get podeDesfazer() { return agora > 0; },
      get podeRefazer() { return agora < estados.length - 1; }
    };
  }
  return { criar };
})();
