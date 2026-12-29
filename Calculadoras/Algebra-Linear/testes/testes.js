const Testes = (() => {
  const casos = []
  const adicionar = (...args) => casos.push(args)
  adicionar("Grade",{acao:"grade",texto:"1 2;3 4"},r=>r.linhas[1][0]==="3")
  adicionar("Limite",{acao:"grade",texto:"1 ".repeat(11)},r=>r.erro)
  async function rodar() {
    let falhas = 0
    for (const [nome,pedido,verificar] of casos) {
      const item = document.createElement("li")
      try {
        const r = await Motor.pedir(pedido)
        if (!verificar(r)) throw Error(r.erro || "Resposta divergente")
        item.textContent = "Passou · " + nome
      } catch(e) {
        falhas++
        item.textContent = "FALHOU · " + nome + " · " + e.message
      }
      document.querySelector("#lista").append(item)
    }
    document.querySelector("#resumo").textContent = casos.length + " testes, " + falhas + " falhas"
  }
  addEventListener("load",rodar)
  return {adicionar}
})()
const M = [["2","1"],["1","2"]]
const N = [["1","2","3"],["4","5","6"],["7","2","9"]]
const conta = (texto,A,esperado) => Testes.adicionar(texto,{acao:"resolver",texto,matrizes:{A,B:M}},
  r=>r.partes[0].texto===esperado)
conta("2A+3B",M,"10\t5\n5\t10")
conta("A*B",M,"5\t4\n4\t5")
conta("det(A)",N,"-36")
conta("posto(A)",N,"3")
conta("triangular(A)",N,"1\t2\t3\n0\t-3\t-6\n0\t0\t12")
conta("inversa(A)",N,"-11/12\t1/3\t1/12\n-1/6\t1/3\t-1/6\n3/4\t-1/3\t1/12")
Testes.adicionar("Sistema 3×3",{acao:"sistema",texto:"2x-2y+z=-3\nx+3y-2z=1\n3x-y-z=2"},
  r=>r.confere && r.partes[0].texto==="-7/5\n-2\n-21/5")
Testes.adicionar("Incompatível",{acao:"sistema",texto:"x+2y=3\n2x+4y=7"},r=>r.avisos[0].includes("sem solução"))
Testes.adicionar("Resíduo",{acao:"sistema",texto:"x+y=1\nx+2y=2\nx+3y=2",metodo:"Mínimos quadrados"},
  r=>r.partes[1].texto==="-1/6\n1/3\n-1/6")
Testes.adicionar("LU",{acao:"resolver",texto:"lu(A)",matrizes:{A:N}},r=>r.confere && r.partes.length===2)
Testes.adicionar("Autovalores",{acao:"resolver",texto:"autovalores(A)",matrizes:{A:M}},r=>r.confere && r.partes[1].texto==="1" && r.partes[3].texto==="3")
conta("hnf(A)",N,"1\t2\t3\n0\t3\t6\n0\t0\t12")
conta("lll(A)",N,"2\t1\t0\n-1\t1\t3\n1\t-4\t3")
conta("pseudoinversa(A)",[["1","2"],["2","4"],["3","6"]],"1/70\t1/35\t3/70\n1/35\t2/35\t3/35")
Testes.adicionar("Equação matricial",{acao:"resolver",texto:"A*X=B",matrizes:{A:[["1","2"],["3","4"]],B:[["5","6"],["7","8"]]}},
  r=>r.confere && r.partes[0].texto==="-3\t-4\n4\t5")
Testes.adicionar("Precisão",{acao:"resolver",texto:"1/3",matrizes:{}},r=>r.partes[0].decimais.fracionarios[14][0][0]==="0{,}333333333333333")
Testes.adicionar("Troca de pivô",{acao:"resolver",texto:"det(A)",matrizes:{A:[["0","1"],["1","0"]]},escolhas:{0:"Gauss"}},r=>r.partes[0].texto==="-1")
