<#
.SYNOPSIS
    Executa os testes k6 salvando todos os artefatos de saida.

.PARAMETER Model
    Modelo de carga: 'closed' (ramping-vus) ou 'open' (constant-arrival-rate).
    Padrao: closed

.PARAMETER PeakVus
    Numero maximo de VUs (modelo fechado). Padrao: 10

.PARAMETER ArrivalRate
    Iteracoes por segundo (modelo aberto). Padrao: 5

.EXAMPLE
    .\run.ps1
    .\run.ps1 -Model closed -PeakVus 20
    .\run.ps1 -Model open -ArrivalRate 10
#>

param(
    [ValidateSet('closed', 'open')]
    [string]$Model = 'closed',

    [int]$PeakVus = 10,

    [int]$ArrivalRate = 5
)

$timestamp = Get-Date -Format 'yyyyMMdd_HHmmss'
$outputDir = "output\${Model}_${timestamp}"
New-Item -ItemType Directory -Force -Path $outputDir | Out-Null

$script = if ($Model -eq 'open') { 'test/k6/openModel.js' } else { 'test/k6/closedModel.js' }

$outputDirForward = $outputDir.Replace('\', '/')

$env:K6_WEB_DASHBOARD        = 'true'
$env:K6_WEB_DASHBOARD_EXPORT = "${outputDir}\dashboard.html"

Write-Host ""
Write-Host "==========================================" -ForegroundColor Cyan
Write-Host "  Modelo  : $Model"                        -ForegroundColor Cyan
Write-Host "  Script  : $script"                       -ForegroundColor Cyan
Write-Host "  Saida   : $outputDir"                    -ForegroundColor Cyan
Write-Host "==========================================" -ForegroundColor Cyan
Write-Host ""

k6 run `
    --out "json=${outputDir}\metrics.ndjson" `
    -e PEAK_VUS=$PeakVus `
    -e ARRIVAL_RATE=$ArrivalRate `
    -e OUTPUT_DIR=$outputDirForward `
    $script | Tee-Object -FilePath "${outputDir}\run.log"

$env:K6_WEB_DASHBOARD        = ''
$env:K6_WEB_DASHBOARD_EXPORT = ''

Write-Host ""
Write-Host "Artefatos gerados em: $outputDir" -ForegroundColor Green
Write-Host "  dashboard.html   - dashboard HTML interativo"
Write-Host "  metrics.ndjson   - metricas brutas (NDJSON)"
Write-Host "  summary.json     - resumo JSON completo"
Write-Host "  summary.txt      - resumo em texto puro"
Write-Host "  run.log          - log completo da execucao"
Write-Host ""
