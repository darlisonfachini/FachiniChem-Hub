// Compara os confôrmeros calculados no navegador com os do RDKit.
const JANELA = 3; // kcal/mol: acima disso a população a 298 K é menor que 1%
const TOLERANCIA_ENERGIA = 0.02; // kcal/mol
const TOLERANCIA_J = 0.1; // Hz

// Média de J sobre todos os pares de H das ligações dadas (pares de carbonos equivalentes).
function jMedio(mol, ligacoes, equacao) {
  const hs = (c) => Calculo.vizinhos(mol, c).filter((v) => mol.atomos[v] === "H");
  const pesos = Calculo.populacoesDe(mol, 298);
  let soma = 0;
  mol.conformeros.forEach(({ xyz }, i) => {
    const valores = ligacoes.flatMap(([a, b]) =>
      hs(a).flatMap((x) =>
        hs(b).map((y) =>
          Calculo.curvaDoPar(mol, i, x, y, equacao)(Calculo.diedroGraus(xyz[x], xyz[a], xyz[b], xyz[y]))
        )
      )
    );
    soma += (pesos[i] * valores.reduce((s, v) => s + v, 0)) / valores.length;
  });
  return soma;
}

function comparar(mol, referencia) {
  const problemas = [];
  const baixas = (energias) => energias.filter((e) => e < JANELA);
  const energias = baixas(mol.conformeros.map((c) => c.energia));
  const esperadas = baixas(referencia.energias);
  if (energias.length !== esperadas.length) {
    problemas.push(`${energias.length} confôrmeros em vez de ${esperadas.length}`);
  }
  esperadas.forEach((e, i) => {
    if (!(Math.abs(e - energias[i]) <= TOLERANCIA_ENERGIA)) {
      problemas.push(`energia ${i + 1}: ${energias[i]?.toFixed(3)} em vez de ${e}`);
    }
  });
  const pesos = mol.conformeros.slice(0, esperadas.length).map((c) => c.peso);
  const pesosEsperados = referencia.simetrias.slice(0, esperadas.length).map((s) => 1 / s);
  if (JSON.stringify(pesos) !== JSON.stringify(pesosEsperados)) {
    problemas.push(`pesos ${pesos} em vez de ${pesosEsperados}`);
  }
  let maior = 0;
  for (const { ligacoes, j, haasnoot } of referencia.j) {
    for (const [equacao, esperado] of [["karplus", j], ["haasnoot", haasnoot]]) {
      const diferenca = Math.abs(jMedio(mol, ligacoes, equacao) - esperado);
      maior = Math.max(maior, diferenca);
      if (!(diferenca <= TOLERANCIA_J)) {
        problemas.push(`³J (${equacao}) de ${ligacoes[0].join("-")} difere em ${diferenca.toFixed(2)} Hz`);
      }
    }
  }
  // A quiralidade medida nas coordenadas finais precisa ser a do SMILES.
  if (mol.conformeros.some((_, i) => Conformeros.idDaGeometria(mol, i) !== Conformeros.idDoSmiles(referencia.smiles))) {
    problemas.push("estereoquímica mudou");
  }
  return { problemas, maior, texto: `${energias.length} / ${esperadas.length}` };
}

// Tamanho esperado de cada grupo de H equivalentes (só grupos com mais de um H).
const GRUPOS = [
  ["2-Propanol: 6 H dos CH3", "CC(C)O", [6]],
  ["Pentano", "CCCCC", [2, 4, 6]],
  ["2-Metil-3-pentanol: CH3 diastereotópicos", "CC(C)[C@H](O)CC", [3, 3, 3]],
  ["Metilciclo-hexano: H cis e trans separados", "CC1CCCCC1", [2, 2, 2, 2, 3]],
  ["Ciclo-hexano", "C1CCCCC1", [12]],
  ["Etilbenzeno: sem os H aromáticos", "CCc1ccccc1", [2, 3]],
  ["C=C com etilas cis e trans", "CCC(CC)=C(Cl)Br", [2, 2, 3, 3]],
  ["Sulfóxido: CH2 diastereotópico", "CCS(C)=O", [3, 3]],
  ["1,2-Dicloroetano", "ClCCCl", [4]],
  ["1-Bromo-2-cloroetano", "ClCCBr", [2, 2]],
];

async function compararGrupos(smiles, esperado) {
  const { grupos } = await Conformeros.gerar(smiles);
  const tamanhos = grupos.map((g) => g.length).sort((a, b) => a - b);
  return tamanhos.join() === esperado.join() ? [] : [`grupos de ${tamanhos} em vez de ${esperado}`];
}

// No ciclo-hexano a inversão do anel troca axial por equatorial: o J trans é a média
// de axial-axial com equatorial-equatorial, seja qual for o par escolhido.
async function compararCicloHexano() {
  const mol = await Conformeros.gerar("C1CCCCC1");
  const valores = new Set();
  for (const orbita of mol.orbitas) {
    for (const par of orbita) valores.add(Calculo.calcularJ(mol, ...par, 298).j.toFixed(1));
  }
  const obtidos = [...valores].sort((a, b) => a - b).join(" e ");
  return valores.size === 2 ? [] : [`${valores.size} valores de J (${obtidos}) em vez de 2`];
}

