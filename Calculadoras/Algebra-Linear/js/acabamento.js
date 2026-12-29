const Acabamento = (() => {
  const {botao,campo,criar,linha} = Tela
  const {lista,ferramentas,extras,desenhar} = Contas
  const chave = campo("Mostrar em decimais","")
  chave.type = "checkbox"
  const rotulo = criar("label")
  rotulo.append(chave," Mostrar em decimais")
  const modo = campo("Formato decimal","","select")
  modo.add(new Option("Casas decimais","fracionarios"))
  modo.add(new Option("Algarismos significativos","significativos"))
  const digitos = campo("Precisão","","select")
  for (let i=1;i<=15;i++) digitos.add(new Option(i,i))
  digitos.value = "3"
  const opcoes = linha(rotulo,modo,digitos)
  ferramentas.insertBefore(opcoes,ferramentas.lastChild)

  function decimal(p) {
    if (!chave.checked) return p.latex
    const tabela = p.decimais[modo.value][Number(digitos.value)-1]
    if (!p.linhas) return tabela[0][0]
    return "\\begin{pmatrix}"+tabela.map(l=>l.join(" & ")).join(" \\\\ ")+"\\end{pmatrix}"
  }

  function atualizar() {
    modo.disabled = digitos.disabled = !chave.checked
    for (const artigo of lista.children) desenhar(artigo)
  }
  opcoes.onchange = atualizar
  atualizar()

  function paraCopiar(p,formato) {
    const latex = decimal(p)
    if (formato==="LaTeX") return latex
    if (formato==="MathML") {
      const corpo = MathLive.convertLatexToMathMl(latex)
      if (corpo.startsWith("<math")) return corpo
      return '<math xmlns="http://www.w3.org/1998/Math/MathML">'+corpo+'</math>'
    }
    if (!chave.checked) return p.texto
    const tabela = p.decimais[modo.value][Number(digitos.value)-1]
    return tabela.map(l=>l.map(x=>MathLive.convertLatexToAsciiMath(x)).join("\t")).join("\n")
  }

  async function copiar(texto,alvo) {
    try {
      await navigator.clipboard.writeText(texto)
      alvo.textContent = "Copiado"
    } catch {
      const manual = campo("Valor para copiar",texto,"textarea")
      alvo.replaceChildren("Selecione e copie com Ctrl+C.",manual)
      manual.select()
    }
  }

  extras.push((botoes,p)=>{
    const formato = campo("Formato de cópia","","select")
    for (const f of ["LaTeX","Texto","MathML"]) formato.add(new Option(f,f))
    const estado = criar("small")
    estado.setAttribute("role","status")
    botoes.append(formato,botao("Copiar",()=>copiar(paraCopiar(p,formato.value),estado)),estado)
  })
  return {decimal,paraCopiar}
})()
