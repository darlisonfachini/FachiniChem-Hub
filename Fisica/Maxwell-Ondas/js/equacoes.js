// As quatro equações, em pedaços que se tocam. Em cada lista, [texto, símbolo] é um botão, um texto solto é só sinal,
// e { cima, baixo } é uma fração. frases: o que cada símbolo quer dizer.
const EQUACOES = {
  gauss: {
    nome: "Gauss", sigla: "Q", detalhe: "Lei de Gauss",
    integral: [["∮", "soma"], ["<i>E</i>", "E"], "·", ["d<i>A</i>", "dA"], "=", { cima: [["<i>Q</i>", "Q"]], baixo: [["ε<sub>0</sub>", "eps"]] }],
    diferencial: [["∇·", "div"], ["<i>E</i>", "E"], "=", { cima: [["ρ", "Q"]], baixo: [["ε<sub>0</sub>", "eps"]] }],
    leitura: { integral: "Integral fechada de E escalar d A, igual a Q sobre épsilon zero", diferencial: "Divergente de E, igual a rô sobre épsilon zero" },
    texto: { integral: "∮ E·dA = Q/ε₀", diferencial: "∇·E = ρ/ε₀" },
    voz: { integral: "O campo que sai de uma superfície fechada conta a carga que está dentro.", diferencial: "O campo elétrico nasce onde há carga, e só ali." },
    frases: {
      integral: { soma: "∮: somar em toda a casca, sem deixar buraco", E: "E: o campo elétrico, que sai da carga em linhas", dA: "dA: um pedacinho da casca, com uma seta para fora", Q: "Q: só a carga que está dentro. Arraste-a para fora e veja", eps: "ε₀: a constante do vácuo. Diz quanto campo cada carga faz" },
      diferencial: { div: "∇·: quanto campo nasce neste ponto. Sai mais do que entra?", E: "E: o campo elétrico nas quatro faces da caixinha", Q: "ρ: a carga por volume, neste ponto", eps: "ε₀: a constante do vácuo. Diz quanto campo cada carga faz" }
    }
  },
  ima: {
    nome: "Gauss do magnetismo", sigla: "ímã", detalhe: "Materiais Magnéticos",
    integral: [["∮", "soma"], ["<i>B</i>", "B"], "·", ["d<i>A</i>", "dA"], "=", ["0", "zero"]],
    diferencial: [["∇·", "div"], ["<i>B</i>", "B"], "=", ["0", "zero"]],
    leitura: { integral: "Integral fechada de B escalar d A, igual a zero", diferencial: "Divergente de B, igual a zero" },
    texto: { integral: "∮ B·dA = 0", diferencial: "∇·B = 0" },
    voz: { integral: "Toda linha de campo magnético que entra em uma casca também sai: não há ímã de um polo só.", diferencial: "O campo magnético não nasce nem acaba em ponto nenhum: as linhas são fechadas." },
    frases: {
      integral: { soma: "∮: somar em toda a casca tracejada", B: "B: o campo magnético. As linhas dão a volta e se fecham", dA: "dA: um pedacinho da casca, com uma seta para fora", zero: "0: sai tanto quanto entra, onde quer que esteja a casca" },
      diferencial: { div: "∇·: quanto campo nasce neste ponto. Sai mais do que entra?", B: "B: o campo magnético nas quatro faces da caixinha", zero: "0: sai tanto quanto entra, em qualquer ponto, até dentro do ímã" }
    }
  },
  faraday: {
    nome: "Faraday", sigla: "dB", detalhe: "Indução e Indutância",
    integral: [["∮", "soma"], ["<i>E</i>", "E"], "·", ["d<i>l</i>", "dl"], "=", ["−", "menos"], { cima: [["d", "ddt"], ["Φ<sub>B</sub>", "fluxo"]], baixo: [["d<i>t</i>", "ddt"]] }],
    diferencial: [["∇×", "rot"], ["<i>E</i>", "E"], "=", ["−", "menos"], { cima: [["∂", "ddt"], ["<i>B</i>", "fluxo"]], baixo: [["∂<i>t</i>", "ddt"]] }],
    leitura: { integral: "Integral fechada de E escalar d l, igual a menos a derivada do fluxo de B no tempo", diferencial: "Rotacional de E, igual a menos a derivada parcial de B no tempo" },
    texto: { integral: "∮ E·dl = −dΦB/dt", diferencial: "∇×E = −∂B/∂t" },
    voz: { integral: "Um campo magnético que muda cria um campo elétrico que gira em volta dele.", diferencial: "Onde o campo magnético muda, o campo elétrico gira." },
    frases: {
      integral: { soma: "∮: somar em uma volta inteira", E: "E: o campo elétrico, que aqui não sai de carga nenhuma: ele gira", dl: "dl: um passinho da volta", menos: "−: E gira para o lado que se opõe à mudança. É a lei de Lenz", fluxo: "Φ_B: quanto campo magnético atravessa a volta", ddt: "d/dt: a rapidez da mudança. Se B para de mudar, E some" },
      diferencial: { rot: "∇×: o campo faz a rodinha girar neste ponto?", E: "E: o campo elétrico, que empurra as pás da rodinha", menos: "−: a rodinha gira para o lado que se opõe à mudança", fluxo: "B: o campo magnético neste ponto, que sai da tela", ddt: "∂/∂t: a rapidez com que B muda, sem sair do lugar" }
    }
  },
  ampere: {
    nome: "Ampère-Maxwell", sigla: "dE", detalhe: "Campo Magnético de Correntes",
    integral: [["∮", "soma"], ["<i>B</i>", "B"], "·", ["d<i>l</i>", "dl"], "=", ["μ<sub>0</sub>", "mu"], "(", ["<i>I</i>", "I"], "+", ["ε<sub>0</sub>", "eps"], { cima: [["d", "ddt"], ["Φ<sub>E</sub>", "fluxo"]], baixo: [["d<i>t</i>", "ddt"]] }, ")"],
    diferencial: [["∇×", "rot"], ["<i>B</i>", "B"], "=", ["μ<sub>0</sub>", "mu"], ["<i>J</i>", "I"], "+", ["μ<sub>0</sub>", "mu"], ["ε<sub>0</sub>", "eps"], { cima: [["∂", "ddt"], ["<i>E</i>", "fluxo"]], baixo: [["∂<i>t</i>", "ddt"]] }],
    leitura: { integral: "Integral fechada de B escalar d l, igual a mi zero vezes, abre parêntese, I mais épsilon zero vezes a derivada do fluxo de E no tempo, fecha parêntese", diferencial: "Rotacional de B, igual a mi zero J mais mi zero épsilon zero vezes a derivada parcial de E no tempo" },
    texto: { integral: "∮ B·dl = μ₀(I + ε₀ dΦE/dt)", diferencial: "∇×B = μ₀J + μ₀ε₀ ∂E/∂t" },
    voz: { integral: "O campo magnético gira em volta de uma corrente, e também de um campo elétrico que muda.", diferencial: "Onde passa corrente, ou onde o campo elétrico muda, o campo magnético gira." },
    frases: {
      integral: { soma: "∮: somar em uma volta inteira", B: "B: o campo magnético, que gira em volta do fio e do capacitor", dl: "dl: um passinho da volta", mu: "μ₀: a constante magnética do vácuo. Diz quanto campo cada corrente faz", I: "I: a corrente que passa pelo fio", eps: "ε₀: transforma a mudança de E em uma corrente equivalente", fluxo: "Φ_E: quanto campo elétrico atravessa a volta, entre as placas", ddt: "d/dt: a rapidez da mudança. É o termo que faltava" },
      diferencial: { rot: "∇×: o campo faz a rodinha girar neste ponto?", B: "B: o campo magnético, que empurra as pás da rodinha", mu: "μ₀: a constante magnética do vácuo", I: "J: a corrente por área, neste ponto. Só existe no fio", eps: "ε₀: transforma a mudança de E em uma corrente equivalente", fluxo: "E: o campo elétrico entre as placas", ddt: "∂/∂t: a rapidez com que E muda, sem sair do lugar" }
    }
  }
};
