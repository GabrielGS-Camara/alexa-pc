import { test } from 'node:test';
import assert from 'node:assert/strict';
import WebSocket from 'ws';
import { TOKEN, conectarExtensaoFalsa, esperarConexao, iniciarPonte, postar } from './auxiliares.js';

test('/saude informa se a extensão está conectada', async (t) => {
  const { ponte, base } = await iniciarPonte();
  t.after(() => ponte.parar());
  assert.equal((await (await fetch(`${base}/saude`)).json()).extensaoConectada, false);
  await conectarExtensaoFalsa(ponte.porta);
  await esperarConexao(ponte);
  assert.equal((await (await fetch(`${base}/saude`)).json()).extensaoConectada, true);
});

test('comando fixo chega à extensão e o resultado volta', async (t) => {
  const { ponte, base } = await iniciarPonte();
  t.after(() => ponte.parar());
  const { recebidas } = await conectarExtensaoFalsa(ponte.porta);
  await esperarConexao(ponte);
  const { status, corpo } = await postar(base, '/comando', { tipo: 'seek', args: { segundos: 30 } });
  assert.equal(status, 200);
  assert.equal(corpo.ok, true);
  assert.deepEqual(recebidas, [{ acao: 'seek', args: { segundos: 30 } }]);
});

test('sem extensão conectada retorna erro amigável', async (t) => {
  const { ponte, base } = await iniciarPonte();
  t.after(() => ponte.parar());
  const { corpo } = await postar(base, '/comando', { tipo: 'play_pause', args: {} });
  assert.equal(corpo.ok, false);
  assert.match(corpo.mensagem, /extensão/);
});

test('HTTP sem token, com token errado ou com Origin é recusado', async (t) => {
  const { ponte, base } = await iniciarPonte();
  t.after(() => ponte.parar());
  assert.equal((await postar(base, '/comando', { tipo: 'seek', args: { segundos: 1 } }, null)).status, 401);
  assert.equal((await postar(base, '/comando', { tipo: 'seek', args: { segundos: 1 } }, 'errado')).status, 401);
  const comOrigem = await fetch(`${base}/comando`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${TOKEN}`, origin: 'https://site-malicioso.com' },
    body: '{}',
  });
  assert.equal(comOrigem.status, 403);
});

test('WebSocket com token errado ou origem de site é recusado', async (t) => {
  const { ponte } = await iniciarPonte();
  t.after(() => ponte.parar());
  const tentar = (token, origin) =>
    new Promise((resolve) => {
      const ws = new WebSocket(`ws://127.0.0.1:${ponte.porta}/extensao?token=${token}`, { headers: { origin } });
      ws.on('open', () => resolve('aberto'));
      ws.on('unexpected-response', (_r, res) => resolve(res.statusCode));
      ws.on('error', () => resolve('erro'));
    });
  assert.equal(await tentar('errado', 'chrome-extension://abc'), 401);
  assert.equal(await tentar(TOKEN, 'https://youtube.com'), 401);
});

test('/acao (MCP) não aceita comando livre', async (t) => {
  const claude = { executar: async () => ({ ok: true, mensagem: 'não deveria rodar' }) };
  const { ponte, base } = await iniciarPonte({ claude });
  t.after(() => ponte.parar());
  const { corpo } = await postar(base, '/acao', { tipo: 'livre', args: {} });
  assert.equal(corpo.ok, false);
});

test('comando livre vai para o executor do Claude', async (t) => {
  const textos = [];
  const claude = { executar: async (texto) => (textos.push(texto), { ok: true, mensagem: 'Voltei ao início.' }) };
  const { ponte, base } = await iniciarPonte({ claude });
  t.after(() => ponte.parar());
  const { corpo } = await postar(base, '/comando', { tipo: 'livre', texto: 'volta pro começo' });
  assert.deepEqual(corpo, { ok: true, mensagem: 'Voltei ao início.' });
  assert.deepEqual(textos, ['volta pro começo']);
});
