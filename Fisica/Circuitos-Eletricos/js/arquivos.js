// Salvar e abrir o circuito em arquivo, e baixar a imagem do palco.
const Arquivos = (() => {
  const { criar, botao } = Ficha;
  // pintar(tela): desenha o palco. resultado(): o texto grande. aoAbrir(desenho).
  function montar(app, { titulo, pintar, resultado, aoAbrir }) {
    const { vista } = app;
    const entrada = criar("input");
    entrada.type = "file";
    entrada.accept = ".json,application/json";
    entrada.hidden = true;
    entrada.addEventListener("change", async () => {
      const [arquivo] = entrada.files;
      if (!arquivo) return undefined;
      const dado = arquivo.size < 1e6 ? await ler(arquivo) : null;
      entrada.value = "";
      const { desenho, erro } = Pecas.conferir(dado);
      return erro ? app.avisar(erro) : aoAbrir(desenho);
    });
    async function ler(arquivo) {
      try {
        return JSON.parse(await arquivo.text());
      } catch {
        return null;
      }
    }
    function salvar() {
      Grafico.baixar("circuito.json", JSON.stringify({ pagina: "Circuitos Elétricos", versao: 1, ...app.desenho }, null, 1), "application/json");
    }
    function baixarImagem() {
      const imagem = criar("canvas");
      imagem.width = vista.largura * 2;
      imagem.height = vista.altura * 2;
      const tela = imagem.getContext("2d");
      tela.scale(2, 2);
      // A imagem sai sem a peça escolhida em laranja.
      const { escolhida, sobre } = app;
      Object.assign(app, { escolhida: null, sobre: null });
      pintar(tela);
      Object.assign(app, { escolhida, sobre });
      const texto = resultado();
      if (texto) Desenho.letra(tela, texto, vista.largura - 20, vista.altura - 24, { cor: Desenho.LARANJA, tamanho: 20, lado: "right", peso: 600 });
      imagem.toBlob(blob => Grafico.baixar("circuito.png", blob));
    }
    const cabeca = criar("div", "cabeca-conta");
    const acoes = criar("div");
    acoes.append(botao("Salvar arquivo", salvar), botao("Abrir arquivo", () => entrada.click()), botao("Baixar imagem", baixarImagem), entrada);
    titulo.replaceWith(cabeca);
    cabeca.append(titulo, acoes);
  }
  return { montar };
})();
