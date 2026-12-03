import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { criarServidorMcp } from '../src/mcp/servidor-mcp.js';
import { ACOES } from '../src/catalogo.js';
import { TOKEN, conectarExtensaoFalsa, esperarConexao, iniciarPonte } from './auxiliares.js';

async function conectarCliente(base) {
  const servidor = criarServidorMcp({ urlAgente: base, token: TOKEN });
  const [ladoCliente, ladoServidor] = InMemoryTransport.createLinkedPair();
  await servidor.connect(ladoServidor);
  const cliente = new Client({ name: 'teste', version: '0.0.0' });
  await cliente.connect(ladoCliente);
  return cliente;
}

test('servidor MCP expõe exatamente as ações do catálogo', async (t) => {
  const { ponte, base } = await iniciarPonte();
  t.after(() => ponte.parar());
  const cliente = await conectarCliente(base);
  const { tools } = await cliente.listTools();
  assert.deepEqual(tools.map((f) => f.name).sort(), Object.keys(ACOES).sort());
  assert.ok(tools.find((f) => f.name === 'seek').inputSchema.properties.segundos);
});

test('ferramenta MCP executa ação na extensão', async (t) => {
  const { ponte, base } = await iniciarPonte();
  t.after(() => ponte.parar());
  const { recebidas } = await conectarExtensaoFalsa(ponte.porta);
  await esperarConexao(ponte);
  const cliente = await conectarCliente(base);
  const resultado = await cliente.callTool({ name: 'volume', arguments: { nivel: 40 } });
  assert.equal(resultado.isError, false);
  assert.deepEqual(recebidas, [{ acao: 'volume', args: { nivel: 40 } }]);
});

test('erro da extensão vira isError no MCP', async (t) => {
  const { ponte, base } = await iniciarPonte();
  t.after(() => ponte.parar());
  await conectarExtensaoFalsa(ponte.porta, () => ({ ok: false, mensagem: 'Nenhum vídeo.' }));
  await esperarConexao(ponte);
  const cliente = await conectarCliente(base);
  const resultado = await cliente.callTool({ name: 'pular_abertura', arguments: {} });
  assert.equal(resultado.isError, true);
  assert.match(resultado.content[0].text, /Nenhum vídeo/);
});
