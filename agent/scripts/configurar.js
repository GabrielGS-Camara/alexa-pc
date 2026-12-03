import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import { ARQUIVO_ENV, RAIZ_AGENTE } from '../src/config.js';

const novoToken = process.argv.includes('--novo-token');
const exemplo = path.join(RAIZ_AGENTE, '.env.example');

if (!existsSync(ARQUIVO_ENV)) {
  copyFileSync(exemplo, ARQUIVO_ENV);
  console.log(`Criado ${ARQUIVO_ENV} a partir do .env.example.`);
}
mkdirSync(path.join(RAIZ_AGENTE, 'credenciais'), { recursive: true });

let conteudo = readFileSync(ARQUIVO_ENV, 'utf8');
const atual = conteudo.match(/^ALEXA_PC_TOKEN=(.*)$/m)?.[1]?.trim();
let token = atual;

if (!atual || novoToken) {
  token = randomBytes(24).toString('base64url');
  conteudo = /^ALEXA_PC_TOKEN=.*$/m.test(conteudo)
    ? conteudo.replace(/^ALEXA_PC_TOKEN=.*$/m, `ALEXA_PC_TOKEN=${token}`)
    : `${conteudo.trimEnd()}\nALEXA_PC_TOKEN=${token}\n`;
  writeFileSync(ARQUIVO_ENV, conteudo);
  console.log(atual ? 'Token regenerado.' : 'Token gerado.');
}

const porta = conteudo.match(/^ALEXA_PC_PORTA=(\d+)/m)?.[1] ?? '47821';
console.log('\nConfigure a extensão (página de opções) com:');
console.log(`  Porta: ${porta}`);
console.log(`  Token: ${token}`);
console.log(`\nColoque a chave de serviço do Firebase em ${path.join(RAIZ_AGENTE, 'credenciais', 'firebase-service-account.json')}`);
console.log('e ajuste FIREBASE_DATABASE_URL no .env.');
