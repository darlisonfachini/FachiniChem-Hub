// As fichas do modo 2: camada, carga no centro, duas placas e superfície gaussiana.
const FichasSimetria = (() => {
  const { criar: elemento, botao, deNumero } = Ficha;

  function criar({ TIPOS, corpo, redondo, placas, trocar, mudarCamada, limitesDe, apagar, carga, metros, resposta, dentro, campoEscrito, potencial }) {
    const COMPRIMENTOS = [["mm", 1e-3], ["cm", 0.01], ["m", 1]];
    const deCarga = u => [[`pC${u}`, 1e-12], [`nC${u}`, 1e-9], [`µC${u}`, 1e-6], [`mC${u}`, 1e-3]];
    // "2 nC/m³": a leitura tira a unidade inteira e deixa o prefixo.
    const campoDeCarga = (rotulo, u, valor, maior, aoMudar) => deNumero({ rotulo, base: `C${u}`, unidades: deCarga(u), menor: -maior, maior, faixa: `de −${Unidades.formatar(maior, `C${u}`, 1)} a ${Unidades.formatar(maior, `C${u}`, 1)}`, valor, aoMudar: novo => aoMudar(Number(novo.toPrecision(10))) });
    function ficha(id, quadro) {
      if (id === "g") return fichaDaGaussiana(quadro);
      if (id === "pontual") return fichaPontual(quadro);
      if (id === "placas") return fichaDasPlacas(quadro);
      return fichaDaCamada(Number(id[1]), quadro);
    }
    function fichaDaGaussiana(quadro) {
      const campo = deNumero({ rotulo: redondo() ? "Raio r" : "Posição x", base: "m", unidades: COMPRIMENTOS, menor: placas() ? -1 : 1e-5, maior: 2.5, faixa: placas() ? "de −1 m a 2,5 m" : "de 0,01 mm a 2,5 m", valor: corpo().gaussiana, aoMudar: r => trocar({ gaussiana: Number(r.toPrecision(10)) }) });
      const diz = elemento("p", "leitura-gauss");
      quadro.append(campo.caixa, diz);
      return {
        titulo: () => "Superfície gaussiana",
        serve: () => true,
        atualizar() {
          campo.atualizar(corpo().gaussiana);
          const r = corpo().gaussiana;
          diz.innerHTML = [`Carga de dentro: <b>${carga(dentro(r))}</b>`, `E: <b>${campoEscrito(r)}</b>`, `V: <b>${potencial(r)}</b>`].join("<br>");
        }
      };
    }
    function fichaPontual(quadro) {
      const campo = campoDeCarga("Carga", "", corpo().pontual, 1e-6, pontual => { if (pontual) trocar({ pontual }); });
      const linha = elemento("div", "linha");
      linha.append(botao("Apagar", () => apagar("pontual")));
      quadro.append(campo.caixa, linha);
      return { titulo: () => "Carga no centro", atualizar: () => campo.atualizar(corpo().pontual) };
    }
    function fichaDasPlacas(quadro) {
      const campos = [
        campoDeCarga("Placa da esquerda, σ₁", "/m²", corpo().sigma1, 1e-3, sigma1 => trocar({ sigma1 })),
        campoDeCarga("Placa da direita, σ₂", "/m²", corpo().sigma2, 1e-3, sigma2 => trocar({ sigma2 })),
        deNumero({ rotulo: "Distância", base: "m", unidades: COMPRIMENTOS, menor: 1e-3, maior: 1, faixa: "de 1 mm a 1 m", valor: corpo().distancia, aoMudar: distancia => trocar({ distancia: Number(distancia.toPrecision(10)), referencia: null, gaussiana: corpo().gaussiana * distancia / corpo().distancia }) })
      ];
      quadro.append(...campos.map(campo => campo.caixa));
      return { titulo: () => "Duas placas", atualizar: () => campos.forEach((campo, n) => campo.atualizar([corpo().sigma1, corpo().sigma2, corpo().distancia][n])) };
    }
    function fichaDaCamada(n, quadro) {
      const { tipo, r } = corpo().camadas[n];
      const { geometria } = corpo();
      const [menor, maior] = limitesDe(n);
      const campos = [];
      const por = (campo, ler) => { quadro.append(campo.caixa); campos.push([campo, ler]); };
      por(deNumero({ rotulo: redondo() ? (tipo === "casca" ? "Raio" : "Raio externo") : tipo === "casca" ? "Distância ao meio" : "Vai até x =", base: "m", unidades: COMPRIMENTOS, menor, maior, faixa: `de ${metros(menor)} a ${metros(maior)}`, valor: r, aoMudar: novo => mudarCamada(n, { r: Number(novo.toPrecision(10)) }) }), cada => cada.r);
      let lista = null;
      if (tipo === "volume") {
        por(campoDeCarga(redondo() ? "ρ₀, densidade na borda" : "ρ, densidade", "/m³", corpo().camadas[n].rho, 1, rho => mudarCamada(n, { rho })), cada => cada.rho);
        if (redondo()) {
          const rotulo = elemento("label", "", "Como varia com r");
          lista = elemento("select");
          for (const [valor, texto] of [[-1, "ρ₀·(R/r)"], [0, "constante"], [1, "ρ₀·(r/R)"], [2, "ρ₀·(r/R)²"], [3, "ρ₀·(r/R)³"], [4, "ρ₀·(r/R)⁴"]]) lista.add(new Option(texto, valor));
          lista.addEventListener("change", () => mudarCamada(n, { n: Number(lista.value) }));
          rotulo.append(lista);
          quadro.append(rotulo);
        }
      } else if (tipo === "casca") por(campoDeCarga("σ, densidade", "/m²", corpo().camadas[n].sigma, 1e-3, sigma => mudarCamada(n, { sigma })), cada => cada.sigma);
      else if (tipo === "condutor") por(campoDeCarga(geometria === "plano" ? "Carga total por área" : geometria === "cilindro" ? "Carga total por metro" : "Carga total", { esfera: "", cilindro: "/m", plano: "/m²" }[geometria], corpo().camadas[n].carga, 1e-3, valor => mudarCamada(n, { carga: valor })), cada => cada.carga);
      const diz = elemento("p");
      const linha = elemento("div", "linha");
      linha.append(botao("Apagar", () => apagar(`k${n}`)));
      quadro.append(diz, linha);
      return {
        titulo: () => TIPOS[tipo].nome,
        serve: () => corpo().camadas[n]?.tipo === tipo && corpo().geometria === geometria,
        atualizar() {
          const cada = corpo().camadas[n];
          for (const [campo, ler] of campos) campo.atualizar(ler(cada));
          if (lista) lista.value = cada.n;
          diz.innerHTML = dizDaCamada(n);
        }
      };
    }
    function dizDaCamada(n) {
      const { tipo } = corpo().camadas[n];
      if (tipo === "vazio") return "Sem carga: só passa o campo da carga de dentro.";
      if (tipo === "condutor") return resposta().faces.filter(face => face.camada === n).map(face => `Face ${face.qual}: <b>${carga(face.carga)}</b>`).join("<br>");
      if (tipo === "casca") return `Carga da casca: <b>${carga(resposta().faces.find(face => face.camada === n).carga)}</b>`;
      const t = resposta().trechos.find(trecho => trecho.camada === n);
      return `Carga da camada: <b>${carga(t.carga(t.ate) - t.carga(t.de))}</b>`;
    }

    return ficha;
  }
  return { criar };
})();
