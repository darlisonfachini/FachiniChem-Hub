// As cenas vivas das ferramentas de Termoquímica. Entram na mesma lista de js/cenas.js, sem mexer naquele arquivo.
// Carregue depois de cenas.js e antes de topo.js ou de arvore.js.
//
// Cada cena desenha em volta do ponto (0, 0), em um espaço de 340 por 280, com y para baixo, e recebe:
//   v: quanto a janela está aberta, de 0 a 1    t, dt: tempo e passo, em segundos
//   manda: o mouse está comandando              X, Y: onde ele está, no espaço da cena
// Com dt = 0 a cena fica parada como estava. Ela devolve as duas linhas de leitura da janela aberta.
(() => {
  const { SINAL, TEXTO, APOIO, CINZA, limita, mistura, suave, num } = DESENHO;
  const { sin, cos, exp, max, min } = Math;
  let g; // a tela da cena da vez

  // ---- Peças comuns
  const ponto = (x, y, raio, cor) => {
    g.fillStyle = cor;
    g.beginPath();
    g.arc(x, y, max(0, raio), 0, 7);
    g.fill();
  };
  const risco = (pontos, cor, largura = 2, tracejado = []) => {
    g.strokeStyle = cor;
    g.lineWidth = largura;
    g.lineJoin = g.lineCap = 'round';
    g.setLineDash(tracejado);
    g.beginPath();
    for (const [x, y] of pontos) g.lineTo(x, y);
    g.stroke();
    g.setLineDash([]);
  };
  const letra = (texto, x, y, cor = APOIO, tamanho = 12, lado = 'center') => {
    g.font = `500 ${tamanho}px "IBM Plex Sans", sans-serif`;
    g.textAlign = lado;
    g.fillStyle = cor;
    g.fillText(texto, x, y);
  };
  // Aproxima v do alvo: quase na hora sob o mouse, devagar sozinha. Com dt = 0, não anda.
  const segue = (v, alvo, dt, manda) => v + (alvo - v) * (1 - exp(-dt * (manda ? 45 : 7)));

  // ==== Calorimetria e curva de aquecimento (modelo pronto) ====
  // Os mesmos 10 g fictícios da ferramenta, de −40 a 140 °C. O mouse escolhe o calor fornecido.
  const calorimetria = (() => {
    const Q = [0, 800, 1800, 3800, 5800, 6600]; // J acumulados no fim de cada trecho
    const T = [-40, 0, 0, 100, 100, 140];       // °C
    const FASES = ['sólido', 'líquido', 'vapor'];
    const x = q => -145 + q / 6600 * 290;
    const y = temperatura => 40 - (temperatura + 40) / 180 * 150;
    // Vinte partículas em uma caixa. Cada uma muda de fase quando chega a vez dela.
    const N = 20;
    let q = 2600;
    let tempo = 0;

    function estado() {
      const i = min(4, max(0, Q.findIndex(fim => q < fim) - 1));
      const trecho = q >= 6600 ? 4 : i;
      const parte = limita((q - Q[trecho]) / (Q[trecho + 1] - Q[trecho]));
      const temperatura = mistura(T[trecho], T[trecho + 1], parte);
      // 0 = tudo sólido, 1 = tudo líquido, 2 = tudo vapor
      const fase = [0, parte, 1, 1 + parte, 2][trecho];
      return { trecho, temperatura, fase };
    }
    function particulas(fase, temperatura) {
      const agita = 1 + (temperatura + 40) / 180 * 1.6;
      for (let i = 0; i < N; i++) {
        const coluna = i % 10;
        const linha = Math.floor(i / 10);
        const solido = [-63 + coluna * 14, 120 - linha * 14];
        const liquido = [-135 + (i * 7 % N) * 14.2 + 5 * sin(tempo * 1.1 + i * 2), 121 - (i * 7 % N * 5 % 3) * 11 + 2 * sin(tempo * 1.7 + i)];
        const vapor = [135 * sin(tempo * .5 + i * 2.4), 96 + 32 * cos(tempo * .7 + i * 1.7)];
        const derrete = suave(limita(fase * N - i));
        const ferve = suave(limita((fase - 1) * N - i));
        const treme = 1.1 * agita;
        const px = mistura(mistura(solido[0], liquido[0], derrete), vapor[0], ferve) + treme * sin(tempo * 9 + i * 5) * .5;
        const py = mistura(mistura(solido[1], liquido[1], derrete), vapor[1], ferve) + treme * cos(tempo * 8 + i * 3) * .5;
        ponto(px, py, 5, ferve > .5 ? SINAL : derrete > .5 ? APOIO : TEXTO);
      }
    }
    return ({ t, dt, X, manda }) => {
      const alvo = manda ? limita((X + 145) / 290) * 6600 : 3300 + 3200 * sin(t * .35);
      q = segue(q, alvo, dt, manda);
      tempo += dt;
      const { trecho, temperatura, fase } = estado();

      risco([[-145, -124], [-145, 46], [150, 46]], CINZA, 1.4);
      letra('T', -134, -114, APOIO, 13, 'left');
      letra('calor', 150, 62, APOIO, 12, 'right');
      for (const patamar of [1, 3]) risco([[x(Q[patamar]), y(T[patamar])], [x(Q[patamar + 1]), y(T[patamar])]], SINAL, 9);
      risco(Q.map((calor, i) => [x(calor), y(T[i])]), TEXTO, 3);
      ponto(x(q), y(temperatura), 8, SINAL);

      risco([[-150, 74], [-150, 132], [150, 132], [150, 74]], CINZA, 1.6);
      particulas(fase, temperatura);

      const inteira = trecho % 2 === 0;
      const antes = Math.floor(fase);
      const nova = 10 * (fase - antes);
      const leitura = inteira || nova < .05 || nova > 9.95
        ? `10 g de ${FASES[Math.round(fase)]}`
        : `${num(10 - nova)} g de ${FASES[antes]}, ${num(nova)} g de ${FASES[antes + 1]}`;
      return [`T = ${num(temperatura, 0)} °C`, leitura];
    };
  })();

  // Ponta de seta em (x, y), apontando para baixo (1) ou para cima (−1).
  const ponta = (x, y, sentido, cor) => risco([[x - 6, y - 8 * sentido], [x, y], [x + 6, y - 8 * sentido]], cor, 2.6);
  // Vai e volta de 0 a 1, devagar nas pontas, sem pulo quando recomeça.
  const vaivem = (t, ritmo) => .5 - .5 * cos(t * ritmo);
  const sinal = (valor, casas = 1) => (valor > 0 ? '+' : '') + num(valor, casas);

  // ==== Termoquímica de reações ====
  // N₂(g) + 3 H₂(g) → 2 NH₃(g), com os ΔH° e ΔS° da ferramenta, tratados como constantes. O mouse escolhe T.
  const reacoes = (() => {
    const H = -92.22, S = -0.198762; // kJ/mol e kJ/(mol·K)
    const x = temperatura => -120 + (temperatura - 200) / 500 * 262;
    const y = energia => 4 - energia * 1.55;
    const dG = temperatura => H - temperatura * S;
    const vira = H / S; // 464 K
    let T = 298;
    return ({ t, dt, X, manda }) => {
      const alvo = manda ? 200 + limita((X + 120) / 262) * 500 : 200 + 500 * vaivem(t + 1.9, .35);
      T = segue(T, alvo, dt, manda);
      const valor = dG(T);
      risco([[-120, -104], [-120, 104]], CINZA, 1.6);
      risco([[-120, y(0)], [148, y(0)]], CINZA, 1.6, [5, 5]);
      letra('ΔG', -128, -108, APOIO, 14, 'left');
      letra('0', -130, y(0) + 5, APOIO, 13, 'right');
      letra('T', 146, y(0) + 18, APOIO, 14, 'right');
      // Abaixo de zero a reta é clara. Acima, a síntese deixa de ser favorável nas condições padrão.
      risco([[x(200), y(dG(200))], [x(700), y(dG(700))]], TEXTO, 4);
      risco([[x(T), y(0)], [x(T), y(valor)]], SINAL, 9);
      ponto(x(vira), y(0), 5, APOIO);
      letra(`${num(vira, 0)} K`, x(vira) - 8, y(0) - 12, APOIO, 13, 'right');
      ponto(x(T), y(valor), 9, SINAL);
      letra('N₂ + 3 H₂ → 2 NH₃', 148, 92, TEXTO, 14, 'right');
      letra('ΔH e ΔS constantes', 148, 112, APOIO, 12, 'right');
      return [`ΔG = ${sinal(valor)} kJ/mol`, `a ${num(T, 0)} K, com ΔH e ΔS fixos`];
    };
  })();

  // ==== Lei de Hess ====
  // C → CO₂ direto, à esquerda, e C → CO → CO₂ em degraus. O mouse leva a bolinha pelos degraus.
  const hess = (() => {
    const NIVEIS = [0, -110.525, -393.509]; // kJ/mol
    const y = energia => -98 - energia * .5;
    // Patamar, descida, patamar, descida, patamar. As descidas são inclinadas, para a bolinha ficar sob o mouse.
    const PASSOS = [[-70, 0], [-25, 0], [0, 1], [50, 1], [92, 2], [148, 2]];
    let px = -70;
    const altura = lugar => {
      const i = max(0, PASSOS.findIndex(([fim]) => lugar <= fim) - 1);
      const [x0, a] = PASSOS[i];
      const [x1, b] = PASSOS[i + 1];
      return y(mistura(NIVEIS[a], NIVEIS[b], limita((lugar - x0) / (x1 - x0))));
    };
    return ({ t, dt, X, manda }) => {
      const alvo = manda ? limita(X, -70, 148) : -70 + 218 * vaivem(t, .5);
      px = segue(px, alvo, dt, manda);
      risco([[-148, y(0)], [148, y(0)]], CINZA, 1.2, [4, 6]);
      risco([[-148, y(NIVEIS[2])], [148, y(NIVEIS[2])]], CINZA, 1.2, [4, 6]);
      // O caminho direto
      risco([[-112, y(0) + 4], [-112, y(NIVEIS[2]) - 5]], SINAL, 5);
      ponta(-112, y(NIVEIS[2]) - 3, 1, SINAL);
      letra(num(NIVEIS[2]), -102, 6, SINAL, 14, 'left');
      // O caminho em degraus
      risco(PASSOS.map(([lugar, nivel]) => [lugar, y(NIVEIS[nivel])]), TEXTO, 4);
      letra('C + O₂', -112, y(0) - 10, TEXTO, 14);
      letra('CO + ½ O₂', 24, y(NIVEIS[1]) - 12, TEXTO, 14, 'left');
      letra('CO₂', 120, y(NIVEIS[2]) + 22, TEXTO, 14);
      letra('−110,5', -24, -62, APOIO, 13, 'right');
      letra('−283,0', 84, 24, APOIO, 13, 'left');
      ponto(px, altura(px), 9, SINAL);
      return ['−110,5 − 283,0 = −393,5', 'o mesmo ΔH pelos dois caminhos'];
    };
  })();

  // ==== Combustão e combustíveis ====
  // Altura da chama proporcional ao PCI. As bolinhas são o CO₂ por MJ. O mouse troca o combustível.
  const combustao = (() => {
    // [nome curto, fórmula, PCI em MJ/kg, g de CO₂ por MJ de PCI], da tabela da ferramenta
    const LISTA_DELES = [['hidrogênio', 'H₂', 119.9494, 0], ['metano', 'CH₄', 50.0109, 54.852], ['etano', 'C₂H₆', 47.4816, 61.648], ['acetileno', 'C₂H₂', 48.2198, 70.104],
      ['etanol', 'C₂H₅OH', 26.8024, 71.284], ['metanol', 'CH₃OH', 19.9261, 68.929], ['CO', 'CO', 10.1027, 155.521]];
    const N = LISTA_DELES.length;
    const x = i => -132 + i * 44;
    let lugar = 1;
    let pci = 50.0109;
    let gas = 54.852;
    let tempo = 0;
    function chama(altura, largura, cor, balanco) {
      const base = 86;
      g.fillStyle = cor;
      g.beginPath();
      g.moveTo(0, base);
      g.bezierCurveTo(-largura, base, -largura * 1.05, base - altura * .45, balanco * .4 - largura * .2, base - altura * .72);
      g.quadraticCurveTo(balanco * .7, base - altura * .85, balanco, base - altura);
      g.quadraticCurveTo(balanco * .7 + largura * .3, base - altura * .75, largura * .72, base - altura * .5);
      g.bezierCurveTo(largura * 1.1, base - altura * .25, largura, base, 0, base);
      g.fill();
    }
    return ({ t, dt, X, manda }) => {
      const alvo = manda ? limita((X + 132) / 44, 0, N - 1) : (N - 1) * vaivem(t + 1.8, .22);
      lugar = segue(lugar, alvo, dt, manda);
      const i = Math.round(lugar);
      const [nome, , valor, co2] = LISTA_DELES[i];
      pci = segue(pci, valor, dt, false);
      gas = segue(gas, co2, dt, false);
      tempo += dt;
      // CO₂ subindo: uma bolinha para cada 10 g/MJ.
      const quantas = gas / 10;
      for (let k = 0; k < 16; k++) {
        const cheia = limita(quantas - k);
        if (!cheia) continue;
        const sobe = (tempo * .16 + k * .618) % 1;
        const lado = k % 2 ? 1 : -1;
        const cx = lado * (48 + (k * 37 % 80)) + 6 * sin(tempo * 1.3 + k);
        const some = min(1, sobe * 6, (1 - sobe) * 5);
        ponto(cx, 78 - sobe * 190, 7.5 * cheia * some, APOIO);
      }
      const altura = pci * 1.55;
      const balanco = 5 * sin(tempo * 2.3);
      chama(altura, 16 + altura * .13, SINAL, balanco);
      chama(altura * .5, (16 + altura * .13) * .5, TEXTO, balanco * .5);
      risco([[-24, 90], [24, 90]], CINZA, 5);
      risco([[x(0), 112], [x(N - 1), 112]], CINZA, 2);
      for (let k = 0; k < N; k++) ponto(x(k), 112, k === i ? 5 : 4, k === i ? TEXTO : CINZA);
      ponto(x(lugar), 112, 8, SINAL);
      letra(LISTA_DELES[i][1], limita(x(i), -118, 118), 134, TEXTO, 14);
      return [`PCI = ${num(valor)} MJ/kg`, `${nome}: ${num(co2)} g de CO₂/MJ`];
    };
  })();

  // ==== Ciclo de Born-Haber ====
  // Os degraus do NaCl, em kJ/mol. O mouse escolhe o degrau. No último, os íons se encaixam na rede.
  const bornHaber = (() => {
    const ETAPAS = [[107.32, 'atomização do Na'], [121.679, 'atomização do Cl'], [502.038, '1ª ionização do Na'], [-354.809, '1ª captura do Cl'], [-787.381, 'formação da rede']];
    const NIVEIS = [0];
    for (const [valor] of ETAPAS) NIVEIS.push(NIVEIS.at(-1) + valor);
    const LARGO = 58;
    const x = i => -145 + i * LARGO;
    const y = energia => 40 - energia * .205;
    let lugar = 2.5;
    // Cada degrau: metade parado no nível de partida, metade subindo ou descendo.
    const altura = onde => {
      const i = min(4, Math.floor(onde));
      return y(mistura(NIVEIS[i], NIVEIS[i + 1], limita((onde - i - .3) / .4)));
    };
    function rede(junto) {
      for (let i = 0; i < 12; i++) {
        const coluna = i % 4;
        const linha = Math.floor(i / 4);
        const longe = 1 - junto;
        const cx = -88 + (coluna - 1.5) * mistura(20, 37, longe) + 3 * longe * sin(i * 2.6);
        const cy = 98 + (linha - 1) * mistura(20, 27, longe) + 4 * longe * cos(i * 1.7);
        const sodio = (coluna + linha) % 2 === 0;
        ponto(cx, cy, sodio ? 7 : 11, sodio ? SINAL : APOIO);
      }
    }
    return ({ t, dt, X, manda }) => {
      const alvo = manda ? limita((X + 145) / LARGO, 0, 4.999) : 4.999 * vaivem(t + 3, .28);
      lugar = segue(lugar, alvo, dt, manda);
      const i = min(4, Math.floor(lugar));
      risco([[-145, y(0)], [145, y(0)]], CINZA, 1.4, [5, 5]);
      for (let k = 0; k < 5; k++) {
        const cor = k === i ? SINAL : TEXTO;
        risco([[x(k), y(NIVEIS[k])], [x(k + .3), y(NIVEIS[k])], [x(k + .7), y(NIVEIS[k + 1])], [x(k + 1), y(NIVEIS[k + 1])]], cor, k === i ? 5 : 3);
      }
      letra('Na(s) + ½ Cl₂(g)', -145, y(0) - 62, APOIO, 13, 'left');
      letra('NaCl(s)', 106, y(NIVEIS[5]) + 4, TEXTO, 14, 'right');
      rede(suave(limita((lugar - 4.2) / .6)));
      ponto(x(lugar), altura(lugar), 9, SINAL);
      return [`${sinal(ETAPAS[i][0])} kJ/mol`, ETAPAS[i][1]];
    };
  })();

  // ==== ΔH por energias de ligação ====
  // H₂ + Cl₂ → 2 HCl: quebrar absorve 679,3 kJ/mol e formar libera 863,9. O mouse avança ou volta a reação.
  const ligacoes = (() => {
    const SOBE = 679.288, FIM = -184.614; // kJ/mol
    const x = s => -140 + 280 * s;
    const y = energia => 92 - energia * .098;
    const energia = s => (s < .5 ? SOBE * suave(limita((s - .08) / .34)) : mistura(SOBE, FIM, suave(limita((s - .58) / .34))));
    // Posições de H, H, Cl, Cl: nas moléculas, soltos e nos produtos.
    const ANTES = [[-98, -96], [-66, -96], [40, -96], [90, -96]];
    const SOLTOS = [[-112, -96], [-36, -96], [30, -96], [110, -96]];
    const DEPOIS = [[-98, -96], [50, -96], [-59, -96], [89, -96]];
    let s = .2;
    return ({ t, dt, X, manda }) => {
      const alvo = manda ? limita((X + 140) / 280) : vaivem(t + 1, .4);
      s = segue(s, alvo, dt, manda);
      const quebra = suave(limita((s - .08) / .34));
      const forma = suave(limita((s - .58) / .34));
      const onde = ANTES.map((p, i) => [0, 1].map(k => mistura(mistura(p[k], SOLTOS[i][k], quebra), DEPOIS[i][k], forma)));
      // Ao trocar de par, o H e o Cl do meio passam um por cima do outro.
      onde[1][1] -= 26 * sin(forma * Math.PI);
      onde[2][1] += 26 * sin(forma * Math.PI);
      const liga = (a, b, forca) => forca > .02 && risco([onde[a], onde[b]], SINAL, 7 * forca);
      liga(0, 1, 1 - quebra);
      liga(2, 3, 1 - quebra);
      liga(0, 2, forma);
      liga(1, 3, forma);
      onde.forEach(([cx, cy], i) => {
        ponto(cx, cy, i < 2 ? 13 : 20, i < 2 ? TEXTO : APOIO);
        letra(i < 2 ? 'H' : 'Cl', cx, cy + 5, '#0a0a09', 14);
      });
      const perfil = [];
      for (let k = 0; k <= 56; k++) perfil.push([x(k / 56), y(energia(k / 56))]);
      risco([[-145, y(0)], [145, y(0)]], CINZA, 1.4, [5, 5]);
      risco(perfil, TEXTO, 3.4);
      letra('+679,3', -92, 38, APOIO, 13, 'right');
      letra('−863,9', 92, 38, APOIO, 13, 'left');
      ponto(x(s), y(energia(s)), 9, SINAL);
      return ['ΔH = −184,6 kJ/mol', 'absorve 679,3, libera 863,9'];
    };
  })();

  const LISTA = {
    // A chave é o nome exato da ferramenta em js/ferramentas.js.
    'Calorimetria e curva de aquecimento': calorimetria,
    'Termoquímica de reações': reacoes,
    'Lei de Hess': hess,
    'Combustão e combustíveis': combustao,
    'Ciclo de Born-Haber': bornHaber,
    'ΔH por energias de ligação': ligacoes
  };
  const { tem, desenha } = CENAS;
  CENAS.tem = nome => nome in LISTA || tem(nome);
  CENAS.desenha = (nome, tela, estado) => {
    if (!(nome in LISTA)) return desenha(nome, tela, estado);
    g = tela;
    return LISTA[nome](estado);
  };
})();
