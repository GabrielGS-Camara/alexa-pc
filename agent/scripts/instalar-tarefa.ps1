# Registra o agente no Agendador de Tarefas para iniciar no logon do usuário, sem janela.
param(
    [string]$NomeTarefa = 'AlexaPC-Agente'
)

$ErrorActionPreference = 'Stop'
$raiz = Split-Path -Parent $PSScriptRoot
$node = (Get-Command node.exe -ErrorAction Stop).Source
$conhost = Join-Path $env:SystemRoot 'System32\conhost.exe'
$entrada = Join-Path $raiz 'src\index.js'

if (-not (Test-Path (Join-Path $raiz '.env'))) {
    throw "Arquivo .env não encontrado em $raiz. Rode 'npm run configurar' antes."
}

$acao = New-ScheduledTaskAction -Execute $conhost -Argument "--headless `"$node`" `"$entrada`"" -WorkingDirectory $raiz
$gatilho = New-ScheduledTaskTrigger -AtLogOn -User "$env:USERDOMAIN\$env:USERNAME"
$config = New-ScheduledTaskSettingsSet `
    -AllowStartIfOnBatteries `
    -DontStopIfGoingOnBatteries `
    -StartWhenAvailable `
    -ExecutionTimeLimit ([TimeSpan]::Zero) `
    -RestartCount 999 `
    -RestartInterval (New-TimeSpan -Minutes 1) `
    -MultipleInstances IgnoreNew
$principal = New-ScheduledTaskPrincipal -UserId "$env:USERDOMAIN\$env:USERNAME" -LogonType Interactive -RunLevel Limited

Register-ScheduledTask -TaskName $NomeTarefa -Action $acao -Trigger $gatilho -Settings $config -Principal $principal `
    -Description 'Agente local do Alexa PC (Firebase -> extensão do Brave / Claude).' -Force | Out-Null

Write-Host "Tarefa '$NomeTarefa' registrada. Iniciando agora..."
Start-ScheduledTask -TaskName $NomeTarefa
Write-Host "Logs em $(Join-Path $raiz 'logs\agente.log')"
