/** Seletores dos botões "pular" e "próximo" por serviço. Ajuste aqui quando os sites mudarem. */
(() => {
  const ns = globalThis.__alexaPc;

  ns.seletores = {
    textos: {
      pular: /\b(pular|skip|ignorar)\b/i,
      pularExcluir: /conte[uú]do|content|navega|main/i,
      proximo: /pr[oó]ximo epis[oó]dio|next episode|pr[oó]ximo v[ií]deo|assistir ao pr[oó]ximo|up next|a seguir/i,
      proximoExcluir: null,
    },
    youtube: {
      pular: ['.ytp-skip-ad-button', '.ytp-ad-skip-button-modern', '.ytp-ad-skip-button', '.ytp-ad-skip-button-container button'],
      proximo: ['.ytp-next-button'],
    },
    netflix: {
      pular: ['[data-uia="player-skip-intro"]', '[data-uia="player-skip-recap"]', '[data-uia="player-skip-preplay"]', '.watch-video--skip-content-button'],
      proximo: ['[data-uia="next-episode-seamless-button"]', '[data-uia="next-episode-seamless-button-draining"]', '[data-uia="control-next"]'],
    },
    prime: {
      pular: ['.atvwebplayersdk-skipelement-button', '[class*="skipelement-button"]', '.adSkipButton', '[class*="adSkipButton"]'],
      proximo: ['.atvwebplayersdk-nextupcard-button', '[class*="nextupcard-button"]'],
    },
    max: {
      pular: ['[data-testid="player-ux-skip-button"]', '[data-testid*="skip"]', 'button[class*="SkipButton"]'],
      proximo: ['[data-testid="player-ux-up-next-button"]', '[data-testid*="up-next"] button', '[data-testid*="next-episode"]'],
    },
    disney: {
      pular: ['.skip__button', '[data-testid="skip-intro-button"]', '[data-testid="skip-recap-button"]', '[data-testid*="skip"]'],
      proximo: ['[data-testid="up-next-play-button"]', '[data-testid*="next-episode"]', '.up-next-play-button'],
    },
    generico: { pular: [], proximo: [] },
  };
})();
