/** Adaptador base: controla o <video> principal; serviços sobrescrevem só o que diferir. */
(() => {
  const ns = globalThis.__alexaPc;
  const u = ns.util;
  const SEGUNDOS_POR_SETA = 5;

  const generico = {
    servico: 'generico',

    video() {
      return u.videoPrincipal();
    },

    temVideo() {
      return Boolean(this.video());
    },

    titulo() {
      return document.title.replace(/\s*[-|]\s*(YouTube|Netflix|Prime Video|Max|HBO Max|Disney\+)\s*$/i, '').trim();
    },

    obterTempo(v) {
      return v.currentTime;
    },
    obterDuracao(v) {
      return Number.isFinite(v.duration) ? v.duration : null;
    },
    definirTempo(v, segundos) {
      v.currentTime = segundos;
    },
    estaTocando(v) {
      return !v.paused && !v.ended;
    },
    async tocar(v) {
      await v.play();
    },
    pausar(v) {
      v.pause();
    },
    obterVolume(v) {
      return Math.round(v.volume * 100);
    },
    definirVolume(v, nivel) {
      v.volume = nivel / 100;
    },
    estaMudo(v) {
      return v.muted;
    },
    definirMudo(v, mudo) {
      v.muted = mudo;
    },

    status() {
      const v = this.video();
      const base = { servico: this.servico, titulo: this.titulo(), temVideo: Boolean(v) && this.temVideo() };
      if (!base.temVideo) return u.ok('Sem vídeo.', base);
      return u.ok('Status obtido.', {
        ...base,
        tocando: this.estaTocando(v),
        tempo: Math.round(this.obterTempo(v)),
        duracao: this.obterDuracao(v) === null ? null : Math.round(this.obterDuracao(v)),
        volume: this.obterVolume(v),
        mudo: this.estaMudo(v),
      });
    },

    seek({ segundos, absoluto = false }) {
      const v = this.video();
      if (!v) {
        if (absoluto) return u.falha('Nenhum vídeo encontrado na página.');
        const repeticoes = Math.max(1, Math.round(Math.abs(segundos) / SEGUNDOS_POR_SETA));
        return { ok: true, mensagem: `Enviando ${repeticoes} seta(s).`, fallbackTecla: { tecla: segundos >= 0 ? 'ArrowRight' : 'ArrowLeft', repeticoes } };
      }
      const duracao = this.obterDuracao(v);
      const atual = this.obterTempo(v);
      const alvoBruto = absoluto ? segundos : atual + segundos;
      const alvo = u.limitar(alvoBruto, 0, duracao ? Math.max(0, duracao - 1) : Number.MAX_SAFE_INTEGER);
      this.definirTempo(v, alvo);
      const acao = absoluto ? 'Foi para' : segundos >= 0 ? `Avançou ${u.descreverDuracao(segundos)}, agora em` : `Voltou ${u.descreverDuracao(segundos)}, agora em`;
      return u.ok(`${acao} ${u.formatarTempo(alvo)}${duracao ? ` de ${u.formatarTempo(duracao)}` : ''}.`, { tempo: Math.round(alvo) });
    },

    async play_pause({ estado = 'alternar' }) {
      const v = this.video();
      if (!v) return { ok: true, mensagem: 'Sem vídeo acessível; usando tecla de espaço.', fallbackTecla: { tecla: ' ' } };
      const tocar = estado === 'play' || (estado === 'alternar' && !this.estaTocando(v));
      if (tocar) {
        try {
          await this.tocar(v);
        } catch {
          return { ok: true, mensagem: 'Reproduzindo.', fallbackTecla: { tecla: 'k' } };
        }
        return u.ok('Reproduzindo.');
      }
      this.pausar(v);
      return u.ok('Pausado.');
    },

    volume({ delta, nivel }) {
      const v = this.video();
      if (!v) return u.falha('Nenhum vídeo encontrado na página.');
      const atual = this.obterVolume(v);
      const novo = Math.round(u.limitar(nivel ?? atual + delta, 0, 100));
      this.definirVolume(v, novo);
      if (novo > 0 && this.estaMudo(v)) this.definirMudo(v, false);
      return u.ok(`Volume em ${novo}%.`, { volume: novo });
    },

    mudo({ estado = 'alternar' }) {
      const v = this.video();
      if (!v) return { ok: true, mensagem: 'Sem vídeo acessível; usando tecla m.', fallbackTecla: { tecla: 'm' } };
      const novo = estado === 'ligar' ? true : estado === 'desligar' ? false : !this.estaMudo(v);
      this.definirMudo(v, novo);
      return u.ok(novo ? 'Som desligado.' : 'Som ligado.', { mudo: novo });
    },

    clicarBotao(tipo) {
      const seletores = ns.seletores[this.servico]?.[tipo] || [];
      const el = u.clicarPorSeletores(seletores);
      if (el) return el;
      const t = ns.seletores.textos;
      return u.clicarPorTexto(t[tipo], { excluir: t[`${tipo}Excluir`], video: this.video() });
    },

    proximo_episodio() {
      return this.clicarBotao('proximo') ? u.ok('Indo para o próximo episódio.') : u.falha('Botão de próximo episódio não encontrado.');
    },

    pular_abertura() {
      return this.clicarBotao('pular') ? u.ok('Pulado.') : u.falha('Nenhum botão de pular visível agora.');
    },

    tela_cheia() {
      return { ok: true, mensagem: document.fullscreenElement ? 'Saindo da tela cheia.' : 'Entrando em tela cheia.', fallbackTecla: { tecla: 'f' } };
    },
  };

  ns.adaptadores.generico = generico;
  ns.criarAdaptador = (sobrescritas) => Object.assign(Object.create(generico), sobrescritas);
})();
