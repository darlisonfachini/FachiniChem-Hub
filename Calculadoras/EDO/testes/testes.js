const Testes = (() => {
  const casos = [
    ["certo", "", true],
    ["em parte", "", false],
    ["em parte", "x>0", true],
    ["diferente", "", false],
    ["sem pontos", "", false]
  ];
  const falhas = casos.filter(([confere, condicao, ok]) =>
    Apresentacao.segura({confere, condicao}) !== ok);
  document.getElementById("resumo").textContent = casos.length + " testes, " + falhas.length + " falhas";
})();
