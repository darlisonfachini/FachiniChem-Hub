// A parte da ficha que escolhe a partícula: elemento, isótopo e carga do íon, ou carga e massa quaisquer.
const FichaParticula = (() => {
  const C = Comum;
  const elementos = () => Object.entries(ISOTOPOS).map(([simbolo, { nome }]) => [simbolo, `${nome} (${simbolo})`]);
  const CARGAS = [1, 2, 3, -1, -2, -3].map(n => [n, `${n > 0 ? "+" : "−"}${Math.abs(n)}`]);
  const padrao = tipo => (tipo === "ion" ? { tipo, elemento: "Cl", a: 35, carga: 1 } : { tipo });

  function montar(quadro, ler, trocar) {
    const { tipo, elemento } = ler();
    const campos = [];
    if (tipo === "ion") {
      const carga = C.escolha("Carga do íon", CARGAS.filter(([n]) => n <= ISOTOPOS[elemento].z), valor => trocar({ ...ler(), carga: Number(valor) }));
      const lista = C.escolha("Elemento", elementos(), novo => trocar({ ...ler(), elemento: novo, a: Particulas.maisComum(novo), carga: Math.min(ler().carga, ISOTOPOS[novo].z) }));
      const isotopo = C.escolha("Isótopo", ISOTOPOS[elemento].lista.map(([a, massa]) => [a, `${Particulas.alto(a)}${elemento}, ${Unidades.paraCampo(massa, 7)} u`]), a => trocar({ ...ler(), a: Number(a) }));
      quadro.append(lista.caixa, isotopo.caixa, carga.caixa);
      campos.push([lista, p => p.elemento], [isotopo, p => p.a], [carga, p => p.carga]);
    } else {
      const quem = () => Particulas.de(ler());
      const atual = () => ({ tipo: "outra", carga: C.limpo(quem().q / Lorentz.CARGA), massa: Number((quem().m / Lorentz.DALTON).toPrecision(12)) });
      const carga = C.campo("Carga", "e", [["e", 1]], [-3, 3], "de −3 a 3, menos o 0", atual().carga, valor => { if (valor) trocar({ ...atual(), carga: valor }); });
      const massa = C.campo("Massa", "u", [["u", 1]], [5.485e-4, 300], "de 0,0005486 u (um elétron) a 300 u", atual().massa, valor => trocar({ ...atual(), massa: valor }));
      quadro.append(carga.caixa, massa.caixa);
      campos.push([carga, () => atual().carga], [massa, () => atual().massa]);
    }
    return {
      // Outro elemento pede outra lista de isótopos.
      serve: () => (ler().tipo === "ion") === (tipo === "ion") && ler().elemento === elemento,
      atualizar() { for (const [campo, valor] of campos) campo.atualizar(valor(ler())); }
    };
  }
  return { montar, padrao, elementos, CARGAS };
})();
