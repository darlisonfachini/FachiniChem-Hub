// O que os experimentos dividem: as caixinhas que trocam de um para outro, a bobina e as cores dos polos.
const Experimentos = (() => {
  const LISTA = [
    ["ima", "Ímã e bobina", "1", '<path d="M3 9h11v8H3zM8.500 9v8"/><ellipse cx="21" cy="13" rx="3" ry="8"/><ellipse cx="27" cy="13" rx="3" ry="8"/>'],
    ["barra", "Barra em trilhos", "2", '<path d="M3 6h28M3 20h28M18 2v22M22 13h8M27 10l3 3-3 3"/>'],
    ["gerador", "Gerador", "3", '<path d="M2 13h8M24 13h8M10 5h14v16H10z"/>'],
    ["fluxo", "Fluxo escrito", "4", '<path d="M4 3v20h27M6 18c4 0 5-12 9-12s4 12 8 12 4-6 7-6"/>'],
    ["bobinas", "Duas bobinas", "5", '<ellipse cx="8" cy="13" rx="4" ry="9"/><ellipse cx="26" cy="13" rx="4" ry="9"/><path d="M14 13h6"/>'],
    ["rmn", "Sinal de RMN", "6", '<path d="M3 13c2-14 4-14 6 0s4 11 6 0 3-7 5 0 3 5 4 0 3-2 7 0"/>']
  ];
  const FIGURAS = {
    linhas: '<ellipse cx="17" cy="14" rx="12" ry="7"/><path d="M14 3.500l5 3.500-5 3"/>', lenz: '<path d="M11 22V5M7 9l4-5 4 5M23 4v17M19 17l4 5 4-5"/>',
    area: '<ellipse cx="17" cy="13" rx="13" ry="7"/><path d="M8 13h18M11 9.500h12M11 16.500h12"/>', vista: '<path d="M5 10V5h6M23 5h6v5M29 16v5h-6M11 21H5v-5"/>'
  };
  const TECLAS = { linhas: "B", lenz: "L", area: "A" };
  const NOMES = { linhas: "Linhas de B", lenz: "Setas de Lenz", area: "Área do fluxo" };
  // mostrar: { linhas, lenz, area }, com as que o experimento tem. mais: outras caixinhas.
  function caixas(app, mostrar, mudar, vista = null, mais = []) {
    const deVer = Object.keys(mostrar).map(id => ({ id, nome: NOMES[id], tecla: TECLAS[id], figura: FIGURAS[id], ligada: mostrar[id], clicar: () => mudar({ ...mostrar, [id]: !mostrar[id] }) }));
    if (vista) deVer.push({ id: "vista", nome: "Vista inicial", tecla: "V", figura: FIGURAS.vista, clicar: vista });
    const grupos = [["Experimento", LISTA.map(([id, nome, tecla, figura]) => ({ id: `e-${id}`, nome, tecla, figura, ligada: app.modo === id, clicar: () => app.irPara(id) }))]];
    if (deVer.length || mais.length) grupos.push(["Mostrar", [...deVer, ...mais]]);
    return grupos;
  }
  // Voltas de raio r em torno de z, de z0 a z1.
  const roda = (r, z, n = 56) => Array.from({ length: n }, (_, k) => [r * Math.cos(2 * Math.PI * k / n), r * Math.sin(2 * Math.PI * k / n), z]);
  function bobina(r, alto, voltas) {
    return Array.from({ length: voltas }, (_, n) => ({ pontos: roda(r, voltas > 1 ? alto * (n / (voltas - 1) - 0.5) : 0), fechado: true }));
  }
  // n pontos igualmente espaçados em uma curva, adiantados de fase (em pontos).
  function andar({ pontos, fechado }, n, fase) {
    const todos = fechado ? [...pontos, pontos[0]] : pontos;
    const total = todos.length - 1;
    return Array.from({ length: n }, (_, k) => {
      const x = (((k + fase) / n) % 1 + 1) % 1 * total;
      const i = Math.min(total - 1, Math.floor(x));
      return todos[i].map((valor, e) => valor + (todos[i + 1][e] - valor) * (x - i));
    });
  }
  // Velocidades do dia a dia: 0,3 m/s vira 30 cm/s.
  const velocidade = (v, algarismos = 2) => (Math.abs(v) >= 0.01 && Math.abs(v) < 0.9995 ? `${Unidades.simples(v * 100, algarismos)} cm/s` : Comum.u(v, "m/s", algarismos));
  return { LISTA, FIGURAS, caixas, bobina, roda, andar, velocidade, NORTE: "#dc8461", SUL: "#719bb8", METAL: "#bcb8b1" };
})();
