// Constantes físicas: código \01, valor com os algarismos pedidos, e a escrita delas no campo.
const Constantes = (() => {
  const porCodigo = new Map(DADOS_CONSTANTES.map((constante) => [constante.codigo, constante]));

  // No LaTeX, um comando só tem letras: \01 vira \cteab, com a = 0, b = 1...
  const comando = (codigo) => "cte" + [...codigo].map((digito) => "abcdefghij"[digito]).join("");
  const codigoDe = (nome) => {
    const achado = /^cte([a-j]{2})$/.exec(nome);
    return achado ? [...achado[1]].map((letra) => "abcdefghij".indexOf(letra)).join("") : null;
  };

  // Arredonda o texto do número, sem passar por ponto flutuante. O 5 sobe. Devolve texto, como "6.02e23".
  function arredondar(texto, algarismos) {
    const partes = /^(-?)(\d+)(?:\.(\d+))?(?:e(-?\d+))?$/.exec(texto);
    const [, sinal, inteira, decimal = "", expoente = "0"] = partes;
    const todos = inteira + decimal;
    const zeros = /^0*/.exec(todos)[0].length;
    const digitos = todos.slice(zeros);
    let ordem = inteira.length - zeros - 1 + Number(expoente);
    let usados = digitos;
    if (algarismos && algarismos < digitos.length) {
      usados = String(BigInt(digitos.slice(0, algarismos)) + (digitos[algarismos] >= "5" ? 1n : 0n));
      if (usados.length > algarismos) {
        ordem += 1;
        usados = usados.slice(0, algarismos);
      }
    }
    return `${sinal}${usados[0]}${usados.length > 1 ? "." + usados.slice(1) : ""}e${ordem}`;
  }

  // algarismos: null usa todos. aviso: a constante não é conhecida com tantos algarismos.
  function usar(codigo, algarismos = null) {
    const constante = porCodigo.get(codigo);
    if (!constante) throw new Error(`Não há constante com o código \\${codigo}.`);
    const faltam = Boolean(algarismos && constante.algarismos && algarismos > constante.algarismos);
    const texto = arredondar(constante.valor, algarismos);
    return { ...constante, texto, numero: Number(texto),
      aviso: faltam ? `${constante.nome}: só se conhecem ${constante.algarismos} algarismos. Usei todos.` : "" };
  }

  // Dentro do campo, a constante é uma peça só, em laranja, para não se confundir com uma letra digitada.
  const macros = () => Object.fromEntries(DADOS_CONSTANTES.map(({ codigo, simbolo }) =>
    [comando(codigo), { def: `\\textcolor{#FF9B71}{${simbolo}}`, args: 0, expand: false, captureSelection: true }]));

  // Liga o código no campo: barra e dois números. aoEsperar recebe "\", "\0" ou "" para a tela mostrar o que falta.
  // O MathLive usa a barra para abrir o modo de comandos; aqui ela é interceptada antes dele.
  function ligarCodigos(campo, aoEsperar = () => {}, aoErrar = () => {}) {
    let digitado = null;
    const mudar = (valor) => {
      digitado = valor;
      aoEsperar(valor === null ? "" : "\\" + valor);
    };
    campo.macros = { ...campo.macros, ...macros() };
    campo.addEventListener("keydown", (evento) => {
      if (digitado === null) {
        if (evento.key === "/" && selecionarConstante(campo)) { // a barra sozinha deixaria o numerador vazio
          campo.insert("\\frac{#0}{#?}", { selectionMode: "placeholder" });
          campo.dispatchEvent(new Event("input", { bubbles: true }));
          evento.preventDefault();
          evento.stopImmediatePropagation();
          return;
        }
        if (evento.key !== "\\") return;
        mudar("");
      } else if (/^\d$/.test(evento.key)) {
        const codigo = digitado + evento.key;
        mudar(codigo.length < 2 ? codigo : null);
        if (codigo.length === 2) {
          if (porCodigo.has(codigo)) inserir(campo, codigo);
          else aoErrar(`Não há constante com o código \\${codigo}.`);
        }
      } else if (evento.key === "Shift") {
        return;
      } else {
        const apagar = evento.key === "Backspace" && digitado.length > 0;
        mudar(apagar ? "" : null);
        if (!["Backspace", "Escape"].includes(evento.key)) return; // a outra tecla segue para o campo
      }
      evento.preventDefault();
      evento.stopImmediatePropagation();
    }, { capture: true });
    campo.addEventListener("blur", () => mudar(null));
  }

  // Seleciona a constante logo antes do cursor. Devolve false, sem mudar nada, quando ali há outra coisa.
  function selecionarConstante(campo) {
    const lugar = campo.position;
    if (!campo.selectionIsCollapsed || lugar === 0) return false;
    campo.executeCommand("extendSelectionBackward");
    if (/^\\cte[a-j]{2}$/.test(campo.getValue(campo.selection, "latex").trim())) return true;
    campo.position = lugar;
    return false;
  }

  function inserir(campo, codigo) {
    campo.insert("\\" + comando(codigo), { format: "latex" });
    campo.dispatchEvent(new Event("input", { bubbles: true })); // insert não avisa a tela sozinho
  }

  return { lista: DADOS_CONSTANTES, porCodigo, comando, codigoDe, arredondar, usar, macros, ligarCodigos, inserir };
})();
