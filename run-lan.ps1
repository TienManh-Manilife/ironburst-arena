$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
$env:HOST_BIND = "0.0.0.0"
if (-not $env:HOST_PORT) { $env:HOST_PORT = "8080" }
docker compose up -d --build
if ($LASTEXITCODE -ne 0) { throw "Docker Compose failed." }
Write-Host "`nLocal: http://localhost:$($env:HOST_PORT)" -ForegroundColor Green
Get-NetIPAddress -AddressFamily IPv4 |
    Where-Object { $_.IPAddress -notlike "127.*" -and $_.IPAddress -notlike "169.254.*" -and $_.InterfaceAlias -notmatch "Loopback|vEthernet|Docker" } |
    ForEach-Object { Write-Host ("LAN: http://{0}:{1} ({2})" -f $_.IPAddress,$env:HOST_PORT,$_.InterfaceAlias) -ForegroundColor Cyan }
Write-Host "Use a trusted LAN only. If Windows asks, allow Docker on Private networks only."
