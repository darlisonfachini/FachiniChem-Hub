// Que contas servem a um circuito, da preferida para a outra. Só olha as peças: quem calcula são os motores.
const Analise = (() => {
  const guarda = peca => peca.tipo === "C" || peca.tipo === "L";

  // [] (só o equivalente), ou uma lista com "kirchhoff" (corrente contínua), "tempo" e "alternada" (regime).
  function vistas({ pecas }) {
    const tem = teste => pecas.some(teste);
    const continua = tem(({ tipo }) => tipo === "V" || tipo === "I");
    const alternadas = pecas.filter(({ tipo }) => tipo === "CA");
    if (!continua && !alternadas.length) return tem(peca => guarda(peca) && Number(peca.inicial)) ? ["tempo"] : [];
    const umaFrequencia = new Set(alternadas.map(({ frequencia }) => Number(frequencia))).size === 1;
    const equilibrio = !alternadas.length ? "kirchhoff" : !continua && umaFrequencia ? "alternada" : null;
    // Fontes que não cabem em uma conta de regime só: juntas, só no tempo.
    if (!equilibrio) return ["tempo"];
    if (!tem(guarda) || tem(({ tipo }) => tipo === "semFim")) return [equilibrio];
    const temChave = tem(({ tipo }) => tipo === "chave");
    return equilibrio === "alternada" && !temChave ? ["alternada", "tempo"] : ["tempo", equilibrio];
  }
  // Vale a pena perguntar a carga ou a corrente inicial? Só depende dos tipos, para a ficha não mudar enquanto a pessoa digita.
  function podeSoltar({ pecas }) {
    const tipos = new Set(pecas.map(({ tipo }) => Eletrica.CARGA[tipo]).filter(Boolean));
    return pecas.some(guarda) && tipos.size > 1 && !pecas.some(({ tipo }) => ["V", "I", "CA"].includes(tipo));
  }
  return { vistas, podeSoltar };
})();
