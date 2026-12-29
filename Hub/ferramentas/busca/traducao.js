// Traduz para o inglês o nome de uma substância em português. O OPSIN e o PubChem entendem inglês.
// Um nome já em inglês passa sem mudança.
const Traducao = (() => {
  // Nomes comuns que as regras abaixo não cobrem, sem acentos.
  const COMUNS = {
    "acetona": "acetone",
    "acetonitrila": "acetonitrile",
    "acido acetico": "acetic acid",
    "acido bromidrico": "hydrobromic acid",
    "acido butirico": "butyric acid",
    "acido cianidrico": "hydrogen cyanide",
    "acido citrico": "citric acid",
    "acido cloridrico": "hydrochloric acid",
    "acido estearico": "stearic acid",
    "acido fluoridrico": "hydrofluoric acid",
    "acido formico": "formic acid",
    "acido fosforico": "phosphoric acid",
    "acido iodidrico": "hydroiodic acid",
    "acido lactico": "lactic acid",
    "acido latico": "lactic acid",
    "acido malico": "malic acid",
    "acido mandelico": "mandelic acid",
    "acido perclorico": "perchloric acid",
    "acido propionico": "propionic acid",
    "acido salicilico": "salicylic acid",
    "acido succinico": "succinic acid",
    "acido sulfidrico": "hydrogen sulfide",
    "acido tartarico": "tartaric acid",
    "agua": "water",
    "agua oxigenada": "hydrogen peroxide",
    "alaranjado de metila": "methyl orange",
    "amonia": "ammonia",
    "amoxicilina": "amoxicillin",
    "aspirina": "aspirin",
    "azul de metileno": "methylene blue",
    "borneol": "borneol",
    "cafeina": "caffeine",
    "canfora": "camphor",
    "catecol": "catechol",
    "cisteina": "cysteine",
    "cloroformio": "chloroform",
    "colesterol": "cholesterol",
    "colina": "choline",
    "decalina": "decalin",
    "di-hidroxiacetona": "1,3-dihydroxypropan-2-one",
    "diclofenaco": "diclofenac",
    "diclofenaco de sodio": "diclofenac sodium",
    "dihidroxiacetona": "1,3-dihydroxypropan-2-one", // o OPSIN erra dihydroxyacetone
    "dihydroxyacetone": "1,3-dihydroxypropan-2-one",
    "dipirona": "dipyrone",
    "dipirona sodica": "dipyrone",
    "dodecil sulfato de sodio": "sodium dodecyl sulfate",
    "efedrina": "ephedrine",
    "eter dietilico": "diethyl ether",
    "eter etilico": "diethyl ether",
    "etilenoglicol": "ethylene glycol",
    "fenolftaleina": "phenolphthalein",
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
    "morfolina": "morpholine",
    "nicotina": "nicotine",
    "norborneol": "norborneol",
    "omeprazol": "omeprazole",
    "oxido de etileno": "ethylene oxide",
    "oxido de propileno": "propylene oxide",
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
    "xileno": "xylene",
    "xilitol": "xylitol",
  };

  // Em água, os açúcares ficam quase todos na forma cíclica, então o nome comum vira o do
  // anel. Sem D ou L no nome, vale o natural. O nome usado aparece na tela.
  const ACUCARES = {
    "arabinose": "L-arabinopyranose",
    "frutose": "D-fructopyranose",
    "fructose": "D-fructopyranose",
    "galactose": "D-galactopyranose",
    "glicose": "D-glucopyranose",
    "glucose": "D-glucopyranose",
    "manose": "D-mannopyranose",
    "mannose": "D-mannopyranose",
    "ribose": "D-ribopyranose",
    "xilose": "D-xylopyranose",
    "xylose": "D-xylopyranose",
  };

  // Elementos e íons que aparecem em nomes de sais e óxidos.
  const ELEMENTOS = {
    aluminio: "aluminium",
    amonio: "ammonium",
    bario: "barium",
    calcio: "calcium",
    carbono: "carbon",
    cesio: "caesium",
    chumbo: "lead",
    cobalto: "cobalt",
    cobre: "copper",
    cromo: "chromium",
    estanho: "tin",
    estroncio: "strontium",
    ferro: "iron",
    fosforo: "phosphorus",
    hidrogenio: "hydrogen",
    litio: "lithium",
    magnesio: "magnesium",
    manganes: "manganese",
    mercurio: "mercury",
    niquel: "nickel",
    potassio: "potassium",
    prata: "silver",
    sodio: "sodium",
    zinco: "zinc",
  };

  // Aplicadas em ordem, no nome sem acentos.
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
    [/metacril/gi, "methacryl"],
    [/amil(a?)\b/gi, "amyl$1"],
    [/\balil/gi, "allyl"],
    [/cromat/gi, "chromat"],
    [/cinam(?=[aio])/gi, "cinnam"],
    [/tiossulf/gi, "thiosulf"],
    [/\bterc-?/gi, "tert-"],
    [/\balfa\b/gi, "alpha"],
    [/ciclo-?h?ex/gi, "cyclohex"],
    [/ciclo-?/gi, "cyclo"],
    // "tetraidro", "tetra-hidro" e "diidro"
    [/(mono|di|tri|tetra|penta|hexa|octa|deca)-?h?idr/gi, "$1hidr"],
    [/hidro-?furano?/gi, "hydrofuran"],
    [/hidro-?pirano?/gi, "hydropyran"],
    [/hidr/gi, "hydr"],
    [/oxi(?!d|r)/gi, "oxy"],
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
    [/(?<![cx])et(?=an|en|in|il|ox)/gi, "eth"],
    [/(h|prop|but|pent|hex|hept|oct|non|dec|phen|benz|vin|al|acet)il/gi, "$1yl"],
    [/(-|eth|prop|but|pent|hex|hept|oct|non|dec)ino$/i, "$1yne"],
    [/((?:an|en|(?<!am)in))o(?=$| |-\d|di|tri|tiol|thiol|nitril|carb)/gi, "$1e"],
    [/an(?=-[\d,]+-(di|tri)?thiol)/gi, "ane"], // butan-2-tiol, mas butane-2-thiol
    [/aldeido\b/gi, "aldehyde"],
    [/nitrila\b/gi, "nitrile"],
    [/(on|amin|amid|in)a\b/gi, "$1e"],
  ];

  const semAcentos = (texto) => texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "");

  // "penta-hidratado" e "pentahidratado" no fim do nome de um sal.
  const HIDRATO = /^(.+) (mono|di|tri|tetra|penta|hexa|hepta|octa|deca|dodeca)-?h?idratad[oa]$/i;

  function traduzir(nome) {
    const limpo = semAcentos(nome).trim().replace(/\s+/g, " ");
    const hidrato = limpo.match(HIDRATO);
    if (hidrato) return `${traduzir(hidrato[1])} ${hidrato[2].toLowerCase()}hydrate`;
    // Prefixos de estereoquímica antes de um nome comum: "L-", "(-)-", "alfa-D-".
    const [, prefixo, base] = limpo
      .replace(/α/g, "alfa").replace(/β/g, "beta")
      .match(/^((?:(?:[DL]|alfa|alpha|beta|cis|trans|\([^)]*\))-)*)(.*)$/i);
    const antes = prefixo.replace(/alfa/i, "alpha").replace(/(^|-)[dl](?=-)/g, (letra) => letra.toUpperCase());
    const chave = base.toLowerCase();
    if (COMUNS[chave]) return antes + COMUNS[chave];
    if (ACUCARES[chave]) return antes + (/[DL]-/.test(antes) ? ACUCARES[chave].slice(2) : ACUCARES[chave]);
    // A inicial maiúscula de "Etanol" atrapalha; as de "(R)-" e "N-" fazem parte do nome.
    const inicio = limpo.replace(/^[A-Z](?=[a-z])/, (letra) => letra.toLowerCase());
    return REGRAS.reduce((texto, [de, para]) => texto.replace(de, para), inicio);
  }

  return { traduzir };
})();
