// As únicas consultas fora do computador: nome, número CAS e InChIKey, em dois serviços
// públicos. OPSIN (EMBL-EBI) interpreta nomes sistemáticos; PubChem (NIH) é um banco.
// Os dois entendem inglês, então o nome em português é traduzido antes.
const Servicos = (() => {
  const TEMPO_LIMITE = 15000; // ms
  const ESPERA_OCUPADO = 1000; // ms antes de repetir um pedido recusado por excesso deles
  const PUBCHEM = "https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound";
  const MENSAGENS = {
    "nome-desconhecido": "O OPSIN e o PubChem não conhecem este nome. Confira a grafia ou use o nome em inglês.",
    "chave-desconhecida": "O PubChem não tem estrutura com esta InChIKey.",
    "cas-desconhecido":
      "O PubChem não tem estrutura com este número CAS. Ele pode ser de uma mistura ou de um material sem estrutura definida.",
    "chave-divergente": "O PubChem devolveu uma estrutura que gera outra InChIKey, então a página não a usa.",
    "estrutura-ilegivel": "A substância foi encontrada, mas a página não consegue ler a estrutura devolvida.",
    "sem-conexao": "Não foi possível consultar o serviço. Confira a internet e tente de novo.",
    ocupado: "O serviço está ocupado. Tente de novo daqui a pouco.",
  };

  class ErroDeServico extends Error {
    constructor(motivo) {
      super(MENSAGENS[motivo]);
      this.motivo = motivo;
    }
  }

  // --- Português para inglês ---
  // Nomes comuns que as regras abaixo não cobrem, sem acentos.
  const COMUNS = {
    "acetona": "acetone",
    "acetonitrila": "acetonitrile",
    "acido acetico": "acetic acid",
    "acido butirico": "butyric acid",
    "acido citrico": "citric acid",
    "acido estearico": "stearic acid",
    "acido formico": "formic acid",
    "acido lactico": "lactic acid",
    "acido latico": "lactic acid",
    "acido malico": "malic acid",
    "acido mandelico": "mandelic acid",
    "acido propionico": "propionic acid",
    "acido salicilico": "salicylic acid",
    "acido succinico": "succinic acid",
    "acido tartarico": "tartaric acid",
    "amonia": "ammonia",
    "amoxicilina": "amoxicillin",
    "aspirina": "aspirin",
    "borneol": "borneol",
    "cafeina": "caffeine",
    "canfora": "camphor",
    "catecol": "catechol",
    "cisteina": "cysteine",
    "cloroformio": "chloroform",
    "colesterol": "cholesterol",
    "colina": "choline",
    "decalina": "decalin",
    "diclofenaco": "diclofenac",
    "diclofenaco de sodio": "diclofenac sodium",
    "dipirona": "dipyrone",
    "dipirona sodica": "dipyrone",
    "efedrina": "ephedrine",
    "eter dietilico": "diethyl ether",
    "eter etilico": "diethyl ether",
    "etilenoglicol": "ethylene glycol",
    "fluoxetina": "fluoxetine",
    "glicerina": "glycerol",
    "glicerol": "glycerol",
    "glicina": "glycine",
    "glifosato": "glyphosate",
    "hidreto de aluminio e litio": "lithium aluminium hydride",
    "ibuprofeno": "ibuprofen",
    "isopreno": "isoprene",
    "limoneno": "limonene",
    "linalol": "linalool",
    "lisina": "lysine",
    "losartana": "losartan",
    "mentol": "menthol",
    "metformina": "metformin",
    "metionina": "methionine",
    "mirceno": "myrcene",
    "morfina": "morphine",
    "nicotina": "nicotine",
    "norborneol": "norborneol",
    "omeprazol": "omeprazole",
    "penicilina": "penicillin",
    "propilenoglicol": "propylene glycol",
    "sacarina": "saccharin",
    "sacarose": "sucrose",
    "sinvastatina": "simvastatin",
    "timol": "thymol",
    "tirosina": "tyrosine",
    "treonina": "threonine",
    "triptofano": "tryptophan",
    "ureia": "urea",
    "vanilina": "vanillin",
    "xilitol": "xylitol",
  };

  // Em água, os açúcares ficam quase todos na forma cíclica. Sem D ou L no nome, vale o D,
  // o natural. O nome usado aparece na tela.
  const ACUCARES = {
    "frutose": "fructopyranose",
    "galactose": "galactopyranose",
    "glicose": "glucopyranose",
    "manose": "mannopyranose",
  };

  // Elementos e íons que aparecem em nomes de sais e óxidos.
  const ELEMENTOS = {
    aluminio: "aluminium",
    amonio: "ammonium",
    bario: "barium",
    calcio: "calcium",
    carbono: "carbon",
    cobre: "copper",
    ferro: "iron",
    fosforo: "phosphorus",
    hidrogenio: "hydrogen",
    litio: "lithium",
    magnesio: "magnesium",
    potassio: "potassium",
    prata: "silver",
    sodio: "sodium",
    zinco: "zinc",
  };

  // Aplicadas em ordem, no nome sem acentos. Um nome já em inglês passa sem mudança.
  const REGRAS = [
    [new RegExp(`\\b(${Object.keys(ELEMENTOS).join("|")})\\b`, "gi"), (elemento) => ELEMENTOS[elemento.toLowerCase()]],
    // "acetato de etila" -> "etila acetato": em inglês, o grupo vem antes.
    [/^(\S+?)(ato|eto|ito) de (.+)$/i, "$3 $1$2"],
    [/^(\S*oxido) de (.+)$/i, "$2 $1"],
    [/oxido\b/gi, "oxide"],
    [/ila (?=\S+(ato|eto|ito)$)/i, "il "],
    // Com prefixo também: "tetracloreto".
    [/cloreto$/i, "chloride"],
    [/brometo$/i, "bromide"],
    [/iodeto$/i, "iodide"],
    [/fluoreto$/i, "fluoride"],
    [/hidreto$/i, "hydride"],
    [/ sulfeto$/i, " sulfide"],
    [/( \S+)ato$/i, "$1ate"],
    [/( \S+)ito$/i, "$1ite"],
    [/formia(?=t)/gi, "forma"],
    [/^acido (.+)ico$/i, "$1ic acid"],
    [/^alcool (.+)ico$/i, "$1 alcohol"],
    [/^eter (.+)ico$/i, "$1 ether"],
    [/^anidrido (.+)ico$/i, "$1ic anhydride"],
    [/^(.+) sodic[ao]$/i, "$1 sodium"],
    [/^vitamina\b/i, "vitamin"],
    [/\bcetona\b/gi, "ketone"],
    [/carboxilic/gi, "carboxylic"],
    [/\bterc-?/gi, "tert-"],
    [/\balfa\b/gi, "alpha"],
    [/ciclo-?h?ex/gi, "cyclohex"],
    [/ciclo-?/gi, "cyclo"],
    // "tetraidro", "tetra-hidro" e "diidro"
    [/(mono|di|tri|tetra|penta|hexa|octa|deca)-?h?idr/gi, "$1hidr"],
    [/hidro-?furano?/gi, "hydrofuran"],
    [/hidro-?pirano?/gi, "hydropyran"],
    [/hidr/gi, "hydr"],
    [/oxi(?!d)/gi, "oxy"],
    [/cloro/gi, "chloro"],
    [/fen(?=il|ol|ox|on|antr)/gi, "phen"],
    [/antr(?=[aeio])/gi, "anthr"],
    [/fosf/gi, "phosph"],
    [/ftal/gi, "phthal"], // também "naftaleno"
    [/salicil/gi, "salicyl"],
    [/tio(?=l|fen|n)/gi, "thio"],
    [/thiofeno?/gi, "thiophene"],
    [/pirrol\b/gi, "pyrrole"],
    [/pir(?=id|rol|imid|azol)/gi, "pyr"],
    [/(imidazol|pyrazol|oxazol|thiazol|triazol|indol)\b/gi, "$1e"],
    [/(furan|pyran)o\b/gi, "$1"],
    [/(an|en)ossulf/gi, "$1esulf"],
    [/anilida\b/gi, "anilide"],
    [/estiren/gi, "styren"],
    [/xilen/gi, "xylen"],
    [/anoamid/gi, "anamid"],
    // met-, et-: metano, etanol, metil, etoxi; mas não acetil nem acetona.
    [/(?<!c)et(?=an|en|in|il|ox)/gi, "eth"],
    [/(h|prop|but|pent|hex|hept|oct|non|dec|phen|benz|vin|al|acet)il/gi, "$1yl"],
    [/(-|eth|prop|but|pent|hex|hept|oct|non|dec)ino$/i, "$1yne"],
    [/([aei]n)o(?=$| |-\d|di|tri|tiol|thiol|nitril|carb)/gi, "$1e"],
    [/an(?=-[\d,]+-(di|tri)?thiol)/gi, "ane"], // butan-2-tiol, mas butane-2-thiol
    [/aldeido\b/gi, "aldehyde"],
    [/nitrila\b/gi, "nitrile"],
    [/(on|amin|amid|in)a\b/gi, "$1e"],
  ];

  const semAcentos = (texto) => texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "");

  function traduzir(nome) {
    const limpo = semAcentos(nome).trim().replace(/\s+/g, " ");
    // Prefixos de estereoquímica antes de um nome comum: "L-", "(-)-", "alfa-D-".
    const [, prefixo, base] = limpo
      .replace(/α/g, "alfa").replace(/β/g, "beta")
      .match(/^((?:(?:[DL]|alfa|alpha|beta|cis|trans|\([^)]*\))-)*)(.*)$/i);
    const antes = prefixo.replace(/alfa/i, "alpha");
    const chave = base.toLowerCase();
    if (COMUNS[chave]) return antes + COMUNS[chave];
    if (ACUCARES[chave]) return `${antes}${/[DL]-/.test(antes) ? "" : "D-"}${ACUCARES[chave]}`;
    // A inicial maiúscula de "Etanol" atrapalha; as de "(R)-" e "N-" fazem parte do nome.
    const inicio = limpo.replace(/^[A-Z](?=[a-z])/, (letra) => letra.toLowerCase());
    return REGRAS.reduce((texto, [de, para]) => texto.replace(de, para), inicio);
  }

  // --- Nome popular ---
  // Títulos do PubChem que têm nome popular em português.
  const POPULARES = {
    "acetaminophen": "paracetamol",
    "acetic acid": "ácido acético",
    "acetone": "acetona",
    "acetonitrile": "acetonitrila",
    "ammonia": "amônia",
    "amoxicillin": "amoxicilina",
    "aniline": "anilina",
    "aspirin": "aspirina",
    "benzene": "benzeno",
    "benzoic acid": "ácido benzoico",
    "borneol": "borneol",
    "butyric acid": "ácido butírico",
    "caffeine": "cafeína",
    "camphor": "cânfora",
    "catechol": "catecol",
    "chloroform": "clorofórmio",
    "cholesterol": "colesterol",
    "citric acid": "ácido cítrico",
    "citronellol": "citronelol",
    "cysteine": "cisteína",
    "diclofenac": "diclofenaco",
    "diethyl ether": "éter etílico",
    "ephedrine": "efedrina",
    "ethanol": "álcool etílico",
    "ethylene glycol": "etilenoglicol",
    "eugenol": "eugenol",
    "fluoxetine": "fluoxetina",
    "formaldehyde": "formaldeído",
    "formic acid": "ácido fórmico",
    "fructose": "frutose",
    "galactose": "galactose",
    "geraniol": "geraniol",
    "glucose": "glicose",
    "glycerin": "glicerina",
    "glycerol": "glicerina",
    "glycine": "glicina",
    "glyphosate": "glifosato",
    "hydrogen peroxide": "água oxigenada",
    "ibuprofen": "ibuprofeno",
    "isopropyl alcohol": "álcool isopropílico",
    "l-ascorbic acid": "vitamina C",
    "lactic acid": "ácido lático",
    "limonene": "limoneno",
    "linalool": "linalol",
    "losartan": "losartana",
    "malic acid": "ácido málico",
    "menthol": "mentol",
    "metformin": "metformina",
    "methanol": "álcool metílico",
    "methionine": "metionina",
    "morphine": "morfina",
    "naphthalene": "naftaleno",
    "nicotine": "nicotina",
    "omeprazole": "omeprazol",
    "phenol": "fenol",
    "propionic acid": "ácido propiônico",
    "propylene glycol": "propilenoglicol",
    "saccharin": "sacarina",
    "salicylic acid": "ácido salicílico",
    "simvastatin": "sinvastatina",
    "sodium bicarbonate": "bicarbonato de sódio",
    "sodium chloride": "sal de cozinha",
    "sodium hydroxide": "soda cáustica",
    "stearic acid": "ácido esteárico",
    "succinic acid": "ácido succínico",
    "sucrose": "sacarose",
    "sulfuric acid": "ácido sulfúrico",
    "tartaric acid": "ácido tartárico",
    "threonine": "treonina",
    "thymol": "timol",
    "toluene": "tolueno",
    "tryptophan": "triptofano",
    "tyrosine": "tirosina",
    "urea": "ureia",
    "vanillin": "vanilina",
    "water": "água",
    "xylitol": "xilitol",
  };

  // Um nome sistemático tem posições ("2-Hexanone", "N-Methylacetamide") ou sinais de estrutura.
  // "Vitamin B12" e "Coenzyme Q10" também têm número, mas são nomes populares.
  const pareceSistematico = (nome) =>
    /[[\]{},;]|--|(^|[-(])[NOS]-/.test(nome) || (/\d/.test(nome) && !/^[a-z]{4,} [a-z]{1,2}-?\d{1,3}$/i.test(nome));

  // Do título que o PubChem dá ao composto, tira o nome popular: { nome, lingua }, ou null se o
  // título é só um nome sistemático ou o próprio nome IUPAC.
  function popular(titulo, iupac) {
    // "(+-)-2-Butanol" e "Ibuprofen, (+-)-": a marca de racemato não faz parte do nome.
    const nome = titulo.replace(/^\((\+-|\+\/-|±)\)-|, \([^)]*\)-$/g, "").trim();
    const inteiro = POPULARES[nome.toLowerCase()];
    if (inteiro) return { nome: inteiro, lingua: "pt" };
    const [, prefixo, base] = nome.match(/^((?:\([+-]\)-|[DL]-)?)(.*)$/);
    const traduzido = POPULARES[base.toLowerCase()];
    if (traduzido) return { nome: traduzido.replace(/^(ácido )?/, `$1${prefixo}`), lingua: "pt" };
    if (!nome || pareceSistematico(nome) || nome.toLowerCase() === iupac?.toLowerCase()) return null;
    return { nome, lingua: "en" };
  }

  // --- Pedidos ---
  // Devolve o JSON da resposta, ou null se o serviço não conhece o que foi pedido.
  // `pegar` substitui o fetch nos testes.
  async function pedir(url, { pegar = fetch, tempoLimite = TEMPO_LIMITE, espera = ESPERA_OCUPADO }) {
    const tentar = () =>
      pegar(url, { signal: AbortSignal.timeout(tempoLimite), referrerPolicy: "no-referrer", credentials: "omit" });
    try {
      let resposta = await tentar();
      if (resposta.status === 503) {
        await new Promise((continuar) => setTimeout(continuar, espera));
        resposta = await tentar();
      }
      // Os dois serviços usam 404 para "não conheço"; o PubChem, 400 para o que não entende.
      if ([400, 404].includes(resposta.status)) return null;
      if (resposta.status === 503) throw new ErroDeServico("ocupado");
      if (!resposta.ok) throw new ErroDeServico("sem-conexao");
      return await resposta.json();
    } catch (erro) {
      if (erro instanceof ErroDeServico) throw erro;
      console.info(`Sem resposta de ${new URL(url).host}:`, erro.message);
      throw new ErroDeServico("sem-conexao");
    }
  }

  // As entradas de uma resposta do PubChem, ou lista vazia.
  function propriedades(resposta) {
    const lista = resposta?.PropertyTable?.Properties;
    return Array.isArray(lista) ? lista.filter(Boolean) : [];
  }

  const textos = (lista) => lista.filter((item) => typeof item === "string" && item);

  // O PubChem guarda os números CAS entre os nomes de cada substância.
  const porNome = (nome) => `${PUBCHEM}/name/${encodeURIComponent(nome)}/property/SMILES/JSON`;

  const FONTES = [
    {
      fonte: "OPSIN",
      url: (nome) => `https://www.ebi.ac.uk/opsin/ws/${encodeURIComponent(nome)}.json`,
      smiles: (resposta) => textos([resposta?.status === "SUCCESS" && resposta.smiles]),
    },
    {
      fonte: "PubChem",
      url: porNome,
      smiles: (resposta) => textos(propriedades(resposta).map((p) => p.SMILES)),
    },
  ];

  const porChave = (chave) => `${PUBCHEM}/inchikey/${encodeURIComponent(chave)}/property/SMILES,IUPACName,Title/JSON`;
  const casDoComposto = (cid) =>
    `https://pubchem.ncbi.nlm.nih.gov/rest/pug_view/data/compound/${cid}/JSON?heading=CAS`;

  // A InChIKey que a própria página gera para um SMILES, ou null se ela não o lê.
  async function chaveDe(smiles, bibliotecas) {
    try {
      const { formato, molfile } = await Leitura.ler(smiles, bibliotecas);
      if (formato !== "smiles") return null;
      const representacoes = Representacoes.gerar(molfile, bibliotecas);
      return representacoes && (representacoes.inchikey || smiles);
    } catch (erro) {
      if (!(erro instanceof Leitura.ErroDeLeitura)) console.error(erro);
      return null;
    }
  }

  // Tira as estruturas que a página não lê e as repetidas.
  async function legiveis(lista, bibliotecas) {
    const porInchikey = new Map();
    for (const smiles of lista) {
      const chave = await chaveDe(smiles, bibliotecas);
      if (chave && !porInchikey.has(chave)) porInchikey.set(chave, smiles);
    }
    return [...porInchikey.values()];
  }

  // Devolve { nome, fonte, estruturas }, com o nome que o serviço entendeu.
  async function buscarNome(nome, opcoes) {
    const original = nome.trim().replace(/\s+/g, " ");
    const candidatos = [...new Set([traduzir(original), original])];
    let falha = null;
    let ilegivel = false;
    for (const { fonte, url, smiles } of FONTES) {
      for (const candidato of candidatos) {
        try {
          const achadas = smiles(await pedir(url(candidato), opcoes));
          if (achadas.length === 0) continue;
          const estruturas = await legiveis(achadas, opcoes.bibliotecas);
          if (estruturas.length > 0) return { nome: candidato, fonte, estruturas };
          ilegivel = true;
        } catch (erro) {
          falha = erro;
          break; // o mesmo serviço não vai responder ao outro nome
        }
      }
    }
    // Se um serviço falhou, não dá para afirmar que o nome não existe.
    if (falha) throw falha;
    throw new ErroDeServico(ilegivel ? "estrutura-ilegivel" : "nome-desconhecido");
  }

  // Devolve { estruturas }. O mesmo número pode estar em mais de uma estrutura.
  async function buscarCas(cas, opcoes) {
    const achadas = textos(propriedades(await pedir(porNome(cas), opcoes)).map((p) => p.SMILES));
    if (achadas.length === 0) throw new ErroDeServico("cas-desconhecido");
    const estruturas = await legiveis(achadas, opcoes.bibliotecas);
    if (estruturas.length === 0) throw new ErroDeServico("estrutura-ilegivel");
    return { estruturas };
  }

  // Devolve { estruturas }, só com as que geram de volta a InChIKey pedida.
  async function buscarChave(inchikey, opcoes) {
    const achadas = textos(propriedades(await pedir(porChave(inchikey), opcoes)).map((p) => p.SMILES));
    if (achadas.length === 0) throw new ErroDeServico("chave-desconhecida");
    for (const smiles of achadas) {
      if ((await chaveDe(smiles, opcoes.bibliotecas)) === inchikey) return { estruturas: [smiles] };
    }
    throw new ErroDeServico("chave-divergente");
  }

  // Um composto pode ter vários números CAS, como os antigos e os de misturas. Vale o que mais
  // fontes do PubChem citam.
  function casMaisCitado(ficha) {
    const citacoes = new Map();
    const percorrer = (secao) => {
      for (const parte of secao?.Section ?? []) percorrer(parte);
      for (const { Value } of secao?.Information ?? []) {
        for (const { String: texto } of Value?.StringWithMarkup ?? []) {
          const cas = Leitura.numeroCas(texto ?? "");
          if (cas && Leitura.casConfere(cas)) citacoes.set(cas, (citacoes.get(cas) ?? 0) + 1);
        }
      }
    };
    percorrer(ficha?.Record);
    return [...citacoes].sort(([, a], [, b]) => b - a)[0]?.[0] ?? null;
  }

  // Devolve { iupac, popular, cas, erroNoCas }. Cada um é null se o PubChem não tem. `erroNoCas` é o
  // erro de quando só o pedido do CAS falhou: os nomes continuam valendo.
  async function identificar(inchikey, opcoes) {
    const compostos = propriedades(await pedir(porChave(inchikey), opcoes));
    const composto = compostos.find((c) => textos([c.Title]).length) ?? compostos[0];
    const [iupac = null] = textos([composto?.IUPACName]);
    const [titulo = ""] = textos([composto?.Title]);
    const achado = { iupac, popular: popular(titulo, iupac), cas: null, erroNoCas: null };
    if (Number.isInteger(composto?.CID)) {
      try {
        achado.cas = casMaisCitado(await pedir(casDoComposto(composto.CID), opcoes));
      } catch (erro) {
        if (!(erro instanceof ErroDeServico)) throw erro;
        achado.erroNoCas = erro;
      }
    }
    return achado;
  }

  return { traduzir, buscarNome, buscarCas, buscarChave, identificar, popular, ErroDeServico };
})();
