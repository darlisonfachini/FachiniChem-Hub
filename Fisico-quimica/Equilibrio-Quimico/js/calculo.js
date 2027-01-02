const Calculo = (() => {
  const R = 8.314462618;
  const t0 = 298.15;
  const FAIXA = [200, 1000]; // K, a mesma de Termoquimica-Reacoes
  const reacoes = Object.values(Exemplos).flat();
  function erro(campo, mensagem) {
    throw Object.assign(new Error(mensagem), { campo });
  }
  function numero(texto, campo) {
    const valor = Numeros.ler(texto);
    // Um número pequeno demais para o JavaScript vira 0. Melhor recusar do que calcular com zero.
    const sumiu = valor === 0 && /[1-9]/.test(Numeros.partes(texto)?.numero || "");
    if (valor === null || sumiu) erro(campo, "Digite um número finito, sem unidade.");
    return valor;
  }

  function ler(texto) {
    const lados = Equacao.ler(texto);
    const nomes = new Set();
    for (const {nome} of lados.flat()) {
      if (!nome.endsWith("(g)")) erro("equacao","Use apenas espécies em fase gasosa (g).");
      if (nomes.has(nome)) erro("equacao","Espécie repetida. Simplifique a equação.");
      nomes.add(nome);
    }
    const faltam = Equacao.desequilibrio(lados);
    if (faltam.length) erro("equacao","Confira o balanceamento de "+faltam.join(", ")+".");
    return lados.flatMap((lado,i)=>lado.map(({nome,coeficiente})=>{
      const nu = Fracoes.real(coeficiente)*(i ? 1 : -1);
      if (Math.abs(nu)<1e-6 || Math.abs(nu)>1e6) erro("equacao","Use coeficientes entre 10⁻⁶ e 10⁶.");
      return {nome,nu};
    }));
  }
  // ΔfH° e ΔfG° de cada espécie na lista, ou null.
  function dadosDe(nome) {
    try {
      return Catalogo.buscar(Catalogo.achar(nome));
    } catch {
      return null;
    }
  }
  // ΔH°, ΔG° e K a 298,15 K pela lista. Diz quais espécies não têm o dado.
  function daLista(termos) {
    const fichas = termos.map(item=>dadosDe(item.nome));
    const falta = chave => termos.filter((item,i)=>!Number.isFinite(fichas[i]?.[chave])).map(item=>item.nome);
    const somar = chave => falta(chave).length ? null :
      Number(termos.reduce((soma,item,i)=>soma+item.nu*fichas[i][chave],0).toFixed(6));
    const [h,g] = [somar("h"),somar("g")];
    return {h,g,k0:g===null ? null : Math.exp(-1000*g/(R*t0)),semH:falta("h"),semG:falta("g"),fichas};
  }
  function exemplo(i) {
    const termos = ler(reacoes[i]);
    const {h,g,k0,fichas} = daLista(termos);
    return {termos,g,h,k0,fichas,n:termos.map(item=>Math.max(0,-item.nu)),v:24.7895703,t:t0};
  }

  function resolver(dados) {
    const {termos,n,v,t,k0,h} = dados;
    if (!(v>=1e-12 && v<=1e12)) erro("v","Use volume entre 10⁻¹² e 10¹² L.");
    if (!(t>=FAIXA[0] && t<=FAIXA[1])) erro("t","Use uma temperatura de 200 a 1000 K.");
    if (!(k0>0 && Number.isFinite(k0))) erro("k","K deve ser positivo e finito.");
    if (t!==t0 && !Number.isFinite(h)) erro("h","Informe ΔH° para usar uma temperatura diferente de 298,15 K.");
    const lnK = Math.log(k0)-(t===t0 ? 0 : 1000*h/R*(1/t-1/t0));
    const k = Math.exp(lnK);
    if (!(k>=1e-300 && k<=1e300)) erro("k","K fora da faixa de 10⁻³⁰⁰ a 10³⁰⁰.");
    let minimo = -Infinity;
    let maximo = Infinity;
    termos.forEach(({nu},i)=>{
      if (!(n[i]>=0 && n[i]<=1e12)) erro("n"+i,"Quantidade de 0 a 10¹² mol.");
      if (nu>0) minimo = Math.max(minimo,-n[i]/nu);
      else maximo = Math.min(maximo,-n[i]/nu);
    });
    if (!(minimo<maximo)) erro(null,"Não há avanço possível. Faltam espécies nos dois lados.");
    const fator = R*t/(100*v);
    // Usar logaritmos evita produtos enormes.
    const logQ = quantidades => termos.reduce((soma,{nu},i)=>soma+nu*(Math.log(quantidades[i])+Math.log(fator)),0);
    const faltaProduto = termos.some(({nu},i)=>nu>0 && n[i]===0);
    const faltaReagente = termos.some(({nu},i)=>nu<0 && n[i]===0);
    const inicial = faltaProduto ? -Infinity : faltaReagente ? Infinity : logQ(n);
    const sentido = Math.abs(inicial-lnK)<1e-9 ? 0 : Math.sign(lnK-inicial);
    const largura = maximo-minimo;

    // Conta a partir do limite de ξ mais próximo da resposta. Assim a espécie que quase se esgota
    // é somada a partir de zero, e não como diferença de dois números quase iguais.
    function aPartirDe(limite,direcao) {
      const base = termos.map(({nu},i)=>{
        const resto = n[i]+nu*limite;
        return Math.abs(resto)<=1e-13*Math.max(n[i],Math.abs(nu*limite)) ? 0 : resto;
      });
      return distancia => base.map((resto,i)=>resto+direcao*termos[i].nu*distancia);
    }
    let xi = 0;
    let final = [...n];
    let iteracoes = 0;
    if (sentido) {
      const noAlto = logQ(aPartirDe(minimo,1)(largura/2)) < lnK;
      const quantidades = noAlto ? aPartirDe(maximo,-1) : aPartirDe(minimo,1);
      // Bisseção no logaritmo da distância até o limite.
      let baixo = Math.log(largura)-690;
      let alto = Math.log(largura/2);
      for (;iteracoes<200;) {
        iteracoes++;
        const meio = baixo+(alto-baixo)/2;
        final = quantidades(Math.exp(meio));
        const passou = logQ(final)>lnK;
        if (meio===baixo || meio===alto) break;
        if (passou===noAlto) baixo = meio;
        else alto = meio;
      }
      const distancia = Math.exp(baixo+(alto-baixo)/2);
      xi = noAlto ? maximo-distancia : minimo+distancia;
    }
    const lnFinal = logQ(final);
    if (!(Math.abs(Math.exp(lnFinal-lnK)-1)<1e-8)) erro(null,"Precisão insuficiente para confirmar Q = K. Confira a escala dos dados.");
    const pressoes = final.map(valor=>valor*fator);
    const total = pressoes.reduce((a,b)=>a+b,0);
    return {...dados,xi,final,pressoes,total,k,qFinal:Math.exp(lnFinal),q:Math.exp(inicial),lnK,inicial,sentido,minimo,maximo,iteracoes};
  }
  function alterar(original,tipo,valor,i=0) {
    const dados = {...original,n:[...original.final]};
    if (tipo==="volume") dados.v = valor;
    else if (tipo==="temperatura") dados.t = valor;
    else {
      if (!(valor>0)) erro("valor","Use um valor positivo em mol.");
      if (tipo==="adicionar") dados.n[i] += valor;
      // A tela mostra seis algarismos. Quem copia esse número quer retirar tudo.
      else if (Math.abs(valor/dados.n[i]-1)<=1e-5) dados.n[i] = 0;
      else if (valor>dados.n[i]) erro("valor","A retirada excede a quantidade disponível.");
      else dados.n[i] -= valor;
    }
    return resolver(dados);
  }
  return {R,t0,reacoes,ler,numero,daLista,exemplo,resolver,alterar};
})();
