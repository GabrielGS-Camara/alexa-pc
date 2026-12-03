import { createServer } from 'node:http';
import { randomUUID, timingSafeEqual } from 'node:crypto';
import { WebSocketServer } from 'ws';
import { loggerSilencioso } from '../logger.js';

const LIMITE_CORPO = 16 * 1024;
const TIMEOUT_ACAO_MS = 10000;
const CAMINHO_WS = '/extensao';

export class ErroPonte extends Error {}

function tokenConfere(esperado, recebido) {
  if (!esperado || typeof recebido !== 'string') return false;
  const a = Buffer.from(esperado);
  const b = Buffer.from(recebido);
  return a.length === b.length && timingSafeEqual(a, b);
}

function tokenDoCabecalho(req) {
  const cabecalho = req.headers.authorization || '';
  return cabecalho.startsWith('Bearer ') ? cabecalho.slice(7) : null;
}

function responder(res, status, corpo) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(corpo));
}

function lerCorpoJson(req) {
  return new Promise((resolve, reject) => {
    let tamanho = 0;
    const partes = [];
    req.on('data', (p) => {
      tamanho += p.length;
      if (tamanho > LIMITE_CORPO) {
        reject(new ErroPonte('Corpo grande demais.'));
        req.destroy();
        return;
      }
      partes.push(p);
    });
    req.on('end', () => {
      try {
        resolve(partes.length ? JSON.parse(Buffer.concat(partes).toString('utf8')) : {});
      } catch {
        reject(new ErroPonte('JSON inválido.'));
      }
    });
    req.on('error', reject);
  });
}

/** Ponte local: HTTP (/saude, /acao, /comando) e WebSocket (/extensao) só em 127.0.0.1, autenticados por token. */
export class Ponte {
  constructor({ host = '127.0.0.1', porta, token, logger = loggerSilencioso }) {
    this.host = host;
    this.porta = porta;
    this.token = token;
    this.logger = logger;
    this.extensao = null;
    this.infoExtensao = null;
    this.pendentes = new Map();
    this.executarComando = null;
  }

  definirExecutorComandos(fn) {
    this.executarComando = fn;
  }

  get extensaoConectada() {
    return Boolean(this.extensao && this.extensao.readyState === this.extensao.OPEN);
  }

  iniciar() {
    this.http = createServer((req, res) => this.#tratarHttp(req, res));
    this.wss = new WebSocketServer({ noServer: true, maxPayload: 1024 * 1024 });
    this.http.on('upgrade', (req, socket, head) => this.#tratarUpgrade(req, socket, head));
    return new Promise((resolve, reject) => {
      this.http.once('error', reject);
      this.http.listen(this.porta, this.host, () => {
        this.http.off('error', reject);
        this.porta = this.http.address().port;
        this.logger.info(`Ponte ouvindo em http://${this.host}:${this.porta}`);
        resolve(this);
      });
    });
  }

  async parar() {
    for (const { rejeitar, timer } of this.pendentes.values()) {
      clearTimeout(timer);
      rejeitar(new ErroPonte('Ponte encerrada.'));
    }
    this.pendentes.clear();
    this.extensao?.terminate();
    this.wss?.close();
    await new Promise((r) => (this.http ? this.http.close(() => r()) : r()));
  }

  enviar(acao, args = {}, timeoutMs = TIMEOUT_ACAO_MS) {
    if (!this.extensaoConectada) {
      return Promise.reject(new ErroPonte('A extensão do navegador não está conectada. Verifique se o Brave está aberto.'));
    }
    const id = randomUUID();
    return new Promise((resolver, rejeitar) => {
      const timer = setTimeout(() => {
        this.pendentes.delete(id);
        rejeitar(new ErroPonte(`A extensão não respondeu a ${acao} a tempo.`));
      }, timeoutMs);
      this.pendentes.set(id, { resolver, rejeitar, timer });
      this.extensao.send(JSON.stringify({ tipo: 'acao', id, acao, args }));
    });
  }

  #tratarUpgrade(req, socket, head) {
    const url = new URL(req.url, `http://${this.host}`);
    const origem = req.headers.origin || '';
    const origemValida = origem.startsWith('chrome-extension://');
    if (url.pathname !== CAMINHO_WS || !origemValida || !tokenConfere(this.token, url.searchParams.get('token'))) {
      this.logger.aviso(`Conexão WebSocket recusada (origem: ${origem || 'nenhuma'})`);
      socket.write('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n');
      socket.destroy();
      return;
    }
    this.wss.handleUpgrade(req, socket, head, (ws) => this.#registrarExtensao(ws, origem));
  }

  #registrarExtensao(ws, origem) {
    if (this.extensao && this.extensao !== ws) {
      this.logger.info('Nova conexão da extensão substitui a anterior.');
      this.extensao.close(4000, 'substituida');
    }
    this.extensao = ws;
    this.infoExtensao = { origem, desde: new Date().toISOString() };
    this.logger.info(`Extensão conectada (${origem}).`);

    ws.on('message', (dados) => {
      let msg;
      try {
        msg = JSON.parse(dados.toString('utf8'));
      } catch {
        return;
      }
      if (msg.tipo === 'ping') {
        ws.send(JSON.stringify({ tipo: 'pong' }));
        return;
      }
      if (msg.tipo === 'ola') {
        this.infoExtensao = { ...this.infoExtensao, versao: msg.versao, navegador: msg.navegador };
        return;
      }
      if (msg.tipo === 'resposta' && this.pendentes.has(msg.id)) {
        const { resolver, timer } = this.pendentes.get(msg.id);
        clearTimeout(timer);
        this.pendentes.delete(msg.id);
        resolver({ ok: Boolean(msg.ok), mensagem: String(msg.mensagem ?? ''), dados: msg.dados });
      }
    });

    ws.on('close', () => {
      if (this.extensao === ws) {
        this.extensao = null;
        this.logger.aviso('Extensão desconectada.');
      }
    });
    ws.on('error', (erro) => this.logger.aviso('Erro no WebSocket da extensão:', erro.message));
  }

  async #tratarHttp(req, res) {
    const url = new URL(req.url, `http://${this.host}`);
    try {
      if (req.method === 'GET' && url.pathname === '/saude') {
        responder(res, 200, { ok: true, extensaoConectada: this.extensaoConectada, extensao: this.infoExtensao });
        return;
      }
      if (req.method !== 'POST' || !['/acao', '/comando'].includes(url.pathname)) {
        responder(res, 404, { ok: false, mensagem: 'Rota não encontrada.' });
        return;
      }
      if (req.headers.origin) {
        responder(res, 403, { ok: false, mensagem: 'Origem não permitida.' });
        return;
      }
      if (!tokenConfere(this.token, tokenDoCabecalho(req))) {
        responder(res, 401, { ok: false, mensagem: 'Token inválido.' });
        return;
      }
      const corpo = await lerCorpoJson(req);
      if (!this.executarComando) throw new ErroPonte('Executor de comandos não configurado.');
      const comando = url.pathname === '/acao' ? { tipo: corpo.tipo, args: corpo.args } : corpo;
      const resultado = await this.executarComando(comando, { origem: url.pathname === '/acao' ? 'mcp' : 'local' });
      responder(res, 200, resultado);
    } catch (erro) {
      responder(res, 400, { ok: false, mensagem: erro.message });
    }
  }
}
