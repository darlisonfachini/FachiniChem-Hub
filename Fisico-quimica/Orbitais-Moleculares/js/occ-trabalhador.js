// Roda o OCC em um worker, para a página não travar durante a conta.
const Occ = (() => {
  // Esta função vira o texto do worker: não pode usar nada de fora dela.
  function dentroDoWorker() {
    let modulo;
    let onda;
    // O OCC devolve uma energia mesmo sem convergir. O único aviso é uma linha do registro.
    let convergiu = true;
    let contaAtual; // "id" da conta em andamento, para a página saber de quem é cada etapa
    // No nível INFO, o OCC escreve uma linha por etapa: número, energia, mudança relativa, erro e segundos.
    const ETAPA = /^\s+(\d+)\s+(-?\d+\.\d+)\s+(\S+)\s+(\S+)\s+(\S+)\s*$/;
    const ler = linha => {
      if (/did not converge/i.test(linha)) convergiu = false;
      const partes = linha.match(ETAPA);
      if (partes && contaAtual !== undefined) {
        const [numero, energia, , erro, segundos] = partes.slice(1).map(Number);
        self.postMessage({ id: contaAtual, etapa: { numero, energia, erro, segundos } });
      }
    };

    const abrir = async texto => {
      const bytes = Uint8Array.from(atob(texto), letra => letra.charCodeAt(0));
      const fluxo = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
      return new Response(fluxo).arrayBuffer();
    };

    async function iniciar({ codigo, wasm, dados }) {
      const [textoCodigo, binario, pacote] = await Promise.all([codigo, wasm, dados].map(abrir));
      (0, eval)(new TextDecoder().decode(textoCodigo) + "\nself.createOccModule = createOccModule;");
      modulo = await self.createOccModule({ locateFile: nome => nome, print: ler, printErr: ler, wasmBinary: binario, getPreloadedPackage: () => pacote });
      modulo.setLogLevel(modulo.LogLevel.INFO); // é dele que saem as etapas
      modulo.setNumThreads(1); // obrigatório: também ajusta a pilha usada pelo DFT
      modulo.setDataDirectory("/");
    }

    // "precisao" diz quando parar: { energia, erro }, mudança relativa da energia e erro do campo.
    function calcular({ xyz, metodo, base, carga = 0, precisao }, id) {
      const inicio = performance.now();
      const molecula = modulo.Molecule.fromXyzString(xyz);
      const funcoes = modulo.AOBasis.load(molecula.atoms(), base);
      // A STO-3G e a def2-SVP são definidas com 5 funções d; sem isto, o OCC usa 6. As 6-31G são definidas com 6.
      if (!base.startsWith("6-31g")) funcoes.setPure(true);
      const restrito = modulo.SpinorbitalKind.Restricted;
      const scf = metodo === "hf"
        ? new modulo.HartreeFockSCF(new modulo.HartreeFock(funcoes), restrito)
        : new modulo.KohnShamSCF(new modulo.DFT(metodo, funcoes), restrito);
      scf.setChargeMultiplicity(carga, 1);
      if (precisao) {
        const limites = scf.convergenceSettings;
        limites.energyThreshold = precisao.energia;
        limites.commutatorThreshold = precisao.erro;
        scf.convergenceSettings = limites;
      }
      convergiu = true;
      contaAtual = id;
      let energia;
      try {
        energia = scf.run();
      } finally {
        contaAtual = undefined;
      }
      if (!convergiu) throw new Error("A conta não convergiu. Não há resultado para mostrar.");
      onda = scf.wavefunction();
      const niveis = onda.orbitalEnergies();
      return {
        energia,
        funcoes: funcoes.nbf(),
        ocupados: onda.molecularOrbitals.numAlpha,
        orbitais: Array.from({ length: niveis.size() }, (_, i) => niveis.get(i)),
        segundos: (performance.now() - inicio) / 1000
      };
    }

    // Orbital contado a partir de 0. A grade do OCC tem passo fixo de 0,2 bohr e, sem setOrigin,
    // começa em -5 bohr: moléculas maiores sairiam cortadas. Por isso a caixa é calculada aqui.
    function cubo({ orbital, xyz, margem = 5 }) {
      const bohr = 1.8897261246;
      const atomos = xyz.trim().split(/\r?\n/).slice(2).map(linha => linha.trim().split(/\s+/).slice(1, 4).map(Number));
      const eixos = [0, 1, 2].map(i => atomos.map(atomo => atomo[i] * bohr));
      const origem = eixos.map(valores => Math.min(...valores) - margem);
      const pontos = eixos.map((valores, i) => Math.ceil((Math.max(...valores) + margem - origem[i]) / 0.2) + 1);
      // Cada ponto vira uns 13 caracteres de texto: uma caixa grande demais esgotaria a memória do navegador.
      if (pontos.reduce((a, b) => a * b) > 4e6) throw new Error("A molécula é comprida demais para o desenho em 3D. As energias continuam valendo.");
      const conta = new modulo.VolumeCalculator();
      const opcoes = new modulo.VolumeGenerationParameters();
      conta.setWavefunction(onda);
      opcoes.property = modulo.VolumePropertyKind.MO;
      opcoes.moNumber = orbital;
      opcoes.setSteps(...pontos);
      opcoes.setOrigin(...origem);
      const volume = conta.computeVolume(opcoes);
      const texto = conta.volumeAsCubeString(volume);
      // A soma de ψ² vezes o volume de cada ponto deve dar perto de 1.
      const norma = volume.getData().reduce((soma, valor) => soma + valor * valor, 0) * 0.2 ** 3;
      [volume, opcoes, conta].forEach(objeto => objeto.delete());
      return { texto, norma, pontos };
    }

    self.onmessage = async ({ data: { id, pedido, valor } }) => {
      try {
        self.postMessage({ id, resposta: await { iniciar, calcular, cubo }[pedido](valor, id) });
      } catch (erro) {
        // Um erro vindo do C++ chega como número ou como WebAssembly.Exception.
        const deC = modulo && (typeof erro === "number" || erro instanceof (WebAssembly.Exception || Error));
        self.postMessage({ id, erro: deC && !(erro instanceof Error) ? modulo.getExceptionMessage(erro)[1] : String(erro && erro.message || erro) });
      }
    };
  }

  let trabalhador;
  let proximo = 0;
  const esperando = new Map();

  function pedir(pedido, valor, aoAvancar) {
    return new Promise((certo, errado) => {
      const id = proximo++;
      esperando.set(id, { certo, errado, aoAvancar });
      trabalhador.postMessage({ id, pedido, valor });
    });
  }

  function iniciar(dados) {
    const endereco = URL.createObjectURL(new Blob([`(${dentroDoWorker})()`], { type: "text/javascript" }));
    trabalhador = new Worker(endereco);
    trabalhador.onmessage = ({ data }) => {
      const { certo, errado, aoAvancar } = esperando.get(data.id);
      if (data.etapa) {
        if (aoAvancar) aoAvancar(data.etapa);
        return;
      }
      esperando.delete(data.id);
      if (data.erro) errado(new Error(data.erro));
      else certo(data.resposta);
    };
    // Falta de memória ou falha ao abrir o worker não passam pelo "catch" de dentro dele.
    trabalhador.onerror = evento => {
      evento.preventDefault();
      encerrar("A conta parou por uma falha do navegador. Tente uma molécula ou uma base menor.");
    };
    return pedir("iniciar", dados);
  }

  // Uma conta em andamento não pode ser interrompida por dentro: o worker é encerrado. Depois, use "iniciar" de novo.
  function encerrar(motivo) {
    if (trabalhador) trabalhador.terminate();
    trabalhador = null;
    const pendentes = [...esperando.values()];
    esperando.clear();
    // Chamado por um botão, "motivo" seria o evento do clique.
    const mensagem = typeof motivo === "string" ? motivo : "A conta foi cancelada.";
    pendentes.forEach(({ errado }) => errado(new Error(mensagem)));
  }

  return {
    iniciar,
    encerrar,
    calcular: (valor, aoAvancar) => pedir("calcular", valor, aoAvancar),
    cubo: valor => pedir("cubo", valor)
  };
})();
