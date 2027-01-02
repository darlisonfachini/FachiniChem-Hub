// As fichas da onda e das peças, e a tira com a régua do espectro e os três campos da frequência.
const FichasOnda = (() => {
  const P = PecasDeLuz;
  const { campo, limita, limpo } = Comum;
  const { C, HP, CARGA, campoDe, areaDe, fotonEmEv } = Calculo;

  function montar({ app, ler, I, partes, trocarPeca, apagar, E_MENOR, E_MAIOR }) {
    // ---- Fichas
    const EM_E = [["nV/m", 1e-9], ["µV/m", 1e-6], ["mV/m", 1e-3], ["V/m", 1], ["kV/m", 1e3], ["MV/m", 1e6], ["GV/m", 1e9], ["TV/m", 1e12]];
    const EM_B = [["fT", 1e-15], ["pT", 1e-12], ["nT", 1e-9], ["µT", 1e-6], ["mT", 1e-3], ["T", 1], ["kT", 1e3]];
    const EM_I = [["pW/m²", 1e-12], ["nW/m²", 1e-9], ["µW/m²", 1e-6], ["mW/m²", 1e-3], ["W/m²", 1], ["kW/m²", 1e3], ["MW/m²", 1e6], ["GW/m²", 1e9], ["TW/m²", 1e12]];
    const EM_P = [["nW", 1e-9], ["µW", 1e-6], ["mW", 1e-3], ["W", 1], ["kW", 1e3], ["MW", 1e6], ["GW", 1e9]];
    function porE(E0) {
      if (E0 < E_MENOR || E0 > E_MAIOR) return app.avisar("O campo sairia da faixa da página: de 1 nV/m a 10 TV/m.");
      return app.trocar({ E0 });
    }
    function ficha(id, quadro) {
      const peca = () => ler().pecas.find(cada => cada.id === id);
      if (id !== "onda") {
        const { tipo } = peca();
        const fim = Ficha.criar("div", "linha");
        fim.append(Ficha.botao("Apagar", () => apagar(id)));
        const nota = texto => [Ficha.criar("p", "", texto), null];
        const lista = { pol: () => [[campo("Ângulo (°)", [["", 1]], [0, 180], "de 0 a 180", peca().angulo, angulo => trocarPeca(id, { angulo: limpo(angulo) })), () => peca().angulo], nota("Medido a partir de E deitado, visto de quem recebe a luz.")],
          vidro: () => [[campo("Índice n", [["", 1]], [1, 3], "de 1 a 3", peca().n, n => trocarPeca(id, { n })), () => peca().n], nota("Água: 1,33. Vidro: 1,5. Diamante: 2,42. A reflexão nas faces é desprezada.")],
          espelho: () => [nota("Metal perfeito: toda a luz volta.")] }[tipo]();
        return Comum.ficha(quadro, P.NOMES[tipo], [...lista, [fim, null]]);
      }
      const potencia = campo("Potência do feixe", EM_P, [1e-20, 1e20], "maior que zero", 1, valor => porE(campoDe(valor / areaDe(ler().D), partes())));
      const mostrarPotencia = { caixa: potencia.caixa, atualizar() {
        potencia.caixa.hidden = ler().D === "";
        if (ler().D !== "") potencia.atualizar(limpo(I() * areaDe(ler().D)));
      } };
      return Comum.ficha(quadro, "Onda", [
        [campo("Campo E₀", EM_E, [E_MENOR, E_MAIOR], "de 1 nV/m a 10 TV/m", ler().E0, porE), () => ler().E0],
        [campo("Campo B₀", EM_B, [E_MENOR / C, E_MAIOR / C], "de 3,34 × 10⁻¹⁸ a 33 356 T", ler().E0 / C, B => porE(B * C)), () => limpo(ler().E0 / C)],
        [campo("Intensidade média", EM_I, [1e-21, 3e23], "maior que zero, até 10²³ W/m²", I(), valor => porE(campoDe(valor, partes()))), () => limpo(I())],
        ...(ler().tipo === "reta" && !ler().natural ? [[campo("Ângulo de E (°)", [["", 1]], [0, 180], "de 0 a 180", ler().angulo, angulo => app.trocar({ angulo })), () => ler().angulo]] : []),
        [campo("Diâmetro do feixe", "m", [1e-6, 1e4], "de 1 µm a 10 km, ou deixe vazio", ler().D, valor => app.trocar({ D: valor }), { vazio: true }), () => ler().D],
        [mostrarPotencia, () => null]
      ]);
    }

    // ---- A régua e os três campos da frequência
    const tira = fazerTira();
    function fazerTira() {
      const caixa = Ficha.criar("div");
      const regua = Espectro.montar(() => ler().f, (f, fim) => app.trocar({ f: limita(f, 1e5, 1e21) }, { guardar: fim }));
      const linha = Ficha.criar("div", "controles-de-baixo");
      const porF = f => app.trocar({ f: limita(f, 1e5, 1e21) });
      const campos = [
        [campo("Frequência", [["Hz", 1], ["kHz", 1e3], ["MHz", 1e6], ["GHz", 1e9], ["THz", 1e12], ["PHz", 1e15], ["EHz", 1e18]], [1e5, 1e21], "de 100 kHz a 1000 EHz", ler().f, porF, { piso: 1 }), () => ler().f],
        [campo("Comprimento de onda", [["fm", 1e-15], ["pm", 1e-12], ["nm", 1e-9], ["µm", 1e-6], ["mm", 1e-3], ["cm", 0.01], ["m", 1], ["km", 1e3]], [C / 1e21, C / 1e5], "de 0,3 pm a 3 km", C / ler().f, valor => porF(C / valor)), () => limpo(C / ler().f)],
        [campo("Energia de um fóton", [["neV", 1e-9], ["µeV", 1e-6], ["meV", 1e-3], ["eV", 1], ["keV", 1e3], ["MeV", 1e6]], [fotonEmEv(1e5), fotonEmEv(1e21)], "de 0,414 neV a 4,14 MeV", fotonEmEv(ler().f), valor => porF(valor * CARGA / HP)), () => limpo(fotonEmEv(ler().f))]
      ];
      linha.append(...campos.map(([{ caixa: cada }]) => cada));
      caixa.append(regua.caixa, linha);
      return { caixa, atualizar() {
        for (const [cada, valor] of campos) cada.atualizar(valor());
        requestAnimationFrame(regua.pintar);
      } };
    }
    return { ficha, tira };
  }
  return { montar };
})();
