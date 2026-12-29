// Que experimento é este: pelo programa de pulsos, pelo título e pelos núcleos.
const Experimento = (() => {
  const NOMES = ["HSQC", "HSQC editado", "HMQC", "HMBC", "COSY", "TOCSY", "NOESY", "ROESY", "J-resolvido", "INADEQUATE", "Outro"];
  const PSEUDO = /ledbp|stebp|dosy|diff|t1ir|t1rho|t2|cpmg|invrec|satrec|^t1$|kinetic/i;
  const REGRAS = [
    [/h2bc|hmbc/i, "HMBC"],
    [/hsqc.*(ed|me)|hsqc-?me/i, "HSQC editado"],
    [/hsqc/i, "HSQC"],
    [/hmqc/i, "HMQC"],
    [/inad|adeq/i, "INADEQUATE"],
    [/jres|j-?res/i, "J-resolvido"],
    [/roesy/i, "ROESY"],
    [/noesy/i, "NOESY"],
    [/tocsy|mlev|dipsi|hohaha/i, "TOCSY"],
    [/cosy/i, "COSY"],
  ];

  function reconhecer(programa, titulo, n2, n1) {
    for (const texto of [programa, titulo]) {
      const t = texto ?? "";
      // "hsqcetgp" tem "et", não "ed": editado é o "edet" dos programas da Bruker.
      for (const [regra, nome] of REGRAS) {
        if (!regra.test(t)) continue;
        if (nome === "HSQC editado" && !/hsqc\w*ed(et|gp|ph)|hsqc-?me/i.test(t)) continue;
        return nome;
      }
    }
    return n2 && n2 === n1 ? "COSY" : "Outro";
  }

  // No J-resolvido, F1 é o acoplamento: em Hz, com zero no meio.
  function ajustarEixos(e) {
    if (e.nome !== "J-resolvido") return e;
    const { f1 } = e;
    const meio = f1.ini + (f1.n / 2) * f1.passo;
    e.f1 = { ...f1, ini: (f1.ini - meio) * f1.mhz, passo: f1.passo * f1.mhz, unidade: "Hz", nuc: "J" };
    return e;
  }

  const pseudo = (programa) => PSEUDO.test(programa ?? "");
  const eHsqc = (nome) => /^HSQC|^HMQC/.test(nome);
  const homonuclear = (e) => e.f2.nuc === e.f1.nuc && e.nome !== "INADEQUATE";
  return { NOMES, reconhecer, ajustarEixos, pseudo, eHsqc, homonuclear };
})();
