import { TIPO_LIVRE, validarComando } from '../catalogo.js';
import { loggerSilencioso } from '../logger.js';

function criarFila() {
  let cauda = Promise.resolve();
  return (tarefa) => {
    const execucao = cauda.then(tarefa, tarefa);
    cauda = execucao.catch(() => {});
    return execucao;
  };
}

/** Executor central: valida o comando e encaminha ação fixa para a extensão ou texto livre para o Claude. */
export function criarExecutor({ ponte, claude = null, logger = loggerSilencioso }) {
  const filaAcoes = criarFila();
  const filaLivre = criarFila();

  async function executar(comandoBruto, { origem = 'desconhecida' } = {}) {
    const inicio = Date.now();
    let comando;
    try {
      comando = validarComando(comandoBruto);
      if (comando.tipo === TIPO_LIVRE && origem === 'mcp') throw new Error('Comando livre não é permitido via MCP.');
    } catch (erro) {
      logger.aviso(`[${origem}] comando rejeitado:`, erro.message);
      return { ok: false, mensagem: erro.message };
    }

    const resumo = comando.tipo === TIPO_LIVRE ? `livre "${comando.texto}"` : `${comando.tipo} ${JSON.stringify(comando.args)}`;
    logger.info(`[${origem}] ${resumo}`);

    try {
      let resultado;
      if (comando.tipo === TIPO_LIVRE) {
        if (!claude) throw new Error('Modo livre indisponível: executor do Claude não configurado.');
        resultado = await filaLivre(() => claude.executar(comando.texto));
      } else {
        resultado = await filaAcoes(() => ponte.enviar(comando.tipo, comando.args));
      }
      logger.info(`[${origem}] ${resultado.ok ? 'ok' : 'falhou'} em ${Date.now() - inicio} ms: ${resultado.mensagem}`);
      return resultado;
    } catch (erro) {
      logger.aviso(`[${origem}] erro em ${resumo}:`, erro.message);
      return { ok: false, mensagem: erro.message };
    }
  }

  return { executar };
}
