const Grafico = (() => {
  const ns = "http://www.w3.org/2000/svg";
  function criar(pai, tipo, atributos, texto = "") {
    const no = document.createElementNS(ns,tipo);
    for (const [nome, valor] of Object.entries(atributos)) no.setAttribute(nome, valor);
    no.textContent = texto;
    pai.append(no);
  }
  function escala(a,b) {
    let menor = Math.min(a,b);
    let maior = Math.max(a,b);
    if (menor === maior) {
      const margem = Math.max(1, Math.abs(a) * 0.05);
      menor -= margem;
      maior += margem;
    }
    const bruto = (maior - menor) / 4;
    const ordem = 10 ** Math.floor(Math.log10(bruto));
    const passo = [1,2,2.5,5,10].find(n => n * ordem >= bruto) * ordem;
    const inicio = Math.floor(menor / passo);
    const fim = Math.ceil(maior / passo);
    const marcas = Array.from({length:fim-inicio+1}, (_,i) => (inicio+i)*passo);
    return { marcas, posicao: valor => (valor / passo - inicio) / (fim - inicio) };
  }
  function desenhar(svg, dados, resultado, numero) {
    svg.replaceChildren();
    const horizontal = escala(0,dados.q);
    const vertical = escala(dados.inicial,resultado.final);
    const x = q => 88 + horizontal.posicao(q)*316;
    const y = t => 216 - vertical.posicao(t)*176;
    const texto = (x,y,valor,ancora) => criar(svg,"text",{x,y,"text-anchor":ancora},valor);
    const grade = (x1,y1,x2,y2) => criar(svg,"line",{x1,y1,x2,y2,stroke:"var(--borda)"});
    texto(12,20,"Temperatura (°C)","start");
    texto(247,273,"Calor acumulado Q (J)","middle");
    for (const valor of horizontal.marcas) {
      grade(x(valor),40,x(valor),216);
      texto(x(valor),239,numero(valor,4),"middle");
    }
    for (const valor of vertical.marcas) {
      grade(88,y(valor),404,y(valor));
      texto(79,y(valor)+5,numero(valor,5),"end");
    }
    criar(svg,"path",{d:"M88 40V216H404",stroke:"var(--texto-suave)",fill:"none"});
    let acumulado = 0;
    let anterior = dados.inicial;
    for (const etapa of resultado.etapas) {
      const proximo = acumulado + etapa.q;
      criar(svg,"line",{
        x1:x(acumulado),y1:y(anterior),x2:x(proximo),y2:y(etapa.temperatura),
        stroke:etapa.latente ? "var(--destaque)" : "var(--texto)",
        "stroke-width":4,"stroke-dasharray":etapa.latente ? "9 4" : "none"
      });
      acumulado = proximo;
      anterior = etapa.temperatura;
    }
    criar(svg,"circle",{cx:x(0),cy:y(dados.inicial),r:6,fill:"var(--painel)",stroke:"var(--texto)","stroke-width":2});
    criar(svg,"circle",{cx:x(dados.q),cy:y(resultado.final),r:6,fill:"var(--destaque)"});
  }
  return { desenhar };
})();
