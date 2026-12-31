const Calculo = (() => {
  function erro(campo, mensagem) {
    throw Object.assign(new Error(mensagem), { campo });
  }
  function numero(texto, campo) {
    const valor = Numeros.ler(texto);
    const lido = Numeros.partes(texto);
    if (valor === null || (valor === 0 && lido && /[1-9]/.test(lido.numero))) erro(campo, "Digite um número finito, sem unidade.");
    return valor;
  }

  function formula(m,x,p,q) {
    if (!Object.hasOwn(ELEMENTOS,m)) erro("m","Confira o símbolo do cátion, inclusive maiúsculas.");
    if (!Object.hasOwn(ELEMENTOS,x) || m === x) erro("x","Use outro elemento válido para o ânion.");
    if (![p,q].every(n => [1,2,3].includes(n))) erro("p","Use cargas de módulo 1 a 3.");
    const a = p === q ? 1 : q;
    const b = p === q ? 1 : p;
    return {a,b,nome:m+(a===1 ? "" : a)+x+(b===1 ? "" : b)};
  }
  const sais = [...Dados.sais, ...MaisDados.sais];
  const metais = MaisDados.metais; // inclui os nove de dados.js, com os mesmos valores e todas as cargas
  const ametais = { ...MaisDados.ametais, ...Dados.ametais };
  // A NBS publica estas entalpias com até três casas. Subtrair em J evita resíduos.
  const mil = valor => Math.round(valor * 1000);
  const diferenca = (fim,inicio) => (mil(fim) - mil(inicio)) / 1000;
  // O que a NBS informa sobre um par de íons. O que ela não traz fica undefined, para a pessoa preencher.
  function conhecidos(m,x,p,q) {
    const metal = metais[m] || [];
    const ametal = ametais[x] || [];
    const sal = sais.find(item => item.m === m && item.x === x && item.p === p && item.q === q);
    const dados = { ...sal, m, x, p, q, am:metal[0]?.[1], ax:(ametal[0] || metais[x]?.[0])?.[1] };
    for (let i=1;i<=p;i++) dados["i"+i] = metal[i] && diferenca(metal[i][1],metal[i-1][1]);
    for (let i=1;i<=q;i++) dados["e"+i] = ametal[i] && diferenca(ametal[i][1],ametal[i-1][1]);
    if (sal && metal[p] && ametal[q]) {
      const {a,b} = formula(m,x,p,q);
      dados.rede = (mil(sal.sal) - a*mil(metal[p][1]) - b*mil(ametal[q][1])) / 1000;
    }
    return dados;
  }
  function exemplo(nome) {
    const sal = sais.find(item => item.nome === nome);
    if (!sal) erro("sal","Escolha um exemplo disponível.");
    return conhecidos(sal.m,sal.x,sal.p,sal.q);
  }
  // Lê íons escritos como Mg, Mg2+, Mg²⁺ e Mg^{2+}. Devolve { simbolo, carga }, com carga 0 se ela não veio.
  function ion(texto) {
    const limpo = Numeros.limpar(texto).replace(/\\ce\s*/g,"").replace(/⁺/g,"+").replace(/⁻/g,"-")
      .replace(/[¹²³]/g,n => "¹²³".indexOf(n)+1).replace(/[{}^\s]/g,"").replace(/\(g\)$/,"");
    const achado = limpo.match(/^([A-Z][a-z]?)(?:([1-3]?)([+-])([1-3]?))?$/);
    return achado && { simbolo:achado[1], carga:achado[3] ? Number(achado[2] || achado[4] || 1) : 0, sinal:achado[3] || "" };
  }
  function estrutura(d) {
    const {a,b,nome} = formula(d.m,d.x,d.p,d.q);
    const fatores = {am:a,ax:b};
    for (let i=1;i<=d.p;i++) fatores["i"+i] = a;
    for (let i=1;i<=d.q;i++) fatores["e"+i] = b;
    fatores.rede = 1;
    fatores.sal = -1;
    return {a,b,nome,fatores};
  }
  function resolver(dados,chave) {
    const {a,b,nome,fatores} = estrutura(dados);
    if (!Object.hasOwn(fatores,chave)) erro("incognita","Selecione uma etapa do ciclo.");
    let soma = 0;
    for (const [id,fator] of Object.entries(fatores)) {
      if (id === chave) continue;
      const valor = dados[id];
      if (!Number.isFinite(valor) || Math.abs(valor)>1e9) erro(id,"Use um número entre −10⁹ e 10⁹ kJ/mol.");
      soma += fator * valor;
    }
    const valor = -soma / fatores[chave];
    const d = {...dados,[chave]:valor};
    const niveis = [0];
    const avisos = [];
    for (const [id,fator] of Object.entries(fatores)) {
      if (id === "sal") continue;
      niveis.push(niveis.at(-1) + fator*d[id]);
      if (id.startsWith("i") && d[id] <= 0) avisos.push("Confira a ionização " + id[1] + ". Espera-se um valor positivo.");
      if (id.startsWith("a") && d[id] < 0) avisos.push("Confira a atomização de " + d[id[1]] + ". Espera-se um valor não negativo.");
    }
    if (d.rede >= 0) avisos.push("Confira a formação da rede. Em geral, o sinal é negativo.");
    if (d.e1 > 0) avisos.push("A primeira captura está endotérmica. Confira se o dado é a entalpia com sinal.");
    const eletrons = a*d.p;
    return {a,b,nome,fatores,valor,d,niveis,avisos,eletrons,dissociacao:-d.rede};
  }
  return {numero,formula,sais,conhecidos,exemplo,ion,estrutura,resolver};
})();
