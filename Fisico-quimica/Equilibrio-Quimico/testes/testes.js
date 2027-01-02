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
  function perto(valor, esperado, margem=1e-8) {
    if (!(Math.abs(valor - esperado) < margem)) throw Error("Esperado " + esperado + ", obtido " + valor);
  }
  const base = () => Calculo.exemplo(0);
  const resolver = ajustes => Calculo.resolver({...base(),...ajustes});
  // Contas manuais do desenho, NBS linhas 842 e 854.
  testar("ΔH°",()=>perto(base().h,57.20));
  testar("ΔG°",()=>perto(base().g,4.73));
  testar("K",()=>perto(resolver().k,0.148368,5e-7));
  testar("Avanço",()=>perto(resolver().xi,0.174938,5e-7));
  testar("NO₂",()=>perto(resolver().final[1],0.349875,5e-7));
  testar("Volume dobrado",()=>perto(resolver({v:49.5791406}).xi,0.237789,5e-7));
  testar("Sem produto",()=>igual(resolver().q,"0"));
  testar("Sem reagente",()=>igual(resolver({n:[0,2]}).xi<0,"true"));
  testar("Já em equilíbrio",()=>perto(resolver({n:resolver().final}).xi,0));
  testar("Mesma composição vindo dos produtos",()=>perto(resolver({n:[0,2]}).final[0],resolver().final[0]));
  testar("Conserva nitrogênio",()=>perto(2*resolver().final[0]+resolver().final[1],2));
  testar("Vírgula",()=>perto(Calculo.numero("1,5"),1.5));
  testar("Potência",()=>perto(Calculo.numero("2 x 10^3"),2000));
  testar("Expoente",()=>perto(Calculo.numero("1e-3"),0.001));
  for (const entrada of ["","1 mol","1,2.3","1e900"]) recusar(entrada,()=>Calculo.numero(entrada),/número/);
  for (const entrada of ["H2(g)->H2O(g)","H2O(l)->H2O(g)","H2(g)","H2(g)->H2(g)","H2->2H(g)"]) {
    recusar(entrada,()=>Calculo.ler(entrada),/balanceamento|gasosa|equação|fase|repetida/);
  }
  for (const ajustes of [{v:0},{n:[-1,0]},{n:[0,0]},{k0:0},{t:199.9},{t:1000.1},{h:null,t:300}]) {
    recusar(JSON.stringify(ajustes),()=>resolver(ajustes),/volume|quantidade|avanço|K|temperatura|entalpia/i);
  }
  testar("25 exemplos, todos com K da lista",()=>{
    igual(Calculo.reacoes.length,"25");
    for (let i=0;i<25;i++) igual(Number.isFinite(Calculo.exemplo(i).g) && Number.isFinite(Calculo.exemplo(i).h),"true");
  });
  for (let i=0;i<25;i++) testar("Q = K no exemplo "+(i+1)+", a 200, 298,15 e 1000 K",()=>{
    for (const t of [200,1000]) {
      const r = Calculo.resolver({...Calculo.exemplo(i),t});
      perto(r.qFinal/r.k,1);
    }
    const r = Calculo.resolver(Calculo.exemplo(i));
    perto(r.qFinal/r.k,1);
  });
  const alterar = (tipo,valor,i=0) => Calculo.alterar(resolver(),tipo,valor,i);
  testar("Expansão a partir do equilíbrio",()=>{
    const r = alterar("volume",49.5791406);
    perto(r.xi+resolver().xi,0.237789,5e-7);
    perto(r.q,r.k/2);
    perto(r.k,resolver().k);
  });
  testar("Compressão",()=>igual(alterar("volume",12).sentido,"-1"));
  testar("Adicionar reagente",()=>igual(alterar("adicionar",1).sentido,"1"));
  testar("Adicionar produto",()=>igual(alterar("adicionar",1,1).sentido,"-1"));
  testar("Remover todo o produto",()=>igual(alterar("retirar",resolver().final[1],1).sentido,"1"));
  testar("Retirar reagente",()=>igual(alterar("retirar",0.1).sentido,"-1"));
  testar("Endotérmica aquecida",()=>igual(alterar("temperatura",323.15).sentido,"1"));
  testar("Resfriamento",()=>igual(alterar("temperatura",273.15).sentido,"-1"));
  testar("Sem mudança",()=>igual(alterar("volume",base().v).sentido,"0"));
  testar("Δν zero",()=>igual(Calculo.alterar(Calculo.resolver(Calculo.exemplo(2)),"volume",50).sentido,"0"));
  recusar("Retirar em excesso",()=>alterar("retirar",2),/disponível/);
  recusar("Adição negativa",()=>alterar("adicionar",-1),/positivo/);
  testar("Manual K=1",()=>{
    const termos=Calculo.ler("H2(g)+I2(g) ⇌ 2HI(g)");
    perto(Calculo.resolver({...base(),termos,n:[1,1,0],k0:1,h:null}).xi,1/3);
  });
  testar("Dobra da equação",()=>{
    const r=Calculo.resolver({...base(),termos:Calculo.ler("2N2O4(g)->4NO2(g)"),k0:base().k0**2});
    perto(r.xi*2,resolver().xi);
  });
  // Conta à mão: 2 H₂ + O₂ ⇌ 2 H₂O com K = 10⁸⁰ e RT/(100V) = 1 bar/mol. Na sobra δ de ξ, n(H₂) = 2δ e n(O₂) = δ.
  // K = 2²/((2δ)²δ) = 1/δ³, portanto δ = 10^(−80/3).
  testar("Reação quase completa, K = 10⁸⁰",()=>{
    const r = Calculo.resolver({termos:Calculo.ler("2 H2(g) + O2(g) -> 2 H2O(g)"),n:[2,1,0],v:Calculo.R*298.15/100,t:298.15,k0:1e80,h:null});
    perto(r.final[1]/10**(-80/3),1);
    perto(r.final[2],2);
  });
  testar("Reação quase nula, K = 10⁻⁸⁰",()=>{
    const r = Calculo.resolver({termos:Calculo.ler("2 H2O(g) -> 2 H2(g) + O2(g)"),n:[2,0,0],v:Calculo.R*298.15/100,t:298.15,k0:1e-80,h:null});
    perto(r.final[2]/10**(-80/3),1);
  });
  testar("K de NH₃ pela lista",()=>perto(Math.log(Calculo.exemplo(1).k0),32900/(8.314462618*298.15),1e-6));
  testar("Lê LaTeX",()=>igual(Calculo.ler("\\ce{N2O4(g) <=> 2NO2(g)}").map(x=>x.nome+x.nu).join(),"N2O4(g)-1,NO2(g)2"));
  testar("Espécie fora da lista deixa K em branco",()=>{
    const d = Calculo.daLista(Calculo.ler("C3H8(g) -> C3H6(g) + H2(g)"));
    igual(d.k0,"null");
    igual(d.semG.length>0,"true");
  });
  testar("Retirar o valor arredondado da tela retira tudo",()=>igual(alterar("retirar",0.349875,1).n[1],"0"));
  document.querySelector("#resumo").textContent = lista.children.length + " testes, " + falhas + " falhas";
})();
