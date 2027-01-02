// O sentido da corrente induzida, em palavras e em setas. Vale a convenção de calculo.js.
const Lenz = (() => {
  const D = Desenho;
  const EM_PE = ["para cima", "para baixo", "de cima"];
  const DEITADO = ["para a direita", "para a esquerda", "da direita"]; // bobinas em um eixo deitado
  const lado = (valor, nomes = EM_PE) => nomes[valor > 0 ? 0 : 1];
  // fluxo e varia (dΦ/dt), por volta. pouco: abaixo disso, a variação conta como zero.
  function frase(fluxo, varia, pouco = 0, nomes = EM_PE) {
    if (Math.abs(varia) <= pouco) return "O fluxo não está mudando: a tensão é zero.";
    const cresce = !fluxo || fluxo * varia > 0;
    return `O fluxo ${lado(fluxo || varia, nomes)} está ${cresce ? "crescendo" : "diminuindo"}. A corrente cria um campo ${lado(-varia, nomes)}.`;
  }
  const giro = corrente => (corrente > 0 ? "anti-horária" : "horária");
  // As três perguntas do cartão.
  function cartao(fluxo, varia, pouco = 0, nomes = EM_PE) {
    if (Math.abs(varia) <= pouco) return "<p>O fluxo não está mudando agora. Sem mudança, não há o que contrariar: a corrente é zero.</p>";
    const cresce = !fluxo || fluxo * varia > 0;
    return `<ol><li>Para onde aponta B na espira? <b>${lado(fluxo || varia, nomes)}</b>.</li><li>O fluxo está crescendo ou diminuindo? <b>${cresce ? "Crescendo" : "Diminuindo"}</b>.</li><li>Que corrente se opõe? A que cria um campo <b>${lado(-varia, nomes)}</b>: <b>${giro(-varia)}</b>, vista ${nomes[2]}.</li></ol>`;
  }
  // Uma seta em pé na tela, com o nome na ponta de trás. alto em pixels, com sinal: positivo para cima.
  function seta(g, x, y, alto, cor, nome, largura = 4) {
    if (Math.abs(alto) < 3) {
      D.disco(g, x, y, 3, cor);
      D.letra(g, nome, x, y + 18, { cor, tamanho: 13 });
      return;
    }
    D.seta(g, x, y + alto / 2, x, y - alto / 2, D.FUNDO, largura + 4);
    D.seta(g, x, y + alto / 2, x, y - alto / 2, cor, largura);
    D.letra(g, nome, x, y + (alto > 0 ? 1 : -1) * (Math.abs(alto) / 2 + 15), { cor, tamanho: 13, peso: 600 });
  }
  return { frase, cartao, giro, lado, seta, DEITADO };
})();
