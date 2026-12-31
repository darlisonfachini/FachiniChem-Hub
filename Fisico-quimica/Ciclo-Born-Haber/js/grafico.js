const Grafico = (() => {
  function desenhar(svg,r,numero) {
    svg.replaceChildren();
    function adicionar(tipo,atributos,texto = "") {
      const item = document.createElementNS("http://www.w3.org/2000/svg",tipo);
      for (const [nome,valor] of Object.entries(atributos)) item.setAttribute(nome,valor);
      item.textContent = texto;
      svg.append(item);
    }
    const valores = r.niveis;
    const minimo = Math.min(...valores);
    const maximo = Math.max(...valores);
    const intervalo = (maximo - minimo || 2) / 5;
    const ordem = 10 ** Math.floor(Math.log10(intervalo));
    const passo = ordem * [1,2,2.5,5,10].find(n => n * ordem >= intervalo);
    const base = Math.min(0,Math.floor(minimo / passo));
    const topo = Math.max(base + 1,Math.ceil(maximo / passo));
    const y = valor => 269 - 222 * (valor / passo - base) / (topo - base);
    const largura = 305 / (valores.length - 1);
    const x = i => 123 + largura*i;
    function linha(x1,y1,x2,y2,cor,espessura = 1,traco = "") {
      adicionar("line",{x1,y1,x2,y2,stroke:"var(--"+cor+")","stroke-width":espessura,"stroke-dasharray":traco});
    }
    function seta(x,inicio,fim,cor,direta = false) {
      linha(x,inicio,x,fim,cor,2.5,direta ? "5 4" : "");
      const tamanho = Math.min(8,Math.abs(fim-inicio)*0.55);
      const altura = fim - Math.sign(fim-inicio)*tamanho;
      linha(x-tamanho*0.65,altura,x,fim,cor,2);
      linha(x+tamanho*0.65,altura,x,fim,cor,2);
    }
    adicionar("text",{x:6,y:21},"ΔH° (kJ/mol de sal)");
    for (let i=base;i<=topo;i++) {
      const altura = y(i*passo);
      linha(85,altura,451,altura,i ? "borda" : "borda-campo");
      adicionar("text",{x:77,y:altura+5,"text-anchor":"end"},numero(i*passo,3));
    }
    linha(85,47,85,269,"texto-suave");
    seta(104,y(0),y(r.d.sal),"texto-suave",true);
    linha(104,y(0),x(0),y(0),"texto");
    linha(104,y(r.d.sal),450,y(r.d.sal),"texto-suave",1,"5 4");
    valores.slice(1).forEach((valor,i) => {
      const centro = x(i)+largura/2;
      const cor = i === valores.length-2 ? "destaque" : "texto";
      linha(x(i),y(valores[i]),centro,y(valores[i]),"texto",2.5);
      seta(centro,y(valores[i]),y(valor),cor);
      linha(centro,y(valor),x(i+1),y(valor),cor,2.5);
      adicionar("text",{x:centro,y:299,"text-anchor":"middle",fill:"var(--"+cor+")"},String(i+1));
    });
  }
  return { desenhar };
})();
