// A lista de sinais que a pessoa digita: δ, número de H e tabela de J. Sem tela.
const Sinais = (() => {
  const LETRAS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const MAX_H = 60;
  // Abaixo desta razão entre Δν e J, o efeito telhado já se vê.
  const SEGUNDA_ORDEM = 10;

  const simetrica = (n, pares) => {
    const J = Array.from({ length: n }, () => Array(n).fill(0));
    for (const [a, b, j] of pares) J[a][b] = J[b][a] = j;
    return J;
  };
  const EXEMPLOS = [
    { nome: "etila", itens: [{ delta: 4.12, n: 2 }, { delta: 1.26, n: 3 }], J: simetrica(2, [[0, 1, 7.1]]) },
    { nome: "AB", itens: [{ delta: 7.2, n: 1 }, { delta: 7.06, n: 1 }], J: simetrica(2, [[0, 1, 8.5]]) },
    {
      nome: "ABX",
      itens: [{ delta: 7.3, n: 1 }, { delta: 7.22, n: 1 }, { delta: 5.6, n: 1 }],
      J: simetrica(3, [[0, 1, 8.4], [0, 2, 2.1], [1, 2, 6.3]]),
    },
    {
      // Um anel de benzeno com dois grupos diferentes em para.
      nome: "AA′XX′",
      itens: [{ delta: 7.25, n: 1 }, { delta: 7.25, n: 1 }, { delta: 6.9, n: 1 }, { delta: 6.9, n: 1 }],
      J: simetrica(4, [[0, 1, 2.5], [0, 2, 8.5], [0, 3, 0.4], [1, 2, 0.4], [1, 3, 8.5], [2, 3, 2.6]]),
    },
  ];

  // Aceita vírgula ou ponto. Devolve null se o texto não é um número.
  function lerNumero(texto) {
    const limpo = String(texto).trim().replace(",", ".").replace("−", "-");
    return /^-?\d+(\.\d*)?$|^-?\.\d+$/.test(limpo) ? Number(limpo) : null;
  }

  const letra = (k) => LETRAS[k % 26] + (k < 26 ? "" : Math.floor(k / 26) + 1);

  // O motivo para não aceitar o valor, ou null.
  const recusaDelta = (valor) => (valor === null || valor < -20 || valor > 40 ? "O δ precisa ser um número entre −20 e 40 ppm." : null);
  const recusaJ = (valor) => (valor === null || Math.abs(valor) > 100 ? "O J precisa ser um número entre −100 e 100 Hz." : null);

  function criar(lista = [], tabela = simetrica(lista.length, [])) {
    const itens = lista.map(({ delta, n, trocavel = false }, k) => ({ letra: letra(k), delta, n, trocavel }));
    const J = tabela.map((linha) => [...linha]);

    function acrescentar() {
      let k = 0;
      while (itens.some((item) => item.letra === letra(k))) k++;
      itens.push({ letra: letra(k), delta: 1, n: 1, trocavel: false });
      for (const linha of J) linha.push(0);
      J.push(Array(itens.length).fill(0));
    }

    function remover(i) {
      itens.splice(i, 1);
      J.splice(i, 1);
      for (const linha of J) linha.splice(i, 1);
    }

    // Devolvem o motivo da recusa, ou null. Um valor recusado não muda nada.
    function mudar(i, campo, texto) {
      const valor = lerNumero(texto);
      if (campo === "delta") {
        const motivo = recusaDelta(valor);
        if (motivo) return motivo;
      } else if (!Number.isInteger(valor) || valor < 1 || valor > MAX_H) {
        return `O número de H precisa ser inteiro, de 1 a ${MAX_H}.`;
      }
      itens[i][campo] = valor;
      return null;
    }

    function mudarJ(i, j, texto) {
      const valor = texto.trim() === "" ? 0 : lerNumero(texto);
      const motivo = recusaJ(valor);
      if (motivo) return motivo;
      J[i][j] = J[j][i] = valor;
      return null;
    }

    return { itens, J, acrescentar, remover, mudar, mudarJ };
  }

  // Para cada sinal, o número do conjunto de sinais acoplados entre si a que ele pertence.
  function partes(J) {
    const parte = J.map((_, k) => k);
    for (let a = 0; a < J.length; a++) {
      for (let b = 0; b < a; b++) {
        if (!J[a][b] || parte[a] === parte[b]) continue;
        const [sai, fica] = [parte[a], parte[b]];
        parte.forEach((p, k) => p === sai && (parte[k] = fica));
      }
    }
    return parte;
  }

  // O par acoplado de menor Δν/J, quando ele foge da primeira ordem: { a, b, distancia, j, razao }.
  // Dois sinais de mesmo δ só contam se têm J diferentes com um terceiro (AA′XX′) e se um chega ao outro
  // por acoplamentos; sem isso, o J entre eles não aparece no espectro.
  function segundaOrdem(grupos, J, campo) {
    let pior = null;
    const parte = partes(J);
    // Se todos os sinais acoplados entre si têm o mesmo δ, como no benzeno, o J não aparece.
    const uniforme = grupos.map((g, k) => grupos.every((h, c) => parte[c] !== parte[k] || h.delta === g.delta));
    for (let a = 0; a < grupos.length; a++) {
      for (let b = a + 1; b < grupos.length; b++) {
        const j = Math.abs(J[a][b]);
        const distancia = Math.abs(grupos[a].delta - grupos[b].delta) * campo;
        if (distancia < 1e-6) {
          const iguais = grupos.every((_, c) => c === a || c === b || J[a][c] === J[b][c]);
          if (iguais || uniforme[a] || parte[a] !== parte[b]) continue;
        } else if (!j) continue;
        const razao = distancia < 1e-6 ? 0 : distancia / j;
        if (razao < SEGUNDA_ORDEM && (!pior || razao < pior.razao)) pior = { a, b, distancia, j, razao };
      }
    }
    return pior;
  }

  return { criar, lerNumero, recusaDelta, recusaJ, partes, segundaOrdem, letra, EXEMPLOS };
})();
