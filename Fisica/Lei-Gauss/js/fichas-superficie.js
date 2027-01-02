// As fichas do modo 1: a da carga e a da casca, com a lista de faces e os controles da massinha.
const FichasSuperficie = (() => {
  const S = Superficie;
  const { criar: elemento, botao, deNumero } = Ficha;
  const cm = valor => `${Unidades.paraCampo(valor * 100, 4)} cm`;

  function criar({ app, estado, daId, trocarCarga, LIMITE, nomes, resposta, apagar, mudouForma, face, escolherFace }) {
    const NC = [["pC", 1e-12], ["nC", 1e-9]];
    const CM = [["cm", 0.01]];
    function ficha(id, quadro) {
      return id === "casca" ? fichaDaCasca(quadro) : fichaDaCarga(id, quadro);
    }
    function fichaDaCarga(id, quadro) {
      const carga = daId(id);
      const valor = deNumero({ rotulo: "Carga", base: "C", unidades: NC, menor: -5e-9, maior: 5e-9, faixa: "de −5 a 5 nC", valor: carga.q, aoMudar: q => trocarCarga({ ...daId(id), q: Number(q.toPrecision(10)) }) });
      const lados = ["x", "y", "z"].map(eixo => deNumero({ rotulo: eixo, base: "m", unidades: CM, menor: -LIMITE, maior: LIMITE, faixa: "de −30 a 30 cm", valor: carga[eixo], aoMudar: novo => trocarCarga({ ...daId(id), [eixo]: Number(novo.toPrecision(10)) }) }));
      const trio = elemento("div", "trio");
      trio.append(...lados.map(lado => lado.caixa));
      const diz = elemento("p");
      const linha = elemento("div", "linha");
      linha.append(botao("Apagar", () => apagar(id)));
      quadro.append(valor.caixa, trio, diz, linha);
      return {
        titulo: () => `Carga ${1 + estado().cargas.findIndex(cada => cada.id === id)}`,
        atualizar() {
          const agora = daId(id);
          const cada = resposta().porCarga.find(outra => outra.id === id);
          valor.atualizar(agora.q);
          lados.forEach((lado, n) => lado.atualizar(agora["xyz"[n]]));
          diz.innerHTML = cada.sobre ? "Está <b>sobre a superfície</b>: aí o fluxo não é definido."
            : cada.canto ? `Está no <b>canto</b> do cubo. Fluxo só dela: <b>${ModoSuperficie.fluxoEscrito(agora.q / S.EPS0 / 8)} N·m²/C</b>`
              : `Está <b>${cada.dentro ? "dentro" : "fora"}</b>. Fluxo só dela: <b>${ModoSuperficie.fluxoEscrito(cada.dentro ? agora.q / S.EPS0 : 0)} N·m²/C</b>`;
        }
      };
    }
    function fichaDaCasca(quadro) {
      const { forma } = estado();
      const { tipo } = forma;
      const mudar = (extra, op) => {
        app.trocar("superficie", { ...estado(), forma: { ...estado().forma, ...extra } }, op);
        mudouForma();
      };
      const medida = (rotulo, chave, menor, maior) => deNumero({ rotulo, base: "m", unidades: CM, menor, maior, faixa: `de ${cm(menor)} a ${cm(maior)}`, valor: forma[chave], aoMudar: valor => mudar({ [chave]: Number(valor.toPrecision(10)) }) });
      const campos = [medida({ cubo: "Lado", massinha: "Tamanho" }[tipo] || "Raio", "tamanho", 0.03, tipo === "cubo" ? 0.3 : 0.18)];
      if (tipo === "cilindro") campos.push(medida("Altura", "altura", 0.04, 0.34));
      quadro.append(...campos.map(campo => campo.caixa));
      const reguas = [];
      if (tipo === "massinha") {
        for (const [chave, nome] of [["a", "Amassar"], ["b", "Esticar"], ["c", "Torcer"]]) {
          const rotulo = elemento("label", "", nome);
          const regua = elemento("input", "regua");
          Object.assign(regua, { type: "range", min: 0, max: 0.25, step: 0.01 });
          regua.addEventListener("input", () => mudar({ [chave]: Number(regua.value) }, { guardar: false }));
          regua.addEventListener("change", () => app.trocar("superficie", estado()));
          rotulo.append(regua);
          quadro.append(rotulo);
          reguas.push([chave, regua]);
        }
      }
      const diz = elemento("p");
      diz.setAttribute("role", "status");
      quadro.append(diz);
      let faces = null;
      if (tipo === "cubo" || tipo === "cilindro") {
        const rotulo = elemento("label", "", "Face");
        faces = elemento("select");
        faces.add(new Option("todas", ""));
        S.FACES[tipo].forEach((nome, n) => faces.add(new Option(nome, n)));
        faces.addEventListener("change", () => {
          escolherFace(faces.value === "" ? null : Number(faces.value));
        });
        rotulo.append(faces);
        diz.before(rotulo);
      }
      return {
        titulo: () => nomes[tipo],
        serve: () => estado().forma.tipo === tipo,
        atualizar() {
          const agora = estado().forma;
          campos[0].atualizar(agora.tamanho);
          campos[1]?.atualizar(agora.altura);
          for (const [chave, regua] of reguas) regua.value = agora[chave];
          if (faces) faces.value = face() ?? "";
          if (resposta().total === null) diz.textContent = "Sobre a superfície, o fluxo não é definido.";
          else if (face() === null) diz.innerHTML = tipo === "cubo" || tipo === "cilindro" ? "Clique em uma face, ou escolha na lista, para ver o fluxo só dela." : "Mude a forma à vontade: o fluxo só depende da carga de dentro.";
          else {
            const valor = resposta().porFace[face()];
            const nada = Math.abs(resposta().total) < 1e-8;
            diz.innerHTML = `Só nesta face: <b>${ModoSuperficie.fluxoEscrito(valor)} N·m²/C</b><br>${nada ? "O total é zero: não há fração." : `Fração do total: <b>${Numeros.formatar(valor / resposta().total, 4)}</b>`}`;
          }
        }
      };
    }
    return ficha;
  }
  return { criar };
})();
