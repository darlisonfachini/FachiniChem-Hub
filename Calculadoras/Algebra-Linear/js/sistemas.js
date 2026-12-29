const Sistemas = (() => {
  const {area,paginas,criar,campo,linha,nova,botao} = Tela
  let valores = nova(3,4)
  let porTexto = false
  const texto = campo("Equações","","textarea")
  texto.placeholder = "2x+y=3\nx+2y=3"
  const metodo = campo("Método do sistema","","select")
  for (const nome of ["Gauss","Gauss-Jordan","Cramer","Matriz inversa","Montante","Mínimos quadrados","Rouché-Frobenius"]) {
    metodo.add(new Option(nome,nome))
  }

  function tamanho(rotulo,n,linhas) {
    function mudar(delta) {
      const m = valores.length
      const k = valores[0].length
      const antigas = valores.map(l=>l.slice(0,-1))
      const grade = nova(linhas?m+delta:m,linhas?k-1:k-1+delta,antigas)
      grade.forEach((l,i)=>l.push(valores[i]?.at(-1) ?? ""))
      valores = grade
      Tela.renderizar()
    }
    const menos = botao("−",()=>mudar(-1),"Diminuir "+rotulo)
    const mais = botao("+",()=>mudar(1),"Aumentar "+rotulo)
    menos.disabled = n===1
    mais.disabled = n===10
    return linha(rotulo,menos,String(n),mais)
  }

  function tabela() {
    const rolar = criar("div","","grade")
    const t = criar("table")
    const topo = t.insertRow()
    const n = valores[0].length-1
    for (let j=0;j<n;j++) {
      const h = criar("th","x")
      h.append(criar("sub",String(j+1)))
      topo.append(h)
    }
    topo.append(criar("th","= b"))
    valores.forEach((l,i)=>{
      const tr = t.insertRow()
      l.forEach((v,j)=>{
        const c = campo("Equação "+(i+1)+(j===n?", termo independente":", x"+(j+1)),v)
        c.oninput = ()=>l[j]=c.value
        c.onkeydown = e=>Tela.mover(e,t,i*l.length+j)
        tr.insertCell().append(c)
      })
    })
    rolar.append(t)
    return rolar
  }

  paginas.sistemas = ()=>{
    const bloco = criar("section","","painel")
    bloco.append(linha(criar("h2","Sistemas lineares"),botao(porTexto?"Usar grade":"Colar equações",()=>{
      porTexto = !porTexto
      Tela.renderizar()
    })))
    if (porTexto) bloco.append(criar("label","Uma equação por linha. Aqui toda letra é incógnita. Para usar letras como a e b nos coeficientes, use a grade."),texto)
    else bloco.append(linha(tamanho("equações",valores.length,true),tamanho("incógnitas",valores[0].length-1,false)),tabela())
    const form = Contas.enviar("Resolver sistema",()=>{
      const dados = porTexto ? {texto:texto.value} : {grade:valores}
      Contas.calcular({acao:"sistema",metodo:metodo.value,...dados})
    })
    form.className = "barra"
    form.prepend(metodo)
    bloco.append(form)
    area.append(bloco)
  }
  Tela.renderizar()
})()
