import { enviarParaAba, escolherAba, focarAba, listarAbas } from './abas.js';
import { pressionarTeclas } from './teclas.js';

function descreverAba(a) {
  const estado = a.tocando ? 'tocando' : 'pausado';
  return `${a.abaId}: ${a.servico || '?'} - ${a.titulo || 'sem título'} (${estado})`;
}

async function acaoNoPlayer(acao, args) {
  const { abaId, ...resto } = args;
  const alvo = await escolherAba(abaId);
  const resposta = await enviarParaAba(alvo.abaId, acao, resto);
  if (resposta?.fallbackTecla) {
    const { tecla, repeticoes = 1, focar = false } = resposta.fallbackTecla;
    if (focar) await focarAba(alvo.abaId);
    await pressionarTeclas(alvo.abaId, tecla, repeticoes);
    return { ok: true, mensagem: resposta.mensagem || `Tecla ${tecla} enviada.`, dados: { abaId: alvo.abaId } };
  }
  return { ...resposta, dados: { abaId: alvo.abaId, ...(resposta?.dados || {}) } };
}

const ACOES = {
  async listar_abas() {
    const abas = await listarAbas();
    if (!abas.length) return { ok: true, mensagem: 'Nenhuma aba com vídeo encontrada.', dados: [] };
    const dados = abas.map(({ janelaId, ultimoUso, ...resto }, i) => ({ ...resto, alvoPadrao: i === 0 }));
    return { ok: true, mensagem: abas.map(descreverAba).join('\n'), dados };
  },

  async focar_aba({ abaId }) {
    const aba = await focarAba(abaId);
    return { ok: true, mensagem: `Aba em foco: ${aba.title}`, dados: { abaId } };
  },

  async tela_cheia({ abaId }) {
    const alvo = await escolherAba(abaId);
    await focarAba(alvo.abaId);
    const resposta = await enviarParaAba(alvo.abaId, 'tela_cheia', {});
    const tecla = resposta?.fallbackTecla?.tecla || 'f';
    await pressionarTeclas(alvo.abaId, tecla);
    return { ok: true, mensagem: resposta?.mensagem || 'Tela cheia alternada.', dados: { abaId: alvo.abaId } };
  },
};

export async function executarAcao(acao, args = {}) {
  if (ACOES[acao]) return ACOES[acao](args);
  if (['seek', 'play_pause', 'volume', 'mudo', 'proximo_episodio', 'pular_abertura'].includes(acao)) return acaoNoPlayer(acao, args);
  return { ok: false, mensagem: `Ação desconhecida na extensão: ${acao}` };
}
