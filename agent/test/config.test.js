import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizarUrlFirebase } from '../src/config.js';

test('URL do Firebase: aceita link do console e remove caminhos', () => {
  assert.equal(
    normalizarUrlFirebase('https://console.firebase.google.com/project/p-1/database/p-1-default-rtdb/data/~2F'),
    'https://p-1-default-rtdb.firebaseio.com',
  );
  assert.equal(normalizarUrlFirebase('https://p-1-default-rtdb.firebaseio.com/'), 'https://p-1-default-rtdb.firebaseio.com');
  assert.equal(normalizarUrlFirebase('https://p-default-rtdb.europe-west1.firebasedatabase.app/x'), 'https://p-default-rtdb.europe-west1.firebasedatabase.app');
  assert.equal(normalizarUrlFirebase('https://SEU-PROJETO-default-rtdb.firebaseio.com'), '');
  assert.equal(normalizarUrlFirebase(''), '');
});
