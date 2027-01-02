// Nós iguais acesos: um halo em cada um, com a letra do grupo. A letra vale tanto quanto a cor.
const Halos = (() => {
  const D = Desenho;
  const LETRAS = ["P", "Q", "S", "T", "U", "W", "X", "Y", "Z"];
  const NUMEROS = ["", "", "dois", "três", "quatro", "cinco", "seis", "sete", "oito"];
  const CORES = [D.LARANJA, D.AZUL, D.BRANCO, "#a3a09b"];
  const DENTRO = ["rgb(255 155 113 / .22)", "rgb(134 182 214 / .2)", "rgb(241 240 238 / .16)", "rgb(163 160 155 / .18)"];
  const letraDe = k => LETRAS[k] || "N";

  // Desenha os halos e devolve a função que escreve as letras, para chamar depois do circuito.
  // lugar: Map nó → [x, y]. meio: nós na média de A e B.
  function desenhar(g, app, grupos, meio, lugar) {
    const { vista } = app;
    const letras = [];
    const raio = Math.max(15, 26 * vista.escala);
    const marcados = new Set();
    const marcar = (no, texto, k) => {
      const [x, y] = vista.paraTela(...lugar.get(no));
      const cor = CORES[Math.min(k, 3)];
      marcados.add(no);
      D.anel(g, x, y, raio, cor, 2, DENTRO[Math.min(k, 3)]);
      const lado = ladoLivre(app, lugar.get(no));
      letras.push(() => {
        D.disco(g, x, y, Math.max(4, 6 * vista.escala), cor);
        D.letra(g, texto, x + lado * raio * 1.15, y - raio * 1.05, { cor, tamanho: 18 * Math.max(0.8, Math.min(1.1, vista.escala)), peso: 600 });
      });
    };
    grupos.forEach((grupo, k) => grupo.forEach(no => marcar(no, `${letraDe(k)}${meio.has(no) ? " ½" : ""}`, k)));
    for (const no of meio) if (!marcados.has(no)) marcar(no, "½", 3);
    return () => letras.forEach(escreve => escreve());
  }
  // De que lado do nó há menos peças, para a letra não cair em cima de uma.
  function ladoLivre(app, [x, y]) {
    let direita = 0;
    for (const peca of app.desenho.pecas) {
      const ponta = Pecas.naPonta(peca, x, y);
      if (!ponta) continue;
      const [ox, oy] = ponta === 1 ? [peca.x2, peca.y2] : [peca.x1, peca.y1];
      if (oy <= y) direita += Math.sign(ox - x) * (oy < y && ox !== x ? 2 : 0.5);
    }
    return direita > 0 ? -1 : 1;
  }
  // Os três nós P têm o mesmo potencial; os três Q também.
  function frase(grupos) {
    const conta = n => NUMEROS[n] || n;
    const primeiro = `Os ${conta(grupos[0].length)} nós P têm o mesmo potencial`;
    if (grupos.length === 1) return `${primeiro}, porque trocar um pelo outro não muda o circuito.`;
    const outros = grupos.slice(1).map((grupo, k) => `os ${conta(grupo.length)} ${letraDe(k + 1)}`).join("; ");
    return `${primeiro}; ${outros} também. Trocar um pelo outro não muda o circuito.`;
  }
  // Um lugar para cada nó: o do terminal, ou o ponto onde chegam mais pontas.
  function lugares(lida) {
    const quantas = ponto => lida.pontas.get(Ligacoes.chave(...ponto));
    return new Map(lida.pontosDoNo.map((pontos, no) => [no, [...pontos].sort((p, q) => quantas(q) - quantas(p))[0]]));
  }
  return { desenhar, frase, lugares };
})();
