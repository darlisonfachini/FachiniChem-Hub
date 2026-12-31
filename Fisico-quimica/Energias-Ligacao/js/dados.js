// NIST, NBS Tables, coluna H, gases a 298,15 K e 1 bar.
 // https://data.nist.gov/od/id/mds2-2124 · https://www.nist.gov/open/license
// Átomos [linha, ΔfH° em kJ/mol]. Moléculas com entalpias de Termoquimica-Reacoes.
const Dados = (() => {
  const atomos = {
    H:[22,217.965], F:[109,78.99], Cl:[164,121.679], Br:[301,111.884],
    I:[392,106.838], O:[5,249.170], N:[827,472.704], C:[1641,716.682]
  };
  const ligacoes = {};
  function incluir(id, nome, linha, h, quantidade = 1) {
    ligacoes[id] = { nome, linha, h, quantidade };
  }
  incluir("H2","H–H",27,0);
  incluir("F2","F–F",120,0);
  incluir("Cl2","Cl–Cl",175,0);
  incluir("Br2","Br–Br",311,30.907);
  incluir("I2","I–I",398,62.438);
  incluir("O2","O=O",15,0);
  incluir("N2","N≡N",835,0);
  incluir("HF","H–F",128,-271.1);
  incluir("HCl","H–Cl",194,-92.307);
  incluir("HBr","H–Br",326,-36.4);
  incluir("HI","H–I",428,26.48);
  incluir("H2O","O–H",42,-241.818,2);
  incluir("NH3","N–H",860,-46.11,3);
  incluir("CH4","C–H",1668,-74.81,4);
  incluir("CO2","C=O",1652,-393.509,2);

  const reacoes = {
    HCl:[{H2:1,Cl2:1},{HCl:2}],
    HF:[{H2:1,F2:1},{HF:2}],
    HBr:[{H2:1,Br2:1},{HBr:2}],
    HI:[{H2:1,I2:1},{HI:2}],
    H2O:[{H2:2,O2:1},{H2O:2}],
    NH3:[{N2:1,H2:3},{NH3:2}],
    CH4:[{CH4:1,O2:2},{CO2:1,H2O:2}]
  };
  const halogenios = ["F","Cl","Br","I"];
  halogenios.forEach((x,i) => {
    for (const y of halogenios.slice(i+1)) {
      reacoes[x+y] = [{[x+"2"]:1,["H"+y]:2},{["H"+x]:2,[y+"2"]:1}];
    }
  });
  return { atomos, ligacoes, reacoes };
})();
