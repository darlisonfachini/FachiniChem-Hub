// Os textos dos cartões: um resumo curto, que aparece com o mouse em cima, e o texto completo de "Ver mais".
// Cada bloco é { titulo }, { texto }, { conta }, { lista }, { passos }, { tabela } ou { figura }.
const Explicacoes = (() => {
  // --- Figuras: curvas calculadas aqui, e não desenhadas à mão ---

  // Expoentes e coeficientes do H em STO-3G, da própria biblioteca (Basis Set Exchange).
  const H_STO3G = [[3.425250914, 0.1543289673], [0.6239137298, 0.5353281423], [0.168855404, 0.4446345422]];
  // O 1s do H em 6-31G: três gaussianas somadas e uma solta, mais aberta.
  const H_631G = { dentro: [[18.73113696, 0.0334946043], [2.825394365, 0.2347269535], [0.6401216923, 0.8137573261]], fora: [[0.1612777588, 1]] };
  const ZETA = 1.24; // expoente da função de Slater que a STO-3G do H imita
  const gaussianas = lista => r => lista.reduce((soma, [a, c]) => soma + c * (2 * a / Math.PI) ** 0.75 * Math.exp(-a * r * r), 0);
  const slater = r => Math.sqrt(ZETA ** 3 / Math.PI) * Math.exp(-ZETA * r);

  const FIGURAS = {
    sto3g: {
      legenda: "Orbital 1s do H, do núcleo para fora. Três gaussianas somadas (laranja) imitam a função de Slater (tracejado), menos no bico junto ao núcleo.",
      curvas: [
        ...H_STO3G.map(par => ({ funcao: gaussianas([par]), tipo: "fina", nome: "" })),
        { funcao: slater, tipo: "tracejada", nome: "Slater" },
        { funcao: gaussianas(H_STO3G), tipo: "forte", nome: "soma das três" }
      ]
    },
    dividida: {
      legenda: "As duas funções 1s do H na 6-31G. A conta decide quanto usar de cada uma: mais da estreita encolhe o orbital, mais da larga o expande.",
      curvas: [
        { funcao: gaussianas(H_631G.dentro), tipo: "forte", nome: "estreita" },
        { funcao: gaussianas(H_631G.fora), tipo: "tracejada", nome: "larga" }
      ]
    }
  };

  const FONTES = {
    hf: "Szabo e Ostlund, Modern Quantum Chemistry, cap. 3.",
    dft: "Hohenberg e Kohn, 1964; Kohn e Sham, 1965; Becke, 1993; Stephens e outros, 1994.",
    sto3g: "Hehre, Stewart e Pople, J. Chem. Phys. 1969, 51, 2657.",
    p631g: "Ditchfield, Hehre e Pople, J. Chem. Phys. 1971, 54, 724; Hehre, Ditchfield e Pople, J. Chem. Phys. 1972, 56, 2257.",
    p631gdp: "Hariharan e Pople, Theor. Chim. Acta 1973, 28, 213.",
    def2: "Weigend e Ahlrichs, Phys. Chem. Chem. Phys. 2005, 7, 3297."
  };

  const TABELA_BASES = {
    cabecalho: ["Base", "H", "C, N, O, F", "P, S, Cl", "Br", "I"],
    linhas: [["STO-3G", "1", "5", "9", "18", "27"], ["6-31G", "2", "9", "13", "29", "não tem"], ["6-31G(d,p)", "5", "15", "19", "35", "não tem"], ["def2-SVP", "5", "14", "18", "32", "26"]]
  };

  const CARTOES = {
    hf: {
      nome: "Hartree-Fock (HF)",
      resumo: "Cada elétron se move no campo médio de todos os outros. É o ponto de partida da química quântica: dá boas formas de orbital, mas ignora que os elétrons desviam uns dos outros.",
      blocos: [
        { titulo: "A ideia" },
        { texto: "A equação de Schrödinger não tem solução exata quando há dois ou mais elétrons, porque cada um repele todos os outros ao mesmo tempo. O Hartree-Fock troca essas repulsões instantâneas por uma média: cada elétron sente os núcleos e uma nuvem formada pelos demais." },
        { titulo: "Como a conta anda" },
        { passos: [
          "Parte de um palpite para os orbitais.",
          "Calcula o campo médio que esses orbitais criam.",
          "Resolve a equação de um elétron nesse campo e obtém orbitais novos.",
          "Repete até os orbitais que entram e os que saem serem iguais. É o campo autoconsistente (SCF), e cada volta é uma das etapas que a página mostra durante a conta."
        ] },
        { conta: "F̂ φᵢ = εᵢ φᵢ" },
        { texto: "F̂ é o operador de Fock (núcleos + campo médio), φᵢ é um orbital molecular e εᵢ é a energia dele." },
        { titulo: "O que ele acerta e o que erra" },
        { lista: [
          "Inclui a troca: dois elétrons de mesmo spin se evitam, como manda o princípio de Pauli.",
          "Não inclui a correlação: elétrons de spins opostos também se desviam, e o campo médio não vê isso. A energia total fica sempre acima da exata, e as energias de ligação saem pequenas demais.",
          "A diferença HOMO-LUMO costuma sair grande demais."
        ] },
        { titulo: "Quando usar" },
        { texto: "Para ver a forma dos orbitais, comparar moléculas parecidas ou ter uma primeira resposta. Com a STO-3G, é a opção mais rápida desta página." }
      ],
      fonte: FONTES.hf
    },
    b3lyp: {
      nome: "DFT com o funcional B3LYP",
      resumo: "A DFT calcula a energia a partir da densidade de elétrons, e não da função de onda completa. Inclui, de forma aproximada, a correlação que o Hartree-Fock ignora. O B3LYP é a receita usada para isso.",
      blocos: [
        { titulo: "A ideia" },
        { texto: "DFT é a sigla em inglês de teoria do funcional da densidade. Hohenberg e Kohn provaram, em 1964, que a energia do estado fundamental depende só da densidade: quanta carga eletrônica há em cada ponto do espaço. A densidade tem 3 coordenadas, e a função de onda de N elétrons tem 3N." },
        { texto: "Um funcional é uma regra que recebe uma função inteira, aqui a densidade, e devolve um número, aqui a energia." },
        { titulo: "Como a conta anda" },
        { passos: [
          "Kohn e Sham usam orbitais auxiliares, de elétrons que não se repelem, mas com a mesma densidade do sistema real.",
          "Cada orbital sente os núcleos, a repulsão média e um potencial de troca e correlação.",
          "A densidade gera o potencial, o potencial gera orbitais novos, e o ciclo se repete até parar de mudar, como no Hartree-Fock.",
          "A parte de troca e correlação é somada ponto a ponto em uma grade em volta dos átomos. Por isso cada etapa demora mais que no Hartree-Fock com a mesma base."
        ] },
        { titulo: "O que é o B3LYP" },
        { texto: "O funcional exato existe, mas ninguém o conhece. O B3LYP é uma das aproximações mais usadas em química orgânica. Ele é híbrido: mistura 20% da troca do Hartree-Fock com funcionais de Becke (B88) e de Lee, Yang e Parr (LYP), em proporções ajustadas a dados experimentais por três parâmetros. Daí o nome: B, 3, LYP." },
        { conta: "E = 0,80 Eₓ(LSDA) + 0,20 Eₓ(HF) + 0,72 ΔEₓ(B88) + 0,81 E꜀(LYP) + 0,19 E꜀(VWN)" },
        { titulo: "O que ele acerta e o que erra" },
        { lista: [
          "Geometrias e energias de ligação de moléculas orgânicas melhores que as do Hartree-Fock.",
          "A diferença HOMO-LUMO sai menor que a do Hartree-Fock. Não compare um método com o outro: compare moléculas no mesmo método e na mesma base.",
          "Não descreve a dispersão, a atração fraca entre moléculas ou partes distantes.",
          "Costuma dar barreiras de reação baixas demais e erra em transferência de carga a longa distância."
        ] },
        { texto: "Esta página usa o B3LYP na forma do programa Gaussian (VWN III). O ORCA, por padrão, usa outra (VWN5), e as energias mudam um pouco." }
      ],
      fonte: FONTES.dft
    },
    base: {
      nome: "Conjunto de base",
      resumo: "São as peças com que a conta monta os orbitais: funções centradas em cada átomo. Mais peças descrevem melhor o orbital e demoram mais.",
      blocos: [
        { titulo: "A ideia" },
        { texto: "O computador não procura um orbital qualquer. Ele soma funções conhecidas, centradas nos átomos, e procura os melhores coeficientes." },
        { conta: "φ = c₁χ₁ + c₂χ₂ + c₃χ₃ + …" },
        { texto: "As χ são as funções de base e φ é o orbital molecular. Quem usa N funções recebe N orbitais: os ocupados e os vazios." },
        { titulo: "Quantas funções cada átomo recebe" },
        { tabela: TABELA_BASES },
        { texto: "O tempo de cada etapa cresce perto do cubo do número de funções: o dobro de funções leva umas 8 vezes mais." },
        { titulo: "Como escolher" },
        { lista: [
          "STO-3G: ver a forma dos orbitais depressa, ou molécula grande.",
          "6-31G: meio-termo.",
          "6-31G(d,p) ou def2-SVP: energias mais confiáveis, em molécula pequena ou média.",
          "Iodo: só STO-3G ou def2-SVP."
        ] },
        { texto: "Só compare energias calculadas com o mesmo método e a mesma base." }
      ]
    },
    "sto-3g": {
      nome: "STO-3G",
      resumo: "A base mínima: uma função para cada orbital do átomo, feita de 3 gaussianas. É a mais rápida e a menos precisa.",
      blocos: [
        { titulo: "O que o nome diz" },
        { texto: "STO é a sigla em inglês de orbital do tipo Slater, a função que lembra os orbitais do hidrogênio: tem um bico no núcleo e cai como e⁻ᶻʳ. 3G são as três gaussianas que a imitam. Gaussianas são usadas porque as integrais entre elas têm fórmula pronta." },
        { figura: "sto3g" },
        { titulo: "O que ela tem" },
        { texto: "Só o mínimo: 1 função para o H (1s) e 5 para o C (1s, 2s e três 2p)." },
        { titulo: "O que ela erra" },
        { lista: [
          "O tamanho de cada orbital atômico é fixo. Ele não encolhe em um cátion nem se expande em um ânion.",
          "Energias totais altas demais. As dos orbitais vazios também, às vezes em vários eV.",
          "Ligações muito polares saem ruins."
        ] },
        { titulo: "Quando usar" },
        { texto: "Para ver a forma e a ordem dos orbitais, e em moléculas grandes, em que as outras demorariam demais." }
      ],
      fonte: FONTES.sto3g
    },
    "6-31g": {
      nome: "6-31G",
      resumo: "Dá duas funções para cada orbital de valência, uma estreita e uma larga. Assim o orbital pode encolher ou se expandir conforme a ligação.",
      blocos: [
        { titulo: "O que o nome diz" },
        { lista: [
          "6: cada orbital interno é uma função, feita de 6 gaussianas.",
          "31: cada orbital de valência são duas funções, uma de 3 gaussianas e outra de 1 só.",
          "G: gaussianas."
        ] },
        { texto: "É uma base de valência dividida. Os elétrons internos quase não mudam na ligação, então a base gasta mais funções onde a química acontece." },
        { figura: "dividida" },
        { titulo: "O que ela tem" },
        { texto: "2 funções para o H e 9 para o C." },
        { titulo: "O que ela erra" },
        { texto: "O orbital muda de tamanho, mas não de forma: não há funções para empurrar a densidade para o lado. Ângulos de amônia e água, anéis pequenos e moléculas com S e P hipervalentes pedem a 6-31G(d,p)." },
        { texto: "Não existe para o iodo nesta biblioteca." }
      ],
      fonte: FONTES.p631g
    },
    "6-31g(d,p)": {
      nome: "6-31G(d,p)",
      resumo: "É a 6-31G com funções de polarização: d nos átomos pesados e p nos H. Elas deixam o orbital mudar de forma e se inclinar para a ligação.",
      blocos: [
        { titulo: "O que o nome diz" },
        { texto: "Entre parênteses vêm as funções a mais: d para todos os átomos, menos o H, e p para o H. Também é escrita 6-31G**." },
        { titulo: "O que é polarização" },
        { texto: "Um átomo sozinho é simétrico. Na molécula, o vizinho puxa a nuvem para um lado. Somar um pouco de p a um s desloca a nuvem; somar um pouco de d a um p o inclina. O H não tem orbital p ocupado, e o C não tem d: as funções entram só para dar essa liberdade." },
        { conta: "s + (um pouco de p) → s deslocado para a ligação" },
        { titulo: "O que ela tem" },
        { texto: "5 funções para o H e 15 para o C, com 6 funções d por camada, como no Gaussian. Programas que usam 5 dão energias um pouco diferentes." },
        { titulo: "O que ela erra" },
        { texto: "Faltam funções difusas, bem abertas. Por isso ela descreve mal os ânions e os orbitais vazios mais altos." },
        { titulo: "Quando usar" },
        { texto: "É a escolha comum para moléculas orgânicas com B3LYP. Nesta página, é também uma das mais demoradas." }
      ],
      fonte: FONTES.p631gdp
    },
    "def2-svp": {
      nome: "def2-SVP",
      resumo: "Base do mesmo nível da 6-31G(d,p), de outra família e feita para quase toda a tabela periódica. É a melhor opção desta página para Br e I.",
      blocos: [
        { titulo: "O que o nome diz" },
        { texto: "def2 é a segunda geração das bases do grupo de Ahlrichs, em Karlsruhe. SVP é a sigla em inglês de valência dividida com polarização: a mesma ideia da 6-31G(d,p)." },
        { titulo: "O que ela tem" },
        { texto: "5 funções para o H e 14 para o C, com 5 funções d por camada." },
        { titulo: "O iodo" },
        { texto: "O I tem 53 elétrons. Os 28 mais internos não participam das ligações e, perto de um núcleo tão carregado, sofrem efeitos relativísticos. A def2-SVP os troca por um potencial efetivo de caroço (ECP), que age sobre os 25 restantes. A energia total fica muito menor em valor absoluto, porque conta menos elétrons: não a compare com a da STO-3G." },
        { titulo: "O que ela erra" },
        { texto: "Também não tem funções difusas, então ânions pedem cuidado." }
      ],
      fonte: FONTES.def2
    },
    rapido: {
      nome: "Modo rápido",
      resumo: "A conta para mais cedo, quando o resultado quase não muda mais. Nos testes, economizou de 10% a 40% das etapas e mudou os orbitais em menos de 0,02 eV.",
      blocos: [
        { titulo: "O que muda" },
        { texto: "A conta repete as etapas até a energia e o campo pararem de mudar. O modo normal exige um erro do campo abaixo de 10⁻⁵. O rápido aceita 10⁻³. O método e a base continuam os mesmos." },
        { titulo: "O que isso custa" },
        { texto: "Na cafeína, com HF/STO-3G, foram 7 etapas em vez de 11. A energia total mudou 0,00001 hartree e o HOMO, 0,002 eV. É bem menos que o erro do próprio método." },
        { titulo: "Para ir ainda mais depressa" },
        { texto: "O que mais pesa é a base. Trocar 6-31G(d,p) por STO-3G economiza muito mais tempo que o modo rápido, mas aí o resultado muda de verdade." }
      ]
    },
    energia: {
      nome: "Energia total",
      resumo: "A energia da molécula em relação aos núcleos e elétrons todos separados e parados. É negativa e enorme: só as diferenças entre energias têm uso em química.",
      blocos: [
        { texto: "Ela soma o movimento dos elétrons, a atração pelos núcleos, a repulsão entre elétrons e a repulsão entre núcleos." },
        { texto: "Sozinha, não diz se a molécula é estável. Para isso, compare: reagentes com produtos, ou uma conformação com outra, sempre no mesmo método e na mesma base." },
        { texto: "1 hartree = 27,211 eV = 2625,5 kJ/mol. Um erro de 0,001 hartree já são 2,6 kJ/mol." }
      ]
    },
    homo: {
      nome: "HOMO",
      resumo: "O orbital ocupado de maior energia. É de onde a molécula cede elétrons com mais facilidade: mostra onde ela age como nucleófilo ou base.",
      blocos: [
        { texto: "HOMO é a sigla em inglês de orbital molecular ocupado de maior energia. Quanto mais alta a energia dele, mais fácil é tirar um elétron." },
        { texto: "No Hartree-Fock, −E(HOMO) é uma estimativa da energia de ionização (teorema de Koopmans). É só uma estimativa: a conta não deixa os outros orbitais se ajustarem à saída do elétron. No B3LYP, esse valor costuma sair vários eV abaixo do medido." },
        { texto: "Em ânions, o HOMO pode sair com energia positiva, como se o elétron não estivesse preso. Em geral é falta de funções difusas na base e do solvente na conta." }
      ]
    },
    lumo: {
      nome: "LUMO",
      resumo: "O orbital vazio de menor energia. É onde um elétron a mais entraria: mostra onde a molécula age como eletrófilo.",
      blocos: [
        { texto: "LUMO é a sigla em inglês de orbital molecular vazio de menor energia. Em um aldeído, ele fica quase todo no carbono da carbonila, que é onde o nucleófilo ataca." },
        { texto: "A energia dele é menos confiável que a do HOMO. Nenhum elétron o ocupa, então a conta não o otimiza, e ele muda bastante com a base." }
      ]
    },
    diferenca: {
      nome: "Diferença HOMO-LUMO",
      resumo: "Quanto o LUMO está acima do HOMO. Diferença pequena costuma indicar molécula mais reativa e que absorve luz de maior comprimento de onda.",
      blocos: [
        { texto: "Serve para comparar moléculas parecidas no mesmo método e na mesma base. Em uma série de polienos, por exemplo, ela diminui quando a conjugação cresce." },
        { texto: "Não é a energia da luz absorvida. Ao ir para o LUMO, o elétron continua interagindo com o lugar vazio que deixou, e a conta do estado fundamental não inclui isso." },
        { texto: "O Hartree-Fock dá valores maiores que o B3LYP para a mesma molécula. Não compare um com o outro." }
      ]
    },
    superficie: {
      nome: "Valor da superfície",
      resumo: "O orbital não tem borda. A página desenha a superfície em que ele tem o valor escolhido: um valor menor mostra uma região maior.",
      blocos: [
        { texto: "O orbital φ tem um valor em cada ponto do espaço, e φ² é a probabilidade de achar o elétron ali, por unidade de volume. A superfície liga os pontos em que φ vale, por exemplo, +0,05 (uma cor) ou −0,05 (a outra), em unidades atômicas." },
        { texto: "As cores são o sinal de φ, e não carga elétrica. Onde o sinal troca há um nó, em que o orbital vale zero. Orbitais ligantes juntam lóbulos de mesma cor entre os átomos; antiligantes têm um nó entre eles." }
      ]
    }
  };

  return { CARTOES, FIGURAS };
})();
