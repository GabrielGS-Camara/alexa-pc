/** Netflix: usa a API interna do player; alterar video.currentTime direto causa o erro M7375. */
(() => {
  const ns = globalThis.__alexaPc;

  const player = () => {
    try {
      const api = globalThis.netflix.appContext.state.playerApp.getAPI().videoPlayer;
      const [sessao] = api.getAllPlayerSessionIds();
      return sessao ? api.getVideoPlayerBySessionId(sessao) : null;
    } catch {
      return null;
    }
  };

  ns.adaptadores.netflix = ns.criarAdaptador({
    servico: 'netflix',

    temVideo() {
      return location.pathname.startsWith('/watch');
    },
    titulo() {
      const el = document.querySelector('[data-uia="video-title"]');
      return el ? el.innerText.replace(/\s+/g, ' ').trim() : document.title.replace(/\s*-\s*Netflix\s*$/i, '');
    },
    obterTempo(v) {
      const p = player();
      return p ? p.getCurrentTime() / 1000 : v.currentTime;
    },
    obterDuracao(v) {
      const p = player();
      const d = p ? p.getDuration() / 1000 : v.duration;
      return Number.isFinite(d) && d > 0 ? d : null;
    },
    definirTempo(_v, segundos) {
      const p = player();
      if (!p) throw new Error('API do player da Netflix indisponível.');
      p.seek(Math.round(segundos * 1000));
    },
    estaTocando(v) {
      const p = player();
      return p ? !p.isPaused() : !v.paused;
    },
    async tocar(v) {
      const p = player();
      if (p) p.play();
      else await v.play();
    },
    pausar(v) {
      const p = player();
      if (p) p.pause();
      else v.pause();
    },
    obterVolume(v) {
      const p = player();
      return Math.round((p ? p.getVolume() : v.volume) * 100);
    },
    definirVolume(v, nivel) {
      const p = player();
      if (p) p.setVolume(nivel / 100);
      else v.volume = nivel / 100;
    },
    estaMudo(v) {
      const p = player();
      return p ? p.isMuted() : v.muted;
    },
    definirMudo(v, mudo) {
      const p = player();
      if (p) p.setMuted(mudo);
      else v.muted = mudo;
    },
  });
})();
