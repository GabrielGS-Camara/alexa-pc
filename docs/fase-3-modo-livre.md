# Fase 3: modo livre (Claude Code headless)

## O que foi feito

| Arquivo | Papel |
|---|---|
| `agent/src/mcp/servidor-mcp.js` | Servidor MCP stdio `player`: uma ferramenta por ação do catálogo (`listar_abas`, `seek`, `play_pause`, `volume`, `mudo`, `proximo_episodio`, `pular_abertura`, `tela_cheia`, `focar_aba`), que chama `POST /acao` no agente |
| `agent/src/claude/executor-claude.js` | Localiza o Claude Code, gera `agent/runtime/mcp-config.json` e roda `claude -p` com timeout |

Comando executado (o texto falado vai por **stdin**):

```
claude -p --output-format json --mcp-config agent/runtime/mcp-config.json --strict-mcp-config
       --allowedTools mcp__player --disallowedTools Bash,Edit,Write,Read,...
       --append-system-prompt "<instruções do player>" --max-turns 10 [--model X]
```

Diretório de trabalho: `agent/runtime/claude-cwd` (vazio). Sem shell, arquivos ou navegação: o Claude só enxerga as ferramentas do player. O MCP não pode disparar outro comando livre.

Localização do Claude Code (nessa ordem): `CLAUDE_BIN` no `.env`; `where claude`; `~/.local/bin/claude.exe`; instalação npm global (`cli.js`); o binário embutido no app Claude Desktop (`%LOCALAPPDATA%\Claude-Data\*\claude-code\<versão>\*\claude.exe`, a versão mais recente). Wrappers `.cmd` são trocados pelo `cli.js` correspondente para não passar por `cmd.exe`.

Custo: o processo filho recebe um ambiente sem `ANTHROPIC_*`/`CLAUDE*` (exceto `CLAUDE_CODE_OAUTH_TOKEN`), então sempre usa a autenticação do plano, nunca chave de API, e não herda sessão de outro Claude.

## Configuração

1. Gerar um token do plano com `claude setup-token` (passo a passo em [PASSO-A-PASSO.md](PASSO-A-PASSO.md), parte 2) e colocar em `CLAUDE_CODE_OAUTH_TOKEN` no `agent/.env`.
2. `CLAUDE_BIN` só é necessário se a detecção automática falhar.
3. `CLAUDE_MODELO` vazio = modelo padrão da conta. Opcionais: `CLAUDE_TIMEOUT_MS`, `CLAUDE_MAX_TURNS`.

## Como testar

```powershell
cd agent
npm run enviar -- livre "volta pro começo do episódio"
npm run enviar -- livre "abaixa o som e pausa"
npm run enviar -- livre "vai para a metade do vídeo"
```

Pela Alexa: "Alexa, usar meu Claude para voltar pro começo do episódio" → resposta imediata "Ok, executando"; o resultado fica em `/resultados/{id}` e no log.

Testar o servidor MCP isolado: `npm run mcp` (stdio). Testes automatizados cobrem a lista de ferramentas, chamadas, erro → `isError`, argumentos do `claude`, stdin, timeout e binário ausente.

## Estado

O binário embutido do app desktop é detectado. Falta o token do plano: sem ele, o login do CLI avulso está expirado e o modo livre retorna erro de autenticação.
