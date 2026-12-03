import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { pathToFileURL } from 'node:url';
import { ACOES } from '../catalogo.js';
import { lerConfig } from '../config.js';
import { criarLogger } from '../logger.js';

/** Servidor MCP stdio "player": expõe só as ações do catálogo e as repassa ao agente via HTTP local. */
export function criarServidorMcp({ urlAgente, token, logger }) {
  const servidor = new McpServer({ name: 'player', version: '0.1.0' });

  async function chamarAgente(tipo, args) {
    const resposta = await fetch(`${urlAgente}/acao`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify({ tipo, args }),
      signal: AbortSignal.timeout(15000),
    });
    return resposta.json();
  }

  for (const [nome, acao] of Object.entries(ACOES)) {
    servidor.registerTool(nome, { description: acao.descricao, inputSchema: acao.args }, async (args) => {
      try {
        const resultado = await chamarAgente(nome, args ?? {});
        logger?.info(`${nome} ${JSON.stringify(args)} -> ${resultado.ok ? 'ok' : 'falhou'}: ${resultado.mensagem}`);
        const partes = [resultado.mensagem || (resultado.ok ? 'Feito.' : 'Falhou.')];
        if (resultado.dados !== undefined) partes.push(JSON.stringify(resultado.dados, null, 2));
        return { content: [{ type: 'text', text: partes.join('\n') }], isError: !resultado.ok };
      } catch (erro) {
        logger?.erro(`${nome} falhou:`, erro.message);
        return { content: [{ type: 'text', text: `Erro ao falar com o agente local: ${erro.message}` }], isError: true };
      }
    });
  }

  return servidor;
}

async function principal() {
  const config = lerConfig();
  const logger = criarLogger({ dir: config.dirLogs, arquivo: 'mcp.log', nivel: config.logNivel, console: false });
  const urlAgente = process.env.ALEXA_PC_URL || `http://${config.host}:${config.porta}`;
  const servidor = criarServidorMcp({ urlAgente, token: config.token, logger });
  await servidor.connect(new StdioServerTransport());
  logger.info(`Servidor MCP iniciado (agente em ${urlAgente}).`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  principal().catch((erro) => {
    process.stderr.write(`${erro.stack || erro}\n`);
    process.exit(1);
  });
}
