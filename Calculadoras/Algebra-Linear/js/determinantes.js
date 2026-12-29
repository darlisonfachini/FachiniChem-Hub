const Determinantes = (() => {
  const {paginas,area,matriz,campo,linha,criar,erro} = Tela
  Object.assign(Contas.atalhos,{Determinante:"det",Inversa:"inversa",Posto:"posto",Triangular:"triangular"})
  Contas.funcoes.push("adjunta(A)")
  paginas.determinantes = () => {
    const metodo = campo("Método","","select")
    const indice = campo("Índice","1")
    indice.className = "curto"
    for (const nome of ["Gauss","Montante","Expandir linha","Expandir coluna","Zeros na linha","Zeros na coluna","Triângulo","Sarrus","Leibniz","Fórmula"]) {
      metodo.add(new Option(nome,nome))
    }
    const escolher = linha("Índice",indice)
    metodo.onchange = ()=>escolher.hidden = !/linha|coluna/.test(metodo.value)
    metodo.onchange()
    const form = Contas.enviar("Calcular determinante",()=>{
      if (!escolher.hidden && !/^(10|[1-9])$/.test(indice.value)) return erro("Escolha um índice inteiro de 1 a 10.")
      Contas.resolver("det(A)",{escolhas:{0:metodo.value},indice:escolher.hidden?1:Number(indice.value)})
    })
    form.prepend(linha("Método",metodo,escolher))
    area.append(matriz("A"),form,criar("small","Fórmula até 2×2 · Sarrus e triângulo apenas 3×3 · Leibniz até 4×4"))
  }
  Tela.renderizar()
})()
