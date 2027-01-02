// O modo Capacitor: o que a pessoa montou, as fichas, os selos e os arrastes.
const ModoCapacitor = (() => {
  const { u, n4, limita, entre, metros } = Comum;
  const { criar, botao } = Ficha;
  const PYREX = { nome: "Vidro Pyrex", kappa: 5.6, rigidez: 14e6 };
  const inicial = () => ({
    forma: "plano", A: 0.02, d: 0.002, ca: 1e-3, cb: 5e-3, L: 1, ea: 0.05, eb: 0.06, isolada: false,
    material: null, fixo: "V", V: 100, Q: 0,
    mostrar: { campo: true, moleculas: true, cargas: true, tanque: true }, vista: null, ions: Ions.inicial()
  });
  const FAIXA = { A: [1e-6, 1e7], d: [1e-8, 1e4], raio: [1e-7, 1e8], L: [1e-6, 1e7], V: [0, 1e9], Q: [0, 1e6] };
  function serve(e) {
    const m = e.material;
    return ["plano", "cilindro", "esfera"].includes(e.forma) && entre(e.A, ...FAIXA.A) && entre(e.d, ...FAIXA.d)
      && [e.ca, e.cb, e.ea, e.eb].every(raio => entre(raio, ...FAIXA.raio)) && entre(e.L, ...FAIXA.L) && typeof e.isolada === "boolean"
      && ["V", "Q"].includes(e.fixo) && entre(e.V, 0, 1e30) && entre(e.Q, 0, 1e30) && [null, "ions"].includes(e.vista) && Boolean(e.mostrar) && Ions.serve(e.ions)
      && (m === null || (typeof m?.nome === "string" && entre(m.kappa, 1, 10000) && (m.rigidez === null || entre(m.rigidez, 1, 1e12)) && entre(m.t, 0, e.d * 1.0001) && entre(m.x, 0, 1)));
  }
  // O que o cálculo precisa saber, a partir do que a página guarda.
  const paraConta = e => ({ ...e, ...(e.forma === "plano" ? {} : PalcoRedondo.raios(e)) });

  function montar(app, ler) {
    let r = null;
    let real = null;
    let selo = "kappa";
    let escala = {};
    let arrastando = false;
    let raio = 0;
    let tempo = 0;
    let troca = null; // a passagem de uma forma para outra
    let estavaEmFaisca = false;
    const s = Comum.suaves(0.12);
    const plano = () => ler().forma === "plano";
    const cheio = e => e.material && e.material.t >= e.d * (1 - 1e-9);

    // As escalas do desenho só mudam quando algo sai do tamanho confortável, e nunca no meio de um arraste.
    function ajustarEscala(tudo = false) {
      const semMaterial = real.fixo === "V" ? real.V : real.Q / r.vazio;
      const medida = {
        lado: [Math.sqrt(real.A), 0.3, 1, 0.85], d: [real.d, 0.25, 1, 0.82], raio: [real.b || real.a || 1, 0.42, 1, 1],
        C: [Math.max(r.vazio, r.cheio), 0.22, 1, 1], V: [Math.max(r.V, semMaterial), 0.2, 1.3, 1],
        E: [Math.max(...r.regioes.map(({ E }) => E), semMaterial / (plano() ? real.d : 1e9)), 0.08, 1.7, 1], Q: [Math.max(r.Q, real.fixo === "V" ? r.cheio * r.V : 0), 0.08, 5, 1]
      };
      for (const [nome, [valor, menor, maior, alvo]] of Object.entries(medida)) {
        if (!(valor > 0)) {
          escala[nome] ||= 1;
          continue;
        }
        if (tudo || !escala[nome] || valor < escala[nome] * menor || valor > escala[nome] * maior * (1 + 1e-9)) escala[nome] = valor / alvo;
      }
    }
    const semErro = () => plano() || PalcoRedondo.raios(ler()).b === null || PalcoRedondo.raios(ler()).a < PalcoRedondo.raios(ler()).b * 0.9999;
    function mudou() {
      real = paraConta(ler());
      if (!semErro()) return;
      r = Calculo.resolver(real);
      if (!arrastando) ajustarEscala();
      const agora = Boolean(r.faisca);
      if (agora && !estavaEmFaisca) raio = 0.3;
      estavaEmFaisca = agora;
      if (selo && !quais().includes(selo)) selo = null;
    }
    function quais() {
      const e = ler();
      return [e.material && "kappa", e.material && "presa", e.material && plano() && "forca", "maxima", "ions"].filter(Boolean);
    }
    const mudarMaterial = (extra, opcoes) => app.trocar({ material: { ...ler().material, ...extra } }, opcoes);
    // Mudar d leva o material junto quando ele enche o espaço; senão, ele tem de caber.
    function comDistancia(d) {
      const e = ler();
      if (!e.material) return { d };
      return { d, material: { ...e.material, t: cheio(e) ? d : Math.min(e.material.t, d) } };
    }
    function trocarForma(forma) {
      const e = ler();
      if (e.forma === forma && !e.vista) return;
      if (e.forma !== forma && !Ciclo.parado() && semErro()) troca = { parte: 0, estado: e, r, escala: { ...escala } };
      app.trocar({ forma, vista: null, material: e.material && { ...e.material, x: forma === "plano" ? e.material.x : 1 } }, { guardar: false });
      ajustarEscala(true);
      s.esquecer();
      app.guardar();
      app.mostrar();
    }
    function ligar(fixo) {
      if (ler().fixo === fixo || !semErro()) return;
      app.trocar({ fixo, V: r.V, Q: r.Q });
    }
    function materialNovo() {
      const e = ler();
      if (e.material) {
        app.trocar({ material: null, vista: null });
        return;
      }
      app.trocar({ vista: null, material: { ...PYREX, t: e.d, x: plano() ? 0.5 : 1 } });
      s.por("x", 0);
      if (!selo) selo = "kappa";
      app.abrirFicha("material");
    }
    const alternar = nome => app.trocar({ vista: null, mostrar: { ...ler().mostrar, [nome]: !ler().mostrar[nome] } });

    // ---- Desenho
    const palcoDe = estado => (estado.forma === "plano" ? PalcoPlano : PalcoRedondo);
    // O estado como está na tela, no meio de uma transição.
    function naTela() {
      const e = ler();
      const m = e.material;
      if (!plano()) return e;
      const d = s.vai("d", e.d / escala.d, 1) * escala.d;
      const lado = s.vai("lado", Math.sqrt(e.A) / escala.lado, 1) * escala.lado;
      return { ...e, d, A: lado * lado, material: m && { ...m, x: s.vai("x", m.x, 1), t: s.vai("t", m.t / e.d, 1) * d } };
    }
    const lugarAgora = estado => palcoDe(estado).lugar(app.espaco(), app.estreito(), estado, escala);
    function desenhar(g, w, h, dt) {
      tempo += dt;
      const parado = Ciclo.parado();
      s.comecar(dt);
      const comum = { tempo, parado, estreito: app.estreito(), espaco: app.espaco(), sobre: app.sobre, s };
      if (ler().vista === "ions") {
        Ions.desenhar(g, { ...comum, ions: ler().ions });
        return !parado || s.mexendo;
      }
      if (!semErro()) return false;
      raio = parado ? 0 : Math.max(0, raio - dt);
      const pintar = (estado, resultado, medidas, extra) => {
        const palco = palcoDe(estado);
        palco.desenhar(g, {
          ...comum, estado, real: extra.real, r: resultado, escala: medidas, selo, raio, apagado: Boolean(resultado.faisca), corrente: extra.corrente,
          lugar: palco.lugar(comum.espaco, comum.estreito, estado, medidas),
          sinais: carga => (carga > 0 ? limita(Math.round((comum.estreito ? 9 : 16) * Math.sqrt(carga / medidas.Q)), 4, comum.estreito ? 20 : 40) : 0)
        });
      };
      // A corrente no fio dura enquanto a carga chega.
      const Qantes = s.vai("Q", r.Q / escala.Q, 1);
      const falta = r.Q / escala.Q - Qantes;
      if (troca) {
        troca.parte += dt / 0.5;
        if (troca.parte >= 1) troca = null;
      }
      if (troca && troca.parte < 0.5) Pecas.comAlfa(g, 1 - 2 * troca.parte, () => pintar(troca.estado, troca.r, troca.escala, { real: troca.estado, corrente: 0 }));
      else Pecas.comAlfa(g, troca ? 2 * troca.parte - 1 : 1, () => pintar(naTela(), r, escala, { real, corrente: Math.abs(falta) > 0.004 ? falta : 0 }));
      return !parado || s.mexendo;
    }

    // ---- Mouse e teclado
    const comLimite = (nome, valor) => Comum.limpo(limita(valor, ...FAIXA[nome]));
    function sob(x, y, folga) {
      const e = ler();
      if (e.vista === "ions") {
        const l = Ions.lugar(app.espaco(), app.estreito(), e.ions);
        const qual = Ions.sob(l, x, y, folga);
        if (!qual) return null;
        const r0 = e.ions.r;
        const sentido = qual === "anion" ? 2 : -2;
        return { id: "ions", cursor: "ew-resize", mover: (_, __, dx) => app.trocar({ ions: { ...ler().ions, r: limita(r0 + sentido * dx / l.porNm * 1e-9, Ions.MENOR, Ions.MAIOR) } }, { guardar: false }) };
      }
      if (!semErro()) return null;
      const l = lugarAgora(e);
      const id = palcoDe(e).sob(l, e, x, y, folga);
      if (!id) return null;
      const soltar = () => {
        arrastando = false;
        ajustarEscala();
      };
      const arrasta = (extra, nomes) => {
        arrastando = true;
        app.trocar(extra, { guardar: false });
        // Durante o arraste, a peça fica colada no ponteiro.
        for (const [nome, valor] of nomes) s.por(nome, valor);
      };
      if (e.forma === "plano") {
        const parteD = e.d / escala.d;
        const parteL = Math.sqrt(e.A) / escala.lado;
        if (id === "material") return { id, cursor: "ew-resize", soltar, mover(_, __, dx) {
          let parte = limita(e.material.x + dx / l.W, 0, 1);
          if (parte < 0.015) parte = 0;
          if (parte > 0.985) parte = 1;
          arrasta({ material: { ...ler().material, x: Comum.limpo(parte) } }, [["x", parte]]);
        } };
        if (id === "area") return { id, ficha: "capacitor", cursor: "ew-resize", soltar, mover(_, __, dx) {
          const parte = limita(parteL * (1 + 2 * dx / l.W), 0.22, 1);
          arrasta({ A: comLimite("A", (parte * escala.lado) ** 2) }, [["lado", parte]]);
        } };
        if (id === "capacitor") {
          const sentido = y < l.cy ? -2 : 2;
          return { id, cursor: "ns-resize", soltar, mover(_, __, ___, dy) {
            const minimo = e.material && !cheio(e) ? e.material.t / escala.d : 0;
            const parte = limita(parteD * (1 + sentido * dy / l.vao), Math.max(0.12, minimo), 1);
            arrasta(comDistancia(comLimite("d", parte * escala.d)), [["d", parte]]);
          } };
        }
        return { id, ficha: "bateria" };
      }
      if (id === "dentro" || id === "fora") {
        const [nomeA, nomeB] = e.forma === "cilindro" ? ["ca", "cb"] : ["ea", "eb"];
        const porPixel = l.isolada ? e[nomeA] / l.ra : e[nomeB] / l.rb;
        return { id, ficha: "capacitor", cursor: "pointer", soltar, mover(px, py) {
          const longe = Math.hypot(px - l.cx, py - l.cy) * porPixel;
          if (id === "dentro") arrasta({ [nomeA]: comLimite("raio", l.isolada ? limita(longe, e[nomeA] * 0.4, e[nomeA] * 2) : limita(longe, e[nomeB] * 0.02, e[nomeB] * 0.95)) }, []);
          else arrasta({ [nomeB]: comLimite("raio", limita(longe, e[nomeA] * 1.05, l.maior * porPixel)) }, []);
        } };
      }
      return { id, ficha: id };
    }
    function alvos() {
      const e = ler();
      if (e.vista === "ions") {
        const l = Ions.lugar(app.espaco(), app.estreito(), e.ions);
        return [{ id: "ions", x: l.x1, y: l.cy, rotulo: `Íons a ${Ions.nm(e.ions.r)} um do outro. As setas mudam a distância.`, setas: dx => dx && app.trocar({ ions: { ...e.ions, r: Comum.limpo(limita(e.ions.r + dx * 0.05e-9, Ions.MENOR, Ions.MAIOR)) } }) }];
      }
      if (!semErro()) return [];
      const l = lugarAgora(e);
      const lista = [];
      const vezes = passo => 1.05 ** passo;
      if (plano()) {
        lista.push({ id: "capacitor", x: l.x0 + 26, y: l.y0 - 4, rotulo: `Placas: ${ContaCapacitor.area(e.A)}, a ${metros(e.d, 3)} uma da outra. Setas para cima e para baixo mudam a distância; para os lados, a área.`, setas: (dx, dy) => app.trocar(dy ? comDistancia(comLimite("d", e.d * vezes(-dy))) : { A: comLimite("A", e.A * vezes(dx)) }) });
        const m = e.material && PalcoPlano.lugarDoMaterial(l, e);
        if (m) lista.push({ id: "material", x: Math.max(app.espaco().x + 20, (m.x0 + m.x1) / 2), y: l.cy, rotulo: `${e.material.nome}, ${n4(e.material.x * 100, 3)}% dentro. As setas para os lados movem.`, setas: dx => dx && mudarMaterial({ x: Comum.limpo(limita(e.material.x + 0.05 * dx, 0, 1)) }) });
      } else {
        lista.push({ id: "capacitor", x: l.cx, y: l.cy, rotulo: "Condutores. As setas para os lados mudam o raio de dentro.", setas(dx) {
          const { a, b } = real;
          const nome = e.forma === "cilindro" ? "ca" : "ea";
          if (dx) app.trocar({ [nome]: comLimite("raio", b === null ? a * vezes(dx) : Math.min(a * vezes(dx), b * 0.98)) });
        } });
        if (e.material) lista.push({ id: "material", x: l.cx - (l.isolada ? l.maior : (l.ra + l.rb) / 2), y: l.cy, rotulo: `${e.material.nome}, enchendo o espaço.` });
      }
      lista.push({ id: "bateria", x: l.fio, y: l.cy, rotulo: e.fixo === "V" ? `Bateria ligada: ${u(r.V, "V", 3)} fixos.` : `Bateria desligada: voltímetro em ${u(r.V, "V", 3)}.` });
      return lista;
    }

    // ---- Fichas
    const AREAS = [["mm²", 1e-6], ["cm²", 1e-4], ["m²", 1], ["km²", 1e6]];
    function campoLivre() {
      const e = ler();
      return e.fixo === "V"
        ? [Comum.campo("Tensão da bateria", "V", FAIXA.V, "de 0 V a 1 000 MV", e.V, V => app.trocar({ V })), () => ler().V]
        : [Comum.campo("Carga em cada placa", "C", FAIXA.Q, "de 0 a 1 000 000 C", e.Q, Q => app.trocar({ Q })), () => ler().Q];
    }
    function fichaCapacitor(quadro) {
      const e = ler();
      const lista = [];
      if (e.forma === "plano") {
        lista.push([Comum.comLista("Área de cada placa", AREAS, FAIXA.A, "de 1 mm² a 10 km²", e.A, A => app.trocar({ A })), () => ler().A]);
        lista.push([Comum.campo("Distância entre elas", "m", FAIXA.d, "de 10 nm a 10 km", e.d, d => app.trocar(comDistancia(d))), () => ler().d]);
      } else {
        const [nomeA, nomeB] = e.forma === "cilindro" ? ["ca", "cb"] : ["ea", "eb"];
        const de = "de 0,1 µm a 100 000 km";
        lista.push([Comum.campo(e.isolada && e.forma === "esfera" ? "Raio" : "Raio de dentro, a", "m", FAIXA.raio, de, e[nomeA], v => app.trocar({ [nomeA]: v })), () => ler()[nomeA]]);
        if (e.forma === "esfera") lista.push([Comum.escolha("Condutor de fora", [["sim", "Esfera em volta"], ["nao", "Nenhum: esfera isolada"]], e.isolada ? "nao" : "sim", v => app.trocar({ isolada: v === "nao" })), () => (ler().isolada ? "nao" : "sim")]);
        if (!(e.isolada && e.forma === "esfera")) lista.push([Comum.campo("Raio de fora, b", "m", FAIXA.raio, de, e[nomeB], v => app.trocar({ [nomeB]: v })), () => ler()[nomeB]]);
        if (e.forma === "cilindro") lista.push([Comum.campo("Comprimento, L", "m", FAIXA.L, "de 1 µm a 10 000 km", e.L, L => app.trocar({ L })), () => ler().L]);
      }
      lista.push(campoLivre());
      return Comum.ficha(quadro, { plano: "Placas", cilindro: "Cabo coaxial", esfera: e.isolada ? "Esfera isolada" : "Esferas" }[e.forma], lista);
    }
    function fichaMaterial(quadro) {
      const m = () => ler().material;
      const nomes = [...MATERIAIS.map(({ nome }) => [nome, nome]), ["Outro", "Outro (escreva κ)"]];
      const lista = [
        [Comum.escolha("Qual", nomes, m().nome, nome => {
          const achado = MATERIAIS.find(material => material.nome === nome);
          mudarMaterial(achado ? { ...achado } : { nome });
        }), () => m().nome],
        [Comum.campo("Constante dielétrica, κ", [["", 1]], [1, 10000], "de 1 a 10 000", m().kappa, kappa => mudarMaterial(kappa === m().kappa ? {} : { kappa, nome: "Outro", rigidez: null })), () => m().kappa]
      ];
      if (plano()) {
        lista.push([Comum.campo("Parte inserida", [["%", 1]], [0, 100], "de 0 a 100%", m().x * 100, x => mudarMaterial({ x: Comum.limpo(x / 100) })), () => Comum.limpo(m().x * 100)]);
        lista.push([Comum.campo("Espessura", "m", [1e-10, 1e4], "maior que 0,1 nm", m().t, t => mudarMaterial({ t: Math.min(t, ler().d) })), () => m().t]);
      }
      if (m().nome === "Outro" || m().rigidez === null) lista.push([Comum.campo("Rigidez (se souber)", [["V/m", 1], ["kV/m", 1e3], ["MV/m", 1e6]], [1e3, 1e11], "de 1 kV/m a 100 000 MV/m", m().rigidez ?? "", rigidez => mudarMaterial({ rigidez: rigidez === "" ? null : rigidez }), { vazio: true }), () => m().rigidez ?? ""]);
      const dito = criar("p");
      dito.atualizar = texto => { dito.textContent = texto; };
      lista.push([dito, () => {
        const dentro = r.regioes.find(({ nome }) => nome === "material");
        const aguenta = m().rigidez ? `Aguenta até ${u(m().rigidez, "V/m", 3)}.` : "Sem a rigidez, a página não avisa quando ele cede.";
        return `${aguenta}${dentro ? ` Aqui, ${u(dentro.E, "V/m", 3)}.` : ""}`;
      }]);
      const acoes = criar("div", "linha");
      acoes.append(botao("Tirar o material", () => app.trocar({ material: null })));
      lista.push([acoes, null]);
      return Comum.ficha(quadro, "Material", lista);
    }
    function fichaBateria(quadro) {
      const troca = Comum.interruptor([["V", "Ligada"], ["Q", "Desligada"]], ligar, "Bateria");
      troca.caixa.style.marginTop = "10px";
      const dito = criar("p");
      dito.atualizar = texto => { dito.textContent = texto; };
      return Comum.ficha(quadro, () => (ler().fixo === "V" ? "Bateria" : "Voltímetro"), [
        [troca, () => ler().fixo], campoLivre(),
        [dito, () => (ler().fixo === "V" ? `V fica fixo. A carga se ajusta: ${u(r.Q, "C", 3)}.` : `Q fica fixa. A tensão se ajusta: ${u(r.V, "V", 3)}.`)]
      ]);
    }

    // ---- O que a página diz
    const vezes = () => r.C / r.vazio;
    const texto = {
      kappa: () => (ler().material.x === 1 && (cheio(ler()) || !plano()) ? `κ multiplica C por ${n4(vezes(), 3)}` : `O material multiplica C por ${n4(vezes(), 3)}`),
      presa: () => `Carga presa: ${u(r.presa, "C", 3)}`,
      forca: () => "O material é puxado para dentro",
      maxima: () => (r.semRigidez ? "Tensão máxima: falta a rigidez" : `Tensão máxima: ${u(Calculo.tensaoMaxima(real).V, "V", 3)}`),
      ions: () => "Íons neste solvente"
    };
    const ligada = () => ler().fixo === "V";
    const frases = {
      kappa: () => (ler().material.x === 0 ? "O material está fora: C é o do ar." : ligada() ? `V está fixo. Com C ${n4(vezes(), 3)} vezes maior, a bateria manda ${n4(vezes(), 3)} vezes mais carga.` : `Q está fixa. Com C ${n4(vezes(), 3)} vezes maior, V caiu para ${u(r.V, "V", 3)}.`),
      presa: () => "As moléculas viradas deixam carga nas faces do material, com o sinal contrário ao da placa vizinha. Ela não sai dele.",
      forca() {
        if (r.forca === 0) return "Sem tensão entre as placas, não há força.";
        if (ler().material.x === 1) return `Todo dentro, ele está no lugar para onde é puxado. Se começar a sair, uma força de ${u(r.forca, "N", 3)} o traz de volta.`;
        return ligada() ? `Força de ${u(r.forca, "N", 3)} para dentro. A bateria paga o dobro do que o capacitor ganha de energia.` : `Força de ${u(r.forca, "N", 3)} para dentro. O capacitor perde energia, e ela vira movimento.`;
      },
      maxima() {
        if (r.semRigidez) return "Escreva a rigidez na ficha do material para saber a tensão máxima.";
        const m = Calculo.tensaoMaxima(real);
        return `Quem cede primeiro é o ${m.regiao.nome}, com ${u(m.regiao.rigidez, "V/m", 3)}. Nesse limite, o capacitor guarda ${u(m.U, "J", 3)}.`;
      },
      ions: () => Ions.frase(ler().ions)
    };
    function clicarSelo(id) {
      if (id === "ions") {
        const abrir = ler().vista !== "ions";
        app.ficha = false;
        app.escolhida = null;
        app.trocar({ vista: abrir ? "ions" : null });
        return;
      }
      selo = selo === id && !ler().vista ? null : id;
      if (ler().vista) app.trocar({ vista: null });
    }
    const bateria = Comum.interruptor([["V", "Bateria ligada"], ["Q", "Bateria desligada"]], ligar, "Bateria");
    const noQuadro = () => ler().vista === "ions";

    return {
      semDesenhoNoErro: true,
      mudou, desenhar, sob, alvos,
      erro: () => (noQuadro() || semErro() ? "" : "O raio de dentro precisa ser menor que o de fora."),
      barra() {
        bateria.atualizar(ler().fixo);
        return bateria.caixa;
      },
      caixas() {
        const e = ler();
        const forma = (id, nome, tecla, figura) => ({ id, nome, tecla, figura, ligada: e.forma === id && !e.vista, clicar: () => trocarForma(id) });
        const ver = (id, nome, tecla, figura) => ({ id, nome, tecla, figura, ligada: e.mostrar[id], clicar: () => alternar(id) });
        return [
          ["Forma", [
            forma("plano", "Plano", "1", '<path d="M5 8h24M5 18h24"/>'),
            forma("cilindro", "Cilíndrico", "2", '<circle cx="17" cy="13" r="9.5"/><circle cx="17" cy="13" r="3.5"/>'),
            forma("esfera", "Esférico", "3", '<circle cx="17" cy="13" r="9.5"/><circle cx="17" cy="12" r="4" fill="currentColor"/><path d="M8 15c4 4 14 4 18 0"/>')
          ]],
          ["Dielétrico", [{ id: "por", nome: e.material ? "Tirar o material" : "Colocar material", tecla: "M", figura: '<path d="M5 4h24M5 22h24"/><rect x="8" y="8" width="18" height="10" fill="currentColor" fill-opacity=".35"/>', ligada: Boolean(e.material), clicar: materialNovo }]],
          ["Mostrar", [
            ver("campo", "Campo", "C", '<path d="M11 4v17M7.500 17l3.500 4 3.500-4M23 4v17M19.500 17l3.500 4 3.500-4"/>'),
            ver("moleculas", "Moléculas", "O", '<rect x="6" y="8" width="22" height="10" rx="5"/><path d="M17 8v10"/>'),
            ver("cargas", "Cargas", "G", '<path d="M5 13h8M9 9v8M21 13h8"/>'),
            ver("tanque", "Tanque", "T", '<path d="M8 4v18h18V4M8 12h18"/>')
          ]]
        ];
      },
      existe: id => (id === "material" ? Boolean(ler().material) && !noQuadro() : id === "ions" ? noQuadro() : !noQuadro() && ["capacitor", "bateria"].includes(id)),
      chaveDaFicha: id => (id === "ions" ? "" : `${ler().forma}${ler().fixo}${ler().isolada}${id === "material" && (ler().material?.nome === "Outro" || ler().material?.rigidez === null)}`),
      ficha: (id, quadro) => (id === "ions" ? Ions.ficha(quadro, () => ler().ions, extra => app.trocar({ ions: { ...ler().ions, ...extra } })) : { capacitor: fichaCapacitor, material: fichaMaterial, bateria: fichaBateria }[id](quadro)),
      apagar(id) {
        if (id === "material" && ler().material) app.trocar({ material: null });
      },
      escapar: () => noQuadro() && app.trocar({ vista: null }),
      selos: () => quais().map(id => ({ id, texto: texto[id](), ligado: noQuadro() ? id === "ions" : id === selo, clicar: () => clicarSelo(id) })),
      numero: () => (noQuadro() ? Ions.numero(ler().ions) : r.faisca && !r.semRigidez ? `Aguenta até ${u(Calculo.tensaoMaxima(real).V, "V", 3)}` : `<i>C</i> = ${u(r.C, "F", 3)}`),
      frase() {
        if (noQuadro()) return Ions.frase(ler().ions);
        if (r.faisca) {
          const deQue = r.faisca.nome.startsWith("ar") ? "O ar" : "O material";
          return `${deQue} conduz: acima de ${u(r.faisca.rigidez, "V/m", 3)}, o capacitor descarrega. Os valores em cinza são os que ele teria se aguentasse.`;
        }
        return selo && selo !== "ions" ? frases[selo]() : "";
      },
      dica() {
        if (noQuadro()) return "";
        if (plano()) return ler().material ? "Arraste o material para fora, ou uma placa." : "Arraste uma placa ou a borda dela.";
        return "Arraste um dos condutores para mudar o raio.";
      },
      conta: () => Comum.cartoes(noQuadro() ? Ions.cartoes(ler().ions) : ContaCapacitor.cartoes(real, r)),
      descricao: () => (noQuadro() ? "Dois íons em um solvente." : `Capacitor ${{ plano: "de placas planas", cilindro: "cilíndrico, em corte", esfera: "esférico, em corte" }[ler().forma]}. Aperte Enter para abrir a ficha.`),
      lista() {
        if (noQuadro()) return [Ions.frase(ler().ions)];
        const e = ler();
        return [`Capacitância: ${u(r.C, "F")}`, `Tensão: ${u(r.V, "V")}${ligada() ? ", fixa" : ""}`, `Carga: ${u(r.Q, "C")}${ligada() ? "" : ", fixa"}`, `Energia: ${u(r.U, "J")}`,
          ...(e.material ? [`Material: ${e.material.nome}, κ = ${n4(e.material.kappa)}${plano() ? `, ${n4(e.material.x * 100, 3)}% dentro` : ""}`, texto.presa()] : ["Entre os condutores: ar"]),
          ...r.regioes.map(({ nome, E }) => `Campo no ${nome}: ${u(E, "V/m")}`)];
      },
      planilha() {
        if (noQuadro()) {
          const { ions } = ler();
          return ["ions-no-solvente.csv", [["r (nm)", "U (kJ/mol)", "U/kBT"], ...Array.from({ length: 97 }, (_, n) => {
            const c = Calculo.ions(ions, (0.2 + 0.05 * n) * 1e-9);
            return [0.2 + 0.05 * n, c.molar / 1000, c.termica];
          })]];
        }
        return ["capacitor.csv", [["Grandeza", "Valor", "Unidade"], ["Capacitância", r.C, "F"], ["Tensão", r.V, "V"], ["Carga", r.Q, "C"], ["Energia", r.U, "J"], ["Carga presa", r.presa, "C"],
          ...(plano() && ler().material ? [["Força no material", r.forca, "N"]] : []), ...r.regioes.map(({ nome, E }) => [`Campo no ${nome}`, E, "V/m"])]];
      },
      exemplo(caso) {
        selo = caso.selo ?? null;
        escala = {};
        s.esquecer();
        ajustarEscala(true);
        troca = null;
      },
      voltou() { if (selo && !quais().includes(selo)) selo = null; },
      fechar() { arrastando = false; }
    };
  }
  return { inicial, serve, montar, PYREX };
})();
