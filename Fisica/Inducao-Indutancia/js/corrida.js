// O tempo de um experimento: anda, para, volta pelo cursor do osciloscópio e guarda os últimos 20 s.
const Corrida = (() => {
  const { max, min, abs } = Math;
  const RITMOS = [[1, "1×"], [0.25, "¼"], [0.1, "¹⁄₁₀"]];
  const GUARDA = 20; // segundos de tela
  let ritmo = 0; // o mesmo para todos os experimentos

  // andar(dt, t) → { fi, eps, ... }: um passo do experimento, em segundos dele. dt = 0 pede só o retrato do começo.
  // finura(): quantos pontos por janela, no mínimo.
  // voltar(ponto): retoma dali. janela(): segundos à vista. razao(): segundos do experimento por segundo de tela. fim(): quando parar.
  function criar({ app, andar, voltar = () => {}, janela, razao = () => 1, fim = () => Infinity, linhas, descricao, lenta = () => true, finura = () => 400 }) {
    let pontos = [];
    let tempo = 0;
    let cursor = null; // null: no presente
    let tocando = true;
    let desdeOUltimo = 0;
    let passou = 0;
    let pintada = () => null;
    const escopo = Osciloscopio.criar({ aoArrastar: irAte, passo: lado => irAte(noCursor().t + lado * janela() / 100, true), descricao });

    const noCursor = () => (cursor === null ? pontos.at(-1) : pontos[cursor]) || { t: 0, fi: 0, eps: 0 };
    function guardar(ponto) {
      pontos.push({ t: tempo, ...ponto });
      const limite = tempo - GUARDA * razao();
      if (pontos.length > 200 && pontos[100].t < limite) pontos = pontos.slice(100);
    }
    function comecar(anda = true) {
      pontos = [];
      tempo = 0;
      cursor = null;
      tocando = anda;
      escopo.esquecer();
      guardar(andar(0, 0));
      if (Ciclo.parado() && anda) encher();
    }
    // Com as animações desligadas, a janela aparece pronta, e o cursor percorre o resto.
    function encher() {
      const ate = min(fim(), tempo + 0.8 * janela());
      const passo = janela() / (1.5 * finura());
      while (tempo < ate - 1e-12 * ate) {
        const dt = min(passo, ate - tempo);
        tempo += dt;
        guardar(andar(dt, tempo));
      }
      tocando = false;
      cursor = null;
    }
    // semEncher: a pessoa está mexendo; o tempo anda com a mão dela.
    function continuar(semEncher = false) {
      if (cursor !== null) {
        pontos = pontos.slice(0, cursor + 1);
        tempo = pontos.at(-1).t;
        cursor = null;
        voltar(pontos.at(-1));
      }
      if (tempo >= fim() * (1 - 1e-9)) return comecar();
      tocando = true;
      if (Ciclo.parado() && !semEncher) encher();
    }
    function parar() { tocando = false; }
    function irAte(t, soltou = false) {
      if (!pontos.length) return;
      tocando = false;
      let [a, b] = [0, pontos.length - 1];
      while (b - a > 1) {
        const meio = (a + b) >> 1;
        if (pontos[meio].t <= t) a = meio;
        else b = meio;
      }
      cursor = abs(pontos[a].t - t) < abs(pontos[b].t - t) ? a : b;
      if (cursor === pontos.length - 1) cursor = null;
      if (soltou) app.mostrar();
      else {
        app.mostrarNumero();
        app.pedir();
      }
    }
    // Um quadro. naMao: a pessoa segura algo, e o tempo anda mesmo com as animações desligadas.
    function quadro(dt, naMao = false) {
      const anda = tocando && (!Ciclo.parado() || naMao);
      if (anda && dt) {
        let falta = dt * doRitmo();
        const passo = falta / Math.max(1, Math.ceil(falta / (janela() / finura())));
        while (falta > 1e-15 && tempo < fim()) {
          const agora = min(passo, falta, fim() - tempo);
          tempo += agora;
          falta -= passo;
          guardar(andar(agora, tempo));
        }
        if (tempo >= fim() * (1 - 1e-9)) {
          tocando = false;
          setTimeout(app.mostrar);
        }
        app.mostrarNumero();
        desdeOUltimo += dt;
        // As frases, os selos e a conta acompanham mais devagar.
        if (desdeOUltimo > 0.25) {
          desdeOUltimo = 0;
          setTimeout(app.mostrar);
        }
      }
      passou = dt;
      desenhar();
      return anda;
    }
    function vista() {
      const w = janela();
      if (fim() < Infinity) return { de: 0, ate: w };
      const meio = noCursor().t;
      const ate = tempo <= 0.8 * w ? w : tempo + 0.2 * w;
      // O cursor puxado para trás leva a janela junto.
      const de = max(pontos[0]?.t || 0, min(ate - w, meio - 0.06 * w));
      return tempo <= 0.8 * w && !(pontos[0]?.t > 0) ? { de: 0, ate: w } : { de, ate: de + w };
    }
    const doRitmo = () => (lenta() ? RITMOS[ritmo][0] : 1) * razao();
    const nota = () => (abs(doRitmo() - 1) < 1e-9 ? "" : `1 s na tela = ${Comum.u(doRitmo(), "s", 3)}`);
    function desenhar() {
      const { de, ate } = vista();
      escopo.pintar({ pontos, de, ate, cursor: noCursor().t, linhas: linhas(), dt: passou, pintada: pintada(de, ate), nota: app.estreito() ? "" : nota(), fim: cursor === null && tocando ? "agora" : Comum.u(noCursor().t, "s", 3) });
    }

    // ---- Barra
    const barra = Ficha.criar("div", "do-modo");
    const tocar = Ficha.botao("", () => {
      if (tocando) parar();
      else continuar();
      app.mostrar();
    });
    const lento = Ficha.botao("", () => {
      ritmo = (ritmo + 1) % RITMOS.length;
      app.mostrar();
    });
    const recomeco = Ficha.botao("Recomeçar", () => {
      comecar();
      app.mostrar();
    });
    barra.append(tocar, recomeco, lento);
    return {
      comecar, parar, continuar, quadro, agora: noCursor, irAte,
      pontos: () => pontos,
      // Um dado mudou: refaz o que já está no osciloscópio.
      refazer(novo) { pontos = pontos.map(ponto => ({ ...ponto, ...novo(ponto) })); },
      tocando: () => tocando,
      nota,
      pintar: qual => { pintada = qual; },
      noRitmo(novo) { ritmo = max(0, RITMOS.findIndex(([valor]) => valor === novo)); },
      barra() {
        tocar.textContent = tocando ? "Pausar" : cursor !== null ? "Continuar" : tempo > 0 && tempo < fim() * (1 - 1e-9) ? "Continuar" : "Começar";
        lento.textContent = `Câmera lenta: ${RITMOS[ritmo][1]}`;
        lento.disabled = !lenta();
        lento.setAttribute("aria-pressed", String(ritmo > 0));
        return barra;
      },
      tira: { caixa: escopo.caixa, atualizar: desenhar },
      vista
    };
  }
  return { criar };
})();
