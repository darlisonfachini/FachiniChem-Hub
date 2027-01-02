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
  function perto(valor, esperado, margem = 1e-8) {
    if (!(Math.abs(valor - esperado) < margem)) throw Error("Esperado " + esperado + ", obtido " + valor);
  }
  const base = {tc:304.1282, pc:73.77298373446752, t:320, unidade:"K", n:1, v:1};
  const calcular = ajustes => Calculo.resolver({...base,...ajustes});
  // Contas independentes no desenho, CO₂ do CoolProp e R do projeto.
  testar("Ideal a 1 bar", () => perto(calcular({t:273.15,v:22.71095464}).ideal,1));
  testar("Pressão ideal", () => perto(calcular().ideal,26.60628,5e-6));
  testar("Pressão de van der Waals", () => perto(calcular().real,24.14074,5e-6));
  testar("Compressibilidade", () => perto(calcular().z,0.907332,5e-7));
  const critico = () => calcular({t:base.tc,v:3*0.04284533480239003});
  testar("Pressão crítica", () => perto(critico().real,base.pc));
  testar("Z crítico", () => perto(critico().z,0.375));
  testar("Celsius", () => perto(calcular({t:46.85,unidade:"°C"}).real,calcular().real));
  testar("Escala de volume e mol", () => perto(calcular({n:3,v:3}).z,calcular().z));
  testar("Volume excluído", () => igual(calcular({v:0.01}).real,"null"));
  testar("Igualdade Vₘ = b", () => igual(calcular({v:calcular().b}).real,"null"));
  testar("Preserva ideal fora do domínio", () => perto(calcular({v:0.01}).ideal,2660.62803776));
  testar("Limite diluído", () => perto(calcular({v:1e8}).z,1));
  testar("Vírgula e potência", () => perto(Calculo.numero("2,5 × 10^3"),2500));
  testar("Expoente", () => perto(Calculo.numero("1e-3"),0.001));
  testar("LaTeX",()=>perto(Calculo.numero("2{,}5 \\times 10^{3}"),2500));
  testar("Potência com expoente elevado",()=>perto(Calculo.numero("1 × 10⁻³"),0.001));
  for (const valor of ["","1e-400","1.2.3","1e900","1 L"]) recusar("Número inválido "+valor,()=>Calculo.numero(valor),/número/);
  for (const ajustes of [{t:0},{t:-273.15,unidade:"°C"},{unidade:"F"},{n:-1},{v:0},{tc:0},{pc:0},{n:1e100}]) {
    recusar(JSON.stringify(ajustes),()=>calcular(ajustes),/positivo|temperatura|unidade|faixa/);
  }
  testar("Ponto crítico não é instável",()=>igual(critico().estado,"critico"));
  testar("Instabilidade abaixo de Tc",()=>igual(calcular({t:280,v:3*calcular().b}).estado,"instavel"));
  testar("Pressão negativa",()=>igual(calcular({t:150,v:3*calcular().b}).positivo,"false"));
  testar("Repulsão dominante",()=>igual(calcular({v:1.05*calcular().b}).desvio>0,"true"));
  testar("Dupla raiz no crítico",()=>igual(Calculo.limites(critico()).length,"1"));
  testar("Dois extremos abaixo de Tc",()=>{
    const r = calcular({t:280});
    const extremos = Calculo.limites(r);
    igual(extremos.length,"2");
    for (const vm of extremos) perto(-r.rt/(vm-r.b)**2+2*r.a/vm**3,0);
  });
  testar("Sem extremos acima de Tc",()=>igual(Calculo.limites(calcular()).length,"0"));
  testar("Z unitário em volume finito",()=>{
    const r = calcular();
    perto(calcular({v:r.a*r.b/(r.a-r.rt*r.b)}).desvio,0);
  });
  testar("70 fichas e pontos críticos",()=>{
    igual(Dados.length,"70");
    igual(new Set(Dados.map(gas=>gas.ficha)).size,"70");
    for (const gas of Dados) {
      const r = calcular(gas);
      const c = calcular({...gas,t:gas.tc,v:3*r.b});
      perto(c.real,gas.pc);
      perto(c.z,0.375);
    }
  });
  for (const n of [1e-9,1e9]) testar("Limite "+n,()=>perto(calcular({n,v:n}).vm,1));
  document.querySelector("#resumo").textContent = lista.children.length + " testes, " + falhas + " falhas";
})();
