import { existsSync, readFileSync } from 'node:fs';
import { cert, initializeApp, deleteApp } from 'firebase-admin/app';
import { getDatabase, ServerValue } from 'firebase-admin/database';
import { loggerSilencioso } from '../logger.js';

const RETENCAO_RESULTADOS_MS = 10 * 60 * 1000;
const INTERVALO_LIMPEZA_MS = 5 * 60 * 1000;

/** Escuta /comandos no Realtime Database, executa cada um uma vez e grava /resultados/{id}. */
export async function iniciarOuvinteFirebase({ config, executor, logger = loggerSilencioso }) {
  const { databaseUrl, credenciais, idadeMaxMs } = config.firebase;
  if (!databaseUrl) throw new Error('FIREBASE_DATABASE_URL não configurado.');
  if (!existsSync(credenciais)) throw new Error(`Credencial do Firebase não encontrada em ${credenciais}.`);

  const app = initializeApp(
    { credential: cert(JSON.parse(readFileSync(credenciais, 'utf8'))), databaseURL: databaseUrl },
    'alexa-pc-agente',
  );
  const db = getDatabase(app);
  let offsetServidor = 0;
  const emAndamento = new Set();

  db.ref('.info/serverTimeOffset').on('value', (s) => (offsetServidor = s.val() || 0));
  db.ref('.info/connected').on('value', (s) => logger.info(`Firebase ${s.val() ? 'conectado' : 'desconectado'}.`));

  const agoraServidor = () => Date.now() + offsetServidor;

  async function gravarResultado(id, resultado) {
    await db.ref(`resultados/${id}`).set({ ok: Boolean(resultado.ok), mensagem: String(resultado.mensagem ?? '').slice(0, 500), ts: ServerValue.TIMESTAMP });
  }

  async function processar(snapshot) {
    const id = snapshot.key;
    if (emAndamento.has(id)) return;
    emAndamento.add(id);
    const comando = snapshot.val() ?? {};
    try {
      await snapshot.ref.remove();
      const idade = agoraServidor() - Number(comando.ts);
      if (!Number.isFinite(idade) || idade > idadeMaxMs) {
        logger.aviso(`Comando ${id} descartado (idade ${Number.isFinite(idade) ? `${Math.round(idade / 1000)} s` : 'desconhecida'}).`);
        await gravarResultado(id, { ok: false, mensagem: 'Comando expirado.' });
        return;
      }
      const resultado = await executor.executar({ tipo: comando.tipo, args: comando.args, texto: comando.texto }, { origem: comando.origem || 'firebase' });
      await gravarResultado(id, resultado);
    } catch (erro) {
      logger.erro(`Falha ao processar comando ${id}:`, erro);
    } finally {
      emAndamento.delete(id);
    }
  }

  async function limparResultadosAntigos() {
    try {
      const snap = await db.ref('resultados').once('value');
      const limite = agoraServidor() - RETENCAO_RESULTADOS_MS;
      const remocoes = {};
      snap.forEach((filho) => {
        const ts = Number(filho.child('ts').val());
        if (!Number.isFinite(ts) || ts < limite) remocoes[filho.key] = null;
      });
      if (Object.keys(remocoes).length) await db.ref('resultados').update(remocoes);
    } catch (erro) {
      logger.aviso('Falha na limpeza de resultados:', erro.message);
    }
  }

  const refComandos = db.ref('comandos');
  refComandos.on('child_added', (s) => void processar(s), (erro) => logger.erro('Leitura de /comandos negada:', erro.message));
  const timerLimpeza = setInterval(limparResultadosAntigos, INTERVALO_LIMPEZA_MS);
  timerLimpeza.unref();
  void limparResultadosAntigos();
  logger.info(`Ouvindo comandos em ${databaseUrl}/comandos`);

  return {
    async parar() {
      clearInterval(timerLimpeza);
      refComandos.off();
      await deleteApp(app);
    },
  };
}
