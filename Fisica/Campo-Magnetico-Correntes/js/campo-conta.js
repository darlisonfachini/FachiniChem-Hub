// Os cartões da conta e as fichas do modo Campo em 3D.
const CampoConta = (() => {
  const { u, n4, metros, fracao, raiz, linha, tabela } = Comum;
  const { modulo } = Vetores;
  const MU = "μ<sub>0</sub>";
  const NOMES = { fio: "Fio reto", espira: "Espira", quadrada: "Espira quadrada", solenoide: "Solenoide", toroide: "Toroide", helmholtz: "Bobinas de Helmholtz" };
  const nomeDe = o => (o.tipo === "fio" && o.infinito ? "Fio reto infinito" : NOMES[o.tipo]);
  const A = I => u(I, "A");
  const T = (B, algarismos) => u(B, "T", algarismos);

  // O caso que se resolve à mão, para o objeto escolhido.
  function pronto(o, sonda) {
    const I = Math.abs(o.I);
    const centro = Calculo.campoDe(o)(o.c);
    if (o.tipo === "fio") {
      const [a, b, w] = Calculo.base(o.eixo);
      const d = sonda.map((valor, k) => valor - o.c[k]);
      const ro = Math.hypot(Vetores.escalar(d, a), Vetores.escalar(d, b));
      const z = Vetores.escalar(d, w);
      if (!ro) return ["O fio, na sonda", "<p>A sonda está na reta do fio. Ali, ele não cria campo do lado de fora, e em cima do metal este modelo não vale.</p>"];
      if (o.infinito) return ["O fio, na sonda", `<p>Num círculo em volta do fio, B é igual em todos os pontos. Pela lei de Ampère:</p>${linha(`<i>B</i> = ${fracao(`${MU}<i>I</i>`, "2πρ")} = ${fracao(`1,257 × 10⁻⁶ T·m/A · ${A(I)}`, `2π · ${metros(ro)}`)} = <b>${T(Calculo.MU0 * I / (2 * Math.PI * ro))}</b>`)}`];
      const [s1, s2] = [-o.L / 2, o.L / 2].map(ponta => (ponta - z) / Math.hypot(ponta - z, ro));
      return ["O fio, na sonda", `<p>Somando os pedaços de uma ponta à outra, sobram os ângulos em que a sonda vê cada ponta:</p>${linha(`<i>B</i> = ${fracao(`${MU}<i>I</i>`, "4πρ")}(sen α<sub>2</sub> − sen α<sub>1</sub>) = ${fracao(`${MU} · ${A(I)}`, `4π · ${metros(ro)}`)} · (${n4(s2)} − (${n4(s1)})) = <b>${T(Calculo.MU0 * I / (4 * Math.PI * ro) * (s2 - s1))}</b>`)}<p>Um fio assim não existe sozinho: a corrente precisa voltar por algum lugar, e o caminho de volta também cria campo.</p>`];
    }
    const B = `<b>${T(modulo(centro))}</b>`;
    if (o.tipo === "espira") return ["A espira, no centro", `<p>Todos os pedaços estão à mesma distância e empurram para o mesmo lado.</p>${linha(`<i>B</i> = ${fracao(`${MU}<i>I</i>`, "2<i>R</i>")} = ${fracao(`${MU} · ${A(I)}`, `2 · ${metros(o.R)}`)} = ${B}`)}`];
    if (o.tipo === "quadrada") return ["A espira quadrada, no centro", `<p>São quatro fios finitos, cada um visto sob 45° para cada lado.</p>${linha(`<i>B</i> = 4 · ${fracao(`${MU}<i>I</i>`, "4π · <i>l</i>/2")} · 2 sen 45° = ${fracao(`2${raiz("2")} ${MU}<i>I</i>`, "π<i>l</i>")} = ${B}`)}`];
    if (o.tipo === "helmholtz") return ["As bobinas, no centro", o.contrario
      ? "<p>As correntes são contrárias: no meio, os dois campos se cancelam. Perto dali, B cresce em linha reta com a distância.</p>"
      : `<p>Cada bobina está a <i>R</i>/2 do centro. As duas somam:</p>${linha(`<i>B</i> = ${fracao("8", `5${raiz("5")}`)} · ${fracao(`${MU}<i>NI</i>`, "<i>R</i>")} = 0,7155 · ${fracao(`${MU} · ${n4(o.N, 3)} · ${A(I)}`, metros(o.R))} = ${B}`)}`];
    if (o.tipo === "toroide") return ["O toroide, no meio do tubo", `<p>Um círculo por dentro do tubo abraça as <i>N</i> voltas. Pela lei de Ampère:</p>${linha(`<i>B</i> = ${fracao(`${MU}<i>NI</i>`, "2π<i>r</i>")} = ${fracao(`${MU} · ${o.N} · ${A(I)}`, `2π · ${metros(o.R)}`)} = <b>${T(Calculo.toroideIdeal({ ...o, I }, o.R))}</b>`)}<p>Do lado de fora, o círculo abraça corrente zero, e B quase some.</p>`];
    const [ideal, exato] = [Calculo.solenoideIdeal({ ...o, I }), modulo(centro)];
    return ["O solenoide, no centro", `<p>Se ele fosse infinito, B dentro dele seria igual em todo ponto:</p>${linha(`<i>B</i><sub>infinito</sub> = ${fracao(`${MU}<i>NI</i>`, "<i>L</i>")} = ${fracao(`${MU} · ${o.N} · ${A(I)}`, metros(o.L))} = ${T(ideal)}`)}<p>Este tem pontas. Somando as ${o.N} voltas, uma a uma:</p>${linha(`<i>B</i><sub>centro</sub> = ${B}, ${n4(100 * Math.abs(1 - exato / ideal), 2)}% ${exato < ideal ? "a menos" : "a mais"}`)}`];
  }

  function cartoes({ objetos, foco, sonda, B, partes, dentro, trecho, ligada }) {
    const lista = [];
    if (!ligada) lista.push(["Corrente desligada", "<p>Sem corrente, não há campo, e a limalha aponta para qualquer lado. A conta abaixo é com a corrente ligada.</p>", true]);
    const [titulo, conteudo] = pronto(foco, sonda);
    lista.push([titulo, conteudo, true]);
    if (dentro) lista.push(["Na sonda", "<p>A sonda está dentro do fio, e ali este modelo não vale: ele trata o fio como uma linha fina.</p>", true]);
    else {
      const linhas = partes.map(({ nome, B: b }) => [nome, ...b.map(valor => T(valor)), T(modulo(b))]);
      linhas.push(["<b>Soma</b>", ...B.map(valor => `<b>${T(valor)}</b>`), `<b>${T(modulo(B))}</b>`]);
      lista.push(["Na sonda", `<p>Cada condutor dá a sua parte, e as partes somam como vetores. A sonda está em (${sonda.map(valor => metros(valor, 3)).join("; ")}).</p>${tabela(["", "<i>B<sub>x</sub></i>", "<i>B<sub>y</sub></i>", "<i>B<sub>z</sub></i>", "|<i>B</i>|"], linhas)}`, true]);
    }
    lista.push(["A lei de Biot-Savart", `<p>É de onde tudo sai: cada pedacinho do fio cria um campo em ângulo reto com ele e com a linha até a sonda.</p>${linha(`<b class="vetor">dB</b> = ${fracao(MU, "4π")} · ${fracao("<i>I</i> <b class=\"vetor\">dl</b> × <b class=\"vetor\">r̂</b>", "<i>r</i>²")}`)}<p>Ligue “Pedacinhos”, à esquerda, para ver as partes se empilharem até o B total.</p>`]);
    if (trecho > 0) lista.push(["Onde o campo é uniforme", `<p>Andando no eixo a partir do centro, B muda menos de 1% em um trecho de <b>${metros(trecho, 3)}</b>. ${foco.tipo === "helmholtz" ? "A distância entre as bobinas, igual ao raio, é a que deixa o meio mais liso." : "Quanto mais comprido e fino o solenoide, maior essa parte."}</p>`]);
    if (foco.tipo === "solenoide") {
      const centro = modulo(Calculo.campoDe(foco)(foco.c));
      const f = centro * Calculo.GAMA;
      lista.push(["Que RMN seria este?", `<p>Num ímã de RMN, o núcleo do ¹H responde em uma frequência proporcional a B:</p>${linha(`<i>f</i> = 42,577478 MHz/T · ${T(centro)} = <b>${u(f, "Hz")}</b>`)}<p>Um aparelho de 500 MHz precisa de ${T(500e6 / Calculo.GAMA, 6)}. Num solenoide comprido, isso pede:</p>${linha(`${fracao("<i>NI</i>", "<i>L</i>")} = ${fracao("<i>B</i>", MU)} = <b>9,34502 × 10⁶ A por metro</b>`)}<p>Este aqui tem ${u(foco.N * Math.abs(foco.I) / foco.L, "A")} por metro. Um enrolamento comum de cobre esquentaria demais: por isso o ímã é supercondutor.</p>`]);
    }
    return lista;
  }
  return { cartoes, nomeDe, NOMES };
})();
const CampoFichas = (() => {
  const { criar, botao, deNumero } = Ficha;
  const { campo, escolha, metros } = Comum;
  const LADOS = [["+x", [1, 0, 0]], ["−x", [-1, 0, 0]], ["+y", [0, 1, 0]], ["−y", [0, -1, 0]], ["+z", [0, 0, 1]], ["−z", [0, 0, -1]]];
  const TAMANHO = [[1e-3, 100], "de 1 mm a 100 m"];

  // Três campos lado a lado, em centímetros.
  function trio(titulo, ler, mudar, limite) {
    const caixa = criar("fieldset", "direcao");
    caixa.append(criar("legend", "", titulo));
    const linha = criar("div", "trio");
    const campos = ["x", "y", "z"].map((nome, k) => deNumero({ rotulo: nome, base: "m", unidades: [["cm", 0.01]], menor: -limite, maior: limite, faixa: `de −${metros(limite, 3)} a ${metros(limite, 3)}`, valor: ler()[k], aoMudar: valor => mudar(ler().map((v, n) => (n === k ? Comum.limpo(valor) : v))) }));
    linha.append(...campos.map(cada => cada.caixa));
    caixa.append(linha);
    return { caixa, atualizar(valores) { campos.forEach((cada, k) => cada.atualizar(valores[k])); } };
  }
  function direcao(ler, mudar, avisar) {
    const caixa = criar("fieldset", "direcao");
    caixa.append(criar("legend", "", "Eixo"));
    const lados = criar("div", "lados");
    const botoes = LADOS.map(([nome, eixo]) => [eixo, botao(nome, () => mudar(eixo))]);
    lados.append(...botoes.map(([, b]) => b));
    const linha = criar("div", "trio");
    const campos = ["x", "y", "z"].map((nome, k) => deNumero({ rotulo: nome, base: "", unidades: [["", 1]], menor: -1000, maior: 1000, faixa: "de −1000 a 1000", valor: ler()[k], aoMudar(valor) {
      const novo = ler().map((v, n) => (n === k ? valor : v));
      if (novo.some(Boolean)) mudar(novo);
      else avisar("O eixo precisa apontar para algum lado.");
    } }));
    linha.append(...campos.map(cada => cada.caixa));
    caixa.append(lados, linha);
    return { caixa, atualizar(eixo) {
      campos.forEach((cada, k) => cada.atualizar(eixo[k]));
      for (const [lado, b] of botoes) b.setAttribute("aria-pressed", String(lado.every((valor, k) => valor === eixo[k])));
    } };
  }

  // A ficha de um condutor. ler() devolve o objeto; mudar(extra) troca só o que veio.
  function condutor(quadro, ler, mudar, { limite, esticar, tirar, avisar }) {
    const o = ler();
    const lista = [];
    const medida = (rotulo, nome, confere) => lista.push([campo(rotulo, "m", ...TAMANHO, o[nome], valor => mudar(confere ? confere(valor) : { [nome]: valor })), () => ler()[nome]]);
    lista.push([campo("Corrente", "A", [-1e4, 1e4], "de −10 000 a 10 000 A", o.I, I => mudar({ I })), () => ler().I]);
    if (["solenoide", "helmholtz", "toroide"].includes(o.tipo)) {
      const menor = o.tipo === "toroide" ? 3 : 1;
      lista.push([campo(o.tipo === "helmholtz" ? "Voltas em cada bobina" : "Voltas", [["", 1]], [menor, 400], `inteiro de ${menor} a 400`, o.N, N => mudar({ N: Math.round(N) })), () => ler().N]);
    }
    if (o.tipo === "fio") {
      lista.push([escolha("O fio", [["sim", "Infinito"], ["nao", "Com pontas"]], o.infinito ? "sim" : "nao", valor => mudar({ infinito: valor === "sim" })), () => (ler().infinito ? "sim" : "nao")]);
      medida(o.infinito ? "Comprimento desenhado" : "Comprimento", "L");
    }
    if (o.tipo === "solenoide") medida("Comprimento", "L");
    if (o.tipo === "quadrada") medida("Lado", "lado");
    if (["espira", "solenoide", "helmholtz"].includes(o.tipo)) medida("Raio", "R");
    if (o.tipo === "toroide") {
      medida("Raio do anel", "R", R => ({ R, r: Math.min(ler().r, 0.9 * R) }));
      medida("Raio do tubo", "r", r => ({ r, R: Math.max(ler().R, r / 0.9) }));
    }
    if (o.tipo === "helmholtz") lista.push([escolha("Correntes", [["nao", "No mesmo sentido"], ["sim", "Contrárias"]], o.contrario ? "sim" : "nao", valor => mudar({ contrario: valor === "sim" })), () => (ler().contrario ? "sim" : "nao")]);
    if (o.tipo === "fio" && !o.infinito) lista.push([criar("p", "", "Um fio assim não existe sozinho: a corrente precisa voltar por algum lugar."), null]);
    if (o.tipo === "solenoide") {
      const linha = criar("div", "linha");
      linha.append(botao("Esticar uma espira", esticar));
      lista.push([linha, null]);
    }
    const mais = criar("details", "mais");
    const [centro, eixo] = [trio("Centro (cm)", () => ler().c, c => mudar({ c }), limite), direcao(() => ler().eixo, e => mudar({ eixo: e }), avisar)];
    mais.append(criar("summary", "", "Posição e eixo"), centro.caixa, eixo.caixa);
    mais.atualizar = () => {
      centro.atualizar(ler().c);
      eixo.atualizar(ler().eixo);
    };
    const fim = criar("div", "linha");
    fim.append(botao("Tirar", tirar));
    lista.push([mais, () => null], [fim, null]);
    return Comum.ficha(quadro, () => CampoConta.nomeDe(ler()), lista);
  }
  function sonda(quadro, ler, mudar, limite, leitura) {
    const dito = criar("p");
    dito.atualizar = texto => { dito.textContent = texto; };
    return Comum.ficha(quadro, "Sonda", [[trio("Lugar (cm)", ler, mudar, limite), ler], [dito, leitura]]);
  }
  return { condutor, sonda };
})();
