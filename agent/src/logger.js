import { appendFileSync, mkdirSync, renameSync, statSync } from 'node:fs';
import path from 'node:path';

const NIVEIS = { debug: 10, info: 20, aviso: 30, erro: 40 };
const TAMANHO_MAX = 2 * 1024 * 1024;

export function criarLogger({ dir, arquivo = 'agente.log', nivel = 'info', console: usarConsole = true } = {}) {
  const minimo = NIVEIS[nivel] ?? NIVEIS.info;
  const destino = dir ? path.join(dir, arquivo) : null;
  if (dir) mkdirSync(dir, { recursive: true });

  function rotacionar() {
    try {
      if (statSync(destino).size > TAMANHO_MAX) renameSync(destino, `${destino}.1`);
    } catch {}
  }

  function escrever(nomeNivel, partes) {
    if (NIVEIS[nomeNivel] < minimo) return;
    const corpo = partes
      .map((p) => (p instanceof Error ? p.stack || p.message : typeof p === 'string' ? p : JSON.stringify(p)))
      .join(' ');
    const linha = `${new Date().toISOString()} [${nomeNivel}] ${corpo}`;
    if (usarConsole) {
      try {
        process.stderr.write(`${linha}\n`);
      } catch {}
    }
    if (destino) {
      rotacionar();
      try {
        appendFileSync(destino, `${linha}\n`);
      } catch {}
    }
  }

  return {
    debug: (...p) => escrever('debug', p),
    info: (...p) => escrever('info', p),
    aviso: (...p) => escrever('aviso', p),
    erro: (...p) => escrever('erro', p),
  };
}

export const loggerSilencioso = { debug() {}, info() {}, aviso() {}, erro() {} };
