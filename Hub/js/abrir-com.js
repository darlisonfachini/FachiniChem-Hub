// Botão "Abrir com", que leva a molécula ou os sinais de uma ferramenta para outra. As ferramentas carregam
// este arquivo daqui, depois de ferramentas.js, e o visual dele fica em visual/tema.css.
// Tudo vai no próprio link, depois do "#": essa parte não sai do navegador.
window.AbrirCom = (() => {
  const HUB = new URL('../index.html', document.currentScript.src);
  const CAMPOS = ['smiles', 'c', 'h', 'solvente', 'nucleo', 'mhz', 'posicoes'];

  // O que a ferramenta `f` aproveita de `dados`, e a frase que diz isso no botão. null: nada.
  function paraQuem(f, dados) {
    const { c, h } = (f.todosOsSinais && dados.todos) || dados;
    const molecula = f.comMolecula && dados.smiles, sinais = f.comSinais && (c || h), conversao = f.comConversao && dados.nucleo;
    if (!molecula && !sinais && !conversao) return null;
    return {
      frase: molecula ? f.comMolecula : sinais ? f.comSinais : f.comConversao,
      campos: {
        ...(molecula && { smiles: dados.smiles }),
        ...(sinais && { c, h, solvente: dados.solvente }),
        ...(conversao && { nucleo: dados.nucleo, mhz: dados.mhz, posicoes: dados.posicoes?.join(';') })
      }
    };
  }

  // O solvente vazio também vai: quer dizer "não informado".
  const fragmento = (campos) => '#' + CAMPOS.filter((k) => campos[k] || (k === 'solvente' && campos[k] === ''))
    .map((k) => `${k}=${encodeURIComponent(campos[k])}`).join('&');

  // Põe o botão em `lugar`. `so`: nomes das únicas ferramentas a oferecer; sem ele, todas as que aproveitam.
  // Devolve a função que recebe o que está na tela, ou null, e aí o botão some:
  //   um SMILES, ou { smiles, c, h, solvente, todos: { c, h }, nucleo, mhz, posicoes }.
  //   c e h: a listagem de cada núcleo, em texto. solvente: o id, se não estiver no texto ("" é não informado).
  //   todos: as listagens com os sinais de solvente e impureza, para quem quer esses também.
  //   nucleo ("13C"), mhz (a frequência desse núcleo) e posicoes (até duas, em ppm) são para o Conversor.
  function montar(lugar, nomeDaFerramenta, so = null) {
    const botao = document.createElement('details');
    botao.className = 'abrir-com';
    botao.hidden = true;
    botao.innerHTML = `
      <summary>Abrir com <svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 4l4 4 4-4"/></svg></summary>
      <ul></ul>`;
    const lista = botao.querySelector('ul');
    const destinos = FERRAMENTAS.filter((f) => f.endereco && f.nome !== nomeDaFerramenta && (!so || so.includes(f.nome)));
    const fechar = () => (botao.open = false);
    lista.addEventListener('click', fechar);
    document.addEventListener('click', (evento) => botao.contains(evento.target) || fechar());
    botao.addEventListener('keydown', (evento) => {
      if (evento.key !== 'Escape' || !botao.open) return;
      fechar();
      botao.querySelector('summary').focus();
    });
    lugar.append(botao);

    function item(f, { frase, campos }) {
      const link = document.createElement('a');
      link.target = '_blank';
      link.rel = 'noopener';
      link.href = new URL(f.endereco, HUB).href + fragmento(campos);
      link.append(
        Object.assign(document.createElement('strong'), { textContent: f.nome }),
        Object.assign(document.createElement('small'), { textContent: frase })
      );
      const li = document.createElement('li');
      li.append(link);
      return li;
    }

    return (algo) => {
      const dados = typeof algo === 'string' ? { smiles: algo } : algo ?? {};
      lista.replaceChildren(...destinos.flatMap((f) => {
        const leva = paraQuem(f, dados);
        return leva ? [item(f, leva)] : [];
      }));
      botao.hidden = !lista.children.length;
      if (botao.hidden) fechar();
    };
  }

  // O que veio de outra ferramenta, com os mesmos campos de `montar` (posicoes como lista), ou null.
  // Tira tudo do endereço, para que recarregar a página depois não traga o antigo de volta.
  function recebidos() {
    const partes = location.hash.slice(1).split('&').map((p) => [p.slice(0, p.indexOf('=')), p.slice(p.indexOf('=') + 1)]);
    if (!partes.every(([k]) => CAMPOS.includes(k))) return null;
    history.replaceState(null, '', location.pathname + location.search);
    try {
      const dados = Object.fromEntries(partes.map(([k, v]) => [k, decodeURIComponent(v).trim()]).filter(([k, v]) => v || k === 'solvente'));
      if (dados.posicoes) dados.posicoes = dados.posicoes.split(';');
      return dados.smiles || dados.c || dados.h || dados.nucleo ? dados : null;
    } catch {
      return null; // link cortado ou alterado
    }
  }

  // Só o SMILES, para as ferramentas que partem de uma molécula.
  const recebido = () => recebidos()?.smiles ?? null;

  return { montar, recebido, recebidos };
})();
