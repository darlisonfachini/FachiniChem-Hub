// O campo "Não sabe a fórmula?", que acha a substância e a põe na equação.
const TelaBusca = (() => {
  function ligar({ campo, formulario, achado, opcoes, aoAchar }) {
    let ultima = 0;

    const dizer = (texto, erro = false) => {
      achado.textContent = texto;
      achado.classList.toggle("erro", erro);
    };

    function usar({ especie, fonte, nome }) {
      aoAchar(especie);
      dizer(`Entrou na equação: ${Formulas.unicode(especie)}${fonte ? `, de "${nome}" (${fonte})` : ""}.`);
      campo.value = "";
    }

    function falhar(erro) {
      const conhecido = erro instanceof Busca.ErroDeBusca || erro.message.startsWith("Esta substância");
      if (!conhecido) console.error(erro);
      dizer(conhecido ? erro.message : "Não consegui escrever a fórmula desta substância.", true);
    }

    async function buscar(texto) {
      const busca = ++ultima;
      opcoes.replaceChildren();
      dizer(!Substancia.local(texto) && Busca.precisaDaRede(texto) ? "Procurando..." : "");
      try {
        const achadas = await Substancia.buscar(texto);
        if (busca !== ultima) return;
        if (achadas.length === 1) {
          usar(achadas[0]);
          return;
        }
        dizer(`O PubChem tem ${achadas.length} substâncias para "${achadas[0].nome}". Escolha uma:`);
        Busca.mostrarOpcoes(opcoes, achadas, (smiles) => usar(achadas.find((a) => a.smiles === smiles)));
      } catch (erro) {
        if (busca === ultima) falhar(erro);
      }
    }

    // O SMILES que vem de outra ferramenta. "CO" aqui é sempre metanol, nunca a fórmula do monóxido.
    function receber(smiles) {
      try {
        usar({ especie: Substancia.deEstrutura(smiles) });
      } catch (erro) {
        falhar(erro);
      }
    }

    formulario.addEventListener("submit", (evento) => {
      evento.preventDefault();
      buscar(campo.value);
    });
    Busca.aceitarMol(campo, () => buscar(campo.value), (erro) => dizer(erro.message, true));
    return { receber };
  }

  return { ligar };
})();
