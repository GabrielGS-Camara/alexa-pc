import WebSocket from 'ws';
import { Ponte } from '../src/bridge/servidor.js';
import { criarExecutor } from '../src/comandos/executor.js';

export const TOKEN = 'token-de-teste-123';

export async function iniciarPonte({ claude = null } = {}) {
  const ponte = new Ponte({ porta: 0, token: TOKEN });
  const executor = criarExecutor({ ponte, claude });
  ponte.definirExecutorComandos(executor.executar);
  await ponte.iniciar();
  return { ponte, executor, base: `http://127.0.0.1:${ponte.porta}` };
}

/** Simula a extensão: responde cada ação com `responder(acao, args)` e registra o que recebeu. */
export function conectarExtensaoFalsa(porta, responder = (acao, args) => ({ ok: true, mensagem: `${acao} feito`, dados: args })) {
  const recebidas = [];
  const ws = new WebSocket(`ws://127.0.0.1:${porta}/extensao?token=${TOKEN}`, { headers: { origin: 'chrome-extension://abcdef' } });
  ws.on('message', (dados) => {
    const msg = JSON.parse(dados.toString());
    if (msg.tipo !== 'acao') return;
    recebidas.push({ acao: msg.acao, args: msg.args });
    ws.send(JSON.stringify({ tipo: 'resposta', id: msg.id, ...responder(msg.acao, msg.args) }));
  });
  return new Promise((resolve, reject) => {
    ws.once('open', () => resolve({ ws, recebidas }));
    ws.once('error', reject);
    ws.once('unexpected-response', (_req, res) => reject(new Error(`HTTP ${res.statusCode}`)));
  });
}

export async function postar(base, rota, corpo, token = TOKEN) {
  const resposta = await fetch(`${base}${rota}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(corpo),
  });
  return { status: resposta.status, corpo: await resposta.json() };
}

export async function esperarConexao(ponte) {
  for (let i = 0; i < 50 && !ponte.extensaoConectada; i++) await new Promise((r) => setTimeout(r, 10));
}
