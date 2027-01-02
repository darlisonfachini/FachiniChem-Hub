// Os cartões do espectrômetro.
const ContaMassas = (() => {
  const { linha, fracao, tabela, raiz, vel, metros, cartoes } = Comum;
  const { formatar } = Unidades;
  const n4 = valor => Numeros.formatar(valor, 4);
  const u6 = m => Unidades.paraCampo(m / Lorentz.DALTON, 7);

  function montar({ ion, ions, vizinhos, tensao, B, fenda, carga }) {
    const q = Math.abs(ion.q);
    const z = Math.abs(carga);
    return cartoes([
      ["A massa do íon", `<p>É a do átomo ${carga > 0 ? "menos a dos elétrons retirados" : "mais a dos elétrons ganhos"}.</p>${linha(`<i>m</i>(${ion.simbolo}) = <b>${u6(ion.m)} u</b> = ${n4(ion.m)} kg`)}`],
      ["A tensão acelera", `${linha("<i>qV</i> = ½<i>mv</i>²")}${linha(`<i>v</i> = ${raiz(fracao("2<i>qV</i>", "<i>m</i>"))} = ${raiz(fracao(`2 · ${n4(q)} · ${n4(tensao)}`, n4(ion.m)))} = <b>${vel(ion.v)}</b>`)}`, true],
      ["O campo curva", `${linha(`<i>r</i> = ${fracao("<i>mv</i>", "<i>qB</i>")} = ${fracao(`${n4(ion.m)} · ${n4(ion.v)}`, `${n4(q)} · ${n4(B)}`)} = <b>${metros(ion.raio)}</b>`)}<p>O íon dá meia volta e chega à placa a 2<i>r</i> da fenda: ${metros(2 * ion.raio)}.</p>`, true],
      ["Juntando as duas", `${linha(`${fracao("<i>m</i>", "<i>q</i>")} = ${fracao("<i>B</i>² <i>r</i>²", "2<i>V</i>")} = <b>${n4(ion.m / q)} kg/C</b>`)}<p>Em unidades de massa por carga elementar, isso é <i>m/z</i> = ${Unidades.paraCampo(ion.m / Lorentz.DALTON / z, 6)}. O lugar na placa diz a massa.</p>`, true],
      ["Os picos na placa", `${tabela(["Íon", "Massa (u)", "Abundância", "<i>r</i>", "Lugar, 2<i>r</i>"], ions.map(cada => [cada === ion ? `<b>${cada.simbolo}</b>` : cada.simbolo, u6(cada.m), `${Unidades.paraCampo(cada.abundancia, 6)}%`, metros(cada.raio), metros(Math.abs(cada.chegada))]))}`, true],
      ["A placa separa?", `<p>Cada pico tem a largura da fenda, ${formatar(fenda, "m", 3)}. Dois vizinhos se separam quando a distância entre eles, 2(<i>r</i><sub>2</sub> − <i>r</i><sub>1</sub>), é maior.</p>${tabela(["Vizinhos", "Distância", "Separa?"], vizinhos.map(({ leve, pesado, d }) => [`${leve.simbolo} e ${pesado.simbolo}`, formatar(d, "m", 3), d > fenda ? "sim" : "não"]))}`, true]
    ]);
  }
  return { montar };
})();
