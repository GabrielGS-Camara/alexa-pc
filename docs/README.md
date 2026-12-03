# Alexa PC: visão geral

Controle por voz dos vídeos tocando no Brave: **"Alexa, usar meu Claude para {comando}"**.

```
Fala → Skill Alexa (skill/) → Firebase RTDB /comandos/{id}
     → Agente local (agent/) → WebSocket 127.0.0.1 → Extensão (extension/) → adaptador do site → <video>
                             ↘ modo livre: claude -p + MCP "player" (só ferramentas do player)
     → Agente grava /resultados/{id}; a skill fala o resultado (comandos fixos)
```

| Pasta | Conteúdo |
|---|---|
| `agent/` | Node 22+: ponte HTTP/WebSocket, ouvinte Firebase, executor do Claude, servidor MCP, scripts |
| `extension/` | Extensão MV3 do Brave: service worker, ponte de conteúdo, adaptadores por serviço, página de opções |
| `skill/` | Modelo de interação pt-BR (`skill-package/`) e código Alexa-hosted (`lambda/`) |
| `firebase/` | Regras do Realtime Database (tudo bloqueado; só Admin SDK) |
| `docs/` | Esta documentação, uma por fase |

## Ordem de configuração

Comece por **[PASSO-A-PASSO.md](PASSO-A-PASSO.md)** (tudo o que precisa ser feito manualmente). Detalhes técnicos por fase:

1. [Fase 1: extensão + agente local](fase-1-extensao-agente.md)
2. [Fase 2: Firebase + skill](fase-2-firebase-skill.md)
3. [Fase 3: modo livre (Claude)](fase-3-modo-livre.md)
4. [Fase 4: iniciar com o Windows](fase-4-inicializacao.md)

## Frases

| Fala (após "Alexa, usar meu Claude para") | Ação |
|---|---|
| avançar / voltar [duração] ("dois minutos", "trinta segundos"; padrão 10 s) | `seek` relativo |
| pausar / continuar | `play_pause` |
| aumentar / diminuir o volume [em N] (padrão 10%) · volume em N | `volume` |
| mudo · tirar o mudo | `mudo` ligar / desligar |
| próximo episódio | `proximo_episodio` |
| pular abertura / resumo / anúncio | `pular_abertura` |
| tela cheia · sair da tela cheia | `tela_cheia` |
| qualquer outra frase ("volta pro começo do episódio") | modo livre (Claude) |

Também funciona: "Alexa, peça ao meu Claude para …" e "Alexa, abrir meu Claude" (sessão aberta: vários comandos seguidos; "parar" encerra).

## Segurança

- Ponte do agente só em `127.0.0.1`, com token (HTTP via `Authorization: Bearer`, WebSocket via `?token=` + origem `chrome-extension://`). Requisições HTTP com cabeçalho `Origin` (vindas de páginas web) são recusadas.
- Ações validadas contra um catálogo fechado (zod, sem campos extras). O MCP não pode disparar o modo livre (sem recursão).
- Claude roda com `--strict-mcp-config`, `--allowedTools mcp__player`, ferramentas nativas bloqueadas, numa pasta vazia; o texto falado vai por stdin (nunca por linha de comando/shell).
- RTDB com `.read/.write: false`; comandos com mais de 30 s são descartados (relógio do servidor).
- Skill valida o próprio skill ID (sem `SKILL_ID` configurado ela só responde que não está configurada).
- Segredos fora do git: `agent/.env`, `agent/credenciais/`, `skill/lambda/serviceAccount.json`.
