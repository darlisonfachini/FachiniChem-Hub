const Calculo = (() => {
  const R = 8.314462618 / 100;
  const deslocamento = 273.15;
  function erro(campo, mensagem) {
    throw Object.assign(new Error(mensagem), { campo });
  }
  function numero(texto, campo) {
    const valor = Numeros.ler(texto);
    // Um número pequeno demais para o JavaScript vira 0. Melhor recusar do que calcular com zero.
    const sumiu = valor === 0 && /[1-9]/.test(Numeros.partes(texto)?.numero || "");
    if (valor === null || sumiu) erro(campo, "Digite um número finito, sem unidade.");
    return valor;
  }

  function ponto({rt,a,b},vm) {
    const ideal = rt / vm;
    if (vm <= b) return {vm,ideal,real:null,z:null};
    const real = rt / (vm-b) - a / vm ** 2;
    const z = real / ideal;
    const desvio = Math.abs(z-1) < 1e-12 ? 0 : (z-1)*100;
    // Comparar os dois termos da derivada evita classificar o ponto crítico como instável.
    const atracao = 2*a/vm**3;
    const repulsao = rt/(vm-b)**2;
    const razao = atracao/repulsao;
    const horizontal = Math.abs(razao-1) <= 1e-12;
    const estado = horizontal ? (Math.abs(vm/(3*b)-1)<1e-8 ? "critico" : "extremo")
      : razao > 1 ? "instavel" : "decrescente";
    return {vm,ideal,real,z,desvio,estado,positivo:real>0};
  }
  function resolver(dados) {
    const {tc,pc,n,v,unidade} = dados;
    if (!["K","°C"].includes(unidade)) erro("unidade","Escolha a unidade K ou °C.");
    const t = dados.t + (unidade === "°C" ? deslocamento : 0);
    if (!(t>0)) erro("t","A temperatura deve ser superior a 0 K (−273,15 °C).");
    for (const [id,valor] of Object.entries({t,tc,pc,n,v})) {
      if (!(valor>=1e-9 && valor<=1e9)) erro(id,"Use um valor positivo na faixa de 10⁻⁹ a 10⁹ nas unidades indicadas, com temperaturas em K.");
    }
    const a = 27*(R*tc)**2/(64*pc);
    const b = R*tc/(8*pc);
    const parametros = {t,tc,pc,n,v,a,b,rt:R*t};
    return {...parametros,...ponto(parametros,v/n)};
  }
  function limites(r) {
    if (r.t>r.tc) return [];
    if (r.t===r.tc) return [3*r.b];
    // Com u = b/Vₘ, dP/dVₘ = 0 equivale a 27u(1-u)²/4 = T/Tc.
    function raiz(esquerda,direita,crescente) {
      for (let i=0;i<120;i++) {
        const u = (esquerda+direita)/2;
        if ((27*u*(1-u)**2/4 < r.t/r.tc) === crescente) esquerda = u;
        else direita = u;
      }
      return r.b/((esquerda+direita)/2);
    }
    return [raiz(1/3,1,false),raiz(0,1/3,true)];
  }
  return {numero,resolver,ponto,limites,R,deslocamento};
})();
