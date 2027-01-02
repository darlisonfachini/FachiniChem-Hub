// A cena desta ferramenta, para o topo da página e a janela do Hub. Usa as peças de ../../Hub/js/cenas.js e entra na
// mesma lista, sem mexer naquele arquivo. Sem a pasta Hub ao lado, não faz nada e fica a figura parada.
// Dois átomos de H se aproximam: o orbital ligante desce e o antiligante sobe. O mouse escolhe a distância.
if (typeof CENAS !== "undefined" && typeof DESENHO !== "undefined") (() => {
  const NOME = "Orbitais moleculares no navegador"; // o nome exato da ferramenta em Hub/js/ferramentas.js
  const { SINAL, TEXTO, APOIO, CINZA, limita, num } = DESENHO;
  const AZUL = "#7fb2ff";
  let perto = 0.5; // 0: longe, 1: na distância da ligação
  let g;

  function nuvem(x, y, raio, cor, forca) {
    const tinta = g.createRadialGradient(x, y, 0, x, y, raio);
    const comForca = valor => cor + Math.round(255 * forca * valor).toString(16).padStart(2, "0");
    tinta.addColorStop(0, comForca(1));
    tinta.addColorStop(0.55, comForca(0.45));
    tinta.addColorStop(1, comForca(0));
    g.fillStyle = tinta;
    g.beginPath();
    g.arc(x, y, raio, 0, 7);
    g.fill();
  }
  function nivel(x, y, largura, cor, tracejado) {
    g.strokeStyle = cor;
    g.lineWidth = 3;
    g.setLineDash(tracejado ? [6, 4] : []);
    g.beginPath();
    g.moveTo(x - largura / 2, y);
    g.lineTo(x + largura / 2, y);
    g.stroke();
    g.setLineDash([]);
  }
  function seta(x, y, sentido) {
    g.strokeStyle = SINAL;
    g.lineWidth = 2.2;
    g.beginPath();
    g.moveTo(x, y + 11 * sentido);
    g.lineTo(x, y - 11 * sentido);
    g.lineTo(x - 4, y - 5 * sentido);
    g.stroke();
  }
  function letra(texto, x, y, cor) {
    g.font = '500 14px "IBM Plex Sans", sans-serif';
    g.textAlign = "center";
    g.fillStyle = cor;
    g.fillText(texto, x, y);
  }

  function cena({ v, t, dt, manda, X }) {
    const alvo = manda ? limita((X + 150) / 300, 0, 1) : 0.5 - 0.5 * Math.cos(t * 0.7);
    perto += (alvo - perto) * (1 - Math.exp(-dt * (manda ? 30 : 6)));
    const meia = 62 - 36 * perto;
    const abre = 52 * perto;
    for (const [y, outro] of [[-88, AZUL], [88, SINAL]]) {
      nuvem(-meia, y, 46, SINAL, 0.8);
      nuvem(meia, y, 46, outro, 0.8);
      if (outro === SINAL) nuvem(0, y, 40, SINAL, 0.7 * perto);
      g.fillStyle = TEXTO;
      for (const x of [-meia, meia]) { g.beginPath(); g.arc(x, y, 3.5, 0, 7); g.fill(); }
    }
    nivel(-112, 0, 48, CINZA);
    nivel(112, 0, 48, CINZA);
    nivel(0, -abre * 0.62, 58, APOIO, true);
    nivel(0, abre * 0.5, 58, SINAL);
    seta(-7, abre * 0.5, 1);
    seta(7, abre * 0.5, -1);
    letra("H", -112, 20, APOIO);
    letra("H", 112, 20, APOIO);
    // Longe, os dois níveis quase coincidem, e os nomes ficariam um sobre o outro.
    g.globalAlpha = limita((perto - 0.25) / 0.15, 0, 1);
    letra("σ*", 46, -abre * 0.62 + 5, APOIO);
    letra("σ", 46, abre * 0.5 + 5, SINAL);
    g.globalAlpha = 1;
    const distancia = 2.6 - 1.86 * perto;
    return [`H–H a ${num(distancia, 2)} Å`, perto > 0.5 ? "σ cheio desce: há ligação" : "longe: quase sem interação"];
  }

  const { tem, desenha } = CENAS;
  CENAS.tem = nome => nome === NOME || tem(nome);
  CENAS.desenha = (nome, tela, estado) => {
    if (nome !== NOME) return desenha(nome, tela, estado);
    g = tela;
    return cena(estado);
  };
})();
