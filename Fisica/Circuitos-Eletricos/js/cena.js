// A cena viva desta ferramenta, para o topo da página e para a página inicial do site. Usa as peças de ../../Hub/js/cenas.js
// e entra na mesma lista, sem mexer naquele arquivo. Sem a pasta Hub ao lado, não faz nada e fica a figura parada.
//
// A função cena desenha em volta do ponto (0, 0), em um espaço de 340 por 280, com y para baixo. Ela recebe:
//   t, dt: tempo e passo, em segundos. Com dt = 0, tem de ficar parada como estava.
//   manda: o mouse está comandando.   X, Y: onde ele está, no espaço da cena.
// Devolve as duas linhas de leitura, que aparecem na página inicial.
if (typeof CENAS !== "undefined" && typeof DESENHO !== "undefined") (() => {
  const NOME = "Circuitos Elétricos"; // o nome exato da ferramenta no site
  const { SINAL, TEXTO, APOIO, CINZA, limita, num } = DESENHO; // laranja, branco, cinza claro, cinza; limitar; número em português
  let g; // a tela da vez
  const ponto = (x, y, raio, cor) => {
    g.fillStyle = cor;
    g.beginPath();
    g.arc(x, y, raio, 0, 7);
    g.fill();
  };
  const risco = (pontos, cor, largura = 2, tracejado = []) => {
    g.strokeStyle = cor;
    g.lineWidth = largura;
    g.lineJoin = g.lineCap = "round";
    g.setLineDash(tracejado);
    g.beginPath();
    for (const [x, y] of pontos) g.lineTo(x, y);
    g.stroke();
    g.setLineDash([]);
  };
  const letra = (texto, x, y, cor = APOIO, tamanho = 13, lado = "center") => {
    g.font = `500 ${tamanho}px "IBM Plex Sans", sans-serif`;
    g.textAlign = lado;
    g.fillStyle = cor;
    g.fillText(texto, x, y);
  };
  // Aproxima do alvo: quase na hora sob o mouse, devagar sozinha.
  const segue = (valor, alvo, dt, manda) => valor + (alvo - valor) * (1 - Math.exp(-dt * (manda ? 45 : 7)));

  // A escada: cada célula é menor que a anterior, até o ponto de fuga, à direita.
  const CELULAS = 12;
  const ENCOLHE = 0.8;
  const FUGA = 158;
  const lugarX = n => FUGA - 300 * ENCOLHE ** n;
  const metade = n => 74 * ENCOLHE ** n;
  // Zigue-zague do resistor entre dois pontos, com fio nas pontas.
  function resistor([x1, y1], [x2, y2], tamanho, cor, largura) {
    const pontos = [[x1, y1]];
    const d = Math.hypot(x2 - x1, y2 - y1);
    const [ux, uy] = [(x2 - x1) / d, (y2 - y1) / d];
    for (let n = 0; n <= 7; n++) {
      const longe = d * (0.27 + 0.46 * n / 7);
      const lado = n === 0 || n === 7 ? 0 : n % 2 ? tamanho : -tamanho;
      pontos.push([x1 + ux * longe - uy * lado, y1 + uy * longe + ux * lado]);
    }
    risco([...pontos, [x2, y2]], cor, largura);
  }
  // Escada de n células, em R: a última é R + R; cada outra soma R ao paralelo de R com o resto.
  const valor = n => (n <= 1 ? 2 : 1 + valor(n - 1) / (1 + valor(n - 1)));
  // Parte da corrente que desce em cada degrau.
  function descidas(n) {
    let resta = 1;
    return Array.from({ length: n }, (_, k) => {
      const depois = n - 1 - k;
      const desce = depois ? resta * valor(depois) / (1 + valor(depois)) : resta;
      resta -= desce;
      return desce;
    });
  }
  // Onde está um pontinho que desce no degrau k: parte vai de 0 a 1, da entrada de cima à de baixo.
  function noCaminho(k, parte) {
    const total = 2 * (k + 1) + 1;
    const passo = parte * total;
    if (passo < k + 1) return [lugarX(passo), -metade(passo)];
    if (passo > k + 2) return [lugarX(total - passo), metade(total - passo)];
    return [lugarX(k + 1), metade(k + 1) * (2 * (passo - k - 1) - 1)];
  }
  const pontinhos = Array.from({ length: 34 }, (_, n) => ({ sorte: (n * 0.618034 + 0.05) % 1, parte: (n * 0.3819 + 0.02) % 1 }));

  let quantas = 5;
  let relogio = 0;
  function cena({ dt, X, manda }) {
    relogio += dt;
    const sozinha = 6.5 - 5.5 * Math.cos(relogio * 0.35);
    quantas = segue(quantas, manda ? 1 + 11 * limita((X + 140) / 280, 0, 1) : sozinha, dt, manda);
    const n = limita(Math.round(quantas), 1, CELULAS);
    for (let k = CELULAS - 1; k >= 0; k--) {
      const acesa = limita(quantas - k + 0.5, 0, 1);
      const cor = acesa > 0.5 ? TEXTO : CINZA;
      const grossa = Math.max(0.6, 2.6 * ENCOLHE ** k);
      g.globalAlpha = (0.28 + 0.72 * acesa) * (1 - 0.04 * k);
      const [x, depois, y, menor] = [lugarX(k), lugarX(k + 1), metade(k), metade(k + 1)];
      resistor([x, -y], [depois, -menor], 8 * ENCOLHE ** k, cor, grossa);
      resistor([depois, -menor], [depois, menor], 8 * ENCOLHE ** k, cor, grossa);
      risco([[x, y], [depois, menor]], cor, grossa);
    }
    g.globalAlpha = 1;
    const partes = descidas(n);
    for (const pontinho of pontinhos) {
      let k = 0;
      let soma = partes[0];
      while (k < n - 1 && pontinho.sorte > soma) soma += partes[++k];
      pontinho.parte = (pontinho.parte + dt * 0.75 / (2 * k + 3)) % 1;
      const [x, y] = noCaminho(k, pontinho.parte);
      ponto(x, y, Math.max(1.1, 3.6 * (FUGA - x) / 300), SINAL);
    }
    for (const y of [-metade(0), metade(0)]) ponto(lugarX(0), y, 5.5, SINAL);
    const leitura = `${n} ${n === 1 ? "célula" : "células"}: ${num(valor(n), 4)} R`;
    const infinita = `infinitas: φ·R = ${num((1 + Math.sqrt(5)) / 2, 4)} R`;
    letra(`${num(valor(n), 4)} R`, 0, 122, TEXTO, 30);
    return [leitura, infinita];
  }

  const { tem, desenha } = CENAS;
  CENAS.tem = nome => nome === NOME || tem(nome);
  CENAS.desenha = (nome, tela, estado) => {
    if (nome !== NOME) return desenha(nome, tela, estado);
    g = tela;
    return cena(estado);
  };
})();
