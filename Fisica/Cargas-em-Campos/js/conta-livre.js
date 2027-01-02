// Os cartões do experimento livre.
const ContaLivre = (() => {
  const L = Lorentz;
  const { linha, fracao, tabela, vel, metros, cartoes, cartaoRapido, cargaDe } = Comum;
  const { formatar } = Unidades;
  const n4 = valor => Numeros.formatar(valor, 4);
  const vetor = (v, unidade) => {
    const maior = Math.max(...v.map(Math.abs));
    return `(${v.map(valor => n4(Math.abs(valor) < 1e-9 * maior ? 0 : valor)).join("; ")}) ${unidade}`;
  };

  function montar({ mov, forma, motivo, caminho, periodo, raio, perpendicular, deriva, grandes }) {
    const { q, m, v, E, B } = mov;
    const [Bm, Em, vm] = [B, E, v].map(L.modulo);
    const f = L.forcas(mov, v);
    const lista = [
      ["A força no lançamento", `${linha("<b class=\"vetor\">F</b> = <i>q</i>(<b class=\"vetor\">E</b> + <b class=\"vetor\">v</b> × <b class=\"vetor\">B</b>)")}${tabela(["Grandeza", "Valor"], [
        ["<i>q</i>", `${cargaDe(q)} = ${n4(q)} C`], ["<i>m</i>", `${n4(m)} kg = ${Unidades.paraCampo(m / L.DALTON, 6)} u`],
        ["<b class=\"vetor\">v</b>", vetor(v, "m/s")], ["<i>q</i><b class=\"vetor\">E</b>", vetor(f.eletrica, "N")], ["<i>q</i><b class=\"vetor\">v</b> × <b class=\"vetor\">B</b>", vetor(f.magnetica, "N")], ["<b class=\"vetor\">F</b>", `<b>${vetor(f.total, "N")}</b>`]])}${q < 0 ? "<p>A carga é negativa: a força aponta ao contrário de <b class=\"vetor\">v</b> × <b class=\"vetor\">B</b>.</p>" : ""}`, true],
      ["O que decide a forma", `<p>${motivo}</p>${tabela(["Campos e velocidade", "Caminho"], [["<i>E</i> = 0, <i>v</i> paralela a <i>B</i>", "reta"], ["<i>E</i> = 0, <i>v</i> perpendicular a <i>B</i>", "círculo"], ["<i>E</i> = 0, <i>v</i> inclinada", "hélice"], ["<i>B</i> = 0, <i>v</i> não paralela a <i>E</i>", "parábola"], ["<i>E</i> perpendicular a <i>B</i>", "cicloide; reta se <i>v</i> = <i>E</i>/<i>B</i>, na direção da deriva"]])}`, true]
    ];
    if (Bm && forma !== "parada" && forma !== "reta") {
      const comDeriva = L.modulo(deriva()) > 0;
      const u = raio() * Math.abs(q) * Bm / m;
      lista.push(["Raio e período", `${linha(`<i>r</i> = ${fracao(`<i>m</i> ${comDeriva ? "<i>u</i>" : "<i>v</i><sub>⊥</sub>"}`, "|<i>q</i>| <i>B</i>")} = ${fracao(`${n4(m)} · ${n4(comDeriva ? u : perpendicular())}`, `${n4(Math.abs(q))} · ${n4(Bm)}`)} = <b>${metros(raio())}</b>`)}${comDeriva ? "<p><i>u</i> é a velocidade perpendicular a <i>B</i>, já sem a deriva.</p>" : ""}${linha(`<i>T</i> = ${fracao("2π<i>m</i>", "|<i>q</i>| <i>B</i>")} = <b>${formatar(periodo, "s", 4)}</b>`)}${linha(`<i>f</i> = 1/<i>T</i> = <b>${formatar(1 / periodo, "Hz", 4)}</b>`)}<p>O período não depende da velocidade: quem anda mais rápido faz um círculo maior no mesmo tempo.</p>`, true]);
      if (comDeriva) lista.push(["A deriva", `${linha(`<b class="vetor">v</b><sub>d</sub> = ${fracao("<b class=\"vetor\">E</b> × <b class=\"vetor\">B</b>", "<i>B</i>²")} = ${vetor(deriva(), "m/s")}`)}${linha(`por volta: <i>v</i><sub>d</sub> · <i>T</i> = <b>${metros(L.modulo(deriva()) * periodo)}</b>`)}`]);
      const vb = Math.abs(L.escalar(v, L.unitario(B)));
      if (vb > 1e-9 * vm) lista.push(["O passo", `${linha(`passo = <i>v</i><sub>∥</sub> · <i>T</i> = ${n4(vb)} · ${n4(periodo)} = <b>${metros(vb * periodo)}</b>`)}${Math.abs(L.escalar(E, L.unitario(B))) > 1e-9 * Em && Em ? "<p>Este é o primeiro passo sem contar o campo elétrico, que acelera a partícula ao longo de <i>B</i>.</p>" : ""}`]);
    }
    if (Em && !Bm) {
      const a = Math.abs(q) * Em / m;
      lista.push(["A aceleração", `${linha(`<i>a</i> = ${fracao("|<i>q</i>| <i>E</i>", "<i>m</i>")} = <b>${n4(a)} m/s²</b>`)}${linha("<b class=\"vetor\">r</b> = <b class=\"vetor\">v</b><sub>0</sub><i>t</i> + ½<b class=\"vetor\">a</b><i>t</i>²")}`, true]);
    }
    const fim = caminho.em(caminho.total);
    const maiorRapidez = Math.max(...Array.from({ length: 21 }, (_, n) => L.modulo(caminho.em(caminho.total * n / 20).v)));
    const ganho = m * (L.modulo(fim.v) ** 2 - vm * vm) / 2;
    // O que sobra da conta quando a partícula volta ao repouso não é velocidade.
    const noFim = L.modulo(fim.v) < 1e-9 * maiorRapidez ? 0 : L.modulo(fim.v);
    lista.push(["Energia", `<p>A força magnética é sempre perpendicular à velocidade: não faz trabalho e não muda a rapidez.${Em ? " Só o campo elétrico muda a energia." : ""}</p>${tabela(["", "<i>v</i>", "<i>mv</i>²/2"], [["no lançamento", vel(vm), Comum.eV(m * vm * vm / 2)], [`depois de ${formatar(caminho.total, "s", 4)}`, vel(noFim), Comum.eV(Math.abs(ganho) < 1e-9 * m * vm * vm ? m * vm * vm / 2 : m * noFim ** 2 / 2)]])}`]);
    lista.push(...cartaoRapido(L.relatividade(grandes.v)));
    return cartoes(lista);
  }
  return { montar };
})();
