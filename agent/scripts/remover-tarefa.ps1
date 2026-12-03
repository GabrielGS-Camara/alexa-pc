# Para e remove a tarefa do agente no Agendador de Tarefas.
param(
    [string]$NomeTarefa = 'AlexaPC-Agente'
)

$ErrorActionPreference = 'Stop'
$tarefa = Get-ScheduledTask -TaskName $NomeTarefa -ErrorAction SilentlyContinue
if (-not $tarefa) {
    Write-Host "Tarefa '$NomeTarefa' não existe."
    return
}
Stop-ScheduledTask -TaskName $NomeTarefa -ErrorAction SilentlyContinue
Unregister-ScheduledTask -TaskName $NomeTarefa -Confirm:$false
Write-Host "Tarefa '$NomeTarefa' removida."
