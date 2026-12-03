/** Atende pedidos da ponte (mundo isolado) via postMessage e despacha para o adaptador do site atual. */
(() => {
  const ns = globalThis.__alexaPc;
  const CANAL = 'alexa-pc';
  const ACOES = new Set(['status', 'seek', 'play_pause', 'volume', 'mudo', 'proximo_episodio', 'pular_abertura', 'tela_cheia']);

  function adaptadorAtual() {
    const host = location.hostname;
    if (host.endsWith('youtube.com')) return ns.adaptadores.youtube;
    if (host.endsWith('netflix.com')) return ns.adaptadores.netflix;
    if (host.endsWith('primevideo.com') || /(^|\.)amazon\.com(\.br)?$/.test(host)) return ns.adaptadores.prime;
    if (host.endsWith('max.com') || host.endsWith('hbomax.com')) return ns.adaptadores.max;
    if (host.endsWith('disneyplus.com')) return ns.adaptadores.disney;
    return ns.adaptadores.generico;
  }

  async function atender(evento) {
    const msg = evento.data;
    if (evento.source !== window || !msg || msg.canal !== CANAL || msg.direcao !== 'pedido') return;
    let resultado;
    try {
      if (!ACOES.has(msg.acao)) throw new Error(`Ação não suportada: ${msg.acao}`);
      resultado = await adaptadorAtual()[msg.acao](msg.args || {});
    } catch (erro) {
      resultado = { ok: false, mensagem: erro?.message || String(erro) };
    }
    window.postMessage({ canal: CANAL, direcao: 'resposta', id: msg.id, resultado }, location.origin);
  }

  window.addEventListener('message', atender);
  ns.desligar = () => window.removeEventListener('message', atender);
})();
