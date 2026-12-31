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
  // Exemplos fictícios calculados à mão.
  const base = { ma:100, ta:20, ca:2, mb:100, tb:80, cb:2, capacidade:0, tc:20 };
  const misturar = ajustes => Calculo.mistura({...base, ...ajustes});
  testar("Sem calorímetro", () => {
    const r = misturar();
    perto(r.final, 50);
    perto(r.calores[0], 6000);
    perto(r.calores[1], -6000);
  });
  testar("Com calorímetro", () => {
    const r = misturar({capacidade:200});
    perto(r.final, 40);
    perto(r.calores[2], 4000);
    perto(r.saldo, 0);
  });
  testar("Equilíbrio inicial", () => perto(misturar({tb:20}).calores[0], 0));
  testar("Pesos diferentes", () => perto(misturar({ma:200}).final, 40));
  testar("Vírgula e potência", () => perto(Calculo.numero("−2,5 x 10^3"), -2500));
  testar("Expoente", () => perto(Calculo.numero("1e-3"), 0.001));
  for (const texto of ["", "2 kg", "1.2.3", "1e900"]) {
    recusar("Entrada inválida " + texto, () => Calculo.numero(texto), /número/);
  }
  for (const [campo, valor] of [["ma",0],["mb",-1],["ta",-273.15],["cb",0],["capacidade",-1],["ma",1e300]]) {
    recusar(campo + " inválido", () => misturar({[campo]:valor}), /maior|positivo|negativ|faixa|grande/);
  }
  const modelo = { massa:10, inicial:-10, fase:0, q:700, fusao:0, ebulicao:100, cs:2, cl:2, cv:2, lf:100, lv:200 };
  const simular = ajustes => Calculo.curva({...modelo, ...ajustes});
  // Q acumulado nos quatro limites do exemplo, em J: 200, 1200, 3200 e 5200.
  for (const [q, final, solido, liquido, vapor] of [
    [-100,-15,10,0,0],[0,-10,10,0,0],[200,0,10,0,0],[700,0,5,5,0],
    [1200,0,0,10,0],[1600,20,0,10,0],[3200,100,0,10,0],[4200,100,0,5,5],
    [5200,100,0,0,10],[5400,110,0,0,10]
  ]) {
    testar("Q = " + q + " J", () => {
      const r = simular({q});
      perto(r.final, final);
      r.massas.forEach((valor,i) => perto(valor,[solido,liquido,vapor][i]));
      perto(r.etapas.reduce((soma,item) => soma + item.q,0), q);
    });
  }
  testar("Solidificação parcial", () => perto(simular({fase:1,inicial:20,q:-900}).massas[0],5));
  testar("Condensação parcial", () => perto(simular({fase:2,inicial:100,q:-500}).massas[1],2.5));
  testar("Resfriamento completo", () => perto(simular({fase:2,inicial:110,q:-5400}).final,-10));
  testar("Líquido no ponto de fusão", () => perto(simular({fase:1,inicial:0,q:100,cl:1}).final,10));
  testar("Sólido no ponto de fusão", () => perto(simular({inicial:0,q:100}).massas[1],1));
  testar("Capacidades distintas", () => perto(simular({cs:1,cl:3,cv:4,q:6500}).final,110));
  for (const ajustes of [{inicial:1},{fase:2},{fase:1,inicial:101},{fase:3},{lf:0},{lv:-1},{massa:0},{cl:0},{ebulicao:0},{fusao:-274},{q:-5263}]) {
    recusar("Recusar " + JSON.stringify(ajustes), () => simular(ajustes), /fase|positivo|maior|absoluto/);
  }
  // ---- Revisão. Valores da conta separada do roteiro.
  testar("Mistura com calorímetro do roteiro", () => {
    const r = misturar({ma:50,ta:25,ca:4.184,mb:75.3,tb:91.7,cb:0.385,capacidade:33,tc:24.6});
    if (Math.abs(r.final - 32.0816) > 0.00005) throw Error("Obtido " + r.final);
    // O balanço agora é a soma de verdade, e não um zero escrito no código.
    igual(r.saldo, String(r.calores[0] + r.calores[1] + r.calores[2]));
  });
  testar("Curva do roteiro, com 35,2532 g de vapor", () => {
    const r = simular({massa:36,inicial:-25,q:108500,cs:2.09,cl:4.184,cv:2.01,lf:333.55,lv:2256.5});
    perto(r.final, 100);
    if (Math.abs(r.massas[2] - 35.2532) > 0.00005) throw Error("Obtido " + r.massas[2]);
    igual(Calculo.estado(r, {fusao:0,ebulicao:100}), "líquido e vapor em equilíbrio");
  });
  for (const [q, texto] of [[-100,"tudo sólido"],[200,"tudo sólido, no ponto de fusão"],[700,"sólido e líquido em equilíbrio"],[1200,"tudo líquido, no ponto de fusão"],
    [1600,"tudo líquido"],[4200,"líquido e vapor em equilíbrio"],[5200,"tudo vapor, no ponto de ebulição"],[5400,"tudo vapor"]]) {
    testar("Estado com Q = " + q, () => igual(Calculo.estado(simular({q}), modelo), texto));
  }
  testar("Seis amostras", () => {
    // Capacidades 200, 200, 100, 100, 200 e 200 J/K: (200·20 + 200·80 + 100·10 + 100·30 + 200·50 + 200·50)/1000 = 44.
    const r = misturar({m3:50,t3:10,c3:2,m4:50,t4:30,c4:2,m5:100,t5:50,c5:2,m6:100,t6:50,c6:2});
    perto(r.final, 44);
    perto(r.saldo, 0);
  });
  testar("Propriedade em branco que não é usada", () => perto(simular({fase:1,inicial:20,q:200,cs:null,lf:null,lv:null,cv:null}).final, 30));
  recusar("Falta o c do sólido", () => simular({cs:null}), /sólido/);
  recusar("Falta o calor latente", () => simular({lf:null}), /latente/);
  testar("LaTeX", () => perto(Calculo.numero(String.raw`$4{,}18 \times 10^{3}$`), 4180));
  testar("Cada c da lista é Cp dividido pela massa molar", () => {
    for (const [nome,, c, cp, massa] of Object.values(Calores).flat()) if (Math.abs(c / (cp / massa) - 1) > 0.005) throw Error(nome);
  });
  testar("Listas dentro do que o modelo aceita", () => {
    for (const item of Curvas) {
      const r = Calculo.curva({massa:10,inicial:item.fusao + 1,fase:1,q:10,fusao:item.fusao,ebulicao:item.ebulicao,cs:item.cs,cl:item.cl,cv:item.cv,lf:item.lf,lv:item.lv});
      if (!(r.final > item.fusao + 1)) throw Error(item.nome);
    }
  });
  document.querySelector("#resumo").textContent = lista.children.length + " testes, " + falhas + " falhas";
})();
