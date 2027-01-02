// O teclado: a marca que anda pela grade, as setas nas peças, os atalhos e o Esc.
const Teclado = (() => {
  const SETAS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  // atalhos: [[caixinha, nome, tecla]]. Devolve o que os botões sobre as peças fazem com as setas.
  function ligar(app, { canvas, ficha, recado, malha, conjunto, atalhos, usarCaixa, voltarNoTempo }) {
    function moverComSetas(evento) {
      const passo = SETAS[evento.key];
      const { id } = evento.currentTarget.dataset;
      if (evento.key === "Delete" || evento.key === "Backspace") {
        evento.preventDefault();
        evento.stopPropagation();
        app.apagar(id);
        canvas.focus({ preventScroll: true });
      }
      if (!passo) return;
      evento.preventDefault();
      app.escolhida = id;
      app.trocarPeca(id, Pecas.mover(app.daId(id), ...passo));
    }
    canvas.addEventListener("keydown", evento => {
      const passo = SETAS[evento.key];
      if (passo) {
        evento.preventDefault();
        if (app.malha) malha.mover(...passo);
        else moverCursor(...passo);
        app.pedir();
      } else if (evento.key === "Enter" || evento.key === " ") {
        evento.preventDefault();
        if (app.malha) malha.escolher(app.malha.cursor);
        else if (app.soOlhar()) return;
        else usarCursor();
        app.pedir();
      }
    });
    function moverCursor(dx, dy) {
      const { cursor } = app;
      if (!cursor.vivo) {
        cursor.vivo = true;
        [cursor.x, cursor.y] = app.vista.ponto(app.vista.largura / 2, app.vista.altura / 2);
      }
      cursor.x += dx;
      cursor.y += dy;
      const [x, y] = app.vista.paraTela(cursor.x, cursor.y);
      if (x < 30 || y < 30 || x > app.vista.largura - 30 || y > app.vista.altura - 30) {
        app.vista.arrastar(-dx * app.vista.px, -dy * app.vista.px);
        app.mudouVista();
      }
      if (cursor.de) verPreviaDoCursor();
    }
    function verPreviaDoCursor() {
      const { cursor } = app;
      const peca = { tipo: app.caixa, x1: cursor.de[0], y1: cursor.de[1], x2: cursor.x, y2: cursor.y };
      app.previa = Pecas.comprimento(peca) ? { peca, serve: app.serve(peca) === "" } : null;
    }
    function usarCursor() {
      const { cursor } = app;
      if (!cursor.vivo) return moverCursor(0, 0);
      if (app.caixa?.startsWith("terminal")) return app.porTerminal(app.caixa.at(-1), cursor.x, cursor.y);
      if (app.caixa && app.caixa !== "apagar") {
        if (!cursor.de) {
          cursor.de = [cursor.x, cursor.y];
          return app.avisar("Começo marcado. Leve a marca até o fim da peça e aperte Enter.");
        }
        const [x1, y1] = cursor.de;
        cursor.de = null;
        app.previa = null;
        recado.textContent = "";
        // Enter duas vezes no mesmo lugar é como um clique.
        if (x1 === cursor.x && y1 === cursor.y && app.usarSobre(...app.vista.paraTela(x1, y1))) return undefined;
        return app.colocar({ tipo: app.caixa, x1, y1, x2: cursor.x, y2: cursor.y });
      }
      const alvo = Circuito.sob(app, ...app.vista.paraTela(cursor.x, cursor.y));
      const peca = alvo?.peca || app.desenho.pecas.find(cada => Pecas.naPonta(cada, cursor.x, cursor.y));
      if (!peca) return app.avisar("Não há peça sob a marca.");
      return app.caixa === "apagar" ? app.apagar(peca.id) : app.abrirFicha(peca.id, true);
    }
    document.addEventListener("keydown", evento => {
      const digitando = evento.target.closest?.("input, select, textarea");
      const tecla = evento.key.toLowerCase();
      if ((evento.ctrlKey || evento.metaKey) && !evento.altKey && !digitando && (tecla === "z" || tecla === "y")) {
        evento.preventDefault();
        voltarNoTempo(tecla === "y" || evento.shiftKey ? "refazer" : "desfazer");
        return;
      }
      if (evento.key === "Escape") return largar();
      if (digitando || evento.ctrlKey || evento.metaKey || evento.altKey) return;
      if (evento.key === "Delete" && app.escolhida && !app.soOlhar()) return app.apagar(app.escolhida);
      const item = atalhos.find(([, , atalho]) => atalho.toLowerCase() === tecla);
      if (item && item[2].length === 1) usarCaixa(item[0]);
    });
    // Esc: um passo de cada vez.
    function largar() {
      if (app.previa || app.cursor.de) {
        app.previa = null;
        app.cursor.de = null;
        app.pedir();
      } else if (app.ficha) app.fecharFicha(ficha.contains(document.activeElement));
      else if (app.caixa) {
        app.caixa = null;
        app.acesos = null;
        app.mostrar();
      } else if (conjunto.soOlhar()) {
        conjunto.largarPalco();
        app.mostrar();
      } else app.soltarEscolha();
    }
    return moverComSetas;
  }
  return { ligar };
})();
