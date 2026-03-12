param(
  [switch]$WithAI
)

$ErrorActionPreference = "Stop"
$projectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $projectRoot

Write-Host "Using project directory: $projectRoot"

try {
  docker info *> $null
} catch {
  Write-Error "Docker engine is not running. Start Docker Desktop and wait until Engine is running, then retry."
  exit 1
}

if ($WithAI) {
  $env:AI_PROVIDER = "ollama"
  docker compose --profile ai up --build
} else {
  docker compose up --build postgres backend frontend
}
