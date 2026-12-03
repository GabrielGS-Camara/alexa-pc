import { lerConfig } from './config.js';
import { criarLogger } from './logger.js';
import { Ponte } from './bridge/servidor.js';
import { criarExecutor } from './comandos/executor.js';
import { criarExecutorClaude } from './claude/executor-claude.js';
import { iniciarOuvinteFirebase } from './firebase/ouvinte.js';

async function principal() {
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
  await ponte.iniciar();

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
  process.on('SIGTERM', () => encerrar('SIGTERM'));
  process.on('unhandledRejection', (erro) => logger.erro('Promise rejeitada sem tratamento:', erro));
}

principal().catch((erro) => {
  process.stderr.write(`${erro.stack || erro}\n`);
  process.exit(1);
});
