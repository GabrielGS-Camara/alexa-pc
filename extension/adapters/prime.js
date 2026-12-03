/** Prime Video: há vários <video> na página; o núcleo escolhe o visível e maior. */
(() => {
  const ns = globalThis.__alexaPc;

  ns.adaptadores.prime = ns.criarAdaptador({
    servico: 'prime',

    titulo() {
      const el = document.querySelector('.atvwebplayersdk-title-text');
      return el?.textContent?.trim() || ns.adaptadores.generico.titulo.call(this);
    },
  });
})();
