// Transforma o que a pessoa escreveu em estrutura. O mesmo campo aceita nome, SMILES, InChI,
// InChIKey, número CAS ou o conteúdo de um arquivo MOL.
// Esta pasta é a mesma em todas as ferramentas; o original fica no Hub (ferramentas/LEIA.md).
// Precisa da OpenChemLib (OCL). Só nome, CAS e InChIKey saem do computador, para dois serviços
// públicos: OPSIN (EMBL-EBI), que interpreta nomes sistemáticos, e PubChem (NIH), um banco.
const Busca = (() => {
  const TEMPO_LIMITE = 15000; // ms
  const ESPERA_OCUPADO = 1000; // ms antes de repetir um pedido recusado por excesso deles
  const MAX_DUPLAS = 6; // até 64 combinações E/Z a experimentar num InChI
  const PUBCHEM = "https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound";
  const FORMATOS = { smiles: "SMILES", inchi: "InChI", inchikey: "InChIKey", mol: "arquivo MOL", nome: "nome", cas: "número CAS" };
  const MENSAGENS = {
    vazio: "Escreva o nome, o SMILES, o InChI, a InChIKey ou o número CAS de uma molécula.",
    smiles: "Não consegui ler esse SMILES. Confira parênteses, números de anel e maiúsculas.",
    curinga: "O SMILES tem um átomo indefinido, como *. Troque por um elemento.",
    inchi: "Não consegui ler esse InChI. Confira se ele foi copiado inteiro, desde InChI= até o fim.",
    "inchi-detalhe": "Esse InChI tem um detalhe que a página não reproduz com segurança, como deutério. Use o SMILES ou o arquivo MOL.",
    mol: "Não consegui ler esse arquivo MOL. Ele pode estar incompleto.",
    "cas-invalido": "Esse número CAS tem um erro: o último algarismo não confere com os outros.",
    "nome-ambiguo": "Esse nome serve para mais de uma molécula. Diga as posições: butano-2,3-diol em vez de butanodiol, por exemplo.",
    "nome-desconhecido": "O OPSIN e o PubChem não conhecem esse nome. Confira a grafia ou use o nome em inglês, o SMILES ou o CAS.",
    "cas-desconhecido": "O PubChem não tem estrutura com esse número CAS. Ele pode ser de uma mistura ou de um material sem estrutura definida.",
    "chave-desconhecida": "O PubChem não tem estrutura com essa InChIKey.",
    "estrutura-ilegivel": "A substância foi encontrada, mas a página não consegue ler a estrutura devolvida.",
    "sem-conexao": "Não consegui consultar o OPSIN e o PubChem. Confira a internet ou use o SMILES, que não depende dela.",
    ocupado: "O serviço de nomes está ocupado. Tente de novo daqui a pouco.",
  };

  class ErroDeBusca extends Error {
    constructor(motivo) {
      super(MENSAGENS[motivo]);
      this.motivo = motivo;
    }
  }

  // ---- Que formato é este? ----

  // O número CAS de um texto como "50-78-2" ou "CAS: 50-78-2", ou null. Aceita o travessão que
  // alguns PDFs põem no lugar do hífen.
  function numeroCas(texto) {
    const partes = texto.trim().match(/^(?:CAS\b[\s:.]*(?:RN|n[º°o.]*)?[\s:.]*)?(\d{2,7})[-‐‑–](\d{2})[-‐‑–](\d)$/i);
    return partes && partes.slice(1).join("-");
  }

  // O último algarismo confere os outros: cada um vezes sua posição, contada da direita.
  function casConfere(cas) {
    const algarismos = cas.replace(/-/g, "").split("").map(Number);
    const controle = algarismos.pop();
    return algarismos.reverse().reduce((soma, algarismo, i) => soma + algarismo * (i + 1), 0) % 10 === controle;
  }

  const SIMBOLOS = /^(Cl|Br|[BCNOPSFI*]|[bcnops]|\[[^\]]*\]?|[\d()=#$:~.+\-%@/\\])+$/;

  const ATOMO = /^\[\d*([A-Z][a-z]?|[a-z]{1,2}|\*)@{0,2}(H\d*)?(\++|-+|[+-]\d+)?(:\d+)?\]$/;

  // A OpenChemLib aceita alguns textos que não são SMILES: "Sn" e "CCOC(", por exemplo.
  function molDeSmiles(texto) {
    if (!SIMBOLOS.test(texto)) return null;
    const foraDosColchetes = texto.replace(/\[[^\]]*\]/g, "");
    if (/[[\]]/.test(foraDosColchetes)) return null;
    if ((texto.match(/\[[^\]]*\]/g) ?? []).some((atomo) => !ATOMO.test(atomo))) return null; // [Co(NH3)6] é fórmula
    if (foraDosColchetes.split("(").length !== foraDosColchetes.split(")").length) return null;
    if (/[bcnops]/.test(foraDosColchetes.replace(/Cl|Br/g, "")) && !/\d/.test(foraDosColchetes)) return null; // aromático sem anel
    try {
      const mol = OCL.Molecule.fromSmiles(texto);
      return mol.getAllAtoms() > 0 ? mol : null;
    } catch {
      return null;
    }
  }

  const ehSmiles = (texto) => molDeSmiles(texto.trim()) !== null;

  function detectar(texto) {
    const limpo = texto.trim();
    if (!limpo) return "vazio";
    if (/^M {2}END/m.test(texto) || /V[23]000\s*$/m.test(texto)) return "mol";
    if (/^InChI=/i.test(limpo)) return "inchi";
    if (/^(InChIKey=)?[A-Z]{14}-[A-Z]{10}-[A-Z]$/i.test(limpo)) return "inchikey";
    if (numeroCas(limpo)) return "cas";
    if (molDeSmiles(limpo)) return "smiles";
    // Com erro, mas só com símbolos de SMILES ou com sinais que não aparecem em nomes.
    return (SIMBOLOS.test(limpo) && /[A-Z\d]/.test(limpo)) || /[=#@\\/]/.test(limpo) ? "smiles" : "nome";
  }

  // ---- Formatos lidos aqui mesmo ----

  function lerSmiles(texto) {
    const mol = molDeSmiles(texto);
    if (!mol) throw new ErroDeBusca("smiles");
    if (mol.isFragment()) throw new ErroDeBusca("curinga");
    return texto;
  }

  // A linha com o número de átomos tem de ser a quarta. Ao colar, é comum perder ou ganhar linhas
  // vazias no começo. Um arquivo SDF junta várias moléculas separadas por $$$$: vale a primeira.
  function lerMol(texto) {
    const partes = texto.replace(/\r\n?/g, "\n").split(/^\$\$\$\$.*$/m).filter((parte) => /\S/.test(parte));
    const linhas = partes[0].split("\n");
    const contagem = linhas.findIndex((linha) => /V[23]000\s*$/.test(linha));
    let smiles = null;
    try {
      if (contagem >= 0) smiles = OCL.Molecule.fromMolfile([...["", "", "", ...linhas.slice(0, contagem)].slice(-3), ...linhas.slice(contagem)].join("\n")).toIsomericSmiles();
    } catch { /* fica null */ }
    if (!smiles) throw new ErroDeBusca("mol");
    return { smiles, aviso: partes.length > 1 ? `O arquivo tem ${partes.length} moléculas. Esta é a primeira.` : "" };
  }

  const inchiDe = async (mol) => (await InChI.inchiFromMolfile(mol.toMolfile())).inchi;

  // A biblioteca acerta os centros R/S, mas deixa as duplas E/Z por definir e perde isótopos.
  // A página experimenta as combinações E/Z e só aceita a que gera de volta o mesmo InChI.
  async function lerInchi(inchi) {
    let mol = null;
    try {
      mol = (await InChI.oclMoleculeFromInchi(inchi, OCL)).molecule;
    } catch { /* fica null */ }
    if (!mol?.getAllAtoms()) throw new ErroDeBusca("inchi");
    // O SMILES volta para a biblioteca: é ele que a ferramenta vai usar, então é ele que se confere.
    const conferir = async (smiles) => ((await inchiDe(OCL.Molecule.fromSmiles(smiles))) === inchi ? smiles : null);
    const smiles = mol.toIsomericSmiles();
    const direto = await conferir(smiles);
    if (direto) return direto;
    const base = OCL.Molecule.fromSmiles(smiles);
    base.ensureHelperArrays(OCL.Molecule.cHelperParities);
    const duplas = Array.from({ length: base.getAllBonds() }, (_, i) => i).filter((i) => base.getBondParity(i) === OCL.Molecule.cBondParityUnknown);
    if (duplas.length > 0 && duplas.length <= MAX_DUPLAS) {
      for (let k = 0; k < 2 ** duplas.length; k++) {
        const copia = base.getCompactCopy();
        copia.ensureHelperArrays(OCL.Molecule.cHelperParities);
        duplas.forEach((ligacao, posicao) => copia.setBondParity(ligacao, ((k >> posicao) & 1) + 1, false));
        copia.setParitiesValid(0);
        const achado = await conferir(copia.toIsomericSmiles());
        if (achado) return achado;
      }
    }
    throw new ErroDeBusca("inchi-detalhe");
  }

  // ---- Consultas ----

  // Devolve o JSON da resposta, ou null se o serviço não conhece o que foi pedido.
  // `pegar` substitui o fetch nos testes.
  async function pedir(url, { pegar = fetch, espera = ESPERA_OCUPADO }) {
    const tentar = () => pegar(url, { signal: AbortSignal.timeout(TEMPO_LIMITE), referrerPolicy: "no-referrer", credentials: "omit" });
    try {
      let resposta = await tentar();
      if (resposta.status === 503) {
        await new Promise((continuar) => setTimeout(continuar, espera));
        resposta = await tentar();
      }
      // Os dois serviços usam 404 para "não conheço"; o PubChem, 400 para o que não entende.
      if ([400, 404].includes(resposta.status)) return null;
      if (resposta.status === 503) throw new ErroDeBusca("ocupado");
      if (!resposta.ok) throw new ErroDeBusca("sem-conexao");
      return await resposta.json();
    } catch (erro) {
      if (erro instanceof ErroDeBusca) throw erro;
      console.info(`Sem resposta de ${new URL(url).host}:`, erro.message);
      throw new ErroDeBusca("sem-conexao");
    }
  }

  const doPubchem = (resposta) => (resposta?.PropertyTable?.Properties ?? [])
    .filter((p) => p?.SMILES)
    .map((p) => ({ smiles: p.SMILES, sistematico: p.IUPACName ?? "" }));
  const noPubchem = (campo, valor) => `${PUBCHEM}/${campo}/${encodeURIComponent(valor)}/property/SMILES,IUPACName/JSON`;

  const SERVICOS = [
    {
      fonte: "OPSIN",
      url: (nome) => `https://www.ebi.ac.uk/opsin/ws/${encodeURIComponent(nome)}.json`,
      ler: (resposta) => {
        // O OPSIN escolhe uma das moléculas possíveis e avisa. Não aceitamos o palpite.
        if (resposta?.warnings?.includes("APPEARS_AMBIGUOUS")) throw new ErroDeBusca("nome-ambiguo");
        return resposta && resposta.status !== "FAILURE" && resposta.smiles ? [{ smiles: resposta.smiles, sistematico: "" }] : [];
      },
    },
    { fonte: "PubChem", url: (nome) => noPubchem("name", nome), ler: doPubchem },
  ];

  // Tira as estruturas que a página não lê e as repetidas.
  function legiveis(estruturas) {
    const vistas = new Map();
    for (const estrutura of estruturas) {
      const mol = molDeSmiles(estrutura.smiles);
      if (mol && !mol.isFragment() && !vistas.has(mol.getIDCode())) vistas.set(mol.getIDCode(), estrutura);
    }
    if (estruturas.length > 0 && vistas.size === 0) throw new ErroDeBusca("estrutura-ilegivel");
    return [...vistas.values()];
  }

  async function buscarNome(texto, opcoes) {
    const original = texto.replace(/\s+/g, " ");
    const candidatos = [...new Set([Traducao.traduzir(original), original])];
    let falha = null;
    for (const { fonte, url, ler } of SERVICOS) {
      for (const candidato of candidatos) {
        try {
          const estruturas = legiveis(ler(await pedir(url(candidato), opcoes)));
          if (estruturas.length > 0) return { nome: candidato, fonte, estruturas };
        } catch (erro) {
          if (!(erro instanceof ErroDeBusca) || erro.motivo === "nome-ambiguo") throw erro;
          falha = erro;
          break; // o mesmo serviço não vai responder ao outro nome
        }
      }
    }
    // Se um serviço falhou, não dá para afirmar que o nome não existe.
    throw falha ?? new ErroDeBusca("nome-desconhecido");
  }

  async function buscarNoPubchem(campo, valor, desconhecido, opcoes) {
    const estruturas = legiveis(doPubchem(await pedir(noPubchem(campo, valor), opcoes)));
    if (estruturas.length === 0) throw new ErroDeBusca(desconhecido);
    return { nome: valor, fonte: "PubChem", estruturas };
  }

  // ---- Entrada única ----

  // Verdadeiro se achar a estrutura exige consultar a internet.
  const precisaDaRede = (texto) => ["nome", "cas", "inchikey"].includes(detectar(texto));

  // Devolve { formato, nome, fonte, estruturas: [{ smiles, sistematico }], aviso } ou lança ErroDeBusca.
  // `nome` é o que o serviço entendeu e `fonte` é o serviço; os dois ficam vazios sem consulta.
  async function buscar(texto, opcoes = {}) {
    const formato = detectar(texto);
    const limpo = texto.trim();
    const local = (smiles, aviso = "") => ({ formato, nome: "", fonte: "", estruturas: [{ smiles, sistematico: "" }], aviso });
    if (formato === "vazio") throw new ErroDeBusca("vazio");
    if (formato === "smiles") return local(lerSmiles(limpo));
    if (formato === "inchi") return local(await lerInchi(limpo));
    if (formato === "mol") {
      const { smiles, aviso } = lerMol(texto);
      return local(smiles, aviso);
    }
    if (formato === "inchikey") {
      const chave = limpo.replace(/^InChIKey=/i, "").toUpperCase();
      return { formato, aviso: "", ...(await buscarNoPubchem("inchikey", chave, "chave-desconhecida", opcoes)) };
    }
    if (formato === "cas") {
      const cas = numeroCas(limpo);
      if (!casConfere(cas)) throw new ErroDeBusca("cas-invalido");
      return { formato, aviso: "", ...(await buscarNoPubchem("name", cas, "cas-desconhecido", opcoes)) };
    }
    return { formato, aviso: "", ...(await buscarNome(limpo, opcoes)) };
  }

  // ---- Tela ----

  // Um campo de uma linha perde as quebras de um arquivo MOL. Aqui, colar o conteúdo dele ou
  // arrastar o arquivo até a página põe o SMILES no campo e chama `aoLer(aviso)`; se não der para
  // ler, chama `aoFalhar(erro)`. `ativo()` diz se o campo está à vista.
  function aceitarMol(campo, aoLer, aoFalhar, ativo = () => campo.checkVisibility()) {
    const usar = (texto) => {
      try {
        const { smiles, aviso } = lerMol(texto);
        campo.value = smiles;
        campo.dispatchEvent(new Event("input", { bubbles: true }));
        aoLer(aviso);
      } catch (erro) {
        aoFalhar(erro);
      }
    };
    campo.addEventListener("paste", (evento) => {
      const texto = evento.clipboardData.getData("text/plain");
      if (detectar(texto) !== "mol") return;
      evento.preventDefault();
      usar(texto);
    });
    const temArquivo = (evento) => evento.dataTransfer?.types.includes("Files") && ativo();
    document.addEventListener("dragover", (evento) => temArquivo(evento) && evento.preventDefault());
    document.addEventListener("drop", async (evento) => {
      if (!temArquivo(evento)) return;
      evento.preventDefault();
      const [arquivo] = evento.dataTransfer.files;
      if (arquivo) usar(await arquivo.text());
    });
  }

  function desenho(smiles, alt) {
    const svg = OCL.Molecule.fromSmiles(smiles).toSVG(220, 150, "estrutura", { autoCrop: true, autoCropMargin: 10, suppressChiralText: true, suppressESR: true });
    return Object.assign(document.createElement("img"), { src: `data:image/svg+xml,${encodeURIComponent(svg)}`, alt });
  }

  // Um botão com desenho para cada estrutura. Com uma só, a lista fica vazia.
  function mostrarOpcoes(lugar, estruturas, usar) {
    lugar.classList.add("busca-opcoes");
    lugar.replaceChildren(...(estruturas.length < 2 ? [] : estruturas.map(({ smiles, sistematico }) => {
      const rotulo = sistematico || smiles;
      const botao = Object.assign(document.createElement("button"), { type: "button" });
      botao.append(desenho(smiles, ""), rotulo);
      botao.addEventListener("click", () => {
        lugar.replaceChildren();
        usar(smiles);
      });
      return botao;
    })));
  }

  return { buscar, detectar, ehSmiles, precisaDaRede, numeroCas, casConfere, aceitarMol, mostrarOpcoes, ErroDeBusca, FORMATOS };
})();
