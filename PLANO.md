# Alexa → PC: controle de vídeos por voz (plano de implementação)

## Objetivo
Controlar por voz, via Alexa, os vídeos tocando no navegador Brave (Windows 11), com dois caminhos:
1. **Comandos fixos** (rápidos, sem IA): avançar/voltar, pausar, volume etc.
2. **Modo livre**: frase aberta interpretada pelo Claude, que executa usando apenas ferramentas restritas do player.

Serviços: YouTube, Prime Video, Netflix, HBO Max (Max) e Disney+.

## Decisões
- SO: Windows 11
- Navegador: Brave (Chromium, aceita extensões Chrome Manifest V3)
- Relay nuvem → PC: Firebase Realtime Database, projeto dedicado, plano **Spark** (sem Cloud Functions)
- Skill: Alexa-hosted (Node.js), idioma pt-BR
- Agente local: Node.js 22+ (exigido pelo firebase-admin 14; a skill usa firebase-admin 13, compatível com Node 18 do Alexa-hosted)

- Motor do modo livre: **Claude Code headless** (`claude -p`, usa o plano do usuário)
- Nome de invocação da skill: **"claude"**
  - Frase de ativação principal: **"Alexa, usar meu Claude para {comando}"** (padrão de invocação com frase de lançamento, dispensa rotinas).
  - Alternativas equivalentes: "Alexa, peça ao meu Claude para {comando}", ou "Alexa, abrir meu Claude" e falar os comandos na sessão aberta.
  - Descartado: "Alexa, Claude {comando}" (não é padrão de invocação de skill; exigiria uma rotina por frase).
  - Nome de uma palavra que é marca de terceiros só é barrado na certificação; como a skill fica em modo desenvolvimento (não publicada), funciona na conta do usuário.
  - Validar no simulador e no Echo se a Alexa em pt-BR reconhece "Claude"; se errar com frequência, testar variações de pronúncia antes de trocar o nome.

## Arquitetura
```
Fala → Skill Alexa (intents fixos + ComandoLivre)
     → grava comando em RTDB /comandos/{pushId}   (firebase-admin)
     → Agente local (Windows) escuta child_added  (firebase-admin)
         ├─ fixo  → WebSocket localhost → extensão
         └─ livre → claude -p com MCP restrito → mesmas ações → extensão
     → Extensão (Brave) → adaptador do site → <video>
     → Agente grava /resultados/{pushId} e remove o comando
```

## Estrutura de pastas
```
alexa-pc/
  PLANO.md
  docs/                      documentação .md de cada fase
  extension/                 Manifest V3 (service worker + content scripts)
    adapters/                youtube, netflix, prime, max, disney, generico
  agent/                     Node.js: listener Firebase, WebSocket, MCP server, spawn do Claude
  skill/                     Alexa-hosted: interactionModel pt-BR + lambda
  .gitignore                 inclui chaves de serviço e .env
```

## Esquema do Realtime Database
```
/comandos/{pushId}:   { tipo, args, texto?, origem: "alexa", ts }
/resultados/{pushId}: { ok, mensagem, ts }
```
Regras: `{ ".read": false, ".write": false }` (só Admin SDK acessa). Comandos com `ts` mais antigo que 30s são descartados.

## Comandos
| Intent | Exemplo de fala | Ação |
|---|---|---|
| Avancar / Voltar | "avançar dois minutos", "voltar trinta segundos" | seek relativo |
| Pausar / Continuar | "pausar" | play/pause |
| Volume | "aumentar volume", "diminuir volume" | volume do player |
| Mudo | "mudo" | mute toggle |
| ProximoEpisodio | "próximo episódio" | botão próximo |
| PularAbertura | "pular abertura", "pular resumo" | botão pular (se visível) |
| TelaCheia | "tela cheia" | fullscreen toggle |
| ComandoLivre | qualquer frase que não case com os intents acima (AMAZON.SearchQuery, ex.: "faça {texto}") | modo livre |

Comando livre: a skill responde imediatamente "Ok, executando" (limite de 8s da Alexa); a execução segue assíncrona.

## Adaptadores
- Alvo: aba com vídeo tocando; senão, última aba ativa com vídeo de um serviço suportado.
- YouTube, Prime, Max, Disney+: `video.currentTime`; fallback teclas (setas, espaço, f, m).
- Netflix: API interna do player (`netflix.appContext.state.playerApp.getAPI().videoPlayer`) — não alterar `currentTime` direto (erro M7375).
- Botões "pular"/"próximo": seletores por serviço, isolados num único arquivo de configuração para facilitar ajuste quando os sites mudarem.

## Modo livre (Claude)
- Agente expõe servidor MCP stdio com ferramentas: `listar_abas`, `seek`, `play_pause`, `volume`, `mudo`, `proximo_episodio`, `pular_abertura`, `tela_cheia`, `focar_aba`.
- Execução: `claude -p "<texto>" --mcp-config <arquivo> --strict-mcp-config --allowedTools "mcp__player__*"`.
- Sem shell, sem arquivos, sem navegação arbitrária.

## Segurança
- Skill valida o próprio skill ID.
- Chave de serviço Firebase fora do git (variável de ambiente / arquivo ignorado).
- WebSocket do agente só em `127.0.0.1`, com token gerado na instalação e informado à extensão.

## Fases e testes
1. **Extensão + agente local**: teste com `curl`/script local enviando comandos ao agente; validar cada serviço.
2. **Firebase + skill (intents fixos)**: teste no simulador do Alexa Developer Console e num Echo.
3. **Modo livre** (Claude Code headless): teste com frases abertas ("volta pro começo do episódio", "abaixa o som e pausa").
4. **Inicialização com o Windows** (Agendador de Tarefas) + documentação final em `docs/`.

## Passos manuais do usuário
- Criar projeto Firebase (Spark) + Realtime Database em modo bloqueado; gerar chave de conta de serviço.
- Criar conta Amazon Developer; criar skill Alexa-hosted pt-BR e colar o código de `skill/`.
- Instalar a extensão em `brave://extensions` (modo desenvolvedor → carregar sem compactação).
- Fazer login no Claude Code.
- Validar no simulador e no Echo a frase "Alexa, usar meu Claude para {comando}".

## Regras de trabalho
- Planejar e pedir aprovação antes de cada implementação.
- Não adicionar comentários no código, exceto um resumo curto em features novas.
- Ao fim de cada fase: passo a passo do que foi feito, o que mudou em cada arquivo e como testar; documentação `.md` em `docs/`.
- Qualquer escrita/exclusão no Firebase feita fora do fluxo normal do app exige permissão explícita do usuário.
- Não alterar nada fora do escopo; erros fora do escopo são apenas listados.