// Todos os J, par a par, contra os confôrmeros do RDKit da versão 1. Pega H do mesmo CH2
// com rótulos trocados, que a média por ligação não mostra.
async function compararPares(id) {
  const pronta = window.MOLECULAS.find((m) => m.id === id);
  const listar = (mol) => {
    const hs = mol.atomos.map((_, i) => i).filter((i) => Calculo.recusaDoH(mol, i) === null);
    return hs
      .flatMap((a) => hs.filter((b) => a < b && Calculo.classificarPar(mol, a, b) === "ok").map((b) => [a, b]))
      .map((par) => Calculo.calcularJ(mol, ...par, 298).j)
      .sort((a, b) => a - b);
  };
  const [obtidos, esperados] = [listar(await Conformeros.gerar(pronta.smiles)), listar(pronta)];
  if (obtidos.length !== esperados.length) return [`${obtidos.length} pares em vez de ${esperados.length}`];
  const maior = Math.max(...obtidos.map((j, i) => Math.abs(j - esperados[i])));
  return maior <= TOLERANCIA_J ? [] : [`diferença de ${maior.toFixed(2)} Hz`];
}

// O anidrido trans é tão tenso que a biblioteca monta o cis. Mostrar o J do cis seria errado.
async function recusaIsomeroTrocado() {
  try {
    await Conformeros.gerar("O=C1OC(=O)[C@H]2[C@H]3CC[C@H](C3)[C@H]12");
  } catch (erro) {
    return erro.motivo === "montagem" ? [] : [erro.message];
  }
  return ["calculou outro isômero"];
}

async function conferirAviso(smiles, aviso, esperado) {
  const { avisos } = await Conformeros.gerar(smiles);
  return avisos.includes(aviso) === esperado ? [] : [`avisos: ${avisos.join() || "nenhum"}`];
}

// Cada linha: nome e uma função que devolve a lista de problemas.
const CASOS_DE_SIMETRIA = [
  ...GRUPOS.map(([nome, smiles, esperado]) => [`Grupos, ${nome}`, () => compararGrupos(smiles, esperado)]),
  ["Ciclo-hexano: só dois J, cis e trans", compararCicloHexano],
  ["1-Bromo-2-cloroetano: dois J distintos entre os CH2", async () =>
    (await Conformeros.gerar("ClCCBr")).gruposDistintos.length === 1 ? [] : ["não foi marcado"]],
  ["Etanol: um só J entre CH2 e CH3", async () =>
    (await Conformeros.gerar("CCO")).gruposDistintos.length === 0 ? [] : ["foi marcado"]],
  ...["tricloropropano", "mentol", "alfa-glicose", "beta-glicose"].map((id) =>
    [`Cada par de H igual ao do RDKit, ${id}`, () => compararPares(id)]),
  ["Recusa quando a biblioteca monta outro isômero", recusaIsomeroTrocado],
  ["Carbodiimida é calculada", () => conferirAviso("CCN=C=NCC", "busca", false)],
  ["Azida é calculada", () => conferirAviso("CCN=[N+]=[N-]", "busca", false)],
  ["Octano avisa que a busca foi parcial", () => conferirAviso("CCCCCCCC", "busca", true)],
  ["Heptano é testado por inteiro", () => conferirAviso("CCCCCCC", "busca", false)],
  ["Cânfora sem estereoquímica avisa", () => conferirAviso("CC1(C)C2CCC1(C)C(=O)C2", "centro", true)],
  ["Norbornano, igual ao seu espelho, não avisa", () => conferirAviso("C1CC2CCC1C2", "centro", false)],
];

async function executarSimetria() {
  let falhas = 0;
  for (const [nome, funcao] of CASOS_DE_SIMETRIA) {
    const problemas = await funcao().catch((erro) => [erro.message]);
    if (problemas.length) falhas += 1;
    const item = document.createElement("li");
    item.className = problemas.length ? "falhou" : "passou";
    item.textContent = `${nome}: ${problemas.join("; ") || "certo"}`;
    document.getElementById("simetria").append(item);
  }
  return falhas;
}

async function executar() {
  const falhasDeSimetria = await executarSimetria();
  let falhas = 0;
  for (const referencia of window.REFERENCIA_RDKIT) {
    const inicio = performance.now();
    let resultado;
    try {
      resultado = comparar(await Conformeros.gerar(referencia.smiles), referencia);
    } catch (erro) {
      resultado = { problemas: [erro.message], maior: NaN, texto: "" };
    }
    const { problemas, maior, texto } = resultado;
    if (problemas.length) falhas += 1;
    const linha = document.createElement("tr");
    const celulas = [
      referencia.nome,
      texto,
      `${maior.toFixed(3).replace(".", ",")} Hz`,
      `${((performance.now() - inicio) / 1000).toFixed(1).replace(".", ",")} s`,
      problemas.length ? problemas.join("; ") : "igual ao RDKit",
    ];
    linha.append(...celulas.map((t) => Object.assign(document.createElement("td"), { textContent: t })));
    linha.lastChild.className = problemas.length ? "falhou" : "passou";
    document.getElementById("linhas").append(linha);
  }
  const resumo = document.getElementById("resumo");
  const total = window.REFERENCIA_RDKIT.length;
  resumo.className = falhas || falhasDeSimetria ? "resumo-falhou" : "resumo-passou";
  resumo.textContent =
    (falhas ? `${falhas} de ${total} moléculas diferem do RDKit` : `As ${total} moléculas concordam com o RDKit`) +
    (falhasDeSimetria ? `, e ${falhasDeSimetria} casos de H equivalentes falharam.` : ", e os H equivalentes estão certos.");
}

executar();
