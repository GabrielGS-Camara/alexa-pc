import { lerConfig } from './config.js';
import { criarLogger } from './logger.js';
import { Ponte } from './bridge/servidor.js';
import { criarExecutor } from './comandos/executor.js';
import { criarExecutorClaude } from './claude/executor-claude.js';
import { iniciarOuvinteFirebase } from './firebase/ouvinte.js';

/** Encerra o agente quando o processo pai (conhost da tarefa agendada ou terminal) some, para não ficar órfão segurando a porta. */
function vigiarProcessoPai(aoSumir) {
  const pai = process.ppid;
  const timer = setInterval(() => {
    try {
      process.kill(pai, 0);
    } catch (erro) {
      if (erro.code === 'ESRCH') aoSumir();
    }
  }, 3000);
  timer.unref();
}

/** Ao reiniciar a tarefa, o agente anterior pode levar alguns segundos para liberar a porta. */
async function iniciarPonteAguardandoPorta(ponte, logger, tentativas = 10, intervaloMs = 2000) {
  for (let i = 1; ; i++) {
    try {
      return await ponte.iniciar();
    } catch (erro) {
      if (erro.code !== 'EADDRINUSE' || i >= tentativas) throw erro;
      if (i === 1) logger.aviso('Porta em uso; aguardando o agente anterior encerrar...');
      await new Promise((r) => setTimeout(r, intervaloMs));
    }
  }
}

async function principal() {
  process.stderr.on('error', () => {});
  const config = lerConfig();
  const logger = criarLogger({ dir: config.dirLogs, nivel: config.logNivel });

  if (!config.token) {
    logger.erro('ALEXA_PC_TOKEN vazio. Rode "npm run configurar" na pasta agent.');
    process.exit(1);
  }

  const ponte = new Ponte({ host: config.host, porta: config.porta, token: config.token, logger });
  const claude = criarExecutorClaude({ config, logger });
  const executor = criarExecutor({ ponte, claude, logger });
  ponte.definirExecutorComandos(executor.executar);
  try {
    await iniciarPonteAguardandoPorta(ponte, logger);
  } catch (erro) {
    const motivo = erro.code === 'EADDRINUSE' ? `porta ${config.porta} já em uso (outro agente rodando?)` : erro.message;
    logger.erro(`Ponte não iniciada: ${motivo}`);
    process.exit(1);
  }

  const lancador = claude.localizar();
  if (lancador) logger.info(`Claude Code: ${[lancador.comando, ...lancador.prefixo].join(' ')}`);
  else logger.aviso('Claude Code não encontrado; o modo livre ficará indisponível. Defina CLAUDE_BIN no .env.');

  let ouvinte = null;
  if (config.firebase.databaseUrl) {
    try {
      ouvinte = await iniciarOuvinteFirebase({ config, executor, logger });
    } catch (erro) {
      logger.erro('Firebase não iniciado:', erro.message);
    }
  } else {
    logger.aviso('FIREBASE_DATABASE_URL não configurado: só comandos locais (npm run enviar).');
  }

  let encerrando = false;
  async function encerrar(sinal) {
    if (encerrando) return;
    encerrando = true;
    logger.info(`Encerrando (${sinal})...`);
    await ouvinte?.parar().catch(() => {});
    await ponte.parar().catch(() => {});
    process.exit(0);
  }
  process.on('SIGINT', () => encerrar('SIGINT'));
  vigiarProcessoPai(() => encerrar('processo pai encerrado'));
  process.on('SIGTERM', () => encerrar('SIGTERM'));
  process.on('unhandledRejection', (erro) => logger.erro('Promise rejeitada sem tratamento:', erro));
}

principal().catch((erro) => {
  process.stderr.write(`${erro.stack || erro}\n`);
  process.exit(1);
});
