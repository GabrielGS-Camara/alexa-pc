import { PADROES_URL, SCRIPTS_ISOLADOS, SCRIPTS_MAIN } from './servicos.js';

const TIMEOUT_MENSAGEM_MS = 4000;

export async function registrarUso(tabId) {
  const { usoAbas = {} } = await chrome.storage.session.get('usoAbas');
  usoAbas[tabId] = Date.now();
  await chrome.storage.session.set({ usoAbas });
}

export async function esquecerAba(tabId) {
  const { usoAbas = {} } = await chrome.storage.session.get('usoAbas');
  delete usoAbas[tabId];
  await chrome.storage.session.set({ usoAbas });
}

export async function injetar(tabId) {
  await chrome.scripting.executeScript({ target: { tabId }, files: SCRIPTS_MAIN, world: 'MAIN' });
  await chrome.scripting.executeScript({ target: { tabId }, files: SCRIPTS_ISOLADOS });
}

async function temPonte(tabId) {
  try {
    return Boolean(await chrome.tabs.sendMessage(tabId, { alexaPc: true, acao: '__ping' }));
  } catch {
    return false;
  }
}

async function injetarSeFaltar(tabId) {
  if (!(await temPonte(tabId))) await injetar(tabId);
}

export async function injetarEmAbasExistentes() {
  const abas = await chrome.tabs.query({ url: PADROES_URL });
  await Promise.all(abas.map((aba) => injetarSeFaltar(aba.id).catch(() => {})));
}

function comTimeout(promessa, ms, mensagem) {
  let timer;
  return Promise.race([
    promessa.finally(() => clearTimeout(timer)),
    new Promise((_, rejeitar) => (timer = setTimeout(() => rejeitar(new Error(mensagem)), ms))),
  ]);
}

export async function enviarParaAba(tabId, acao, args = {}, { reinjetar = true } = {}) {
  try {
    const resposta = await comTimeout(chrome.tabs.sendMessage(tabId, { alexaPc: true, acao, args }), TIMEOUT_MENSAGEM_MS, 'A aba não respondeu.');
    if (resposta === undefined) throw new Error('Sem resposta do script da página.');
    return resposta;
  } catch (erro) {
    if (!reinjetar || (await temPonte(tabId))) throw erro;
    await injetar(tabId);
    return enviarParaAba(tabId, acao, args, { reinjetar: false });
  }
}

/** Estado de todas as abas de serviços suportados, ordenadas pela preferência de alvo. */
export async function listarAbas() {
  const [abas, { usoAbas = {} }] = await Promise.all([chrome.tabs.query({ url: PADROES_URL }), chrome.storage.session.get('usoAbas')]);
  const estados = await Promise.all(
    abas.map(async (aba) => {
      let status = null;
      try {
        status = await enviarParaAba(aba.id, 'status');
      } catch {}
      return {
        abaId: aba.id,
        janelaId: aba.windowId,
        ativa: aba.active,
        servico: status?.dados?.servico ?? null,
        titulo: status?.dados?.titulo || aba.title,
        temVideo: Boolean(status?.dados?.temVideo),
        tocando: Boolean(status?.dados?.tocando),
        tempo: status?.dados?.tempo ?? null,
        duracao: status?.dados?.duracao ?? null,
        volume: status?.dados?.volume ?? null,
        mudo: status?.dados?.mudo ?? null,
        ultimoUso: usoAbas[aba.id] ?? (aba.lastAccessed || 0),
      };
    }),
  );
  return estados
    .filter((e) => e.temVideo)
    .sort((a, b) => Number(b.tocando) - Number(a.tocando) || b.ultimoUso - a.ultimoUso);
}

export async function escolherAba(abaId) {
  if (abaId) {
    const aba = await chrome.tabs.get(abaId).catch(() => null);
    if (!aba) throw new Error(`Aba ${abaId} não existe.`);
    return { abaId: aba.id, janelaId: aba.windowId };
  }
  const [alvo] = await listarAbas();
  if (!alvo) throw new Error('Nenhuma aba com vídeo de um serviço suportado foi encontrada.');
  return alvo;
}

export async function focarAba(abaId) {
  const aba = await chrome.tabs.update(abaId, { active: true });
  await chrome.windows.update(aba.windowId, { focused: true });
  await registrarUso(abaId);
  return aba;
}
