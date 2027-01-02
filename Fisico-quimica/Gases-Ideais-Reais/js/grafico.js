const Grafico = (() => {
  function escala(min,max,divisoes) {
    const bruto = (max-min)/divisoes;
    const ordem = 10**Math.floor(Math.log10(bruto));
    const passo = [1,2,2.5,5,10].find(n => n*ordem>=bruto)*ordem;
    const inicio = Math.floor(min/passo);
    const fim = Math.ceil(max/passo);
    const marcas = Array.from({length:fim-inicio+1},(_,i)=>(inicio+i)*passo);
    return {marcas, posicao:v=>(v/passo-inicio)/(fim-inicio)};
  }
  function desenhar(r,z,numero) {
    const svg = document.getElementById("grafico");
    svg.replaceChildren();
    const largura = Math.max(325,svg.clientWidth);
    const altura = largura < 550 ? 286 : 345;
    svg.setAttribute("viewBox","0 0 "+largura+" "+altura);
    function criar(tipo, atributos, texto="") {
      const no = document.createElementNS("http://www.w3.org/2000/svg",tipo);
      for (const [chave,valor] of Object.entries(atributos)) no.setAttribute(chave,valor);
      no.textContent = texto;
      svg.append(no);
    }
    const texto = (x,y,valor,ancora="middle") => criar("text",{x,y,"text-anchor":ancora},valor);
    const linha = (x1,y1,x2,y2,cor="borda",traco="") =>
      criar("line",{x1,y1,x2,y2,stroke:"var(--"+cor+")","stroke-dasharray":traco});
    const minimo = Math.min(r.vm,Math.max(r.vm*0.32, r.b+0.3*(r.vm-r.b),r.b*(1+Number.EPSILON)));
    const maximo = r.vm*2.5;
    const extremos = Calculo.limites(r).filter(v=>v>minimo && v<maximo);
    const volumes = Array.from({length:501},(_,i)=>minimo+(maximo-minimo)*i/500);
    volumes.push(...extremos,r.vm);
    const pontos = [...new Set(volumes)].sort((a,b)=>a-b).map(v=>Calculo.ponto(r,v));
    const ideal = p=>z ? 1 : p.ideal;
    const real = p=>z ? p.z : p.real;
    const valores = pontos.flatMap(p=>[ideal(p),real(p)]);
    const baixo = Math.min(...valores);
    const alto = Math.max(...valores);
    const margem = Math.max((alto-baixo)*0.06, Math.abs(alto)*0.001);
    const ex = escala(minimo,maximo,largura<550 ? 3 : 7);
    const ey = escala(baixo-margem,alto+margem,5);
    const x = v=>85+ex.posicao(v)*(largura-123);
    const y = p=>altura-51-ey.posicao(p)*(altura-89);
    texto(6,18,z ? "Z (sem unidade)" : "Pressão (bar)","start");
    texto((largura+47)/2,altura-4,"Volume molar (L/mol)");
    for (const valor of ex.marcas) {
      linha(x(valor),38,x(valor),altura-51);
      texto(x(valor),altura-30,numero(valor,4));
    }
    for (const valor of ey.marcas) {
      linha(85,y(valor),largura-38,y(valor),valor===0 ? "borda-campo" : "borda");
      texto(77,y(valor)+5,numero(valor,5),"end");
    }
    linha(85,38,85,altura-51,"texto-suave");
    linha(85,altura-51,largura-38,altura-51,"texto-suave");
    linha(x(r.vm),38,x(r.vm),altura-51,"texto-suave","3 5");
    function curva(lista,funcao,cor,traco) {
      const pontos = lista.map(p=>x(p.vm)+","+y(funcao(p))).join(" ");
      criar("polyline",{points:pontos,fill:"none",stroke:"var(--"+cor+")","stroke-width":2.5,"stroke-dasharray":traco});
    }
    curva(pontos,ideal,"texto","8 5");
    const cortes = [minimo,...extremos,maximo];
    let instavel = false;
    for (let i=1;i<cortes.length;i++) {
      const a = cortes[i-1];
      const b = cortes[i];
      const trecho = pontos.filter(p=>p.vm>=a && p.vm<=b);
      const sobe = Calculo.ponto(r,(a+b)/2).estado==="instavel";
      instavel ||= sobe;
      curva(trecho,real,sobe ? "erro" : "destaque",sobe ? "3 3" : "");
    }
    document.getElementById("instavel").hidden = !instavel;
    for (const [valor,cor,raio] of [[ideal(r),"texto",7],[real(r),r.estado==="instavel"?"erro":"destaque",4]]) {
      criar("circle",{cx:x(r.vm),cy:y(valor),r:raio,fill:"var(--painel)",stroke:"var(--"+cor+")","stroke-width":2.5});
    }
    document.getElementById("descricao").textContent = (instavel ? "Trechos pontilhados têm dP/dVₘ > 0 e são mecanicamente instáveis. " : "") +
      (baixo<=0 ? "Valores não positivos são apenas extrapolações matemáticas. " : "") +
      (r.t<r.tc ? "Abaixo de Tc, a isoterma teórica não substitui o equilíbrio líquido-vapor." : "A linha vertical indica o volume molar da amostra.");
  }
  return {desenhar};
})();
