# Fase 1: extensão + agente local

## O que foi feito

**Agente (`agent/`)**
| Arquivo | Papel |
|---|---|
| `src/index.js` | Sobe a ponte, o executor do Claude e (se configurado) o ouvinte Firebase |
| `src/config.js` | Lê `agent/.env` (porta, token, Firebase, Claude) |
| `src/logger.js` | Log em stderr + `agent/logs/agente.log` (rotação em 2 MB) |
| `src/catalogo.js` | Catálogo único das ações e seus argumentos (zod); usado pela validação e pelo MCP |
| `src/bridge/servidor.js` | `GET /saude`, `POST /acao`, `POST /comando` e WebSocket `/extensao` em 127.0.0.1 |
| `src/comandos/executor.js` | Valida e roteia: ação fixa → extensão; `livre` → Claude. Filas separadas (serial) |
| `scripts/configurar.js` | Cria `.env`, gera o token e mostra o que colar na extensão |
| `scripts/enviar.js` | CLI de teste que envia comandos ao agente |

**Extensão (`extension/`)**
| Arquivo | Papel |
|---|---|
| `manifest.json` | MV3; permissões `storage, tabs, scripting, alarms, debugger`; hosts dos 5 serviços |
| `background.js` | Service worker: conexão, alarmes (reconexão a cada 30 s), rastreio de aba ativa |
| `lib/conexao.js` | WebSocket com o agente, ping a cada 20 s (mantém o service worker vivo), reconexão com backoff |
| `lib/abas.js` | Lista abas com vídeo, escolhe o alvo (tocando > última usada), injeta scripts em abas já abertas |
| `lib/acoes.js` | Executa as ações; aplica fallback de teclado quando o adaptador pede |
| `lib/teclas.js` | Teclas confiáveis via `chrome.debugger` (usado em tela cheia e fallbacks) |
| `content/ponte.js` | Mundo isolado: repassa pedidos do service worker ao mundo da página |
| `adapters/nucleo.js` | Utilitários (vídeo principal, shadow DOM, cliques, formatação) |
| `adapters/seletores.js` | **Único arquivo** com seletores de "pular" e "próximo" por serviço |
| `adapters/generico.js` | Adaptador base sobre `<video>` |
| `adapters/youtube.js` | API do `#movie_player` (mantém a UI sincronizada) |
| `adapters/netflix.js` | API interna do player (evita o erro M7375) |
| `adapters/prime.js`, `max.js`, `disney.js` | Ajustes finos sobre o genérico |
| `adapters/runtime.js` | Escolhe o adaptador pelo domínio e atende os pedidos |
| `options/` | Configuração de porta/token, estado da conexão, abas detectadas e botões de teste |

## Como instalar

```powershell
cd agent
npm install
npm run configurar
npm start
```

No Brave: `brave://extensions` → ativar **Modo do desenvolvedor** → **Carregar sem compactação** → pasta `extension`. A página de opções abre sozinha; cole porta e token mostrados por `npm run configurar` e salve. O estado deve mudar para "Conectado ao agente".

## Como testar

Com um vídeo aberto em qualquer serviço:

```powershell
npm run enviar -- saude
npm run enviar -- listar_abas
npm run enviar -- seek 30
npm run enviar -- seek -30
npm run enviar -- seek 0 absoluto
npm run enviar -- play_pause
npm run enviar -- volume nivel=50
npm run enviar -- mudo
npm run enviar -- pular_abertura
npm run enviar -- proximo_episodio
npm run enviar -- tela_cheia
```

Ou pelos botões da página de opções da extensão. Testes automatizados do agente: `npm test`.

## Validação feita

- 21 testes automatizados do agente (catálogo, autenticação HTTP/WebSocket, roteamento, MCP, executor do Claude com binário falso).
- YouTube validado de ponta a ponta num Brave com perfil temporário: listar abas, play, pause, avançar, voltar, ir para 0:00, volume absoluto/relativo, mudo liga/desliga, pular (sem botão → mensagem de erro correta).
- Não validados ainda: Netflix, Prime Video, HBO Max, Disney+ (exigem login), tela cheia e foco de aba (mudam o foco da janela).

## Limitações conhecidas

- Tela cheia usa `chrome.debugger` (tecla `f` confiável): o Brave mostra por um instante a faixa "está depurando este navegador". A aba é trazida para frente antes.
- Seletores de botões dos serviços mudam com o tempo: ajuste em `adapters/seletores.js`. Há fallback por texto do botão ("Pular", "Próximo episódio") restrito à área do vídeo.
- Abas abertas antes da instalação recebem os scripts automaticamente; se uma aba não responder, recarregue-a.
