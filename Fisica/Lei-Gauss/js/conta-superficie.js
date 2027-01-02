// Os cartões do modo 1: a lei, o ângulo sólido, a soma por carga e por face, e as linhas.
const ContaSuperficie = (() => {
  const { linha, cartao, tabela, fracao } = Formula;
  const S = Superficie;
  const PHI = "<i>Φ</i>";
  const E0 = "<i>ε</i><sub>0</sub>";

  function montar(caixa, { forma, cargas, r, tracadas }) {
    const { nC, fluxoEscrito } = ModoSuperficie;
    const u = valor => `${fluxoEscrito(valor)} N·m²/C`;
    if (!cargas.length) return caixa.append(Object.assign(document.createElement("p"), { className: "dica", textContent: "Ponha uma carga no palco: a conta aparece aqui." }));
    if (r.total === null) return caixa.append(Object.assign(document.createElement("p"), { className: "dica", textContent: "Com uma carga sobre a superfície, o fluxo não é definido. Afaste a carga da casca." }));
    const canto = r.porCarga.find(cada => cada.canto);
    const nomeDe = id => `<i>q</i><sub>${1 + cargas.findIndex(carga => carga.id === id)}</sub>`;
    const cartoes = [];
    const por = (titulo, texto, aberto = false) => cartoes.push([titulo, texto, aberto]);
    por("O que é o fluxo", `<p>Cada pedacinho da casca tem uma área d<i>A</i> e uma direção para fora. O fluxo soma a parte do campo que atravessa cada um: positiva quando sai, negativa quando entra.</p>${linha(`${PHI} = ∮ <b class="vetor">E</b> · d<b class="vetor">A</b>`)}`);
    por("O fluxo de cada carga em um pedacinho", `<p>O campo de uma carga cai com 1/<i>r</i>², e a área que cabe em um mesmo cone cresce com <i>r</i>². Os dois se cancelam, e só importa o ângulo sólido <i>Ω</i> que o pedacinho ocupa, visto da carga.</p>${linha(`d${PHI} = ${fracao("<i>q</i>", `4π${E0}`)} d<i>Ω</i>`)}<p>A volta inteira tem 4π. De dentro, a casca ocupa a volta inteira. De fora, o lado de perto e o de longe se cancelam.</p>`);
    const linhas = r.porCarga.map(cada => {
      const { q } = cargas.find(carga => carga.id === cada.id);
      const parte = cada.canto ? "1/8" : cada.dentro ? "1" : "0";
      return [nomeDe(cada.id), nC(q), cada.canto ? "no canto" : cada.dentro ? "dentro" : "fora", parte, `<b>${u(cada.canto ? q / S.EPS0 / 8 : cada.dentro ? q / S.EPS0 : 0)}</b>`];
    });
    por("Quanto cada carga contribui", tabela(["Carga", "Valor", "Lugar", "<i>Ω</i>/4π", "Fluxo"], linhas), true);
    if (canto) por("O argumento dos oito cubos", `<p>Uma carga no canto não está dentro nem fora. Juntando oito cubos iguais em volta dela, ela fica no centro de um cubo maior, que recebe <i>q</i>/${E0} inteiro. Os oito são iguais: cada um fica com 1/8.</p>${linha(`${PHI} = ${fracao("<i>q</i>", `8${E0}`)} = <b>${u(cargas.find(carga => carga.id === canto.id).q / S.EPS0 / 8)}</b>`)}<p>Nas três faces que tocam a carga, o campo corre rente à face: fluxo zero. As outras três dividem o resto por igual: 1/24 de <i>q</i>/${E0} cada uma.</p>`, true);
    const faces = S.FACES[forma.tipo];
    if (faces.length > 1) {
      const nada = Math.abs(r.total) < 1e-8;
      por("Face por face", `${tabela(["Face", "Fluxo", ...(nada ? [] : ["Fração do total"])], faces.map((nome, n) => [nome, u(r.porFace[n]), ...(nada ? [] : [Numeros.formatar(Math.abs(r.porFace[n] / r.total) < 1e-9 ? 0 : r.porFace[n] / r.total, 4)])]))}<p>A forma e o lugar da carga mudam a divisão entre as faces, mas não a soma.${forma.tipo === "cilindro" ? " O cilindro é feito de 64 lados planos, e por isso a divisão difere da ideal em até 0,2%." : ""}</p>`);
    }
    por("A lei de Gauss", `<p>As duas contas chegam ao mesmo valor: a soma dos ${r.porPedaco.length} pedacinhos e a carga de dentro dividida por ${E0}.</p>${linha(`${PHI} = ${fracao("<i>q</i><sub>dentro</sub>", E0)} = ${fracao(Numeros.formatar(Math.abs(r.dentro) < 1e-20 ? 0 : r.dentro, 4) + " C", "8,854 × 10⁻¹² C²/(N·m²)")} = <b>${u(r.dentro / S.EPS0)}</b>`)}${linha(`soma dos pedacinhos = <b>${u(r.total)}</b>`)}`, true);
    if (tracadas && !canto) por("Contando linhas", `<p>Com ${Linhas.POR_NC} linhas por nC, uma linha só começa ou acaba em uma carga. Toda linha que entra sem achar carga tem de sair.</p>${linha(`saem ${tracadas.saem.length} − entram ${tracadas.entram.length} = <b>${tracadas.saem.length - tracadas.entram.length}</b>`)}${linha(`${Linhas.POR_NC} × carga de dentro em nC = <b>${Numeros.formatar(Math.abs(r.dentro) < 1e-16 ? 0 : Linhas.POR_NC * r.dentro * 1e9, 3)}</b>`)}`);
    caixa.append(...cartoes.map(([titulo, texto, aberto], n) => cartao(n + 1, titulo, texto, aberto)));
    return undefined;
  }
  return { montar };
})();
