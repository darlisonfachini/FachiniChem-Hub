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
  // Soma manual das entalpias de formação moleculares.
  for (const [id, valor] of Object.entries({HCl:-184.614, HBr:-103.707, HI:-9.478, H2O:-483.636, NH3:-92.220, CH4:-802.335})) {
    testar(id, () => perto(Calculo.resolver(Calculo.exemplo(id)).delta,valor));
  }
  testar("Biblioteca", () => igual(Object.keys(Dados.ligacoes).length,"15"));
  testar("Exemplos", () => igual(Object.keys(Dados.reacoes).length,"13"));
  testar("D de H–Cl", () => perto(Calculo.energia("HCl"),431.951));
  testar("Média de O–H", () => perto(Calculo.energia("H2O"),463.459));
  testar("Inverter todos os exemplos", () => {
    for (const id of Object.keys(Dados.reacoes)) {
      const lados = Calculo.exemplo(id);
      const direto = Calculo.resolver(lados);
      const inverso = Calculo.resolver([...lados].reverse());
      perto(inverso.delta,-direto.delta);
      perto(direto.totais[0],inverso.totais[1]);
    }
  });
  testar("Fração", () => perto(Calculo.numero("1/2"),0.5));
  testar("Vírgula", () => perto(Calculo.numero("1,25"),1.25));
  testar("Potências", () => perto(Calculo.numero("2 × 10^3"),2000));
  testar("Expoente", () => perto(Calculo.numero("1e-3"),0.001));
  for (const valor of ["","0","−2","1/0","1e500","1 kg","1,2.3","1e-30"]) {
    recusar("Recusar " + valor, () => Calculo.numero(valor), /positivo/);
  }
  for (const valor of ["1e-9","1e9"]) testar("Limite "+valor, () => igual(Calculo.numero(valor),valor==="1e9" ? "1000000000" : "1e-9"));
  const item = (n,d) => ({nome:"A–B",n,d});
  testar("Cancelar só o que coincide", () => {
    const r = Calculo.resolver([[item(2,100)],[item(1,100),item(1,120)]]);
    perto(r.canceladas[0].n,1);
    perto(r.delta,-20);
  });
  testar("D diferente", () => igual(Calculo.resolver([[item(1,100)],[item(1,101)]]).canceladas.length,"0"));
  testar("Igualdade decimal", () => igual(Calculo.resolver([[item(0.1,1),item(0.2,1)],[item(0.3,1)]]).delta,"0"));
  testar("Todos os exemplos conservam os átomos", () => {
    for (const lados of Object.values(Dados.reacoes)) {
      for (const simbolo of Object.keys(Dados.atomos)) {
        const contas = lados.map(lado => Object.entries(lado).reduce((total,[nome,n]) => {
          const parte = [...nome.matchAll(/([A-Z][a-z]?)(\d*)/g)].find(m => m[1]===simbolo);
          return total + (parte ? n*Number(parte[2]||1) : 0);
        },0));
        perto(contas[0],contas[1]);
      }
    }
  });
  // ---- Revisão
  testar("Formação de 2 HF", () => perto(Calculo.resolver(Calculo.exemplo("HF")).delta,-542.2));
  testar("Tabela e ligações coincidem nos treze exemplos", () => {
    for (const id of Object.keys(Dados.reacoes)) perto(Calculo.resolver(Calculo.exemplo(id)).delta,Calculo.tabelado(id));
  });
  // C–C à mão: atomização do C₂H₆, 2 × 716,682 + 6 × 217,965 + 84,68, menos 6 C–H do CH₄, (716,682 + 4 × 217,965 + 74,81)/4 cada.
  testar("C–C do etano", () => perto(Calculo.energia("C2H6"),2825.834-6*415.838));
  testar("Eteno a etano coincide, porque C–C e C=C saem dessas moléculas", () => perto(Calculo.resolver(Calculo.exemplo("Eteno a etano")).delta,-136.94));
  testar("Benzeno mostra a ressonância", () => {
    const erro = Calculo.resolver(Calculo.exemplo("Benzeno a ciclo-hexano")).delta - Calculo.tabelado("Benzeno a ciclo-hexano");
    if (!(erro < -100 && erro > -300)) throw Error("Obtido "+erro);
  });
  // Conta os átomos de cada molécula pelos dois caminhos: a fórmula e as ligações.
  const ORDEM = {"–":1,"=":2,"≡":3};
  const contar = id => {
    const total = {};
    for (const [,e,n] of id.split(":").at(-1).matchAll(/([A-Z][a-z]?)(\d*)/g)) total[e] = (total[e]||0)+Number(n||1);
    return total;
  };
  testar("Valências de cada molécula montada", () => {
    const VALENCIA = {C:4,H:1,O:2,N:3,Cl:1,Br:1,F:1,I:1,S:2,Si:4};
    for (const id of [...Object.keys(MaisDados.moleculas),...Object.keys(MaisDados.ligacoes).filter(id => Object.keys(MaisDados.ligacoes[id].menos).length)]) {
      const soma = {};
      for (const [ref,n] of Object.entries(Calculo.composicao(id))) {
        const [,a,ordem,b] = Calculo.ligacoes[ref].nome.match(/^(\w+)([–=≡])(\w+)$/);
        for (const e of [a,b]) soma[e] = (soma[e]||0)+n*ORDEM[ordem];
      }
      for (const [e,n] of Object.entries(contar(id))) if (soma[e] !== n*VALENCIA[e]) throw Error(id+" · "+e+" "+soma[e]);
    }
  });
  testar("Todas as reações balanceadas", () => {
    for (const [id,{lados}] of Object.entries(Calculo.reacoes)) {
      const [a,b] = lados.map(lado => {
        const total = {};
        for (const [m,n] of Object.entries(lado)) for (const [e,k] of Object.entries(contar(m))) total[e] = (total[e]||0)+n*k;
        return JSON.stringify(Object.entries(total).sort());
      });
      if (a !== b) throw Error(id);
    }
  });
  testar("Todas as energias são positivas e plausíveis", () => {
    for (const id of Object.keys(Calculo.ligacoes)) if (!(Calculo.energia(id) > 100 && Calculo.energia(id) < 1100)) throw Error(id+" "+Calculo.energia(id));
  });
  testar("Fração em LaTeX", () => perto(Calculo.numero(String.raw`\frac{1}{2}`),0.5));
  testar("Potência em LaTeX", () => perto(Calculo.numero(String.raw`4{,}13 \times 10^{2}`),413));
  for (const [texto,certo] of [["C-C","C–C"],[String.raw`C \equiv N`,"C≡N"],[String.raw`\ce{C#N}`,"C≡N"],["$C=O$","C=O"]]) testar("Ligação "+texto, () => igual(Calculo.ligacao(texto),certo));
  document.querySelector("#resumo").textContent = lista.children.length + " testes, " + falhas + " falhas";
})();
