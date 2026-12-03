import { z } from 'zod';

const abaId = z.number().int().positive().optional().describe('ID da aba (de listar_abas). Omitir para usar a aba com vídeo tocando ou a última usada.');

export const ACOES = {
  listar_abas: {
    descricao: 'Lista as abas com vídeo de serviços suportados e o estado de cada player: serviço, título, tocando, tempo atual, duração, volume, mudo e se é a aba alvo padrão.',
    args: {},
  },
  seek: {
    descricao: 'Move a reprodução. Relativo por padrão: segundos positivos avançam, negativos voltam. Com absoluto=true vai para a posição (em segundos desde o início; 0 = começo).',
    args: {
      segundos: z.number().describe('Segundos a mover (relativo) ou posição alvo (absoluto).'),
      absoluto: z.boolean().optional().describe('true para posição absoluta.'),
      abaId,
    },
  },
  play_pause: {
    descricao: 'Toca, pausa ou alterna a reprodução.',
    args: {
      estado: z.enum(['play', 'pause', 'alternar']).optional().describe('Padrão: alternar.'),
      abaId,
    },
  },
  volume: {
    descricao: 'Ajusta o volume do player em porcentagem. Informe delta (ex.: 10, -20) ou nivel (0 a 100).',
    args: {
      delta: z.number().min(-100).max(100).optional().describe('Variação em pontos percentuais.'),
      nivel: z.number().min(0).max(100).optional().describe('Nível absoluto de 0 a 100.'),
      abaId,
    },
    validar: (a) => (a.delta === undefined && a.nivel === undefined ? 'Informe delta ou nivel.' : null),
  },
  mudo: {
    descricao: 'Liga, desliga ou alterna o mudo do player.',
    args: {
      estado: z.enum(['ligar', 'desligar', 'alternar']).optional().describe('Padrão: alternar.'),
      abaId,
    },
  },
  proximo_episodio: {
    descricao: 'Vai para o próximo episódio/vídeo clicando no botão do serviço.',
    args: { abaId },
  },
  pular_abertura: {
    descricao: 'Clica no botão de pular abertura, resumo, créditos ou anúncio, se estiver visível.',
    args: { abaId },
  },
  tela_cheia: {
    descricao: 'Alterna a tela cheia do player.',
    args: { abaId },
  },
  focar_aba: {
    descricao: 'Traz a aba indicada para frente e foca a janela do navegador.',
    args: { abaId: z.number().int().positive().describe('ID da aba (de listar_abas).') },
  },
};

export const TIPO_LIVRE = 'livre';

export class ErroComando extends Error {}

export function validarAcao(tipo, args) {
  const acao = Object.hasOwn(ACOES, tipo) ? ACOES[tipo] : null;
  if (!acao) throw new ErroComando(`Ação desconhecida: ${tipo}`);
  const resultado = z.object(acao.args).strict().safeParse(args ?? {});
  if (!resultado.success) {
    const detalhe = resultado.error.issues.map((i) => `${i.path.join('.') || 'args'}: ${i.message}`).join('; ');
    throw new ErroComando(`Argumentos inválidos para ${tipo}: ${detalhe}`);
  }
  const erro = acao.validar?.(resultado.data);
  if (erro) throw new ErroComando(`Argumentos inválidos para ${tipo}: ${erro}`);
  return resultado.data;
}

export function validarComando(comando) {
  if (!comando || typeof comando !== 'object') throw new ErroComando('Comando vazio ou inválido.');
  const { tipo } = comando;
  if (typeof tipo !== 'string') throw new ErroComando('Comando sem tipo.');
  if (tipo === TIPO_LIVRE) {
    const texto = typeof comando.texto === 'string' ? comando.texto.trim() : '';
    if (!texto) throw new ErroComando('Comando livre sem texto.');
    if (texto.length > 500) throw new ErroComando('Comando livre longo demais.');
    return { tipo, texto };
  }
  return { tipo, args: validarAcao(tipo, comando.args) };
}
