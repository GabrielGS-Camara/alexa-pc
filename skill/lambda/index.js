const Alexa = require('ask-sdk-core');
const config = require('./config');
const { montarComando } = require('./comandos');
const { enviarComando, aguardarResultado } = require('./fila');

const AJUDA = 'Você pode dizer, por exemplo: avançar dois minutos, pausar, aumentar o volume, pular abertura, próximo episódio. Também pode pedir qualquer coisa sobre o vídeo, como: volta pro começo do episódio.';
const MAIS_ALGO = 'Mais alguma coisa?';

function escaparSsml(texto) {
  return String(texto).replace(/&/g, 'e').replace(/[<>]/g, ' ');
}

function valoresDosSlots(envelope) {
  const slots = (envelope.request.intent && envelope.request.intent.slots) || {};
  return Object.fromEntries(Object.entries(slots).map(([nome, slot]) => [nome, slot.value]));
}

/** Com a sessão aberta, "usar meu claude para X" chega inteiro no slot livre: fica só o X. */
function removerInvocacao(frase) {
  return String(frase).trim().replace(/^(?:(?:usa|usar|use|peça ao|pede ao|pedir ao)\s+)?meu claude\s+(?:para|pra)\s+(?:a\s+|o\s+)?/i, '').trim();
}

function responder(handlerInput, fala) {
  const builder = handlerInput.responseBuilder.speak(escaparSsml(fala));
  const sessao = handlerInput.requestEnvelope.session;
  const sessaoAberta = !(sessao && sessao.new);
  return sessaoAberta ? builder.reprompt(MAIS_ALGO).withShouldEndSession(false).getResponse() : builder.withShouldEndSession(true).getResponse();
}

const LaunchHandler = {
  canHandle: (h) => Alexa.getRequestType(h.requestEnvelope) === 'LaunchRequest',
  handle: (h) => h.responseBuilder.speak('Claude aqui. O que faço no vídeo?').reprompt('O que faço no vídeo?').getResponse(),
};

const ComandoFixoHandler = {
  canHandle(h) {
    if (Alexa.getRequestType(h.requestEnvelope) !== 'IntentRequest') return false;
    return montarComando(Alexa.getIntentName(h.requestEnvelope), {}) !== null;
  },
  async handle(h) {
    const comando = montarComando(Alexa.getIntentName(h.requestEnvelope), valoresDosSlots(h.requestEnvelope));
    if (comando.erro) return responder(h, comando.erro);
    const id = await enviarComando(comando);
    const resultado = await aguardarResultado(id);
    if (!resultado) return responder(h, 'Comando enviado, mas o computador não respondeu.');
    return responder(h, resultado.ok ? comando.confirmacao : resultado.mensagem || 'Não deu certo.');
  },
};

const ComandoLivreHandler = {
  canHandle: (h) => Alexa.getRequestType(h.requestEnvelope) === 'IntentRequest' && Alexa.getIntentName(h.requestEnvelope) === 'ComandoLivreIntent',
  async handle(h) {
    const texto = removerInvocacao(valoresDosSlots(h.requestEnvelope).frase || '');
    if (!texto) return responder(h, 'Não entendi o pedido.');
    await enviarComando({ tipo: 'livre', texto });
    return responder(h, 'Ok, executando.');
  },
};

const AjudaHandler = {
  canHandle: (h) => Alexa.getRequestType(h.requestEnvelope) === 'IntentRequest' && Alexa.getIntentName(h.requestEnvelope) === 'AMAZON.HelpIntent',
  handle: (h) => h.responseBuilder.speak(AJUDA).reprompt('O que faço no vídeo?').getResponse(),
};

const SairHandler = {
  canHandle: (h) =>
    Alexa.getRequestType(h.requestEnvelope) === 'IntentRequest' &&
    ['AMAZON.CancelIntent', 'AMAZON.StopIntent', 'AMAZON.NavigateHomeIntent'].includes(Alexa.getIntentName(h.requestEnvelope)),
  handle: (h) => h.responseBuilder.speak('Até mais.').withShouldEndSession(true).getResponse(),
};

const FallbackHandler = {
  canHandle: (h) => Alexa.getRequestType(h.requestEnvelope) === 'IntentRequest' && Alexa.getIntentName(h.requestEnvelope) === 'AMAZON.FallbackIntent',
  handle: (h) => h.responseBuilder.speak('Não entendi. Pode repetir?').reprompt('O que faço no vídeo?').getResponse(),
};

const FimDeSessaoHandler = {
  canHandle: (h) => Alexa.getRequestType(h.requestEnvelope) === 'SessionEndedRequest',
  handle: (h) => h.responseBuilder.getResponse(),
};

const ErroHandler = {
  canHandle: () => true,
  handle(h, erro) {
    console.error('Erro na skill:', erro);
    return h.responseBuilder.speak('Não consegui falar com o computador agora.').withShouldEndSession(true).getResponse();
  },
};

const NaoConfiguradoHandler = {
  canHandle: () => !config.SKILL_ID,
  handle: (h) => h.responseBuilder.speak('A skill ainda não foi configurada. Preencha o SKILL ID no arquivo config.js.').withShouldEndSession(true).getResponse(),
};

const builder = Alexa.SkillBuilders.custom()
  .addRequestHandlers(NaoConfiguradoHandler, LaunchHandler, ComandoFixoHandler, ComandoLivreHandler, AjudaHandler, SairHandler, FallbackHandler, FimDeSessaoHandler)
  .addErrorHandlers(ErroHandler)
  .withCustomUserAgent('alexa-pc/0.1');

if (config.SKILL_ID) builder.withSkillId(config.SKILL_ID);

const handlerAlexa = builder.lambda();

/** A conexão do Firebase fica aberta entre invocações; sem isto a Lambda espera o event loop esvaziar e a Alexa recebe timeout. */
exports.handler = (evento, contexto, callback) => {
  if (contexto) contexto.callbackWaitsForEmptyEventLoop = false;
  return handlerAlexa(evento, contexto, callback);
};
