// As caixinhas ao lado do palco: experimento, partícula, o que mostrar e editar.
const Caixinhas = (() => {
  const { criar } = Ficha;
  const EXPERIMENTOS = [
    ["livre", "Livre", "L", '<path d="M4 20c3 0 3-14 6-14s3 14 6 14 3-14 6-14 3 10 8 8"/>'],
    ["seletor", "Seletor de velocidades", "S", '<path d="M5 5h24M5 21h24M5 13h20M21 9l5 4-5 4"/>'],
    ["massas", "Espectrômetro de massas", "M", '<path d="M3 21h28M8 21a7 7 0 0 1 14 0M8 21a10 10 0 0 1 20 0"/>'],
    ["ciclotron", "Cíclotron", "C", '<path d="M15 4a9 9 0 0 0 0 18zM19 4a9 9 0 0 1 0 18z"/>'],
    ["hall", "Efeito Hall", "H", '<path d="M5 8h24v10H5zM17 2v6M17 18v6"/>'],
    ["fio", "Fio e espira", "F", '<path d="M10 6h14v14H10zM17 2v22"/>']
  ];
  const escrita = texto => `<text x="17" y="18" text-anchor="middle" font-size="14" stroke="none" fill="currentColor">${texto}</text>`;
  const PARTICULAS = [["eletron", "Elétron", "E", escrita("e⁻")], ["proton", "Próton", "P", escrita("p⁺")], ["alfa", "Partícula alfa", "A", escrita("α")], ["ion", "Íon", "I", escrita("íon")]];
  const FIGURAS = {
    separar: '<path d="M8 21V6M4.5 9.5 8 5l3.5 4.5M8 21h17M21.5 17.5 26 21l-4.5 3.5"/>',
    mao: '<path d="M8 22v-9l3-1V5a1.8 1.8 0 0 1 3.6 0v6l8 1.5a3 3 0 0 1 2.4 3V22zM8 13l-3-3"/>',
    vista: '<path d="M6 11V6h6M22 6h6v5M28 15v5h-6M12 20H6v-5"/><circle cx="17" cy="13" r="2.5"/>',
    desfazer: '<path d="M9 5v6h6M9 11a9 9 0 1 1 1 9"/>', refazer: '<path d="M25 5v6h-6M25 11a9 9 0 1 0-1 9"/>',
    limpar: '<path d="M6 20h10M12 18 25 5l4 4-10 11h-5z"/>'
  };

  // acoes: { experimento(id), particula(id), voltar(qual), historico(), vista(), limpar() }
  function montar(caixas, app, exp, acoes) {
    const botoes = new Map();
    function todasAsCaixas() {
      const alterna = (chave, nome, tecla) => ({ id: chave, nome, tecla, figura: FIGURAS[chave], ligada: app[chave], presa: !exp()[chave], clicar() { app[chave] = !app[chave]; app.mostrar(); } });
      return [
        ["Experimento", EXPERIMENTOS.map(([id, nome, tecla, figura]) => ({ id, nome, tecla, figura, ligada: app.exp === id, clicar: () => acoes.experimento(id) }))],
        ["Partícula", PARTICULAS.map(([id, nome, tecla, figura]) => ({ id, nome, tecla, figura, ligada: exp().particula() === id, presa: !exp().aceita.includes(id), clicar: () => acoes.particula(id) }))],
        ["Mostrar", [alterna("separar", "Força elétrica e magnética em separado", "D"), alterna("mao", "Regra da mão direita", "R"), { id: "vista", nome: "Vista inicial", tecla: "V", figura: FIGURAS.vista, clicar() { acoes.vista(); } }]],
        ["Editar", [
          { id: "desfazer", nome: "Desfazer", tecla: "Ctrl+Z", figura: FIGURAS.desfazer, presa: !acoes.historico()?.podeDesfazer, clicar: () => acoes.voltar("desfazer") },
          { id: "refazer", nome: "Refazer", tecla: "Ctrl+Y", figura: FIGURAS.refazer, presa: !acoes.historico()?.podeRefazer, clicar: () => acoes.voltar("refazer") },
          { id: "limpar", nome: "Limpar rastros", tecla: "", figura: FIGURAS.limpar, clicar() { acoes.limpar(); } }
        ]]
      ];
    }
    function mostrarCaixas() {
      const grupos = todasAsCaixas();
      if (!botoes.size) {
        for (const [titulo, itens] of grupos) {
          caixas.append(criar("h3", "", titulo));
          for (const { id, nome, tecla, figura } of itens) {
            const b = criar("button", "caixa");
            b.type = "button";
            b.title = tecla ? `${nome} (${tecla})` : nome;
            b.setAttribute("aria-label", nome);
            b.innerHTML = `<svg viewBox="0 0 34 26" aria-hidden="true">${figura}</svg>`;
            b.addEventListener("click", () => botoes.get(id).clicar());
            botoes.set(id, { b, clicar: null });
            caixas.append(b);
          }
        }
      }
      for (const [, itens] of grupos) for (const { id, ligada, presa, clicar } of itens) {
        const item = botoes.get(id);
        item.clicar = clicar;
        item.b.disabled = Boolean(presa);
        if (ligada !== undefined) item.b.setAttribute("aria-pressed", String(Boolean(ligada && !presa)));
      }
    }
    return { todas: todasAsCaixas, mostrar: mostrarCaixas };
  }
  return { montar };
})();
