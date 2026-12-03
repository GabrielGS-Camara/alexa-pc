# Fase 4: iniciar com o Windows

## O que foi feito

| Arquivo | Papel |
|---|---|
| `agent/scripts/instalar-tarefa.ps1` | Registra a tarefa `AlexaPC-Agente` no Agendador: no logon do usuário, sem janela (`conhost --headless`), reinicia a cada 1 min se cair, sem limite de tempo, funciona na bateria |
| `agent/scripts/remover-tarefa.ps1` | Para e remove a tarefa |

## Como instalar

```powershell
cd agent
npm run instalar-tarefa
```

A tarefa roda como o próprio usuário (necessário para o login do Claude Code). Para conferir: Agendador de Tarefas → Biblioteca → `AlexaPC-Agente`, ou `npm run enviar -- saude`.

## Remover

```powershell
npm run remover-tarefa
```

## Parar e reiniciar

`Stop-ScheduledTask AlexaPC-Agente` encerra só o `conhost`. O agente percebe em até 3 s que o processo pai sumiu e se encerra sozinho, liberando a porta. Se o novo agente subir antes disso, ele espera a porta liberar (até ~20 s). Depois de um `Start-ScheduledTask`, a extensão leva até ~30 s para reconectar.

## Logs

`agent/logs/agente.log` (agente) e `agent/logs/mcp.log` (servidor MCP do modo livre).

## Checklist final

- [ ] Brave abre com a extensão conectada (opções → "Conectado ao agente").
- [ ] Após reiniciar o PC, `npm run enviar -- saude` responde sem abrir terminal antes.
- [ ] "Alexa, usar meu Claude para pausar" funciona com o PC recém-ligado.
