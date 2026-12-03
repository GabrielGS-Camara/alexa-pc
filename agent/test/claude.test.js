import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ambienteLimpo, criarExecutorClaude, montarArgumentos } from '../src/claude/executor-claude.js';

function configTeste(dir, bin, timeoutMs = 10000) {
  return { host: '127.0.0.1', porta: 47821, dirRuntime: dir, claude: { bin, modelo: '', timeoutMs, maxTurns: 5 } };
}

test('argumentos restringem ao MCP do player e bloqueiam ferramentas nativas', () => {
  const args = montarArgumentos({ arquivoMcp: 'mcp.json', modelo: 'haiku', maxTurns: 5 });
  assert.equal(args[args.indexOf('--allowedTools') + 1], 'mcp__player');
  assert.ok(args.includes('--strict-mcp-config'));
  assert.match(args[args.indexOf('--disallowedTools') + 1], /\bBash\b.*\bWrite\b/);
  assert.equal(args[args.indexOf('--model') + 1], 'haiku');
  assert.ok(!args.some((a) => a.includes('volta pro começo')), 'o texto do usuário vai por stdin, não por argumento');
});

test('executa o binário com o texto via stdin e interpreta o JSON', async () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'alexa-pc-'));
  const falso = path.join(dir, 'claude-falso.js');
  writeFileSync(
    falso,
    `let e='';process.stdin.on('data',d=>e+=d).on('end',()=>{require('fs').writeFileSync(${JSON.stringify(path.join(dir, 'args.json'))},JSON.stringify({args:process.argv.slice(2),stdin:e,cwd:process.cwd()}));process.stdout.write(JSON.stringify({type:'result',is_error:false,result:'Voltei ao início.'}));});`,
  );
  const executor = criarExecutorClaude({ config: configTeste(dir, falso) });
  const resultado = await executor.executar('volta pro começo; rm -rf / & calc');
  assert.deepEqual(resultado, { ok: true, mensagem: 'Voltei ao início.' });
  const chamada = JSON.parse(readFileSync(path.join(dir, 'args.json'), 'utf8'));
  assert.equal(chamada.stdin, 'volta pro começo; rm -rf / & calc');
  assert.equal(path.basename(chamada.cwd), 'claude-cwd');
  const mcp = JSON.parse(readFileSync(path.join(dir, 'mcp-config.json'), 'utf8'));
  assert.deepEqual(Object.keys(mcp.mcpServers), ['player']);
});

test('timeout encerra o processo', async () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'alexa-pc-'));
  const falso = path.join(dir, 'lento.js');
  writeFileSync(falso, 'setTimeout(()=>{}, 60000);');
  const resultado = await criarExecutorClaude({ config: configTeste(dir, falso, 300) }).executar('oi');
  assert.equal(resultado.ok, false);
  assert.match(resultado.mensagem, /excedeu/);
});

test('binário inexistente gera mensagem clara', async () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'alexa-pc-'));
  const resultado = await criarExecutorClaude({ config: configTeste(dir, path.join(dir, 'nao-existe.exe')) }).executar('oi');
  assert.equal(resultado.ok, false);
  assert.match(resultado.mensagem, /CLAUDE_BIN/);
});

test('ambiente do Claude não herda chave de API nem sessão do host', () => {
  const env = ambienteLimpo({ PATH: 'x', ANTHROPIC_API_KEY: 'k', ANTHROPIC_BASE_URL: 'u', CLAUDECODE: '1', CLAUDE_CODE_SESSION_ID: 's', CLAUDE_CODE_OAUTH_TOKEN: 't' });
  assert.deepEqual(env, { PATH: 'x', CLAUDE_CODE_OAUTH_TOKEN: 't' });
});
