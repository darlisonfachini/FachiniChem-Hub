const Fatores = (() => {
  const {paginas,area,matriz,linha,botao} = Tela
  Object.assign(Contas.atalhos,{Diagonal:"diagonal",LU:"lu",Cholesky:"cholesky"})
  Contas.funcoes.push("autovalores(A)","autovetores(A)","lu(A)","cholesky(A)","qr(A)","jordan(A)")
  const opcoes = {Autovetores:"autovetores",Diagonalizar:"diagonal",Jordan:"jordan"}
  paginas.autovalores = ()=>{
    const botoes = linha()
    for (const [nome,f] of Object.entries(opcoes)) {
      botoes.append(botao(nome,()=>Contas.resolver(f+"(A)")))
    }
    area.append(matriz("A"),botoes)
  }
  Tela.renderizar()
  return {opcoes}
})()
