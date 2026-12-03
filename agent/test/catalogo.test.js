import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ErroComando, validarAcao, validarComando } from '../src/catalogo.js';

test('seek relativo e absoluto são aceitos', () => {
  assert.deepEqual(validarAcao('seek', { segundos: -30 }), { segundos: -30 });
  assert.deepEqual(validarAcao('seek', { segundos: 0, absoluto: true }), { segundos: 0, absoluto: true });
});

test('seek sem segundos é rejeitado', () => {
  assert.throws(() => validarAcao('seek', {}), ErroComando);
});

test('argumentos extras são rejeitados', () => {
  assert.throws(() => validarAcao('mudo', { estado: 'ligar', comando: 'rm -rf' }), ErroComando);
});

test('volume exige delta ou nivel e respeita limites', () => {
  assert.throws(() => validarAcao('volume', {}), /delta ou nivel/);
  assert.throws(() => validarAcao('volume', { nivel: 150 }), ErroComando);
  assert.deepEqual(validarAcao('volume', { delta: 10 }), { delta: 10 });
});

test('ação desconhecida e protótipo são rejeitados', () => {
  assert.throws(() => validarAcao('executar_shell', {}), /desconhecida/);
  assert.throws(() => validarAcao('toString', {}), /desconhecida/);
});

test('args ausentes (RTDB descarta objeto vazio) viram objeto vazio', () => {
  assert.deepEqual(validarComando({ tipo: 'proximo_episodio' }), { tipo: 'proximo_episodio', args: {} });
});

test('comando livre exige texto', () => {
  assert.deepEqual(validarComando({ tipo: 'livre', texto: '  volta pro começo ' }), { tipo: 'livre', texto: 'volta pro começo' });
  assert.throws(() => validarComando({ tipo: 'livre', texto: '   ' }), ErroComando);
});
