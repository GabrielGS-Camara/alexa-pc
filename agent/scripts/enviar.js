import { lerConfig } from '../src/config.js';

const AJUDA = `Uso: npm run enviar -- <tipo> [args]

  npm run enviar -- saude
  npm run enviar -- listar_abas
  npm run enviar -- seek 30            (avança 30 s; -30 volta)
  npm run enviar -- seek 0 absoluto    (vai para o início)
  npm run enviar -- play_pause [play|pause|alternar]
  npm run enviar -- volume 10          (delta; use nivel=50 para absoluto)
  npm run enviar -- mudo [ligar|desligar|alternar]
  npm run enviar -- proximo_episodio | pular_abertura | tela_cheia
  npm run enviar -- focar_aba 123
  npm run enviar -- livre "volta pro começo do episódio"
  Qualquer ação também aceita chave=valor (ex.: abaId=123).`;

function converter(valor) {
  if (valor === 'true' || valor === 'false') return valor === 'true';
  const numero = Number(valor);
  return valor.trim() !== '' && Number.isFinite(numero) ? numero : valor;
}

function montarComando(tipo, resto) {
  if (tipo === 'livre') return { tipo, texto: resto.join(' ') };
  const args = {};
  const posicionais = [];
  for (const item of resto) {
    const i = item.indexOf('=');
    if (i > 0) args[item.slice(0, i)] = converter(item.slice(i + 1));
    else posicionais.push(item);
  }
  const [p1, p2] = posicionais;
  if (tipo === 'seek' && p1 !== undefined) {
    args.segundos = converter(p1);
    if (p2 === 'absoluto') args.absoluto = true;
  }
  if (tipo === 'play_pause' && p1) args.estado = p1;
  if (tipo === 'mudo' && p1) args.estado = p1;
  if (tipo === 'volume' && p1 !== undefined) args.delta = converter(p1);
  if (tipo === 'focar_aba' && p1 !== undefined) args.abaId = converter(p1);
  return { tipo, args };
}

async function principal() {
  const [tipo, ...resto] = process.argv.slice(2);
  if (!tipo || tipo === '--help' || tipo === '-h') {
    console.log(AJUDA);
    return;
  }
  const config = lerConfig();
  const base = `http://${config.host}:${config.porta}`;

  if (tipo === 'saude') {
    console.log(JSON.stringify(await (await fetch(`${base}/saude`)).json(), null, 2));
    return;
  }

  const comando = montarComando(tipo, resto);
  const resposta = await fetch(`${base}/comando`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${config.token}` },
    body: JSON.stringify(comando),
  });
  const resultado = await resposta.json();
  console.log(JSON.stringify(resultado, null, 2));
  process.exitCode = resultado.ok ? 0 : 1;
}

principal().catch((erro) => {
  console.error(erro.cause?.code === 'ECONNREFUSED' ? 'Agente não está rodando (npm start).' : erro.message);
  process.exitCode = 1;
});
