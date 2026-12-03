/** Disney+: o <video> pode ficar dentro de shadow DOM; o núcleo já procura em shadow roots abertos. */
(() => {
  const ns = globalThis.__alexaPc;

  ns.adaptadores.disney = ns.criarAdaptador({
    servico: 'disney',

    temVideo() {
      return /\/(video|play)\b/.test(location.pathname) || Boolean(this.video());
    },
  });
})();
