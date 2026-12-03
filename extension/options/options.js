import { lerConfigConexao } from '../lib/conexao.js';

const $ = (id) => document.getElementById(id);

const TEXTOS_ESTADO = {
  conectado: 'Conectado ao agente',
  conectando: 'Conectando...',
  desconectado: 'Desconectado',
  'sem-config': 'Não configurado',
  erro: 'Erro',
};

function formatarTempo(segundos) {
  if (!Number.isFinite(segundos)) return '?';
  const m = Math.floor(segundos / 60);
  return `${m}:${String(Math.floor(segundos % 60)).padStart(2, '0')}`;
}

async function mostrarEstado() {
  const { estadoConexao } = await chrome.storage.session.get('estadoConexao');
  const el = $('estado');
  const estado = estadoConexao?.estado || 'desconectado';
  el.textContent = `${TEXTOS_ESTADO[estado] || estado}${estadoConexao?.detalhe ? ` (${estadoConexao.detalhe})` : ''}`;
  el.className = `estado ${estado === 'conectado' ? 'ok' : estado === 'conectando' ? '' : 'erro'}`;
}

async function mostrarAbas() {
  const lista = $('abas');
  lista.replaceChildren();
  const resposta = await chrome.runtime.sendMessage({ tipo: 'listar-abas' });
  const abas = resposta?.abas || [];
  if (!abas.length) {
    const li = document.createElement('li');
    li.textContent = resposta?.ok === false ? resposta.mensagem : 'Nenhuma aba com vídeo encontrada.';
    lista.append(li);
    return;
  }
  abas.forEach((aba, i) => {
    const li = document.createElement('li');
    const titulo = document.createElement('div');
    titulo.textContent = `${i === 0 ? '★ ' : ''}${aba.titulo || 'sem título'}`;
    const detalhe = document.createElement('small');
    detalhe.textContent = `${aba.servico} · aba ${aba.abaId} · ${aba.tocando ? 'tocando' : 'pausado'} · ${formatarTempo(aba.tempo)} / ${formatarTempo(aba.duracao)} · volume ${aba.volume ?? '?'}%${aba.mudo ? ' (mudo)' : ''}`;
    li.append(titulo, detalhe);
    lista.append(li);
  });
}

async function iniciar() {
  const config = await lerConfigConexao();
  $('porta').value = config.porta;
  $('token').value = config.token;

  $('form').addEventListener('submit', async (evento) => {
    evento.preventDefault();
    await chrome.storage.local.set({ conexao: { porta: Number($('porta').value), token: $('token').value.trim() } });
    $('estado').textContent = 'Salvo. Conectando...';
  });

  $('reconectar').addEventListener('click', () => chrome.runtime.sendMessage({ tipo: 'reconectar' }));
  $('atualizar').addEventListener('click', mostrarAbas);

  $('testes').addEventListener('click', async (evento) => {
    const botao = evento.target.closest('button[data-acao]');
    if (!botao) return;
    const resultado = await chrome.runtime.sendMessage({ tipo: 'testar-acao', acao: botao.dataset.acao, args: JSON.parse(botao.dataset.args) });
    const el = $('resultado');
    el.textContent = resultado?.mensagem || 'Sem resposta.';
    el.className = `estado ${resultado?.ok ? 'ok' : 'erro'}`;
  });

  chrome.storage.onChanged.addListener((mudancas, area) => area === 'session' && mudancas.estadoConexao && mostrarEstado());
  await mostrarEstado();
  await mostrarAbas();
}

void iniciar();
