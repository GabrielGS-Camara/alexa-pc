import { spawn, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loggerSilencioso } from '../logger.js';

const SERVIDOR_MCP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../mcp/servidor-mcp.js');

const FERRAMENTAS_NATIVAS_BLOQUEADAS = [
  'Bash', 'BashOutput', 'KillShell', 'Edit', 'MultiEdit', 'Write', 'Read', 'NotebookEdit', 'Glob', 'Grep',
  'LS', 'WebFetch', 'WebSearch', 'Task', 'Agent', 'TodoWrite', 'SlashCommand', 'Skill',
];

export const PROMPT_SISTEMA = [
  'Você controla, por voz, o player de vídeo no navegador Brave do usuário, usando somente as ferramentas do servidor MCP "player".',
  'O pedido vem da Alexa em português do Brasil e pode ter erros de transcrição: interprete a intenção mais provável.',
  'Use listar_abas quando precisar do estado atual (tempo, duração, volume, qual aba). Execute as ações necessárias, em sequência se houver mais de uma.',
  'Não peça confirmação e não faça perguntas. Se o pedido não for sobre o player, não faça nada.',
  'Ao final, responda com uma única frase curta em português dizendo o que foi feito.',
].join(' ');

const VARIAVEIS_PRESERVADAS = new Set(['CLAUDE_CODE_OAUTH_TOKEN', 'CLAUDE_CONFIG_DIR']);

/** Remove variáveis que trocariam a autenticação do plano por cobrança de API ou herdariam outra sessão. */
export function ambienteLimpo(origem = process.env) {
  return Object.fromEntries(
    Object.entries(origem).filter(([nome]) => VARIAVEIS_PRESERVADAS.has(nome) || !/^(ANTHROPIC_|CLAUDE)/i.test(nome)),
  );
}

function binariosDoAppDesktop() {
  const base = path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'Claude-Data');
  const encontrados = [];
  const listar = (dir) => {
    try {
      return readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => path.join(dir, e.name));
    } catch {
      return [];
    }
  };
  for (const perfil of listar(base)) {
    for (const versao of listar(path.join(perfil, 'claude-code'))) {
      for (const build of listar(versao)) {
        const exe = path.join(build, 'claude.exe');
        if (existsSync(exe)) encontrados.push({ exe, mtime: statSync(exe).mtimeMs });
      }
    }
  }
  return encontrados.sort((a, b) => b.mtime - a.mtime).map((e) => e.exe);
}

