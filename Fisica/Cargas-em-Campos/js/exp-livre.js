// Experimento 1: uma partícula em campos uniformes na câmara toda.
const ExpLivre = (() => {
  const L = Lorentz;
  const D = Desenho;
  const C = Comum;
  const { formatar } = Unidades;
  const NOMES = { reta: "Reta", parada: "Parada", "círculo": "Círculo", "hélice": "Hélice", "parábola": "Parábola", cicloide: "Cicloide", "cicloide inclinada": "Cicloide inclinada", "hélice que estica": "Hélice que estica", "hélice com deriva": "Hélice com deriva" };
  const MOTIVOS = {
    reta: "Reta: a força é zero, ou aponta sempre ao longo do caminho.",
    parada: "Sem velocidade e sem campo elétrico, não há força: a partícula fica parada.",
    "círculo": "Círculo: só há B, e a velocidade é perpendicular a ele. A força muda a direção e não muda a rapidez.",
    "hélice": "Hélice: a parte da velocidade ao longo de B não sente força e segue igual, enquanto a outra parte gira.",
    "parábola": "Parábola: a força é constante e não está na direção da velocidade, como no lançamento de uma pedra.",
    cicloide: "Cicloide: E é perpendicular a B. A partícula dá voltas e, na média, deriva com E/B, sem depender da carga nem da massa.",
    "cicloide inclinada": "Cicloide que também avança ao longo de B, porque a velocidade tem uma parte nessa direção.",
    "hélice que estica": "E é paralelo a B: a partícula gira em B e acelera ao longo dele. Cada passo é maior que o anterior.",
    "hélice com deriva": "E tem uma parte ao longo de B, que acelera, e outra perpendicular, que faz derivar."
  };

  function montar(app, estado) {
    let [mov, caminho, forma, grandes, meus, erro, periodo, cortou, selo] = [null, null, "", null, [], "", 0, false, null];
    const quem = () => Particulas.de(estado().particula);

    function mudou() {
      const { v, E, B } = estado();
      const { q, m } = quem();
      const vetor = ({ modulo, dir }) => L.vezes(L.unitario(dir), modulo);
      mov = { q, m, r: [0, 0, 0], v: vetor(v), E: vetor(E), B: vetor(B) };
      const rapido = L.relatividade(v.modulo);
      erro = rapido.recusa ? `${C.RECUSA(rapido.parte)} Use uma velocidade ou uma tensão menor.` : "";
      forma = L.forma(mov);
      periodo = B.modulo ? L.periodo(m, q, B.modulo) : 0;
      const a = Math.abs(q) * E.modulo / m;
      let total = 1e-6;
      if (forma === "parada") total = periodo || 1e-6;
      else if (forma === "reta") total = v.modulo ? 0.1 / v.modulo : Math.sqrt(0.2 / a);
      else if (B.modulo) total = (forma === "círculo" ? 2 : 3) * periodo;
      else total = 2 * v.modulo / a;
      // Para antes de passar de 0,3c.
      cortou = false;
      if (!erro && E.modulo) {
        const t = L.passagem(mov, estadoDe => L.modulo(estadoDe.v) - 0.3 * L.LUZ, total, 300);
        if (t) [total, cortou] = [t, true];
      }
      caminho = L.caminho([{ mov, dura: total }]);
      grandes = C.maiores(caminho);
      meus = [{ ...Bolhas.de(caminho), cor: D.LARANJA }];
      if (selo && !selos().some(({ id }) => id === selo)) selo = null;
    }
    // Vista de cima: contra B; com B para baixo, de cima mesmo, e aí ele entra na tela.
    function normal() {
      const { B } = estado();
      if (!B.modulo) return [0, 0, 1];
      const b = L.unitario(B.dir);
      return b.reduce((maior, valor) => (Math.abs(valor) > Math.abs(maior) + 1e-9 ? valor : maior), 0) < 0 ? L.vezes(b, -1) : b;
    }
    // As setas do lançamento cabem na câmara junto com o caminho.
    function caixa() {
      if (forma === "parada") return Camara.caber([[-0.05, -0.05, -0.05], [0.05, 0.05, 0.05]], normal());
      const { pontos } = meus[0];
      const lado = Math.max(...[0, 1, 2].map(k => Math.max(...pontos.map(p => p[k])) - Math.min(...pontos.map(p => p[k]))));
      const { v, E, B } = estado();
      return Camara.caber([...pontos, ...[v, E, B].filter(({ modulo }) => modulo).map(({ dir }) => L.vezes(L.unitario(dir), 0.2 * lado))], normal());
    }

    function fixos(limites) {
      const { E, B } = estado();
      const [setas, folhas, textos] = [[], [], []];
      let campo = null;
      if (B.modulo) {
        const b = L.unitario(B.dir);
        if (app.cima || !app.palco.tem3d) campo = { lugares: Camara.grade(limites), sai: L.escalar(b, limites.normal) > 0 };
        else setas.push(...Camara.setas(limites, b, Camara.CAMPO_B, 0.42, 4));
      }
      if (E.modulo) {
        const e = L.unitario(E.dir);
        setas.push(...Camara.setas(limites, e, Camara.CAMPO_E, 0.5, 3));
        const eixo = e.findIndex(valor => Math.abs(valor) > 1 - 1e-9);
        // As placas só cabem na câmara quando E segue um dos eixos.
        if (eixo >= 0) for (const lado of [-1, 1]) {
          const face = lado > 0 ? limites.max[eixo] : limites.min[eixo];
          const [i, j] = [0, 1, 2].filter(k => k !== eixo);
          const cantos = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([a, b]) => {
            const p = [0, 0, 0];
            p[eixo] = face;
            p[i] = a ? limites.max[i] : limites.min[i];
            p[j] = b ? limites.max[j] : limites.min[j];
            return p;
          });
          const positiva = lado * e[eixo] < 0;
          folhas.push({ cantos, cor: positiva ? D.LARANJA : D.AZUL, opacidade: 0.1 });
          const centro = L.vezes(L.soma(cantos[0], cantos[2]), 0.5);
          textos.push({ p: centro, texto: positiva ? "+" : "−", cor: positiva ? D.LARANJA : D.AZUL, tamanho: 24 });
        }
      }
      return { cena: { setas, folhas }, textos, campo };
    }
    // As setas do lançamento, com pontas que se arrastam.
    const pontas = () => {
      const { v, E, B } = estado();
      return [["v", v, 0.6, D.SUAVE, "v₀"], ["B", B, 0.8, "#a3a09b", "B"], ["E", E, 0.8, D.AZUL, "E"]].filter(([, { modulo }]) => modulo).map(([id, { dir }, tamanho, cor, nome]) => ({ id, u: L.unitario(dir), tamanho, cor, nome, p: L.vezes(L.unitario(dir), app.palco.metros(tamanho)) }));
    };
    function quadro(t) {
      const agora = caminho.em(t);
      const { setas, textos } = C.setasDa(agora, grandes, app, { tamanho: 0.7 });
      const inicio = pontas();
      for (const { u, tamanho, cor, nome, p } of inicio) {
        setas.push({ p: [0, 0, 0], u, tamanho, cor, raio: 0.012 });
        textos.push({ p: L.soma(p, L.vezes(u, app.palco.metros(0.15))), texto: nome, cor, tamanho: 13, cede: true });
      }
      return { cena: { setas, bolas: [{ p: agora.r, raio: 0.075, cor: D.LARANJA }, ...inicio.map(({ p, cor }) => ({ p, raio: 0.05, cor }))] }, textos, foco: agora.r };
    }

    const perpendicular = () => {
      const b = L.unitario(mov.B);
      return L.modulo(L.soma(mov.v, L.vezes(b, -L.escalar(mov.v, b))));
    };
    const deriva = () => (L.modulo(mov.B) ? L.vezes(L.vetorial(mov.E, mov.B), 1 / L.modulo(mov.B) ** 2) : [0, 0, 0]);
    const raio = () => {
      const b = L.unitario(mov.B);
      const u = L.soma(mov.v, L.vezes(b, -L.escalar(mov.v, b)), L.vezes(deriva(), -1));
      return L.raio(mov.m, L.modulo(u), mov.q, L.modulo(mov.B));
    };
    function selos() {
      const lista = [{ id: "forma", texto: NOMES[forma], ligado: selo === "forma" }];
      if (["hélice", "cicloide inclinada"].includes(forma)) lista.push({ id: "passo", texto: `Passo: ${C.metros(Math.abs(L.escalar(mov.v, L.unitario(mov.B))) * periodo)}`, ligado: selo === "passo" });
      if (L.modulo(deriva())) lista.push({ id: "deriva", texto: `Deriva: ${C.vel(L.modulo(deriva()))}`, ligado: selo === "deriva" });
      if (L.relatividade(grandes?.v || 0).avisa) lista.push({ id: "rapido", texto: "Mais de 0,1 da luz", ligado: selo === "rapido" });
      return lista;
    }
    function frase() {
      if (selo === "forma") return MOTIVOS[forma];
      if (selo === "passo") return "Passo: o quanto a partícula avança ao longo de B em uma volta, v∥ · T.";
      if (selo === "deriva") return "A deriva é E × B/B²: perpendicular aos dois campos, e igual para qualquer carga e massa.";
      if (selo === "rapido") return C.AVISO_RAPIDO(L.relatividade(grandes.v)) + (cortou ? " O lançamento para em 0,3 da luz." : "");
      return "";
    }
    function numero() {
      if (forma === "parada") return "F = 0";
      if (L.modulo(mov.B) && forma !== "reta") return `<i>r</i> = ${C.metros(raio())}`;
      return L.modulo(mov.E) && !L.modulo(mov.B) ? `<i>a</i> = ${Numeros.formatar(Math.abs(mov.q) * L.modulo(mov.E) / mov.m)} m/s²` : `<i>v</i> = ${C.vel(L.modulo(mov.v))}`;
    }

    // ---- Fichas
    const trocarVetor = (nome, extra, op) => app.trocar({ [nome]: { ...estado()[nome], ...extra } }, op);
    function ficha(id, quadro) {
      if (id === "campos") {
        const [b, dirB] = [C.campo("Campo magnético, B", "T", C.UN.B, [0, 20], "0, ou de 1 µT a 20 T", estado().B.modulo, modulo => trocarVetor("B", { modulo: modulo && Math.max(1e-6, modulo) })), C.direcao("Direção de B", estado().B.dir, dir => trocarVetor("B", { dir }))];
        const [e, dirE] = [C.campoE(estado().E.modulo, modulo => trocarVetor("E", { modulo })), C.direcao("Direção de E", estado().E.dir, dir => trocarVetor("E", { dir }))];
        quadro.append(b.caixa, dirB.caixa, e.caixa, dirE.caixa);
        return { titulo: () => "Campos", atualizar() { b.atualizar(estado().B.modulo); dirB.atualizar(estado().B.dir); e.atualizar(estado().E.modulo); dirE.atualizar(estado().E.dir); } };
      }
      return fichaDaParticula(quadro);
    }
    function fichaDaParticula(quadro) {
      const partes = FichaParticula.montar(quadro, () => estado().particula, particula => app.trocar({ particula }), true);
      const v = C.campo("Velocidade", "m/s", C.UN.v, [0, 3e8], "de 0 a 300 000 km/s", estado().v.modulo, modulo => trocarVetor("v", { modulo }));
      const tensaoDe = () => mov.m * estado().v.modulo ** 2 / (2 * Math.abs(mov.q));
      const V = C.campo("Ou a tensão que a acelerou", "V", C.UN.V, [0, 1e10], "de 0 a 10 000 MV", tensaoDe(), tensao => trocarVetor("v", { modulo: C.limpo(L.daTensao(tensao, mov.q, mov.m)) }));
      const dir = C.direcao("Direção da velocidade", estado().v.dir, novo => trocarVetor("v", { dir: novo }));
      quadro.append(v.caixa, V.caixa, dir.caixa);
      return { titulo: () => `Partícula: ${quem().nome}`, serve: partes.serve, atualizar() { partes.atualizar(); v.atualizar(estado().v.modulo); V.atualizar(tensaoDe()); dir.atualizar(estado().v.dir); } };
    }

    const seta = ({ modulo, dir }, unidade) => (modulo ? `${unidade === "m/s" ? C.vel(modulo) : formatar(modulo, unidade, 4)}, direção (${dir.map(valor => Unidades.paraCampo(valor, 3)).join("; ")})` : "0");
    return {
      comecaDeCima: false, guardaRastros: true, separar: true, mao: true, segue: true, fichaPrincipal: "campos", fichaDaParticula: "particula", aceita: ["eletron", "proton", "alfa", "ion"],
      mudou, caixa, fixos, quadro, selos, frase, numero, ficha,
      erro: () => erro,
      percursos: () => meus,
      total: () => caminho.total,
      ritmo: () => (periodo && !cortou && caminho.total > periodo ? periodo : caminho.total / 3),
      ligarSelo: id => { selo = selo === id ? null : id; },
      dica: () => "Arraste a ponta de v₀, de B ou de E. Cada seta tem a sua própria escala. Bolhas mais afastadas: mais rápido.",
      particula: () => estado().particula.tipo,
      escolherParticula: tipo => app.trocar({ particula: FichaParticula.padrao(tipo) }),
      existe: id => id === "campos" || id === "particula",
      alvos: () => [{ id: "particula", p: [0, 0, 0], rotulo: `${quem().nome}: ficha` }, { id: "campos", p: pontas().find(({ id }) => id !== "v")?.p || L.vezes(caixa().max, 0.8), rotulo: "Campos: ficha" }],
      alcas: () => pontas().map(({ id, p }) => ({ p, mover: novo => { if (L.modulo(novo)) trocarVetor(id, { dir: L.unitario(novo).map(valor => Number(valor.toFixed(2)) || 0) }, { guardar: false }); } })),
      descricao: () => `Câmara com ${quem().nome}. Caminho: ${NOMES[forma] || "nenhum"}. Enter abre os campos.`,
      lista: () => (erro ? [erro] : [`Partícula: ${quem().nome}`, `v₀: ${seta(estado().v, "m/s")}`, `B: ${seta(estado().B, "T")}`, `E: ${seta(estado().E, "V/m")}`, MOTIVOS[forma]]),
      planilha() {
        const linhas = Array.from({ length: 201 }, (_, n) => {
          const t = caminho.total * n / 200;
          const { r, v } = caminho.em(t);
          return [t, ...r, ...v];
        });
        return ["trajetoria.csv", [["t (s)", "x (m)", "y (m)", "z (m)", "vx (m/s)", "vy (m/s)", "vz (m/s)"], ...linhas]];
      },
      conta: () => ContaLivre.montar({ mov, forma, motivo: MOTIVOS[forma], caminho, periodo, raio, perpendicular, deriva, grandes })
    };
  }
  return { montar };
})();
