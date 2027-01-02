// As letras e os símbolos por cima do palco: nomes das setas, réguas e o campo que sai da tela.
const Letreiro = (() => {
  const D = Desenho;
  function criar(letreiro, lugarPalco, palco, app) {
    const g = letreiro.getContext("2d");
    const fixos = { textos: [], campo: null };
    // Os três eixos no canto, na direção em que aparecem agora.
    function eixosNoCanto(tela, w) {
      const passo = palco.metros(0.2);
      const [x0, y0] = palco.paraTela([0, 0, 0]);
      const pontas = ["x", "y", "z"].map((nome, k) => {
        const [x, y] = palco.paraTela([0, 1, 2].map(i => (i === k ? passo : 0)));
        return { nome, x: x - x0, y: y - y0 };
      });
      const maior = Math.max(...pontas.map(({ x, y }) => Math.hypot(x, y))) || 1;
      for (const { nome, x, y } of pontas) {
        const [dx, dy] = [x / maior * 26, y / maior * 26];
        D.traco(tela, [[w - 48, 50], [w - 48 + dx, 50 + dy]], D.CINZA, 1.6);
        const longe = Math.hypot(dx, dy) || 1;
        D.letra(tela, nome, w - 48 + dx + dx / longe * 10, 50 + dy + dy / longe * 10, { cor: D.SUAVE, tamanho: 12.5 });
      }
    }
    // Escreve na tela por cima do palco, ou em outra, para a imagem que se baixa.
    function letras(textos, tela = g) {
      const d = Math.min(devicePixelRatio || 1, 2);
      const [w, h] = [lugarPalco.clientWidth, lugarPalco.clientHeight];
      if (tela === g) {
        if (letreiro.width !== Math.round(w * d) || letreiro.height !== Math.round(h * d)) [letreiro.width, letreiro.height] = [Math.round(w * d), Math.round(h * d)];
        g.setTransform(d, 0, 0, d, 0, 0);
        g.clearRect(0, 0, w, h);
      }
      const cima = app.cima || !palco.tem3d;
      if (cima && fixos.campo) {
        for (const p of fixos.campo.lugares) Camara.simbolo(tela, ...palco.paraTela(p), fixos.campo.sai);
        D.letra(tela, `B, ${fixos.campo.sai ? "saindo da" : "entrando na"} tela`, w - 14, 18, { cor: D.SUAVE, tamanho: 13, lado: "right" });
      }
      if (!cima) eixosNoCanto(tela, w);
      const ocupados = [];
      // Números da régua cedem lugar uns aos outros e aos nomes.
      for (const texto of [...textos, ...fixos.textos]) {
        const [x0, y0] = palco.paraTela(texto.p);
        const largo = texto.texto.length * (texto.tamanho || 14) * 0.52;
        let [x, y] = [x0 + (texto.dx || 0), y0 + (texto.dy || 0)];
        if (x < -40 || y < -10 || x > w + 40 || y > h + 10) continue;
        // Nada fica cortado na beirada do palco.
        const [antes, depois] = { left: [0, largo], right: [largo, 0] }[texto.lado] || [largo / 2, largo / 2];
        x = Math.max(antes + 4, Math.min(w - depois - 4, x));
        const meio = texto.lado === "left" ? x + largo / 2 : texto.lado === "right" ? x - largo / 2 : x;
        const quadro = [meio - largo / 2, y - 8, meio + largo / 2, y + 8];
        const cede = texto.regua || texto.cede;
        if (cede && ocupados.some(o => quadro[0] < o[2] + 3 && quadro[2] > o[0] - 3 && quadro[1] < o[3] && quadro[3] > o[1])) continue;
        ocupados.push(quadro);
        D.letra(tela, texto.texto, x, y, { cor: texto.cor || D.BRANCO, tamanho: texto.tamanho || 14, lado: texto.lado || "center", peso: texto.regua ? 500 : 600 });
      }
    }
    return { letras, fixos };
  }
  return { criar };
})();
