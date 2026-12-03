const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { duracaoEmSegundos, montarComando } = require('../comandos');

const enviados = [];
let resultadoAgente = { ok: true, mensagem: 'ok' };
require.cache[path.resolve(__dirname, '../fila.js')] = {
  id: 'fila',
  filename: path.resolve(__dirname, '../fila.js'),
  loaded: true,
  exports: {
    enviarComando: async (c) => (enviados.push(c), 'id-1'),
    aguardarResultado: async () => resultadoAgente,
  },
};
const config = require('../config');
config.SKILL_ID = 'amzn1.ask.skill.teste';
const { handler: lambda } = require('../index');
const handler = (evento, contexto = {}) => new Promise((ok, falha) => lambda(evento, contexto, (erro, r) => (erro ? falha(erro) : ok(r))));

function envelope(request, nova = true) {
  return {
    version: '1.0',
    session: { new: nova, sessionId: 's', application: { applicationId: config.SKILL_ID }, user: { userId: 'u' } },
    context: { System: { application: { applicationId: config.SKILL_ID }, user: { userId: 'u' } } },
    request: { requestId: 'r', timestamp: new Date().toISOString(), locale: 'pt-BR', ...request },
  };
}

function intent(name, slots = {}) {
  return { type: 'IntentRequest', intent: { name, slots: Object.fromEntries(Object.entries(slots).map(([n, value]) => [n, { name: n, value }])) } };
}

const fala = (r) => r.response.outputSpeech.ssml;

beforeEach(() => {
  enviados.length = 0;
  resultadoAgente = { ok: true, mensagem: 'ok' };
});

test('duração ISO 8601', () => {
  assert.equal(duracaoEmSegundos('PT2M'), 120);
  assert.equal(duracaoEmSegundos('PT1M30S'), 90);
  assert.equal(duracaoEmSegundos('PT1H'), 3600);
  assert.equal(duracaoEmSegundos('P'), null);
  assert.equal(duracaoEmSegundos(undefined), null);
});

test('mapeamento dos intents', () => {
  assert.deepEqual(montarComando('VoltarIntent', { duracao: 'PT30S' }).args, { segundos: -30 });
  assert.deepEqual(montarComando('AvancarIntent', {}).args, { segundos: 10 });
  assert.deepEqual(montarComando('DiminuirVolumeIntent', { quantidade: '20' }).args, { delta: -20 });
  assert.deepEqual(montarComando('DefinirVolumeIntent', { nivel: '150' }).args, { nivel: 100 });
  assert.ok(montarComando('DefinirVolumeIntent', {}).erro);
  assert.equal(montarComando('IntentInexistente', {}), null);
});

test('one-shot: comando fixo é enviado e a sessão encerra', async () => {
  const r = await handler(envelope(intent('AvancarIntent', { duracao: 'PT2M' })), {});
  assert.deepEqual(enviados, [{ tipo: 'seek', args: { segundos: 120 }, confirmacao: 'Avançado.' }]);
  assert.match(fala(r), /Avançado/);
  assert.equal(r.response.shouldEndSession, true);
});

test('falha do agente é falada', async () => {
  resultadoAgente = { ok: false, mensagem: 'A extensão do navegador não está conectada.' };
  const r = await handler(envelope(intent('PausarIntent')), {});
  assert.match(fala(r), /extensão/);
});

test('sem resposta do agente avisa', async () => {
  resultadoAgente = null;
  const r = await handler(envelope(intent('PausarIntent')), {});
  assert.match(fala(r), /não respondeu/);
});

test('comando livre responde na hora e envia texto', async () => {
  const r = await handler(envelope(intent('ComandoLivreIntent', { frase: 'volta pro começo do episódio' })), {});
  assert.deepEqual(enviados, [{ tipo: 'livre', texto: 'volta pro começo do episódio' }]);
  assert.match(fala(r), /executando/);
});

test('comando livre na sessão aberta descarta a frase de invocação', async () => {
  await handler(envelope(intent('ComandoLivreIntent', { frase: 'usar meu claude para a despausar' }), false), {});
  await handler(envelope(intent('ComandoLivreIntent', { frase: 'meu claude pra volta pro começo' }), false), {});
  assert.deepEqual(enviados.map((c) => c.texto), ['despausar', 'volta pro começo']);
});

test('lambda não espera a conexão do Firebase fechar', async () => {
  const contexto = {};
  await handler(envelope(intent('PausarIntent')), contexto);
  assert.equal(contexto.callbackWaitsForEmptyEventLoop, false);
});

test('sessão aberta mantém a conversa', async () => {
  const abertura = await handler(envelope({ type: 'LaunchRequest' }), {});
  assert.match(fala(abertura), /Claude aqui/);
  const r = await handler(envelope(intent('MudoIntent'), false), {});
  assert.equal(r.response.shouldEndSession, false);
});

test('skill ID diferente é rejeitado', async () => {
  const env = envelope(intent('PausarIntent'));
  env.context.System.application.applicationId = 'amzn1.ask.skill.outra';
  await assert.rejects(handler(env), /verification failed/);
  assert.equal(enviados.length, 0);
});
