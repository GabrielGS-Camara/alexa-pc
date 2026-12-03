import { Conexao } from './lib/conexao.js';
import { executarAcao } from './lib/acoes.js';
import { esquecerAba, injetarEmAbasExistentes, listarAbas, registrarUso } from './lib/abas.js';

const ALARME = 'manter-conexao';
const conexao = new Conexao(executarAcao);

chrome.runtime.onInstalled.addListener(async () => {
  await injetarEmAbasExistentes();
  const { conexao: cfg } = await chrome.storage.local.get('conexao');
  if (!cfg?.token) chrome.runtime.openOptionsPage();
});

chrome.alarms.create(ALARME, { periodInMinutes: 0.5 });
chrome.alarms.onAlarm.addListener((alarme) => alarme.name === ALARME && void conexao.garantir());
chrome.runtime.onStartup.addListener(() => void conexao.garantir());

chrome.tabs.onActivated.addListener(({ tabId }) => void registrarUso(tabId));
chrome.tabs.onRemoved.addListener((tabId) => void esquecerAba(tabId));
chrome.action.onClicked.addListener(() => chrome.runtime.openOptionsPage());

chrome.storage.onChanged.addListener((mudancas, area) => {
  if (area === 'local' && mudancas.conexao) void conexao.reiniciar();
});

chrome.runtime.onMessage.addListener((msg, remetente, responder) => {
  if (remetente.id !== chrome.runtime.id || !remetente.url?.startsWith(chrome.runtime.getURL(''))) return false;
  if (msg?.tipo === 'reconectar') {
    conexao.reiniciar().then(() => responder({ ok: true }));
    return true;
  }
  if (msg?.tipo === 'listar-abas') {
    listarAbas().then((abas) => responder({ ok: true, abas }), (erro) => responder({ ok: false, mensagem: erro.message }));
    return true;
  }
  if (msg?.tipo === 'testar-acao') {
    executarAcao(msg.acao, msg.args || {}).then(responder, (erro) => responder({ ok: false, mensagem: erro.message }));
    return true;
  }
  return false;
});

void conexao.garantir();
