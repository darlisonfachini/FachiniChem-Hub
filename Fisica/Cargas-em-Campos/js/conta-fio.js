// Os cartões do fio e da espira.
const ContaFio = (() => {
  const { linha, tabela, cartoes, graus } = Comum;
  const { formatar } = Unidades;
  const n4 = valor => Numeros.formatar(valor, 4);
  const lado = metros => Unidades.comprimento(metros, 4);

  function montar(e) {
    if (e.tipo === "fio") return cartoes([
      ["De onde vem a força", `<p>Cada portador sente <i>qvB</i> sen <i>θ</i>. Em um pedaço de fio com <i>N</i> portadores, a soma <i>Nqv</i> é igual a <i>I L</i>.</p>${linha("<b class=\"vetor\">F</b> = <i>I</i> <b class=\"vetor\">L</b> × <b class=\"vetor\">B</b>")}`, true],
      ["A força", `${linha(`<i>F</i> = <i>I L B</i> sen <i>θ</i> = ${n4(e.I)} · ${n4(e.comprimento)} · ${n4(e.B)} · sen ${graus(e.angulo)} = <b>${formatar(e.forca, "N", 4)}</b>`)}`, true],
      ["O sentido", "<p>Com a mão direita: os dedos vão da corrente para <i>B</i>, e o polegar mostra a força. Ela é perpendicular ao fio e ao campo.</p>", true]
    ]);
    const [sobreLado, sobreOutro] = [e.voltas * e.I * e.b * e.B, e.voltas * e.I * e.a * e.B * Math.abs(Math.cos(e.giro * Math.PI / 180))];
    return cartoes([
      ["As forças nos quatro lados", `${tabela(["Lados", "Força em cada um", "Efeito"], [[`paralelos ao eixo, ${lado(e.b)}`, formatar(sobreLado, "N", 4), "fazem girar"], [`perpendiculares ao eixo, ${lado(e.a)}`, formatar(sobreOutro < 1e-9 * sobreLado ? 0 : sobreOutro, "N", 4), "só esticam"]])}<p>A soma das quatro forças é zero: a espira gira, mas não sai do lugar.</p>`, true],
      ["O momento magnético", `${linha(`<i>μ</i> = <i>N I A</i> = ${e.voltas} · ${n4(e.I)} · ${n4(e.a * e.b)} = <b>${formatar(e.momento, "A·m²", 4)}</b>`)}`, true],
      ["O torque", `${linha(`<i>τ</i> = <i>μ B</i> sen <i>θ</i> = ${n4(e.momento)} · ${n4(e.B)} · sen ${graus(e.giro)} = <b>${formatar(e.torque, "N·m", 4)}</b>`)}${e.comutador ? "<p>Com o comutador, a corrente inverte quando sen <i>θ</i> troca de sinal, e o torque fica sempre para o mesmo lado.</p>" : "<p>O torque leva <i>μ</i> na direção de <i>B</i>.</p>"}`, true],
      ["A energia", `${linha(`<i>U</i> = −<i>μ B</i> cos <i>θ</i> = <b>${formatar(e.energia, "J", 4)}</b>`)}<p>É mínima com <i>μ</i> no sentido de <i>B</i> e máxima no sentido contrário.${e.comutador ? " Com o comutador, <i>μ</i> inverte junto com a corrente, e por isso o gráfico dá um salto." : ""}</p>`, true],
      ["O giro da animação", "<p>O giro é ilustrativo: o tempo da tela não vem da massa nem do atrito de uma espira de verdade. A força, o torque e a energia de cada ângulo são exatos.</p>"]
    ]);
  }
  return { montar };
})();
