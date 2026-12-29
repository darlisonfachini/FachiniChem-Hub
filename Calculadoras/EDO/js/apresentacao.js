const Apresentacao = (() => {
  function segura({confere, condicao}) {
    return confere === "certo" || (confere === "em parte" && Boolean(condicao));
  }
  return {segura};
})();
