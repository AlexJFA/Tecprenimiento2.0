# ==============================================================================
# build-and-ship.ps1
# Construye las imagenes de la version nueva en tu PC y, opcionalmente, las
# envia al VPS. Asi el servidor nunca ejecuta el build de Angular (que es lo
# que se queda sin RAM en un Lightsail pequeno).
#
# Ejemplos:
#   # solo construir en local
#   .\scripts\build-and-ship.ps1
#
#   # construir y enviar al VPS
#   .\scripts\build-and-ship.ps1 -Ship -Server 203.0.113.10 -KeyPath ..\TecprendimientoLS.pem
#
#   # imagenes para probar en local apuntando a la API local
#   .\scripts\build-and-ship.ps1 -Tag dev -ApiUrl http://localhost:3000/
# ==============================================================================
[CmdletBinding()]
param(
    # IP o host del VPS (solo necesario con -Ship)
    [string]$Server = "",

    [string]$User = "ec2-user",

    # Ruta al .pem de Lightsail
    [string]$KeyPath = "..\TecprendimientoLS.pem",

    # Etiqueta de las imagenes
    [string]$Tag = "v2",

    # URL del API que se compila dentro del dashboard
    [string]$ApiUrl = "https://api.tecprendimiento.com/",

    # Arquitectura del VPS. Lightsail x86 = linux/amd64.
    # Comprueba con: ssh -i $KeyPath $User@$Server "uname -m"
    #   x86_64 -> linux/amd64      aarch64 -> linux/arm64
    [string]$Platform = "linux/amd64",

    # Construye y ademas envia las imagenes por scp
    [switch]$Ship
)

$ErrorActionPreference = "Stop"

$repo = Split-Path -Parent $PSScriptRoot
Push-Location $repo

function Invoke-Checked {
    param([string]$Exe, [string[]]$Arguments)
    Write-Host "> $Exe $($Arguments -join ' ')" -ForegroundColor DarkGray
    # docker/scp escriben progreso y avisos por stderr: con ErrorActionPreference
    # en Stop eso aborta el script aunque el comando termine bien.
    $prev = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    try {
        & $Exe @Arguments
        $code = $LASTEXITCODE
    }
    finally {
        $ErrorActionPreference = $prev
    }
    if ($code -ne 0) { throw "Fallo al ejecutar: $Exe" }
}

try {
    $images = @(
        "tecprendimiento/landing:$Tag",
        "tecprendimiento/dashboard:$Tag",
        "tecprendimiento/api:$Tag"
    )

    Write-Host "`n==> landing" -ForegroundColor Cyan
    Invoke-Checked docker @("build", "--platform", $Platform, "-t", $images[0], "./tecprendimiento")

    Write-Host "`n==> dashboard (API_URL=$ApiUrl)" -ForegroundColor Cyan
    Invoke-Checked docker @("build", "--platform", $Platform,
        "--build-arg", "API_URL=$ApiUrl", "-t", $images[1], "./dashboard")

    Write-Host "`n==> api" -ForegroundColor Cyan
    Invoke-Checked docker @("build", "--platform", $Platform, "-t", $images[2], "./tecprendimientoAPI")

    Write-Host "`nImagenes construidas:" -ForegroundColor Green
    $images | ForEach-Object { "  - $_" }

    if (-not $Ship) {
        Write-Host "`nSiguiente paso (opcional): volver a ejecutar con -Ship -Server <IP> para enviarlas al VPS." -ForegroundColor Yellow
        return
    }

    if ([string]::IsNullOrWhiteSpace($Server)) { throw "Con -Ship hace falta -Server <IP-o-host>" }
    if (-not (Test-Path $KeyPath)) { throw "No encuentro la clave privada en: $KeyPath" }

    $name = "tecprendimiento-$Tag.tar.gz"
    $tar = Join-Path $env:TEMP "tecprendimiento-$Tag.tar"
    $gz = Join-Path $env:TEMP $name
    Remove-Item $tar, $gz -ErrorAction SilentlyContinue

    Write-Host "`n==> Empaquetando imagenes" -ForegroundColor Cyan
    Invoke-Checked docker (@("save", "-o", $tar) + $images)
    Invoke-Checked tar @("-czf", $gz, "-C", (Split-Path $tar), (Split-Path $tar -Leaf))

    $size = [math]::Round((Get-Item $gz).Length / 1MB, 1)
    Write-Host "Paquete: $gz ($size MB)"

    $target = "$User@$Server"
    Write-Host "`n==> Copiando a $target" -ForegroundColor Cyan
    Invoke-Checked scp @("-i", $KeyPath, "-o", "StrictHostKeyChecking=accept-new", $gz, "${target}:/tmp/")

    Write-Host "`n==> Cargando imagenes en el VPS" -ForegroundColor Cyan
    # El .tar.gz es un tar que envuelve al tar de docker save: se extrae el
    # miembro interno a stdout (-O) y eso se le pasa a docker load.
    Invoke-Checked ssh @("-i", $KeyPath, "-o", "StrictHostKeyChecking=accept-new", $target,
        "tar -xzf /tmp/$name -O | docker load")

    Write-Host "`nListo. Imagenes disponibles en $target" -ForegroundColor Green
    Write-Host "Verifica con: ssh -i $KeyPath $target 'docker images tecprendimiento'" -ForegroundColor Yellow
}
finally {
    Pop-Location
}
