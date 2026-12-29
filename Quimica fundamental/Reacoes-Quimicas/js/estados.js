// Dá os estados (s), (l), (g) e (aq) e escreve as equações iônicas completa e líquida. Sem tela.
const Estados = (() => {
  const GASES = ["H2", "N2", "O2", "O3", "F2", "Cl2", "He", "Ne", "Ar", "Kr", "Xe", "CO", "CO2", "NO", "NO2", "N2O", "N2O4", "SO2", "SO3", "H2S", "PH3", "AsH3", "SiH4", "NH3",
    "HF", "HCl", "HBr", "HI", "HCN", "CH4", "C2H2", "C2H4", "C2H6", "C3H6", "C3H8", "C4H10", "CH2O", "HCHO", "SiF4", "BF3", "Cl2O", "ClO2"];
  const LIQUIDOS = ["Br2", "Hg", "CS2", "CCl4", "SiCl4", "PCl3", "PBr3", "SnCl4", "TiCl4", "SOCl2", "CH3OH", "CH4O", "C2H5OH", "CH3CH2OH", "C2H6O", "C3H6O", "CH3COCH3", "C5H12", "C6H6", "C6H14", "C7H8", "C7H16", "C8H18", "CH3COOH", "HCOOH", "H2SO4", "HNO3"];
  const DISSOLVIDOS = ["H2O2", "NH4OH", "H2CO3", "H2SO3", "HNO2", "HClO", "HOCl", "H3PO4", "H3PO3", "H3PO2", "H2C2O4", "CH3COOH", "HC2H3O2", "C2H4O2", "HCOOH", "H3BO3", "H3AsO4", "H3AsO3", "C6H12O6", "C12H22O11", "C2H5OH", "CH3CH2OH", "CH3OH", "HCN", "HF", "HIO3", "H[AuCl4]"];
  const SOLIDOS = ["C", "S", "S8", "P", "P4", "Si", "B", "As", "Se", "I2", "SiO2", "P2O5", "P4O10", "P2O3", "P4O6", "N2O5", "I2O5", "As2O3", "As2O5", "SiC", "PCl5", "H2SiO3", "CaC2", "Al4C3", "C6H12O6", "C12H22O11", "H2C2O4", "H3BO3", "C10H8", "C6H8O6", "NaN3"];
  const NAO_METAIS = ["H", "He", "B", "C", "N", "O", "F", "Ne", "Si", "P", "S", "Cl", "Ar", "As", "Se", "Br", "Kr", "Te", "I", "Xe", "At", "Rn"];

  const temMetal = (e) => Object.keys(e.atomos).some((s) => !NAO_METAIS.includes(s));
  const ehMetal = (e) => Object.keys(e.atomos).length === 1 && temMetal(e);
  const comAgua = (e) => ({ ...e, estado: null });

  // H2SO4 concentrado como oxidante: dele sai SO2 ou H2S, e quase não há água para formar íons.
  function concentrado({ esquerda, direita }) {
    const acido = esquerda.some((t) => t.especie.formula === "H2SO4");
    const outraFonte = esquerda.some((t) => t.especie.atomos.S && !["H2SO4", "H2S", "S"].includes(t.especie.formula));
    return acido && !outraFonte && direita.some((t) => ["SO2", "H2S"].includes(t.especie.formula));
  }

  // Há água quando ela é reagente, quando há íons, ou quando um ácido, base ou sal solúvel encontra outro reagente fora de uma mistura seca.
  function emAgua({ esquerda, direita }) {
    const reagentes = esquerda.map((t) => t.especie);
    const todos = reagentes.concat(direita.map((t) => t.especie));
    if (todos.some((e) => e.estado === "aq" || (e.carga && e.formula !== "e"))) return true;
    const tem = (...fs) => reagentes.some((e) => fs.includes(e.formula));
    const forma = (padrao) => direita.some((t) => padrao.test(t.especie.formula));
    if (forma(/·/)) return false;
    // H2SO4 concentrado sobre o sal sólido: o ácido volátil escapa como gás.
    if (tem("H2SO4") && ((forma(/HSO4$/) && forma(/^(HCl|HNO3)$/)) || tem("CaF2"))) return false;
    if (concentrado({ esquerda, direita })) return false;
    if (reagentes.length > 1 && tem("H2O2")) return true;
    if (tem("H2O")) return reagentes.length > 1 && !tem("C", "CO", "CH4") && !direita.some((t) => ["Fe3O4", "MgO", "ZnO", "Al2O3"].includes(t.especie.formula));
    if (reagentes.length < 2) return tem("H2O2", "H2CO3", "H2SO3", "HNO3", "NH4OH");
    const acidoOuBase = reagentes.some((e) => Ions.ehAcido(e) || (Ions.ehBase(e) && Ions.dissociar(comAgua(e))));
    if (!acidoOuBase && tem("C", "S", "S8", "P", "P4", "SiO2", "O2")) return false;
    if (tem("NH3") && reagentes.some(temMetal)) return true;
    if (tem("SiO2") && !tem("HF")) return false;
    return reagentes.some((e) => Ions.dissociar(comAgua(e))) || (acidoOuBase && !tem("O2"));
  }

  function estado(e, agua, reagente) {
    if (e.estado) return e.estado;
    if (e.formula === "e") return null;
    if (e.carga) return "aq";
    const f = e.formula;
    if (f === "H2O") return agua ? "l" : "g";
    if (agua && (Ions.dissociar(e) || DISSOLVIDOS.includes(f) || (f === "NH3" && reagente))) return "aq";
    if (GASES.includes(f)) return "g";
    if (LIQUIDOS.includes(f)) return "l";
    if (SOLIDOS.includes(f) || temMetal(e) || /^\(?NH4/.test(f)) return "s";
    return null;
  }

  // A mesma reação, com o estado em cada espécie. Null quando falta o estado de alguma.
  function dar(reacao) {
    const agua = emAgua(reacao);
    const liquida = concentrado(reacao) || reacao.direita.some((t) => t.especie.formula.includes("·"));
    const com = (lado, reagente) => lado.map((t) => ({ ...t, especie: { ...t.especie, estado: liquida && t.especie.formula === "H2O" ? "l" : estado(t.especie, agua, reagente) } }));
    const r = { esquerda: com(reacao.esquerda, true), direita: com(reacao.direita, false), agua };
    return [...r.esquerda, ...r.direita].every((t) => t.especie.estado) ? r : null;
  }

  // { completa, liquida, espectadores }. Null fora de água ou quando nada se dissocia. "liquida" é null quando todos os íons são espectadores.
  function ionicas(reacao) {
    const r = dar(reacao);
    if (!r?.agua) return null;
    let separou = false;
    const abrir = (lado) => {
      const saida = [];
      const somar = (especie, n) => {
        const igual = saida.find((t) => Formulas.mesma(t.especie, especie) && t.especie.estado === especie.estado);
        if (igual) igual.n += n;
        else saida.push({ especie, n });
      };
      for (const { especie, n } of lado) {
        const ions = especie.carga ? null : Ions.dissociar(especie);
        if (ions) separou = true;
        for (const i of ions ?? [{ especie, n: 1 }]) somar({ ...i.especie, estado: i.especie.estado ?? (i.especie.carga ? "aq" : "l") }, n * BigInt(i.n));
      }
      return saida;
    };
    const completa = { esquerda: abrir(r.esquerda), direita: abrir(r.direita) };
    if (!separou) return null;
    const espectadores = [];
    const saldo = (lado, outro) => lado.map((t) => {
      const par = outro.find((x) => Formulas.mesma(x.especie, t.especie) && x.especie.estado === t.especie.estado);
      const n = par ? t.n - par.n : t.n;
      if (par && n === 0n && lado === completa.esquerda) espectadores.push(t.especie);
      return { ...t, n };
    }).filter((t) => t.n > 0n);
    const liquida = { esquerda: saldo(completa.esquerda, completa.direita), direita: saldo(completa.direita, completa.esquerda) };
    if (!liquida.esquerda.length) return { completa, liquida: null, espectadores };
    const comum = [...liquida.esquerda, ...liquida.direita].reduce((m, t) => Balanceia.mdc(m, t.n), 0n);
    for (const t of [...liquida.esquerda, ...liquida.direita]) t.n /= comum;
    return { completa, liquida, espectadores };
  }

  return { dar, ionicas, ehMetal, temMetal, NAO_METAIS };
})();
