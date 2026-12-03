import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const RAIZ_AGENTE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const ARQUIVO_ENV = path.join(RAIZ_AGENTE, '.env');

let carregado = false;

function carregarEnv() {
  if (carregado) return;
  carregado = true;
  if (existsSync(ARQUIVO_ENV)) process.loadEnvFile(ARQUIVO_ENV);
}

function texto(nome, padrao = '') {
  const valor = process.env[nome];
  return valor === undefined || valor.trim() === '' ? padrao : valor.trim();
}

function inteiro(nome, padrao) {
  const valor = Number.parseInt(texto(nome), 10);
  return Number.isFinite(valor) ? valor : padrao;
}

function caminho(valor) {
  if (!valor) return '';
  return path.isAbsolute(valor) ? valor : path.resolve(RAIZ_AGENTE, valor);
}

export function lerConfig() {
  carregarEnv();
  const firebaseUrl = texto('FIREBASE_DATABASE_URL');
  const firebaseCredenciais = caminho(texto('FIREBASE_CREDENCIAIS', './credenciais/firebase-service-account.json'));
  return {
    host: '127.0.0.1',
    porta: inteiro('ALEXA_PC_PORTA', 47821),
    token: texto('ALEXA_PC_TOKEN'),
    firebase: {
      databaseUrl: firebaseUrl.includes('SEU-PROJETO') ? '' : firebaseUrl,
      credenciais: firebaseCredenciais,
      idadeMaxMs: inteiro('COMANDO_IDADE_MAX_MS', 30000),
    },
    claude: {
      bin: texto('CLAUDE_BIN'),
      modelo: texto('CLAUDE_MODELO'),
      timeoutMs: inteiro('CLAUDE_TIMEOUT_MS', 90000),
      maxTurns: inteiro('CLAUDE_MAX_TURNS', 10),
    },
    dirRuntime: path.join(RAIZ_AGENTE, 'runtime'),
    dirLogs: path.join(RAIZ_AGENTE, 'logs'),
    logNivel: texto('LOG_NIVEL', 'info'),
  };
}
