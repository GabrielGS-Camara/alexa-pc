(() => {
  const vivo = () => {
    try {
      return Boolean(chrome.runtime?.id);
    } catch {
      return false;
    }
  };
  if (globalThis.__alexaPcPonte?.vivo?.()) return;
  globalThis.__alexaPcPonte = { vivo };

  const CANAL = 'alexa-pc';
  const TIMEOUT_MS = 3500;
  const pendentes = new Map();

  window.addEventListener('message', (evento) => {
    const msg = evento.data;
    if (evento.source !== window || !msg || msg.canal !== CANAL || msg.direcao !== 'resposta') return;
    const pendente = pendentes.get(msg.id);
    if (!pendente) return;
    pendentes.delete(msg.id);
    clearTimeout(pendente.timer);
    pendente.responder(msg.resultado);
  });

  chrome.runtime.onMessage.addListener((msg, _remetente, responder) => {
    if (!msg?.alexaPc) return false;
    if (msg.acao === '__ping') {
      responder({ ok: true });
      return false;
    }
    const id = crypto.randomUUID();
    const timer = setTimeout(() => {
      pendentes.delete(id);
      responder({ ok: false, mensagem: 'O adaptador da página não respondeu.' });
    }, TIMEOUT_MS);
    pendentes.set(id, { responder, timer });
    window.postMessage({ canal: CANAL, direcao: 'pedido', id, acao: msg.acao, args: msg.args || {} }, window.location.origin);
    return true;
  });
})();
