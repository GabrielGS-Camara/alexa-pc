const PING_MS = 20000;
const ESPERA_MIN_MS = 2000;
const ESPERA_MAX_MS = 30000;

export const PADRAO_CONFIG = { porta: 47821, token: '' };

export async function lerConfigConexao() {
  const { conexao } = await chrome.storage.local.get('conexao');
  return { ...PADRAO_CONFIG, ...(conexao || {}) };
}

/** Conexão WebSocket persistente com o agente local; os pings também mantêm o service worker vivo. */
export class Conexao {
  constructor(tratarMensagem) {
    this.tratarMensagem = tratarMensagem;
    this.ws = null;
    this.espera = ESPERA_MIN_MS;
    this.timerPing = null;
    this.timerReconexao = null;
  }

  get aberta() {
    return this.ws?.readyState === WebSocket.OPEN;
  }

  async registrarEstado(estado, detalhe = '') {
    await chrome.storage.session.set({ estadoConexao: { estado, detalhe, em: Date.now() } });
  }

  async garantir() {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) return;
    clearTimeout(this.timerReconexao);
    const { porta, token } = await lerConfigConexao();
    if (!token) {
      await this.registrarEstado('sem-config', 'Defina porta e token nas opções da extensão.');
      return;
    }
    let ws;
    try {
      ws = new WebSocket(`ws://127.0.0.1:${porta}/extensao?token=${encodeURIComponent(token)}`);
    } catch (erro) {
      await this.registrarEstado('erro', erro.message);
      this.agendarReconexao();
      return;
    }
    this.ws = ws;
    await this.registrarEstado('conectando');

    ws.onopen = () => {
      this.espera = ESPERA_MIN_MS;
      ws.send(JSON.stringify({ tipo: 'ola', versao: chrome.runtime.getManifest().version, navegador: navigator.userAgent }));
      clearInterval(this.timerPing);
      this.timerPing = setInterval(() => this.aberta && ws.send(JSON.stringify({ tipo: 'ping' })), PING_MS);
      void this.registrarEstado('conectado', `127.0.0.1:${porta}`);
    };
    ws.onmessage = async (evento) => {
      let msg;
      try {
        msg = JSON.parse(evento.data);
      } catch {
        return;
      }
      if (msg.tipo !== 'acao') return;
      let resposta;
      try {
        resposta = await this.tratarMensagem(msg.acao, msg.args || {});
      } catch (erro) {
        resposta = { ok: false, mensagem: erro.message || String(erro) };
      }
      if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ tipo: 'resposta', id: msg.id, ...resposta }));
    };
    ws.onclose = (evento) => {
      clearInterval(this.timerPing);
      if (this.ws === ws) this.ws = null;
      void this.registrarEstado('desconectado', evento.code === 4000 ? 'Substituída por outra conexão.' : `Código ${evento.code}`);
      if (evento.code !== 4000) this.agendarReconexao();
    };
    ws.onerror = () => {};
  }

  agendarReconexao() {
    clearTimeout(this.timerReconexao);
    this.timerReconexao = setTimeout(() => void this.garantir(), this.espera);
    this.espera = Math.min(this.espera * 2, ESPERA_MAX_MS);
  }

  reiniciar() {
    this.espera = ESPERA_MIN_MS;
    const atual = this.ws;
    this.ws = null;
    if (atual) {
      atual.onclose = null;
      atual.close();
    }
    clearInterval(this.timerPing);
    return this.garantir();
  }
}
