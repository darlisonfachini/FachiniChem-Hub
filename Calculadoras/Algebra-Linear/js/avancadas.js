const Avancadas = (() => {
  Contas.funcoes.push("pseudoinversa(A)","svd(A)","A^(1/2)","A^n","exp(A)","ln(A)",
    "sen(A)","cos(A)","tg(A)","arcsen(A)","arccos(A)","arctg(A)","lll(A)","hnf(A)","A*X=B","X*A=B","A*X+C=B","A*X=B, Y+A=B")
  Object.assign(Fatores.opcoes,{Exponencial:"exp",SVD:"svd"})
  Tela.renderizar()
})()
