# Fase 2: Firebase + skill (intents fixos)

## O que foi feito

| Arquivo | Papel |
|---|---|
| `firebase/database.rules.json` | Regras: tudo bloqueado (só Admin SDK) |
| `agent/src/firebase/ouvinte.js` | Escuta `/comandos` (`child_added`), remove o comando antes de executar (nunca roda duas vezes), descarta > 30 s pelo relógio do servidor, grava `/resultados/{id}`, limpa resultados com mais de 10 min |
| `skill/skill-package/interactionModels/custom/pt-BR.json` | Invocação `claude`, 13 intents próprios + built-ins, slot livre `FRASE_LIVRE` |
| `skill/lambda/index.js` | Handlers: abertura, comandos fixos (espera o resultado por até 4 s), livre (responde na hora), ajuda, parar |
| `skill/lambda/comandos.js` | Mapa intent → comando do agente (duração ISO 8601 → segundos) |
| `skill/lambda/fila.js` | Escrita em `/comandos` e espera de `/resultados` (firebase-admin 13) |
| `skill/lambda/config.js` | `SKILL_ID`, URL do banco, arquivo de credenciais |

Esquema: `/comandos/{id}: { tipo, args?, texto?, origem: "alexa", ts }` e `/resultados/{id}: { ok, mensagem, ts }`. `tipo` é o nome da ação do catálogo (`seek`, `volume`…) ou `livre`.

## Passo a passo (manual)

**Firebase**
1. console.firebase.google.com → criar projeto (plano Spark) → Realtime Database → criar em **modo bloqueado**.
2. Na aba Regras, colar `firebase/database.rules.json` e publicar.
3. Configurações do projeto → Contas de serviço → **Gerar nova chave privada**.
4. Salvar o JSON como `agent/credenciais/firebase-service-account.json` e copiar também como `skill/lambda/serviceAccount.json`.
5. Em `agent/.env`, preencher `FIREBASE_DATABASE_URL` (ex.: `https://meu-projeto-default-rtdb.firebaseio.com`). Reiniciar o agente: o log deve mostrar "Firebase conectado".

**Skill**
1. developer.amazon.com/alexa/console/ask → Criar skill → nome "Claude", idioma **Português (BR)**, modelo **Custom**, hospedagem **Alexa-hosted (Node.js)**, modelo inicial "Start from scratch".
2. Build → Interaction Model → JSON Editor → colar `skill/skill-package/interactionModels/custom/pt-BR.json` → Save → **Build**.
3. Code → substituir `index.js` e `package.json` pelos da pasta `skill/lambda`, criar `comandos.js`, `fila.js`, `config.js` e enviar `serviceAccount.json`.
4. Em `config.js`, preencher `SKILL_ID` (Build → Endpoint, ou na lista de skills) e `FIREBASE_DATABASE_URL` → **Deploy**.
5. Test → ativar testes em "Development".

## Como testar

- Simulador (aba Test), digitando: `usar claude para pausar`, `peça ao claude para avançar dois minutos`, `abrir claude` → `aumentar o volume` → `parar`.
- Echo: "Alexa, usar Claude para voltar trinta segundos".
- Logs do agente: `agent/logs/agente.log` (linhas `[alexa] ...`).
- Testes da skill (sem rede): `cd skill/lambda && npm install && npm test` (8 testes).

## Observações

- "mudo" liga o mudo e "tirar o mudo" desliga (em vez de alternar), para a fala ser previsível.
- A skill responde "Comando enviado, mas o computador não respondeu" se o agente não gravar o resultado em 4 s (PC desligado, agente parado).
- A frase de ativação "usar … para" precisa ser confirmada no simulador e no Echo em pt-BR.
