// Os cartões da conta do modo Capacitor.
const ContaCapacitor = (() => {
  const { u, n4, metros, fracao, linha } = Comum;
  const E0 = "ε<sub>0</sub>";
  const area = A => (A >= 1e5 ? `${n4(A / 1e6)} km²` : A >= 1 ? `${n4(A)} m²` : A >= 1e-4 ? `${n4(A * 1e4)} cm²` : `${n4(A * 1e6)} mm²`);
  const eps = "8,854 × 10⁻¹² F/m";

  function cartoes(real, r) {
    const { forma, material: m, fixo } = real;
    const V = u(r.V, "V");
    const Q = u(r.Q, "C");
    const kappa = Unidades.paraCampo(r.kappa, 5);
    const plano = forma === "plano";
    const metade = m && plano && m.x > 0 && m.x < 1;
    const fatia = m && plano && m.t < real.d * (1 - 1e-9);
    const { a, b, L } = real;
    const lista = [];

    // 1. O campo
    if (plano) {
      const regioes = r.regioes.map(({ nome, E }) => [nome[0].toUpperCase() + nome.slice(1), u(E, "V/m")]);
      lista.push(["O campo entre as placas", `<p>Uma caixa que fecha um pedaço da placa diz, pela lei de Gauss, que o campo é a carga por área dividida por κ${E0}. Entre as placas, ele é igual em todo ponto do mesmo material.</p>${linha(`<i>E</i> = ${fracao("σ", `κ${E0}`)}`)}${Comum.tabela(["Região", "<i>E</i>"], regioes)}`]);
    } else {
      const lei = forma === "cilindro" ? fracao("<i>Q</i>", `2πκ${E0}<i>L r</i>`) : fracao("<i>Q</i>", `4πκ${E0}<i>r</i>²`);
      lista.push(["O campo entre os condutores", `<p>Uma superfície de Gauss com a mesma forma, no raio <i>r</i>, dá:</p>${linha(`<i>E</i> = ${lei}`)}${Comum.tabela(["Onde", "<i>E</i>"], [[`junto do condutor de dentro, r = ${metros(a)}`, u(r.campoEm(a), "V/m")], b === null ? [`a duas vezes o raio, r = ${metros(2 * a)}`, u(r.campoEm(2 * a), "V/m")] : [`junto do de fora, r = ${metros(b)}`, u(r.campoEm(b), "V/m")]])}`]);
    }

    // 2. A tensão
    if (plano) {
      const soma = fatia && m.x > 0
        ? linha(`<i>V</i> = <i>E</i><sub>ar</sub>(<i>d</i> − <i>t</i>) + <i>E</i><sub>material</sub><i>t</i> = <b>${V}</b>`)
        : linha(`<i>V</i> = <i>E d</i> = ${u(r.regioes[0].E, "V/m")} · ${metros(real.d)} = <b>${V}</b>`);
      lista.push(["A tensão", `<p>A tensão soma o campo ao longo do caminho de uma placa à outra.</p>${soma}`]);
    } else {
      const lei = forma === "cilindro" ? `${fracao("<i>Q</i>", `2πκ${E0}<i>L</i>`)} ln${fracao("<i>b</i>", "<i>a</i>")}` : b === null ? fracao("<i>Q</i>", `4πκ${E0}<i>a</i>`) : `${fracao("<i>Q</i>", `4πκ${E0}`)}(${fracao("1", "<i>a</i>")} − ${fracao("1", "<i>b</i>")})`;
      lista.push(["A tensão", `<p>${b === null ? "A outra “placa” está no infinito, onde o potencial é zero." : "A tensão soma o campo de um condutor ao outro."}</p>${linha(`<i>V</i> = ${lei} = <b>${V}</b>`)}`]);
    }

    // 3. C
    let conta;
    if (plano) {
      conta = linha(`<i>C</i><sub>0</sub> = ${fracao(`${E0}<i>A</i>`, "<i>d</i>")} = ${fracao(`${eps} · ${area(real.A)}`, metros(real.d))} = ${metade || (m && m.x > 0) ? u(r.vazio, "F") : `<b>${u(r.vazio, "F")}</b>`}`);
      if (m && m.x > 0) {
        conta += fatia
          ? linha(`<i>C</i><sub>coberto</sub> = ${fracao(`${E0}<i>A</i>`, `<i>d</i> − <i>t</i> + ${fracao("<i>t</i>", "κ")}`)} = ${metade ? u(r.cheio, "F") : `<b>${u(r.cheio, "F")}</b>`}`)
          : linha(`<i>C</i><sub>coberto</sub> = κ<i>C</i><sub>0</sub> = ${kappa} · ${u(r.vazio, "F")} = ${metade ? u(r.cheio, "F") : `<b>${u(r.cheio, "F")}</b>`}`);
        if (metade) conta += `<p>A parte coberta e a descoberta estão em paralelo: cada uma vale pela sua fração da área.</p>${linha(`<i>C</i> = ${n4(m.x)} · ${u(r.cheio, "F")} + ${n4(1 - m.x)} · ${u(r.vazio, "F")} = <b>${u(r.C, "F")}</b>`)}`;
      }
      if (r.pelasBordas) conta += "<p>A distância passa de um décimo do lado da placa. O campo que escapa pelas bordas já pesa, e o valor de verdade é maior que este.</p>";
    } else if (forma === "cilindro") {
      conta = linha(`<i>C</i> = ${fracao(`2πκ${E0}<i>L</i>`, "ln(<i>b</i>/<i>a</i>)")} = ${fracao(`2π · ${kappa} · ${eps} · ${metros(L)}`, `ln(${n4(b / a)})`)} = <b>${u(r.C, "F")}</b>`);
      if (L < 10 * b) conta += "<p>O comprimento é menor que dez vezes o raio de fora. O campo das pontas já pesa, e o valor de verdade é maior que este.</p>";
    } else conta = b === null
      ? linha(`<i>C</i> = 4πκ${E0}<i>a</i> = 4π · ${kappa} · ${eps} · ${metros(a)} = <b>${u(r.C, "F")}</b>`)
      : linha(`<i>C</i> = ${fracao(`4πκ${E0}<i>ab</i>`, "<i>b</i> − <i>a</i>")} = <b>${u(r.C, "F")}</b>`);
    lista.push(["A capacitância", conta + linha(`<i>Q</i> = <i>C V</i> = ${u(r.C, "F")} · ${V} = <b>${Q}</b>`), true]);

    // 4. O que κ faz
    if (m) {
      const antes = Calculo.resolver({ ...real, material: null });
      const quadro = Comum.tabela(["", "Sem o material", "Com o material"], [
        ["<i>C</i>", u(antes.C, "F"), `<b>${u(r.C, "F")}</b>`],
        [`<i>V</i>${fixo === "V" ? " (fixo)" : ""}`, u(antes.V, "V"), `<b>${V}</b>`],
        [`<i>Q</i>${fixo === "Q" ? " (fixa)" : ""}`, u(antes.Q, "C"), `<b>${Q}</b>`],
        ["<i>U</i>", u(antes.U, "J"), `<b>${u(r.U, "J")}</b>`]
      ]);
      const oQue = fixo === "V" ? "A bateria está ligada: <i>V</i> não muda, e ela manda mais carga." : "A bateria está desligada: <i>Q</i> não tem para onde ir, e <i>V</i> cai.";
      const livre = plano && (metade || m.x === 0) ? "<i>Q</i><sub>na parte coberta</sub>" : "<i>Q</i>";
      lista.push(["O que o material muda", `<p>${oQue}</p>${quadro}<p>As moléculas viradas deixam carga nas faces do material, com o sinal contrário ao da placa vizinha:</p>${linha(`<i>Q</i><sub>presa</sub> = ${livre}(1 − ${fracao("1", "κ")}) = <b>${u(r.presa, "C")}</b>`)}`, true]);
    } else lista.push(["O que um material mudaria", "<p>Um material com constante κ, enchendo o espaço todo, multiplica <i>C</i> por κ. O ar muda <i>C</i> em 0,06%: aqui, ele conta como κ = 1.</p>"]);

    // 5. Energia
    let volume = "";
    if (plano) volume = `<p>Ela está no campo. Somando ½κ${E0}<i>E</i>² vezes o volume de cada região:</p>${Comum.tabela(["Região", "½κε<sub>0</sub><i>E</i>²", "Volume", "Energia"], r.regioes.map(({ nome, kappa: k, E, volume: v }) => {
      const densidade = 0.5 * k * Calculo.EPS0 * E * E;
      return [nome[0].toUpperCase() + nome.slice(1), u(densidade, "J/m³"), v >= 1 ? `${n4(v)} m³` : `${n4(v * 1e6)} cm³`, u(densidade * v, "J")];
    }))}`;
    else volume = `<p>Ela está no campo: ½κ${E0}<i>E</i>² em cada ponto. Junto do condutor de dentro, são ${u(0.5 * r.kappa * Calculo.EPS0 * r.campoEm(a) ** 2, "J/m³")}. A soma em todo o volume dá o mesmo ½<i>QV</i>.</p>`;
    lista.push(["A energia guardada", linha(`<i>U</i> = ½<i>QV</i> = ½ · ${Q} · ${V} = <b>${u(r.U, "J")}</b>`) + volume]);

    // 6. A força
    if (plano && m) {
      const l = Calculo.comprimento(real.A);
      const paga = fixo === "V"
        ? "<p>Com <i>V</i> fixo, a energia do capacitor aumenta quando o material entra. Mesmo assim ele é puxado para dentro: a bateria entrega o dobro desse aumento, e a outra metade puxa o material.</p>"
        : "<p>Com <i>Q</i> fixa, a energia do capacitor diminui quando o material entra: é ela que puxa o material.</p>";
      lista.push(["A força no material", `${paga}${linha(`<i>F</i> = ½<i>V</i>²${fracao("<i>C</i><sub>coberto</sub> − <i>C</i><sub>0</sub>", "ℓ")} = ½ · (${V})² · ${fracao(u(r.cheio - r.vazio, "F"), metros(l))} = <b>${u(r.forca, "N")}</b>`)}<p>ℓ é o comprimento da placa no sentido em que o material entra. A placa daqui tem o dobro do comprimento em relação à largura.${m.x >= 1 ? " Com o material todo dentro, esta é a força que o traz de volta quando ele começa a sair." : ""}${m.x === 0 ? " Este é o valor assim que a ponta do material entra." : ""}</p>`]);
    } else if (plano) {
      lista.push(["A força entre as placas", `<p>As cargas contrárias se atraem.</p>${linha(`<i>F</i> = ${fracao(`${E0}<i>A V</i>²`, "2<i>d</i>²")} = <b>${u(r.entrePlacas, "N")}</b>`)}`]);
    }

    // 7. A tensão máxima
    const maxima = Calculo.tensaoMaxima(real);
    const linhas = Calculo.resolver({ ...real, fixo: "V", V: 1 }).regioes.map(({ nome, rigidez, E }) => [nome[0].toUpperCase() + nome.slice(1), rigidez ? u(rigidez, "V/m") : "sem dado", rigidez ? u(rigidez / E, "V") : "sem dado"]);
    const falta = r.semRigidez ? "<p>Falta a rigidez do material. Escreva-a na ficha dele para completar esta conta.</p>" : "";
    const cedeu = maxima && !r.semRigidez ? linha(`<i>V</i><sub>máx</sub> = <b>${u(maxima.V, "V")}</b>, com <i>U</i> = ${u(maxima.U, "J")}`) : "";
    lista.push(["A tensão máxima", `<p>Cada região aguenta um campo, a sua rigidez. Acima dele, ela conduz, e o capacitor descarrega. Manda a região que cede primeiro.</p>${Comum.tabela(["Região", "Rigidez", "Cede com"], linhas)}${cedeu}${falta}`]);
    return lista;
  }
  return { cartoes, area };
})();
