// Python (Pyodide + SymPy) em segundo plano, sem servidor e sem internet, também com a página aberta por dois cliques.
// Motor.pedir(objeto) devolve uma Promise com a resposta de motor/atender.py. Motor.cancelar() interrompe a conta.
//
// Por que é assim: em file://, o Chrome recusa Worker de módulo vindo de "blob:", e o Pyodide 314 recusa Worker comum.
// O que funciona nos dois navegadores é um Worker de módulo em endereço "data:", com os arquivos embutidos em base64.
// Em um site (HTTPS) é o contrário: o Chrome e o Edge bloqueiam o que o Worker "data:" importa, e o "blob:" funciona.
const Motor = (() => {
  const LIMITE_MS = 30000;
  let trabalhador = null;
  let pronto = null;
  let atual = null;
  let avisar = () => {};

  // Estados: "carregando", "pronto", "calculando", "falhou".
  function aoMudar(funcao) {
    avisar = funcao;
  }

  function carregar() {
    if (pronto) return pronto;
    avisar("carregando");
    pronto = new Promise((resolver, recusar) => {
      const endereco = location.protocol === "file:"
        ? "data:text/javascript;charset=utf-8," + encodeURIComponent(PYTHON_DADOS.trabalhador)
        : URL.createObjectURL(new Blob([PYTHON_DADOS.trabalhador], { type: "text/javascript" }));
      trabalhador = new Worker(endereco, { type: "module" });
      trabalhador.onerror = (erro) => recusar(new Error(erro.message || "O navegador não abriu o motor de cálculo."));
      trabalhador.onmessage = ({ data }) => {
        if (data.erro) {
          recusar(new Error(data.erro));
          return;
        }
        trabalhador.onmessage = receber;
        avisar("pronto");
        resolver();
      };
      trabalhador.postMessage({ arquivos: PYTHON_DADOS.arquivos, modulos: PYTHON_MODULOS });
    });
    pronto.catch(() => {
      desligar();
      avisar("falhou");
    });
    return pronto;
  }

  function receber({ data }) {
    if (!atual || data.numero !== atual.numero) return;
    const { resolver, recusar, relogio } = atual;
    clearTimeout(relogio);
    atual = null;
    avisar("pronto");
    if (data.erro) recusar(new Error(data.erro));
    else resolver(JSON.parse(data.resposta));
  }

  let contador = 0;
  // Um pedido novo cancela o anterior. O limite de tempo conta só depois que o motor está carregado.
  async function pedir(pedido, limite = LIMITE_MS) {
    if (atual) cancelar();
    contador += 1;
    const numero = contador;
    await carregar();
    if (numero !== contador) throw erroDeCancelamento("cancelado");
    return new Promise((resolver, recusar) => {
      const relogio = setTimeout(() => interromper("tempo"), limite);
      atual = { numero, resolver, recusar, relogio };
      avisar("calculando");
      trabalhador.postMessage({ numero, pedido: JSON.stringify(pedido) });
    });
  }

  function cancelar() {
    contador += 1;
    if (atual) interromper("cancelado");
  }

  // Python não para no meio: encerra-se o Worker e carrega-se outro, o que leva alguns segundos.
  function interromper(motivo) {
    const { recusar, relogio } = atual;
    clearTimeout(relogio);
    atual = null;
    desligar();
    recusar(erroDeCancelamento(motivo));
    carregar().catch(() => {});
  }

  function desligar() {
    trabalhador?.terminate();
    trabalhador = null;
    pronto = null;
  }

  function erroDeCancelamento(motivo) {
    const erro = new Error(motivo === "tempo" ? "A conta passou do tempo limite." : "Conta cancelada.");
    erro.motivo = motivo;
    return erro;
  }

  return { carregar, pedir, cancelar, aoMudar };
})();
