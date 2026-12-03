/** YouTube: usa a API do #movie_player quando disponível (mantém a UI de volume/tempo em sincronia). */
(() => {
  const ns = globalThis.__alexaPc;
  const PAGINAS_VIDEO = /^\/(watch|live|shorts|embed)\b/;

  const player = () => {
    const el = document.getElementById(location.pathname.startsWith('/shorts') ? 'shorts-player' : 'movie_player');
    return el && typeof el.getCurrentTime === 'function' ? el : null;
  };

  ns.adaptadores.youtube = ns.criarAdaptador({
    servico: 'youtube',

    video() {
      const v = document.querySelector(location.pathname.startsWith('/shorts') ? '#shorts-player video' : '#movie_player video.html5-main-video');
      return v || ns.util.videoPrincipal();
    },
    temVideo() {
      return PAGINAS_VIDEO.test(location.pathname);
    },
    estaTocando(v) {
      const estado = player()?.getPlayerState?.();
      return estado === undefined ? !v.paused && !v.ended : estado === 1 || estado === 3;
    },
    obterTempo(v) {
      return player()?.getCurrentTime() ?? v.currentTime;
    },
    obterDuracao(v) {
      const d = player()?.getDuration();
      return d > 0 ? d : Number.isFinite(v.duration) ? v.duration : null;
    },
    definirTempo(v, segundos) {
      const p = player();
      if (p) p.seekTo(segundos, true);
      else v.currentTime = segundos;
    },
    async tocar(v) {
      const p = player();
      if (p) p.playVideo();
      else await v.play();
    },
    pausar(v) {
      const p = player();
      if (p) p.pauseVideo();
      else v.pause();
    },
    obterVolume(v) {
      return player()?.getVolume() ?? Math.round(v.volume * 100);
    },
    definirVolume(v, nivel) {
      const p = player();
      if (p) p.setVolume(nivel);
      else v.volume = nivel / 100;
    },
    estaMudo(v) {
      return player()?.isMuted() ?? v.muted;
    },
    definirMudo(v, mudo) {
      const p = player();
      if (p) mudo ? p.mute() : p.unMute();
      else v.muted = mudo;
    },
    proximo_episodio() {
      const p = player();
      if (this.clicarBotao('proximo')) return ns.util.ok('Indo para o próximo vídeo.');
      if (p?.nextVideo) {
        p.nextVideo();
        return ns.util.ok('Indo para o próximo vídeo.');
      }
      return ns.util.falha('Não há próximo vídeo.');
    },
  });
})();
