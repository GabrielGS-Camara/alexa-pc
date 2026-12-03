const PASSO_SEEK_PADRAO = 10;
const PASSO_VOLUME_PADRAO = 10;

function duracaoEmSegundos(iso) {
  if (!iso || typeof iso !== 'string') return null;
  const m = iso.match(/^P(?:(\d+(?:\.\d+)?)D)?(?:T(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)S)?)?$/);
  if (!m || m.slice(1).every((p) => p === undefined)) return null;
  const [, d = 0, h = 0, min = 0, s = 0] = m.map((p) => (p === undefined ? 0 : Number(p)));
  const total = d * 86400 + h * 3600 + min * 60 + s;
  return total > 0 ? Math.round(total) : null;
}

function padrao(valor, alternativa) {
  return valor === null || valor === undefined ? alternativa : valor;
}

function numero(valor) {
  const n = Number(valor);
  return valor !== undefined && valor !== null && valor !== '' && Number.isFinite(n) ? n : null;
}

/** Mapeia intents fixos para comandos do agente: { tipo, args, confirmacao }. */
const INTENTS = {
  AvancarIntent: (s) => {
    const segundos = padrao(duracaoEmSegundos(s.duracao), PASSO_SEEK_PADRAO);
    return { tipo: 'seek', args: { segundos }, confirmacao: 'Avançado.' };
  },
  VoltarIntent: (s) => {
    const segundos = padrao(duracaoEmSegundos(s.duracao), PASSO_SEEK_PADRAO);
    return { tipo: 'seek', args: { segundos: -segundos }, confirmacao: 'Voltado.' };
  },
  PausarIntent: () => ({ tipo: 'play_pause', args: { estado: 'pause' }, confirmacao: 'Pausado.' }),
  ContinuarIntent: () => ({ tipo: 'play_pause', args: { estado: 'play' }, confirmacao: 'Continuando.' }),
  AumentarVolumeIntent: (s) => ({ tipo: 'volume', args: { delta: Math.min(100, Math.abs(padrao(numero(s.quantidade), PASSO_VOLUME_PADRAO))) }, confirmacao: 'Volume aumentado.' }),
  DiminuirVolumeIntent: (s) => ({ tipo: 'volume', args: { delta: -Math.min(100, Math.abs(padrao(numero(s.quantidade), PASSO_VOLUME_PADRAO))) }, confirmacao: 'Volume diminuído.' }),
  DefinirVolumeIntent: (s) => {
    const nivel = numero(s.nivel);
    if (nivel === null) return { erro: 'Não entendi o nível do volume.' };
    return { tipo: 'volume', args: { nivel: Math.max(0, Math.min(100, nivel)) }, confirmacao: `Volume em ${Math.round(nivel)} por cento.` };
  },
  MudoIntent: () => ({ tipo: 'mudo', args: { estado: 'ligar' }, confirmacao: 'Som desligado.' }),
  TirarMudoIntent: () => ({ tipo: 'mudo', args: { estado: 'desligar' }, confirmacao: 'Som ligado.' }),
  ProximoEpisodioIntent: () => ({ tipo: 'proximo_episodio', args: {}, confirmacao: 'Próximo episódio.' }),
  PularAberturaIntent: () => ({ tipo: 'pular_abertura', args: {}, confirmacao: 'Pulado.' }),
  TelaCheiaIntent: () => ({ tipo: 'tela_cheia', args: {}, confirmacao: 'Pronto.' }),
};

function montarComando(nomeIntent, slots) {
  const fabrica = INTENTS[nomeIntent];
  return fabrica ? fabrica(slots) : null;
}

module.exports = { INTENTS, montarComando, duracaoEmSegundos };
