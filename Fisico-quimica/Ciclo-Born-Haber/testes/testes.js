const Testes = (() => {
  const lista = document.querySelector("ol");
  let falhas = 0;
  function testar(nome, conferir) {
    const linha = document.createElement("li");
    try {
      conferir();
      linha.textContent = "Passou · " + nome;
    } catch (erro) {
      falhas++;
      linha.className = "falha";
      linha.textContent = nome + " · " + erro.message;
    }
    lista.append(linha);
  }
  function igual(valor, esperado) {
    if (String(valor) !== esperado) throw Error("Esperado " + esperado + ", obtido " + valor);
  }
  function recusar(nome, executar, motivo) {
    testar(nome, () => {
      try {
        executar();
      } catch (erro) {
        if (motivo.test(erro.message)) return;
        throw erro;
      }
      throw Error("Entrada aceita");
    });
  }
  function perto(valor, esperado) {
    if (!(Math.abs(valor - esperado) < 1e-8)) throw Error("Esperado " + esperado + ", obtido " + valor);
  }
  // NBS, linhas e contas independentes.
  const exemplo = nome => Calculo.exemplo(nome);
  const resolver = (nome, chave = "rede") => Calculo.resolver(exemplo(nome), chave);
  for (const [campo, esperado] of Object.entries({am:107.320, ax:121.679, i1:502.038, e1:-354.809, rede:-787.381, sal:-411.153})) {
    testar("NaCl · " + campo, () => perto(resolver("NaCl",campo).valor,esperado));
  }
  testar("Dissociação", () => perto(resolver("NaCl").dissociacao,787.381));
  testar("CaF2 por íons gasosos", () => perto(resolver("CaF2").valor,-1219.6-1925.9+2*255.39));
  testar("AlF3 por íons gasosos", () => perto(resolver("AlF3").valor,-1504.1-5483.17+3*255.39));
  testar("Quarenta sais", () => igual(Dados.sais.length,"40"));
  testar("Cargas iguais reduzem", () => igual(Calculo.formula("Mg","O",2,2).nome,"MgO"));
  testar("Cargas 3 e 2", () => igual(Calculo.formula("Al","O",3,2).nome,"Al2O3"));
  for (const texto of ["","1 kJ","1.2.3","1e900"]) recusar("Número " + texto, () => Calculo.numero(texto), /número/);
  testar("Vírgula", () => perto(Calculo.numero("−2,5 × 10^3"),-2500));
  testar("Expoente", () => perto(Calculo.numero("1e-3"),0.001));
  for (const sal of Dados.sais) {
    testar("Fechamento e incógnitas · " + sal.nome, () => {
      const d = exemplo(sal.nome);
      const r = resolver(sal.nome);
      igual(r.nome,sal.nome);
      perto(r.niveis.at(-1),d.sal);
      perto(r.niveis.at(-2),Dados.metais[d.m].at(-1)[1]+d.p*Dados.ametais[d.x][1][1]);
      for (const id of Object.keys(r.fatores)) perto(Calculo.resolver({...d,[id]:undefined},id).valor,d[id]);
    });
  }
  // Valores fictícios para exercitar ânions multivalentes.
  const proprio = {m:"Al",x:"O",p:3,q:2,am:10,ax:20,i1:100,i2:200,i3:300,e1:-80,e2:180,sal:-200};
  testar("Al₂O₃ · seis elétrons", () => {
    const r = Calculo.resolver(proprio,"rede");
    perto(r.valor,-1780);
    perto(r.eletrons,6);
    perto(Calculo.resolver(r.d,"e2").valor,180);
  });
  testar("Terceira captura", () => perto(Calculo.resolver({...proprio,m:"Na",x:"N",p:1,q:3,e3:200},"rede").valor,-850));
  testar("Sinal inesperado", () => igual(Calculo.resolver({...proprio,i1:-1},"rede").avisos.length,"1"));
  testar("Etapa nula", () => perto(Calculo.resolver({...exemplo("NaCl"),rede:0},"sal").valor,376.228));
  for (const [m,x,p,q] of [["Na","Na",1,1],["Xx","Cl",1,1],["Na","Cl",0,1],["Na","Cl",1,4]]) {
    recusar("Íons inválidos " + [m,x,p,q], () => Calculo.formula(m,x,p,q), /elemento|símbolo|cargas/);
  }
  recusar("Valor absurdo", () => Calculo.resolver({...proprio,e2:1e12},"rede"),/número/);
  // ---- Revisão. Conferência do roteiro.
  for (const [nome,rede] of [["NaCl",-787.381],["MgCl2",-2523.564],["CaF2",-2634.720],["AgI",-886.570],["AlF3",-6221.100]]) {
    testar("Rede do roteiro · "+nome, () => perto(resolver(nome).valor,rede));
  }
  // KCl à mão: −436,747 − (89,24 + 1ª ionização) − (−233,13), com ΔfH° de K⁺(g) na linha seguinte da NBS.
  testar("KCl", () => perto(resolver("KCl").valor,-436.747-MaisDados.metais.K[1][1]+233.13));
  testar("Todos os sais completos fecham o ciclo, com rede negativa", () => {
    for (const sal of Calculo.sais.filter(item => item.q === 1)) {
      const d = exemplo(sal.nome);
      const r = Calculo.resolver(d,"rede");
      igual(r.nome,sal.nome);
      perto(r.valor,d.rede);
      if (!(r.valor < -500)) throw Error(sal.nome+" "+r.valor);
    }
  });
  testar("As duas listas de átomos e íons concordam", () => {
    for (const tipo of ["metais","ametais"]) for (const [e,pares] of Object.entries(Dados[tipo])) {
      pares.forEach((par,i) => igual(JSON.stringify(MaisDados[tipo][e][i]),JSON.stringify(par)));
    }
  });
  testar("Nenhum sal repetido", () => igual(new Set(Calculo.sais.map(s => s.nome)).size,String(Calculo.sais.length)));
  testar("Óxido pede só a 2ª captura", () => {
    const d = exemplo("MgO");
    igual([d.am,d.ax,d.i1,d.i2,d.e1,d.sal].every(Number.isFinite),"true");
    igual(d.e2,"undefined");
    igual(d.rede,"undefined");
    // Com um valor fictício o ciclo fecha.
    const r = Calculo.resolver({...d,e2:800},"rede");
    perto(r.valor,-601.7-2348.504-101.63-800);
  });
  testar("Elemento fora da NBS fica em branco", () => igual(Calculo.conhecidos("Fr","Cl",1,1).am,"undefined"));
  for (const texto of ["Mg2+","Mg^{2+}",String.raw`\ce{Mg^{2+}}`,"Mg²⁺","$Mg^{+2}$"]) testar("Íon "+texto, () => igual(JSON.stringify(Calculo.ion(texto)),'{"simbolo":"Mg","carga":2,"sinal":"+"}'));
  testar("LaTeX no número", () => perto(Calculo.numero(String.raw`-3{,}49 \times 10^{2}`),-349));
  document.querySelector("#resumo").textContent = lista.children.length + " testes, " + falhas + " falhas";
})();
