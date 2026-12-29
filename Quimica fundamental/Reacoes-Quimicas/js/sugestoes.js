// Transforma o que se digita em sugestões: reações completas, fórmulas para completar e o aviso de "não reage". Sem tela.
const Sugestoes = (() => {
  const MAXIMO = 5;
  const TOXICOS = ["Cl2", "ClO2", "Br2", "H2S", "HCN", "SO2", "NO2", "NO", "CO", "HF", "SiF4", "PH3"];
  const semEspaco = (t) => Formulas.semAcento(t).replace(/\s/g, "");
  const LISTA = REAGENTES.map((r) => ({ ...r, especie: Formulas.ler(r.formula), busca: r.formula.toLowerCase(), palavras: Formulas.semAcento(r.nome) }));

  // A fórmula como se digita: "SO4^2-", "CuSO4.5H2O".
  function digitavel({ formula, carga }) {
    const n = Math.abs(carga) > 1 ? Math.abs(carga) : "";
    return formula.replace(/·/g, ".") + (carga ? `^${n}${carga < 0 ? "-" : "+"}` : "");
  }

  // As opções da regra, já balanceadas. Uma opção que não fecha não aparece.
  function reacoes(especies, opcoes) {
    return opcoes.flatMap((o) => {
      const reagentes = [...especies, ...o.mais.map(Formulas.ler)].map(Tela.semEstado);
      const produtos = o.produtos.map(Formulas.ler);
      const r = Balanceia.resolver({ reagentes, produtos });
      // Com H2O2 há infinitas somas possíveis: vale a que também iguala os elétrons.
      if (r.tipo !== "unica" && !(r.tipo === "infinitas" && Redox.escolher({ reagentes, produtos }))) return [];
      const toxicos = produtos.filter((p) => TOXICOS.includes(p.formula)).map(Formulas.unicode);
      const aviso = toxicos.length ? `${toxicos.join(" e ")} ${toxicos.length > 1 ? "são tóxicos" : "é tóxico"}` : "";
      const texto = [reagentes, produtos].map((l) => l.map(digitavel).join(" + ")).join(" = ");
      return [{ texto, equacao: { reagentes, produtos }, familia: o.familia, condicao: o.condicao, aviso, duvida: Boolean(o.duvida), nota: o.nota ?? "" }];
    });
  }

  // Tudo o que se sabe de uma mistura: { tipo, motivo, reacoes }.
  function daMistura(especies) {
    const r = Regras.prever(especies);
    if (r.tipo !== "sim") return { ...r, reacoes: [] };
    const lista = reacoes(especies, r.lista);
    return lista.length ? { tipo: "sim", reacoes: lista } : { tipo: "naosei", motivo: "Esta mistura está fora das minhas regras.", reacoes: [] };
  }

  const lerOuNada = (texto) => {
    try { return texto ? Formulas.ler(texto) : null; } catch { return null; }
  };

  // Reagentes cuja fórmula começa com o texto ou cujo nome tem uma palavra que começa com ele.
  function candidatos(parte) {
    const f = semEspaco(parte);
    const nome = Formulas.semAcento(parte);
    const porFormula = LISTA.filter((r) => r.busca.startsWith(f));
    const porNome = nome.length < 3 ? [] : LISTA.filter((r) => !porFormula.includes(r) && (r.palavras.startsWith(nome) || r.palavras.includes(` ${nome}`)));
    // "Co" é cobalto e "CO" é monóxido: quem tem as mesmas maiúsculas vem primeiro.
    const igual = (r) => r.formula.startsWith(parte.trim());
    return [...porFormula.filter(igual), ...porFormula.filter((r) => !igual(r)), ...porNome];
  }

  // { mensagem: { tipo, motivo } | null, reacoes, completar: [{ texto, especie, nome }] }, ou null quando não há o que sugerir.
  function para(digitado) {
    if (!digitado.trim() || Formulas.temSeta(digitado)) return null;
    const texto = Formulas.doTeclado(digitado);
    const termos = Formulas.separarTermos(texto).map((t) => t.replace(Formulas.COEFICIENTE, ""));
    const parte = termos.pop();
    const antes = [];
    for (const t of termos) {
      const e = lerOuNada(t);
      if (!e) return null;
      if (!antes.some((x) => Formulas.mesma(x, e))) antes.push(e);
    }
    const jaTem = (e) => antes.some((x) => Formulas.mesma(x, e));
    const inicio = antes.map(digitavel).join(" + ") + (antes.length ? " + " : "");
    const exata = lerOuNada(parte);
    const lista = candidatos(parte).filter((r) => !jaTem(r.especie) && !(exata && Formulas.mesma(exata, r.especie)));
    const saida = { mensagem: null, reacoes: [], completar: [] };
    const juntar = (novas) => {
      for (const r of novas) if (saida.reacoes.length < MAXIMO && !saida.reacoes.some((x) => x.texto === r.texto)) saida.reacoes.push(r);
    };

    if (exata && !jaTem(exata)) {
      const r = daMistura([...antes, exata]);
      juntar(r.reacoes);
      // "H" ou "N" são só o começo de uma fórmula: a mensagem espera quem digita terminar.
      const conhecida = LISTA.some((x) => Formulas.mesma(x.especie, exata));
      if (antes.length && r.tipo !== "sim" && (conhecida || !lista.length)) saida.mensagem = { tipo: r.tipo, motivo: r.motivo };
    }
    if (antes.length) {
      for (const c of lista) if (saida.reacoes.length < MAXIMO) juntar(daMistura([...antes, c.especie]).reacoes.slice(0, 2));
    } else {
      const base = exata && LISTA.some((x) => Formulas.mesma(x.especie, exata)) || (exata && !lista.length) ? exata : lista[0]?.especie;
      if (base) {
        juntar(daMistura([base]).reacoes);
        for (const c of LISTA) if (saida.reacoes.length < MAXIMO && !Formulas.mesma(c.especie, base)) juntar(daMistura([base, c.especie]).reacoes.slice(0, 1));
      }
    }
    // Se o que falta digitar ainda pode levar a uma reação, "não sei prever" seria cedo demais.
    if (saida.mensagem?.tipo === "naosei" && saida.reacoes.length) saida.mensagem = null;
    if (!parte && saida.reacoes.length) return saida;
    saida.completar = lista.slice(0, MAXIMO).map((r) => ({ texto: inicio + digitavel(r.especie), especie: r.especie, nome: r.nome }));
    return saida.mensagem || saida.reacoes.length || saida.completar.length ? saida : null;
  }

  return { para, daMistura, digitavel };
})();
