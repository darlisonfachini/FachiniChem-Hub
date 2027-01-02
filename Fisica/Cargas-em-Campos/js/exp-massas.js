// Experimento 3: o espectrômetro de massas. Meia volta em B separa os isótopos na placa.
const ExpMassas = (() => {
  const L = Lorentz;
  const D = Desenho;
  const C = Comum;
  const { formatar } = Unidades;
  const NO_FEIXE = 60; // íons que saem depois dos primeiros

  function montar(app, estado) {
    let [ions, meus, viagem, selo, fila] = [[], [], 1, null, []];
    const lugarDe = ion => (estado().eixo === "mz" ? ion.m / L.DALTON / Math.abs(estado().carga) : ion.chegada * 100);
    const escolhido = () => ions.find(({ a }) => a === estado().escolhido) || ions[0];

    function mudou() {
      const { elemento, carga, tensao, B } = estado();
      ions = Aparelhos.espectrometro({ ions: Particulas.isotopos(elemento, carga), tensao, B });
      viagem = Math.max(...ions.map(ion => ion.total));
      meus = ions.map((ion, n) => ({ ...Bolhas.de(ion, Math.min(56, 600 / ions.length)), cor: ion === escolhido() ? D.LARANJA : D.BRANCO, padrao: ion === escolhido() ? 0 : 1 + n % 4 }));
      // Quem sai do feixe, na proporção da abundância e sem repetir sempre a mesma ordem.
      fila = Array.from({ length: NO_FEIXE }, (_, n) => {
        let sorte = (n * 0.6180339887) % 1 * 100;
        return ions.find(ion => (sorte -= ion.abundancia) <= 0) || ions.at(-1);
      });
    }
    const feixe = () => 4 * viagem; // tempo com a fonte ligada
    const raioMaior = () => Math.max(...ions.map(({ raio }) => raio));
    const sentido = () => Math.sign(estado().carga);
    const fundo = () => 0.36 * raioMaior(); // altura das barras
    // Que parte do feixe já chegou.
    const chegou = (ion, t) => Math.min(1, Math.max(0, (t - ion.total) / feixe()));

    const caixa = () => {
      const longe = 2 * raioMaior() * sentido();
      return Camara.caber([[-0.06 * longe, -fundo() * 1.2, 0], [longe * 1.04, raioMaior(), 0]], [0, 0, 1], 0.035);
    };
    function fixos(limites) {
      const longe = 2 * raioMaior() * sentido();
      const buraco = app.palco.metros(0.06) * sentido();
      const z = (limites.max[2] - limites.min[2]) * 0.3;
      const canos = [{ a: [-0.05 * longe, 0, 0], b: [-buraco, 0, 0], raio: 0.022, cor: D.SUAVE }, { a: [buraco, 0, 0], b: [1.05 * longe, 0, 0], raio: 0.022, cor: D.SUAVE }];
      const folhas = [{ cantos: [[buraco, 0, -z], [1.05 * longe, 0, -z], [1.05 * longe, 0, z], [buraco, 0, z]], cor: D.SUAVE, opacidade: 0.12 }];
      const deCima = app.cima || !app.palco.tem3d;
      const lugares = Camara.grade(limites, app.estreito() ? 8 : 13).filter(([, y]) => y > app.palco.metros(0.05));
      const setas = deCima ? [] : lugares.filter((_, n) => n % 3 === 0).map(p => ({ p: L.soma(p, [0, 0, -app.palco.metros(0.2)]), u: [0, 0, 1], tamanho: 0.4, cor: Camara.CAMPO_B, raio: 0.006 }));
      const textos = [{ p: [0, -app.palco.metros(0.16), 0], texto: "fonte", cor: D.SUAVE, tamanho: 12.5 }];
      return { cena: { canos, folhas, setas }, textos, campo: deCima ? { lugares, sai: true } : null };
    }
    function quadro(t) {
      const meu = escolhido();
      const agora = meu.em(t);
      const voando = t < meu.total;
      const { setas, textos } = voando ? C.setasDa(agora, C.maiores(meu), app, { tamanho: 0.6 }) : { setas: [], textos: [] };
      const bolas = ions.filter(ion => t < ion.total).map(ion => ({ p: ion.em(t).r, raio: ion === meu ? 0.062 : 0.045, cor: ion === meu ? D.LARANJA : D.BRANCO }));
      fila.forEach((ion, n) => {
        const passou = t - feixe() * (n + 1) / NO_FEIXE;
        if (passou > 0 && passou < ion.total) bolas.push({ p: ion.em(passou).r, raio: 0.034, cor: ion === meu ? D.LARANJA : D.BRANCO });
      });
      // As chegadas crescem em barras, para baixo da placa.
      const canos = [];
      const maior = Math.max(...ions.map(({ abundancia }) => abundancia));
      const poucos = ions.length <= 3;
      if (poucos && ions.every(ion => chegou(ion, t) === 1)) textos.push({ p: [sentido() * raioMaior(), -fundo() * 0.55, 0], texto: `placa: ${ions.map(({ abundancia }) => `${Unidades.paraCampo(abundancia, abundancia < 1 ? 1 : 2)}%`).join(ions.length > 2 ? ", " : " e ")}`, cor: D.SUAVE, tamanho: 13.5, cede: true });
      for (const ion of [...ions].sort((a, b) => (b === meu) - (a === meu) || b.abundancia - a.abundancia)) {
        const parte = chegou(ion, t);
        if (!parte) continue;
        const cor = ion === meu ? D.LARANJA : D.BRANCO;
        const rara = ion.abundancia < 0.1;
        const altura = Math.max(rara ? app.palco.metros(0.12) : 0, fundo() * ion.abundancia / maior) * parte;
        canos.push({ a: [ion.chegada, 0, 0], b: [ion.chegada, -altura, 0], raio: rara ? 0.005 : 0.018, cor });
        // Com poucos isótopos, cada barra leva o nome ao lado; com muitos, só a escolhida: o gráfico de baixo dá os outros.
        const curta = altura < app.palco.metros(0.2);
        if (poucos || ion === meu) textos.push({ p: [ion.chegada, -altura, 0], dx: 8 * sentido(), dy: curta ? 9 : -4, lado: sentido() > 0 ? "left" : "right", texto: ion.simbolo, cor, tamanho: 13.5, cede: true });
      }
      return { cena: { setas, bolas, canos }, textos, foco: agora.r };
    }

    // ---- O espectro, embaixo do palco
    const grafico = Grafico.criar(170, "Espectro de massas: abundância de cada isótopo na placa.");
    const pintarGrafico = t => grafico.pintar((g, w, h) => {
      const area = { x: 62, y: 26, w: w - 84, h: h - 66 };
      const lugares = ions.map(lugarDe);
      const [menor, maior] = [Math.min(...lugares), Math.max(...lugares)];
      const folga = Math.max(0.12 * (maior - menor), 1e-3 * Math.abs(maior));
      const alto = Math.max(...ions.map(({ abundancia }) => abundancia));
      const mz = estado().eixo === "mz";
      const { X, Y } = Grafico.eixos(g, area, { de: menor - folga, ate: maior + folga, nome: mz ? "m/z" : "lugar na placa", unidade: mz ? undefined : "cm", inteiro: true }, { de: 0, ate: alto * 1.18, nome: "abundância (%)" });
      const larguraDaFenda = mz ? 0 : Math.abs(X(estado().fenda * 100) - X(0));
      let fimDoNome = -Infinity;
      ions.map((ion, n) => ({ ion, x: X(lugares[n]) })).sort((a, b) => a.x - b.x).forEach(({ ion, x }) => {
        const cor = ion === escolhido() ? D.LARANJA : D.BRANCO;
        const parte = chegou(ion, t);
        const topo = ion.abundancia < 0.1 ? Y(0) - 7 * parte : Y(ion.abundancia * parte);
        if (larguraDaFenda > 4 && parte) {
          g.fillStyle = ion === escolhido() ? "rgb(255 155 113 / .16)" : "rgb(241 240 238 / .12)";
          g.fillRect(x - larguraDaFenda / 2, topo, larguraDaFenda, Y(0) - topo);
        }
        D.traco(g, [[x, Y(0)], [x, topo]], cor, ion.abundancia < 0.1 ? 1 : 4);
        const largo = ion.simbolo.length * 7;
        if (parte && x - largo / 2 > fimDoNome) {
          D.letra(g, ion.simbolo, x, topo - 11, { cor, tamanho: 13, peso: 600 });
          fimDoNome = x + largo / 2 + 4;
        }
      });
    });

    // ---- Vizinhos na placa
    const vizinhos = () => ions.slice(1).map((ion, n) => ({ leve: ions[n], pesado: ion, d: Math.abs(ion.chegada - ions[n].chegada) }));
    const doEscolhido = () => vizinhos().filter(({ leve, pesado }) => leve === escolhido() || pesado === escolhido()).sort((a, b) => a.d - b.d)[0];
    const juntos = () => vizinhos().filter(({ d }) => d <= estado().fenda);
    function selos() {
      const mostrados = [...ions].sort((a, b) => (b === escolhido()) - (a === escolhido()) || b.abundancia - a.abundancia).slice(0, 5).sort((a, b) => a.m - b.m);
      return [
        ...mostrados.map(ion => ({ id: `a${ion.a}`, texto: `${ion.simbolo}: r = ${Unidades.comprimento(ion.raio, 3)}`, ligado: ion === escolhido() })),
        { id: "separa", texto: juntos().length ? "A placa não separa todos" : "A placa separa os picos", ligado: selo === "separa" },
        { id: "conta", texto: "Ver a conta", ligado: false }
      ];
    }
    function ligarSelo(id) {
      if (id === "conta") document.querySelector("#titulo-conta").scrollIntoView({ behavior: Ciclo.parado() ? "auto" : "smooth" });
      else if (id === "separa") selo = selo ? null : id;
      else app.trocar({ escolhido: Number(id.slice(1)) });
    }
    function frase() {
      if (selo !== "separa") return "";
      const fenda = formatar(estado().fenda, "m", 3);
      const lista = juntos().map(({ leve, pesado, d }) => `${leve.simbolo} e ${pesado.simbolo} (${formatar(d, "m", 3)})`);
      return lista.length ? `A fenda tem ${fenda}, e cada pico fica com essa largura. Ficam encostados: ${lista.slice(0, 4).join(", ")}${lista.length > 4 ? " e outros" : ""}. Aumente a tensão, diminua B ou estreite a fenda.` : `Cada pico tem a largura da fenda, ${fenda}. Todos os vizinhos estão mais afastados do que isso.`;
    }

    // ---- Fichas e barra
    function ficha(id, quadroDaFicha) {
      const e = estado();
      const cargas = C.escolha("Carga do íon", FichaParticula.CARGAS.filter(([n]) => n <= ISOTOPOS[e.elemento].z), valor => app.trocar({ carga: Number(valor) }));
      const elemento = C.escolha("Elemento", FichaParticula.elementos(), novo => app.trocar({ elemento: novo, escolhido: Particulas.maisComum(novo), carga: Math.min(estado().carga, ISOTOPOS[novo].z) }));
      const V = C.campo("Tensão de aceleração", "V", C.UN.V, [10, 1e6], "de 10 V a 1 MV", e.tensao, tensao => app.trocar({ tensao }));
      const B = C.campoB(e.B, novo => app.trocar({ B: novo }), "Campo magnético");
      const fenda = C.campo("Largura da fenda", "m", C.UN.m, [1e-6, 0.1], "de 1 µm a 10 cm", e.fenda, novo => app.trocar({ fenda: novo }));
      quadroDaFicha.append(elemento.caixa, cargas.caixa, V.caixa, B.caixa, fenda.caixa);
      return {
        titulo: () => "Fonte de íons",
        serve: () => estado().elemento === e.elemento,
        atualizar() {
          const { elemento: qual, carga, tensao, B: campo, fenda: largura } = estado();
          elemento.atualizar(qual);
          cargas.atualizar(carga);
          V.atualizar(tensao);
          B.atualizar(campo);
          fenda.atualizar(largura);
        }
      };
    }
    const barra = Ficha.criar("div", "do-exp");
    const eixo = C.escolha("Eixo:", [["lugar", "lugar na placa (cm)"], ["mz", "m/z"]], valor => app.trocar({ eixo: valor }));
    barra.append(eixo.caixa);

    return {
      comecaDeCima: true, guardaRastros: true, separar: true, mao: true, segue: true, fichaPrincipal: "aparelho", fichaDaParticula: "aparelho", aceita: ["proton", "alfa", "ion"], eixos: [0, 1],
      mudou, caixa, fixos, quadro, selos, ligarSelo, frase, ficha, grafico: grafico.canvas, pintarGrafico,
      erro: () => "",
      percursos: () => meus,
      // O eixo do gráfico, a fenda e o isótopo em destaque não mudam o caminho.
      fisica: () => [estado().elemento, estado().carga, estado().tensao, estado().B],
      total: () => viagem + feixe(),
      ritmo: () => viagem / 1.6,
      barra: () => { eixo.atualizar(estado().eixo); return barra; },
      numero() {
        const { d } = doEscolhido();
        return `<small>separação na placa:</small> ${formatar(d, "m", 3)}`;
      },
      dica: () => "Bolhas a intervalos de tempo iguais: quanto mais afastadas, mais rápido.",
      particula: () => (estado().elemento === "H" && estado().carga === 1 ? "proton" : estado().elemento === "He" && estado().carga === 2 ? "alfa" : "ion"),
      escolherParticula(tipo) {
        const [elemento, carga] = { proton: ["H", 1], alfa: ["He", 2] }[tipo] || (["H", "He"].includes(estado().elemento) ? ["Cl", 1] : [estado().elemento, estado().carga]);
        app.trocar({ elemento, carga, escolhido: elemento === estado().elemento ? estado().escolhido : Particulas.maisComum(elemento) });
      },
      existe: id => id === "aparelho",
      alvos: () => [{ id: "aparelho", p: [0, 0, 0], rotulo: "Fonte de íons: ficha" }],
      descricao: () => `Espectrômetro de massas com ${ISOTOPOS[estado().elemento].nome.toLowerCase()}. Enter abre a ficha.`,
      lista: () => ions.map(ion => `${ion.simbolo}: raio ${C.metros(ion.raio)}, ${Unidades.paraCampo(ion.abundancia, 4)}% dos íons`),
      planilha: () => ["espectro.csv", [["íon", "massa (u)", "m/z", "abundância (%)", "raio (m)", "lugar na placa (m)"], ...ions.map(ion => [ion.simbolo, ion.m / L.DALTON, ion.m / L.DALTON / Math.abs(estado().carga), ion.abundancia, ion.raio, ion.chegada])]],
      conta: () => ContaMassas.montar({ ion: escolhido(), ions, vizinhos: vizinhos(), ...estado() })
    };
  }
  return { montar };
})();
