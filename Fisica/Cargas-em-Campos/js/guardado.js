// Confere o que veio guardado no navegador, antes de usar.
const Guardado = (() => {
  const numero = (valor, menor, maior) => typeof valor === "number" && valor >= menor && valor <= maior;
  const vetor = v => Boolean(v) && numero(v.modulo, 0, 3e8) && Array.isArray(v.dir) && v.dir.length === 3 && v.dir.every(valor => numero(valor, -1000, 1000)) && Lorentz.modulo(v.dir) > 0;
  const isotopo = ({ elemento, carga }) => Object.hasOwn(ISOTOPOS, elemento) && [-3, -2, -1, 1, 2, 3].includes(carga) && carga <= ISOTOPOS[elemento].z;
  function particula(p) {
    if (["eletron", "proton", "alfa"].includes(p?.tipo)) return true;
    if (p?.tipo === "ion") return isotopo(p) && ISOTOPOS[p.elemento].lista.some(([a]) => a === p.a);
    return p?.tipo === "outra" && numero(p.carga, -3, 3) && p.carga !== 0 && numero(p.massa, 5.485e-4, 300);
  }
  const faixas = (dado, limites) => Object.entries(limites).every(([chave, [menor, maior]]) => numero(dado[chave], menor, maior));
  const PARTES = {
    livre: e => particula(e.particula) && [e.v, e.E, e.B].every(vetor) && e.B.modulo <= 20 && e.E.modulo <= 1e7,
    seletor: e => particula(e.particula) && faixas(e, { E: [1, 1e7], B: [1e-6, 20], v: [1, 9e7], leque: [0, 0.9], comprimento: [1e-6, 10], vao: [1e-6, 10], fenda: [1e-8, 1] }),
    massas: e => isotopo(e) && faixas(e, { tensao: [10, 1e6], B: [1e-6, 20], fenda: [1e-6, 0.1], escolhido: [1, 300] }) && ["lugar", "mz"].includes(e.eixo),
    ciclotron: e => particula(e.particula) && faixas(e, { B: [1e-6, 20], R: [1e-3, 100], tensao: [0.001, 1e7], desvio: [-0.5, 0.5] }),
    hall: e => [-1, 1].includes(e.sinal) && faixas(e, { I: [1e-9, 1000], B: [1e-6, 20], n: [1e15, 1e30], espessura: [1e-9, 0.1], largura: [1e-6, 1] }),
    fio: e => ["fio", "espira"].includes(e.tipo) && typeof e.comutador === "boolean" && Number.isInteger(e.voltas) && faixas(e, { I: [1e-6, 1000], B: [1e-6, 20], comprimento: [1e-3, 1000], angulo: [0, 180], voltas: [1, 10000], a: [1e-3, 10], b: [1e-3, 10], giro: [0, 360] })
  };
  const serve = ({ versao, exp, estado }) => versao === 1 && Object.hasOwn(PARTES, exp) && Boolean(estado) && Object.entries(PARTES).every(([id, confere]) => Boolean(estado[id]) && confere(estado[id]));
  return { serve };
})();
