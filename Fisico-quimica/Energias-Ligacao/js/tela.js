const Tela = (() => {
  const buscar = id => document.getElementById(id);
  const seletor = buscar("reacao");
  const resultado = buscar("resultado");
  const passos = buscar("passos");
  const paineis = [buscar("lado0"),buscar("lado1")];
  const tipos = ["Quebradas","Formadas"];
  const formula = id => id.split(":").at(-1).replace(/\d/g,n => "₀₁₂₃₄₅₆₇₈₉"[n]) + "(g)";
  let manual = false;
  let invertida = false;
  function criar(pai, tipo, texto = "") {
    const elemento = document.createElement(tipo);
    elemento.textContent = texto;
    pai.append(elemento);
    return elemento;
  }
  function numero(valor, precisao = 8) {
    if (!valor) return "0";
    if (Math.abs(valor) >= 1e6 || Math.abs(valor) < 0.001) {
      const [parte, expoente] = valor.toExponential(precisao - 1).split("e");
      const potencia = [...String(Number(expoente))].map(d => d === "-" ? "⁻" : "⁰¹²³⁴⁵⁶⁷⁸⁹"[d]).join("");
      return parte.replace(".", ",").replace("-", "−") + " × 10" + potencia;
    }
    return valor.toLocaleString("pt-BR", { maximumSignificantDigits:precisao, useGrouping:false }).replace("-", "−");
  }

  // Energias com uma casa: é uma estimativa. A conta usa o valor completo.
  const energia = valor => valor && Math.abs(valor) < 0.05 ? numero(valor,4) : Numeros.fixar(valor,1);
  const unidade = valor => energia(valor) + " kJ/mol";
  // "=" só quando a conta com os números escritos dá o resultado escrito.
  const igual = (escrito,texto) => Math.abs(escrito - Numeros.ler(texto)) <= 1e-9 * Math.max(1,Math.abs(escrito)) ? " = " : " ≈ ";
  const valorCampo = valor => String(valor).replace(".",",");
  function limpar() {
    for (const no of [resultado,passos,buscar("erro")]) no.replaceChildren();
    buscar("conta").hidden = true;
    document.querySelectorAll(".erro").forEach(no => no.remove());
    document.querySelectorAll("[aria-invalid]").forEach(no => no.removeAttribute("aria-invalid"));
  }
  function identificar(id) {
    const { nome, quantidade, menos } = Calculo.ligacoes[id];
    const outras = Object.keys(menos || {}).map(outra => Calculo.ligacoes[outra].nome + " de " + formula(outra));
    return nome + " · " + (quantidade > 1 ? "média de " : outras.length ? "de " : "") + formula(id) + (outras.length ? ", descontando " + outras.join(" e ") : "");
  }
  // "Principais" primeiro, depois um grupo por tipo de ligação.
  function agrupar(lista,itens,texto) {
    const grupos = new Map();
    for (const [id,item] of Object.entries(itens)) {
      const nome = item.grupo || "Principais";
      if (!grupos.has(nome)) {
        grupos.set(nome,criar(lista,"optgroup"));
        grupos.get(nome).label = nome;
      }
      criar(grupos.get(nome),"option",texto(id,item)).value = id;
    }
  }
  function adicionar(i,item) {
    const bloco = criar(paineis[i],"div");
    bloco.className = "termo";
    function campo(pai,titulo,tipo) {
      return criar(criar(pai,"label",titulo),tipo);
    }
    const escolha = campo(bloco,"Ligação e referência","select");
    criar(escolha,"option","Outra ligação: digite o valor").value = "";
    agrupar(escolha,Calculo.ligacoes,identificar);
    escolha.value = item?.referencia || "";
    const nome = campo(bloco,"Ligação própria","input");
    nome.placeholder = "Ex. C–C ou C \\equiv N";
    nome.onchange = () => { nome.value = Calculo.ligacao(nome.value); };
    const par = criar(bloco,"div");
    par.className = "par";
    const n = campo(par,"Quantidade","input");
    n.value = valorCampo(item?.n ?? 1);
    const d = campo(par,"D (kJ/mol)","input");
    const aviso = criar(bloco,"p");
    function marcar() {
      aviso.textContent = "";
      if (!escolha.value) aviso.textContent = "Valor próprio";
      else if (d.value !== energia(Calculo.energia(escolha.value))) aviso.textContent = "D editado · confira a referência.";
    }
    function trocar() {
      limpar();
      nome.parentElement.hidden = !!escolha.value;
      d.value = escolha.value ? energia(Calculo.energia(escolha.value)) : "";
      marcar();
    }
    escolha.onchange = trocar;
    d.oninput = marcar;
    // LaTeX e 1e3 voltam em escrita comum. Frações como 1/2 ficam como estão.
    n.onchange = () => { n.value = Numeros.escrever(n.value); };
    d.onchange = () => { d.value = Numeros.escrever(Numeros.semUnidade(d.value,"kJ/mol","kJ·mol⁻¹","kJ mol⁻¹")); marcar(); };
    trocar();
    const remover = criar(bloco,"button","Remover");
    remover.type = "button";
    remover.onclick = () => {
      const pai = bloco.parentElement;
      bloco.remove();
      limpar();
      buscar("mais"+paineis.indexOf(pai)).focus();
    };
    function obter(input) {
      try {
        return Calculo.numero(input.value);
      } catch (erro) {
        throw Object.assign(erro,{campo:input});
      }
    }
    bloco.ler = () => {
      const referencia = escolha.value;
      const texto = referencia ? Calculo.ligacoes[referencia].nome : Calculo.ligacao(nome.value);
      const exata = referencia && d.value === energia(Calculo.energia(referencia)); // sem edição, vale o valor completo
      if (!texto) throw Object.assign(Error("Informe a ligação."),{campo:nome});
      return {nome:texto, referencia, n:obter(n), d:exata ? Calculo.energia(referencia) : obter(d), digitado:!exata};
    };
    return escolha;
  }
  function automaticas() {
    const lados = Calculo.exemplo(seletor.value);
    return invertida ? lados.reverse() : lados;
  }
  function equacao() {
    const lados = Calculo.reacoes[seletor.value].lados.map(lado =>
      Object.entries(lado).map(([id,n]) => (n===1 ? "" : n+" ")+formula(id)).join(" + "));
    buscar("equacao").textContent = (invertida ? lados.reverse() : lados).join(" → ");
  }
  function desenhar(lados) {
    lados.forEach((lado,i) => {
      paineis[i].replaceChildren();
      for (const item of lado) {
        if (manual) adicionar(i,item);
        else {
          const bloco = criar(paineis[i],"div");
          bloco.className = "termo";
          criar(bloco,"b",identificar(item.referencia));
          criar(bloco,"p",numero(item.n)+" × "+unidade(item.d));
        }
      }
    });
  }
  function grafico(totais) {
    criar(resultado,"h3","Energia por mol de reação (kJ/mol)");
    const maximo = Math.max(...totais);
    const ordem = 10 ** Math.floor(Math.log10(maximo/4));
    const passo = [1,2,2.5,5,10].find(n => n*ordem >= maximo/4)*ordem;
    totais.forEach((total,i) => {
      criar(resultado,"p",(i ? "Liberada" : "Absorvida")+" · "+unidade(total));
      const trilho = criar(resultado,"div");
      trilho.className = "trilho";
      const barra = criar(trilho,"div");
      barra.style.width = (25*total/passo)+"%";
      if (i) barra.className = "liberada";
    });
    const eixo = criar(resultado,"div");
    eixo.className = "escala";
    const divisor = passo < 0.01 || passo >= 10000 ? ordem : 1;
    for (let i=0;i<=4;i++) criar(eixo,"span",numero(i*passo/divisor,4));
    if (divisor!==1) criar(resultado,"p","Cada unidade do eixo vale "+unidade(divisor)+".");
  }
  const NOTAS = {
    r:"O benzeno não tem três C=C e três C–C separadas: os elétrons π se espalham pelo anel. A diferença acima vem, em boa parte, dessa estabilização por ressonância.",
    t:"No ciclopropano os ângulos de 60° enfraquecem as ligações C–C. A diferença acima é a tensão do anel, que a média do etano não conhece.",
    c:"No grupo –COOH a C=O e a C–O se reforçam por ressonância, e a C=O usada aqui, a do metanal, é bem mais fraca. Não use médias em ácidos e ésteres."
  };
  function comparar(delta) {
    const aviso = "Em outras moléculas, o erro costuma ser de dezenas de kJ/mol.";
    if (manual) {
      criar(resultado,"p","É uma estimativa. O erro costuma ser de dezenas de kJ/mol, porque a mesma ligação muda de uma molécula para outra.");
      return;
    }
    const { nota } = Calculo.reacoes[seletor.value];
    const tabela = Calculo.tabelado(seletor.value) * (invertida ? -1 : 1);
    const diferenca = Math.round(10*delta)/10 - Math.round(10*tabela)/10;
    const linha = criar(resultado,"p");
    criar(linha,"span","Pelas entalpias de formação da tabela: ");
    criar(linha,"b",(tabela>0 ? "+" : "")+unidade(tabela)+".");
    if (Math.abs(delta - tabela) < 0.001) criar(resultado,"p","Os dois valores coincidem porque as ligações vieram das mesmas moléculas da reação. "+aviso);
    else {
      criar(resultado,"p","Diferença de "+energia(Math.abs(diferenca))+" kJ/mol: "+(nota ? "parte das ligações veio de outras moléculas." : "parte das ligações veio de outras moléculas, onde elas têm outra força."));
      if (nota) criar(resultado,"p",NOTAS[nota]);
      if (delta * tabela < 0) {
        criar(resultado,"p","A estimativa errou até o sinal. Aqui vale o valor da tabela.").className = "aviso";
        resultado.querySelector("strong").className = "duvidoso";
      }
    }
  }
  function mostrar(lados) {
    const r = Calculo.resolver(lados);
    criar(resultado,"strong","ΔH ≈ "+(r.delta>0 ? "+" : "")+unidade(r.delta));
    criar(resultado,"b",r.delta < 0 ? "Exotérmica" : r.delta > 0 ? "Endotérmica" : "Sem variação líquida");
    comparar(r.delta);
    grafico(r.totais);
    if (manual && [...document.querySelectorAll(".termo input")].some(c => /\d+\.\d{3}\b/.test(c.value))) {
      criar(resultado,"p","O ponto foi interpretado como separador decimal.");
    }
    buscar("conta").hidden = false;
    lados.forEach((lado,i) => {
      criar(passos,"h3",(i+1)+". "+tipos[i]);
      for (const item of lado) {
        const d = item.digitado ? numero(item.d) : energia(item.d);
        const parcela = energia(item.n*item.d);
        criar(passos,"p",item.nome+" · "+numero(item.n)+" × "+d+igual(Numeros.ler(numero(item.n))*Numeros.ler(d),parcela)+parcela+" kJ/mol");
      }
      criar(passos,"b","Total · "+unidade(r.totais[i]));
    });
    criar(passos,"h3","3. Subtrair a energia liberada da absorvida");
    for (const item of r.canceladas) criar(passos,"p","Cancelam-se nos dois lados "+numero(item.n)+" × "+item.nome+" com D = "+unidade(item.d)+".");
    criar(passos,"b","ΔH ≈ "+energia(r.totais[0])+" − "+energia(r.totais[1])+igual(Numeros.ler(energia(r.totais[0]))-Numeros.ler(energia(r.totais[1])),energia(r.delta))+unidade(r.delta));
    criar(passos,"p","As parcelas aparecem com uma casa. A conta usa os valores completos.");
    criar(passos,"p","D é a entalpia de dissociação em fase gasosa. Para moléculas com ligações equivalentes, a média é a entalpia de atomização dividida pelo número dessas ligações. Em uma molécula com ligações diferentes, descontam-se as outras com o valor de referência delas.");
  }
  function calcular() {
    limpar();
    try {
      const lados = manual ? paineis.map((pai,i) => {
        if (!pai.childElementCount) throw Error("Adicione uma ligação em "+tipos[i]+".");
        return [...pai.children].map(bloco => bloco.ler());
      }) : automaticas();
      if (!manual) {
        equacao();
        desenhar(lados);
      }
      mostrar(lados);
    } catch (erro) {
      limpar();
      if (!erro.campo) {
        buscar("erro").textContent = erro.message;
        return;
      }
      erro.campo.setAttribute("aria-invalid","true");
      const aviso = criar(erro.campo.parentElement,"span",erro.message);
      aviso.className = "erro";
      aviso.setAttribute("role","alert");
      erro.campo.focus();
    }
  }
  function modo(ativo) {
    if (manual===ativo) return;
    manual = ativo;
    buscar("auto").setAttribute("aria-pressed",String(!ativo));
    buscar("manual").setAttribute("aria-pressed",String(ativo));
    buscar("escolha").hidden = ativo;
    buscar("ajuda").hidden = !ativo;
    for (const i of [0,1]) buscar("mais"+i).hidden = !ativo;
    if (ativo) desenhar(automaticas());
    calcular();
  }
  agrupar(seletor,Calculo.reacoes,(id,item) => item.titulo || (id==="CH4" ? "Combustão de CH₄(g)" : Object.keys(Dados.reacoes[id][1]).length===1
    ? "Formação de "+formula(id)
    : Object.keys(Dados.reacoes[id][0]).map(formula).join(" + ")));
  seletor.onchange = () => {
    invertida = false;
    calcular();
  };
  buscar("auto").onclick = () => modo(false);
  buscar("manual").onclick = () => modo(true);
  for (const i of [0,1]) buscar("mais"+i).onclick = () => {
    limpar();
    adicionar(i).focus();
  };
  buscar("inverter").onclick = () => {
    if (manual) {
      const anteriores = paineis.map(pai => [...pai.children]);
      paineis[0].replaceChildren(...anteriores[1]);
      paineis[1].replaceChildren(...anteriores[0]);
    } else invertida = !invertida;
    calcular();
  };
  seletor.form.oninput = limpar;
  seletor.form.onsubmit = evento => {
    evento.preventDefault();
    calcular();
  };
  calcular();
})();
