const admin = require('firebase-admin');
const config = require('./config');

let db = null;

function banco() {
  if (db) return db;
  const app = admin.apps.length
    ? admin.app()
    : admin.initializeApp({
        credential: admin.credential.cert(require(config.ARQUIVO_CREDENCIAIS)),
        databaseURL: config.FIREBASE_DATABASE_URL,
      });
  db = app.database();
  return db;
}

/** Grava o comando em /comandos/{pushId} com timestamp do servidor e retorna o id. */
async function enviarComando({ tipo, args, texto }) {
  const comando = { tipo, origem: 'alexa', ts: admin.database.ServerValue.TIMESTAMP };
  if (args && Object.keys(args).length) comando.args = args;
  if (texto) comando.texto = texto;
  const ref = banco().ref('comandos').push();
  await ref.set(comando);
  return ref.key;
}

/** Espera /resultados/{id} por até `ms`; devolve null se o agente não respondeu a tempo. */
function aguardarResultado(id, ms = config.ESPERA_RESULTADO_MS) {
  const ref = banco().ref(`resultados/${id}`);
  return new Promise((resolve) => {
    let timer = null;
    const ouvinte = ref.on('value', (snap) => {
      const valor = snap.val();
      if (!valor) return;
      clearTimeout(timer);
      ref.off('value', ouvinte);
      resolve(valor);
    });
    timer = setTimeout(() => {
      ref.off('value', ouvinte);
      resolve(null);
    }, ms);
  });
}

module.exports = { enviarComando, aguardarResultado };
