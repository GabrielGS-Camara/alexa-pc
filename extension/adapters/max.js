/** HBO Max: player padrão HTML5; só os seletores de botões são específicos. */
(() => {
  const ns = globalThis.__alexaPc;

  ns.adaptadores.max = ns.criarAdaptador({
    servico: 'max',

    temVideo() {
      return location.pathname.startsWith('/video') || Boolean(this.video());
    },
  });
})();
