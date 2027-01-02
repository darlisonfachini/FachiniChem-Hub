// A histerese: 400 domínios, cada um para cima ou para baixo, que viram em um campo próprio. A soma deles é M.
const Dominios = (() => {
  const { MU0, langevin } = Calculo;
  const LADO = 20;
  const POSITIVOS = [0.0627068, 0.189118, 0.318639, 0.453762, 0.597760, 0.755415, 0.934589, 1.15035, 1.43953, 1.95996];
  const Q = [...[...POSITIVOS].reverse().map(valor => -valor), ...POSITIVOS];
  // Ordens de grandeza de materiais comuns; a forma da curva é ilustrativa.
  const MATERIAIS = {
    ferro: { nome: "Ferro doce", sigla: "Fe", Br: 1, Hc: 80, Ms: 1.71e6 },
    aco: { nome: "Aço", sigla: "aço", Br: 0.9, Hc: 5e3, Ms: 1.5e6 },
    alnico: { nome: "Alnico 5", sigla: "AlNi", Br: 1.35, Hc: 55704.2, Ms: 1.12e6 },
    neodimio: { nome: "Neodímio (NdFeB)", sigla: "Nd", Br: 1.2, Hc: 9e5, Ms: 1.28e6 }
  };

  // Vizinhos viram juntos: os lugares são ordenados por um relevo suave, sempre o mesmo, e os domínios seguem essa ordem.
  const relevo = semente => Array.from({ length: LADO * LADO }, (_, n) => {
    const [x, y] = [n % LADO, Math.floor(n / LADO)];
    let soma = 0;
    for (let k = 1; k <= 7; k++) {
      const a = Math.sin(12.9898 * (k + semente) + 4.1) * 43758.5453 % 1;
      const b = Math.sin(78.233 * (k + semente) + 1.7) * 43758.5453 % 1;
      soma += Math.sin((a * x + b * y) * 0.62 + 9 * a * k) / (0.6 + 0.2 * k);
    }
    return soma;
  });
  function lugares() {
    const [grosso, fino] = [relevo(3), relevo(11)];
    const ordem = grosso.map((_, n) => n).sort((p, q) => grosso[p] - grosso[q] || p - q);
    const saida = Array(LADO * LADO);
    for (let j = 0; j < LADO; j++) {
      const grupo = ordem.slice(j * LADO, (j + 1) * LADO).sort((p, q) => fino[p] - fino[q] || p - q);
      grupo.forEach((lugar, k) => { saida[lugar] = { j, k }; });
    }
    return saida;
  }
  const LUGARES = lugares();
  // Em unidades de H_c: [campo em que sobe, campo em que desce, H_u, H_c do domínio].
  const LIMIARES = LUGARES.map(({ j, k }) => {
    const [hc, hu] = [1 + 0.35 * Q[j], 0.15 * Q[k]];
    return { sobe: hu + hc, desce: hu - hc, hu, hc };
  });

  // estado: um texto com 400 sinais, "+" ou "-", na ordem dos lugares.
  const desmagnetizado = () => LIMIARES.map(({ hu }) => (hu < 0 ? "+" : "-")).join("");
  const todos = sinal => sinal.repeat(LADO * LADO);
  // Leva o campo até H em linha reta. Devolve o estado novo e o calor dos que viraram, em J/m³.
  function levar(estado, H, dados) {
    const h = H / dados.Hc;
    let calor = 0;
    let novo = "";
    for (let n = 0; n < LIMIARES.length; n++) {
      const { sobe, desce, hc } = LIMIARES[n];
      const agora = h >= sobe ? "+" : h <= desce ? "-" : estado[n];
      if (agora !== estado[n]) calor += 2 * dados.Br / LIMIARES.length * hc * dados.Hc;
      novo += agora;
    }
    return { estado: novo, calor };
  }
  // Por onde o material passa se o campo for daqui até o fim, em linha reta: [{ H, media }]. Serve para achar o ponto mais
  // perto do mouse sem virar domínio nenhum. Cada domínio vira uma vez só, no primeiro passo depois do seu limiar.
  function caminho(estado, H, fim, dados, passo = 0.02) {
    const [de, ate] = [H / dados.Hc, fim / dados.Hc];
    if (ate === de) return [{ H, media: media(estado) }];
    const sobe = ate > de;
    const passos = Math.max(1, Math.ceil(Math.abs(ate - de) / passo));
    const viram = Array(passos + 1).fill(0);
    LIMIARES.forEach((limiar, n) => {
      if (estado[n] === (sobe ? "+" : "-")) return;
      const k = Math.ceil(((sobe ? limiar.sobe : limiar.desce) - de) / (ate - de) * passos);
      if (k <= passos) viram[Math.max(0, k)]++;
    });
    let soma = media(estado);
    return viram.map((quantos, k) => {
      soma += (sobe ? 2 : -2) * quantos / LIMIARES.length;
      return { H: k === passos ? fim : H + (fim - H) * k / passos, media: soma };
    });
  }
  const media = estado => {
    let soma = 0;
    for (const sinal of estado) soma += sinal === "+" ? 1 : -1;
    return soma / estado.length;
  };
  const deMedia = (parte, H, { Br, Hc, Ms }) => Br / MU0 * parte + (Ms - Br / MU0) * langevin(H / (2 * Hc));
  const magnetizacao = (estado, H, dados) => deMedia(media(estado), H, dados);
  const inducao = (estado, H, dados) => MU0 * (H + magnetizacao(estado, H, dados));
  const calorDoCiclo = ({ Br, Hc }) => 4 * Br * Hc;
  // O ciclo inteiro, de +3 H_c a −3 H_c e de volta, e a primeira vez, a partir do material desmagnetizado.
  function curvas(dados, passos = 240) {
    const fim = 3 * dados.Hc;
    const passeio = (estado, de, ate) => Array.from({ length: passos + 1 }, (_, k) => {
      const H = de + (ate - de) * k / passos;
      estado = levar(estado, H, dados).estado;
      return { H, M: magnetizacao(estado, H, dados), B: inducao(estado, H, dados) };
    });
    return { desce: passeio(todos("+"), fim, -fim), sobe: passeio(todos("-"), -fim, fim), primeira: passeio(desmagnetizado(), 0, fim) };
  }
  // O campo que zera M na descida. Difere um pouco do H_c do modelo: a parte reversível ajuda.
  function coercitivoMedido(dados) {
    let [a, b] = [0, -3 * dados.Hc];
    for (let k = 0; k < 60; k++) {
      const meio = (a + b) / 2;
      if (magnetizacao(levar(todos("+"), meio, dados).estado, meio, dados) > 0) a = meio;
      else b = meio;
    }
    return Math.abs((a + b) / 2);
  }
  // Um laço menor, entre +h e −h, em unidades de H_c: o calor de uma volta, em J/m³.
  function calorDoLaco(dados, h) {
    const cima = levar(desmagnetizado(), h * dados.Hc, dados);
    const baixo = levar(cima.estado, -h * dados.Hc, dados);
    return baixo.calor + levar(baixo.estado, h * dados.Hc, dados).calor;
  }
  // Os extremos para desmagnetizar: 5% menores a cada volta inteira, até o quase nada. A redução se divide entre a ida e a
  // volta: com os dois lados iguais, o último a passar deixaria a sua marca.
  function encolhendo(Hc, comeco) {
    const lista = [];
    let sinal = 1;
    for (let alto = comeco; alto > 0.25 * Hc; alto *= Math.sqrt(0.95)) {
      lista.push(sinal * alto);
      sinal = -sinal;
    }
    return [...lista, 0];
  }
  return { LADO, LIMIARES, MATERIAIS, desmagnetizado, todos, levar, caminho, media, deMedia, magnetizacao, inducao, calorDoCiclo, curvas, coercitivoMedido, calorDoLaco, encolhendo };
})();
