// Painel "Listagem de sinais" de uma aba: idioma, texto, copiar e CSV.
const Saida = {
  // $(nome): o elemento data-el da aba. dados(): {tabela, mhz, solvente, origem, escolhidos} do que está na tela.
  criar($, aba, dados) {
    const caixa = $("texto");
    // Vem do Hub. Sem a pasta dele, o botão não aparece.
    const levar = window.AbrirCom?.montar($("abrir-com"), "Processador Espectral");

    // Leva os sinais desta aba e, para o Conversor, os que estão selecionados na tabela (até dois).
    // O H provisório não vai: a Busca e o Verificador o leriam como medido.
    function oferecer({ tabela: completa, escolhidos, ...condicoes }) {
      const tabela = provisorios(completa) ? { ...completa, linhas: completa.linhas.map((l) => ({ ...l, h: null })) } : completa;
      const n = aba === "13C" ? "c" : "h";
      levar?.({
        [n]: Texto.gerar(tabela, condicoes, "pt"), todos: { [n]: Texto.gerarTudo(tabela, condicoes) },
        nucleo: aba, mhz: condicoes.mhz,
        posicoes: escolhidos.length < 3 ? escolhidos.map((l) => l.delta.toFixed(4).replace(".", ",")) : [],
      });
    }

    const provisorios = (t) => t.nucleo !== "13C" && t.referencia.id !== null && !t.referencia.confirmada;

    function ajustarAltura() {
      caixa.style.height = "auto";
      if (caixa.scrollHeight) caixa.style.height = `${caixa.scrollHeight + 2}px`;
    }

    function atualizar() {
      const { tabela, ...condicoes } = dados();
      if (!tabela) return;
      oferecer(dados());
      const texto = Texto.gerar(tabela, condicoes, $("idioma").value);
      $("copiar").disabled = !texto;
      $("sem-texto").hidden = Boolean(texto);
      if ($("aviso-h")) $("aviso-h").hidden = !provisorios(tabela) || !texto; // não existe no ¹³C
      caixa.hidden = !texto;
      if (caixa.value === texto) return;
      caixa.value = texto;
      $("aviso-copia").textContent = "";
      ajustarAltura();
    }

    function copiarSelecionando() {
      caixa.focus();
      caixa.select();
      return document.execCommand("copy");
    }

    $("idioma").addEventListener("change", atualizar);
    $("copiar").addEventListener("click", async () => {
      let copiou = true;
      try {
        await navigator.clipboard.writeText(caixa.value);
      } catch { // sem clipboard ou sem permissão
        copiou = copiarSelecionando();
      }
      $("aviso-copia").textContent = copiou ? "Copiado." : "Selecione o texto e copie com Ctrl+C.";
    });
    $("csv").addEventListener("click", () => {
      const { tabela, ...condicoes } = dados();
      const link = document.createElement("a");
      link.href = URL.createObjectURL(new Blob([Texto.csv(tabela, condicoes)], { type: "text/csv;charset=utf-8" }));
      link.download = Texto.nomeDoCsv(condicoes.origem, aba);
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    });
    // A largura também muda sem a janela mudar: a barra de rolagem da página, por exemplo.
    let largura = 0;
    new ResizeObserver(() => {
      if (caixa.clientWidth === largura) return;
      largura = caixa.clientWidth;
      requestAnimationFrame(ajustarAltura);
    }).observe(caixa);

    return { atualizar, ajustarAltura };
  },
};