function candidatosBin() {
  const home = os.homedir();
  const appData = process.env.APPDATA || path.join(home, 'AppData', 'Roaming');
  const lista = [
    path.join(home, '.local', 'bin', 'claude.exe'),
    path.join(home, '.local', 'bin', 'claude'),
    path.join(appData, 'npm', 'node_modules', '@anthropic-ai', 'claude-code', 'cli.js'),
  ];
  try {
    const comando = process.platform === 'win32' ? 'where.exe' : 'which';
    const saida = execFileSync(comando, ['claude'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    lista.unshift(...saida.split(/\r?\n/).map((l) => l.trim()).filter(Boolean));
  } catch {}
  return [...lista, ...binariosDoAppDesktop()];
}

function resolverLancador(binConfigurado) {
  const candidatos = binConfigurado ? [binConfigurado] : candidatosBin();
  for (const candidato of candidatos) {
    if (!existsSync(candidato)) continue;
    const ext = path.extname(candidato).toLowerCase();
    if (ext === '.js' || ext === '.mjs' || ext === '.cjs') return { comando: process.execPath, prefixo: [candidato] };
    if (ext === '.cmd' || ext === '.bat' || ext === '.ps1') {
      const cli = path.join(path.dirname(candidato), 'node_modules', '@anthropic-ai', 'claude-code', 'cli.js');
      if (existsSync(cli)) return { comando: process.execPath, prefixo: [cli] };
      continue;
    }
    return { comando: candidato, prefixo: [] };
  }
  return null;
}

export function montarArgumentos({ arquivoMcp, modelo, maxTurns }) {
  const args = [
    '-p',
    '--output-format', 'json',
    '--mcp-config', arquivoMcp,
    '--strict-mcp-config',
    '--allowedTools', 'mcp__player',
    '--disallowedTools', FERRAMENTAS_NATIVAS_BLOQUEADAS.join(','),
    '--append-system-prompt', PROMPT_SISTEMA,
    '--max-turns', String(maxTurns),
  ];
  if (modelo) args.push('--model', modelo);
  return args;
}

function interpretarSaida(stdout) {
  const texto = stdout.trim();
  try {
    const json = JSON.parse(texto.slice(texto.indexOf('{')));
    const mensagem = String(json.result ?? '').trim();
    return { ok: !json.is_error && json.subtype !== 'error_max_turns', mensagem: mensagem || 'Claude terminou sem resposta.' };
  } catch {
    return { ok: false, mensagem: texto ? texto.slice(-300) : 'Saída vazia do Claude.' };
  }
}

/** Modo livre: roda `claude -p` com o prompt via stdin, só com as ferramentas MCP do player, numa pasta vazia. */
export function criarExecutorClaude({ config, logger = loggerSilencioso }) {
  const dirTrabalho = path.join(config.dirRuntime, 'claude-cwd');
  const arquivoMcp = path.join(config.dirRuntime, 'mcp-config.json');

  function prepararArquivos() {
    mkdirSync(dirTrabalho, { recursive: true });
    const mcp = {
      mcpServers: {
        player: { type: 'stdio', command: process.execPath, args: [SERVIDOR_MCP], env: { ALEXA_PC_URL: `http://${config.host}:${config.porta}` } },
      },
    };
    writeFileSync(arquivoMcp, JSON.stringify(mcp, null, 2));
  }

  function executar(texto) {
    const lancador = resolverLancador(config.claude.bin);
    if (!lancador) {
      return Promise.resolve({ ok: false, mensagem: 'Claude Code não encontrado. Defina CLAUDE_BIN no .env do agente.' });
    }
    prepararArquivos();
    const args = [...lancador.prefixo, ...montarArgumentos({ arquivoMcp, modelo: config.claude.modelo, maxTurns: config.claude.maxTurns })];
    logger.debug(`Executando ${lancador.comando} ${args.join(' ')}`);

    return new Promise((resolve) => {
      const filho = spawn(lancador.comando, args, { cwd: dirTrabalho, env: ambienteLimpo(), windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
      let stdout = '';
      let stderr = '';
      let encerrado = false;
      const timer = setTimeout(() => {
        encerrado = true;
        filho.kill();
        resolve({ ok: false, mensagem: `Claude excedeu ${Math.round(config.claude.timeoutMs / 1000)} s.` });
      }, config.claude.timeoutMs);

      filho.stdout.on('data', (d) => (stdout += d));
      filho.stderr.on('data', (d) => (stderr += d));
      filho.on('error', (erro) => {
        clearTimeout(timer);
        if (!encerrado) resolve({ ok: false, mensagem: `Falha ao iniciar o Claude: ${erro.message}` });
        encerrado = true;
      });
      filho.on('close', (codigo) => {
        clearTimeout(timer);
        if (encerrado) return;
        encerrado = true;
        if (stderr.trim()) logger.debug(`stderr do Claude: ${stderr.trim().slice(-1000)}`);
        const resultado = interpretarSaida(stdout);
        if (codigo !== 0 && resultado.ok) resultado.ok = false;
        if (!stdout.trim() && stderr.trim()) resultado.mensagem = stderr.trim().slice(-300);
        resolve(resultado);
      });
      filho.stdin.end(texto, 'utf8');
    });
  }

  return { executar, localizar: () => resolverLancador(config.claude.bin) };
}
