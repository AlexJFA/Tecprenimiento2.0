# ==============================================================================
# backup-db.ps1
# Copia la base de datos de PRODUCCION (VPS) a tu PC, sin detener nada.
#
#   .\scripts\backup-db.ps1 -Server 52.44.84.239 -User ec2-user
#
# Que hace:
#   1. Sube scripts/remote-backup.sh al VPS y lo ejecuta.
#   2. El script busca el contenedor de MySQL, hace mysqldump con las variables
#      de entorno del propio contenedor (no hace falta escribir la clave) y
#      valida que el dump este completo.
#   3. Descarga el .sql.gz, compara SHA256 y lo descomprime en .\backups\.
# ==============================================================================
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [string]$Server,

    [string]$User = "ec2-user",

    [string]$KeyPath = "..\TecprendimientoLS.pem",

    [string]$OutDir = ".\backups"
)

$ErrorActionPreference = "Stop"
$repo = Split-Path -Parent $PSScriptRoot
Push-Location $repo

function Invoke-Native {
    param([string]$Exe, [string[]]$Arguments, [switch]$Capture)
    if ($Capture) {
        # Start-Process evita que los warnings de stderr de ssh/mysqldump se
        # conviertan en errores terminantes de PowerShell.
        $o = New-TemporaryFile
        $e = New-TemporaryFile
        try {
            $p = Start-Process -FilePath $Exe -ArgumentList $Arguments -NoNewWindow -Wait -PassThru `
                 -RedirectStandardOutput $o.FullName -RedirectStandardError $e.FullName
            $stdout = (Get-Content $o.FullName -Raw -ErrorAction SilentlyContinue)
            $stderr = (Get-Content $e.FullName -Raw -ErrorAction SilentlyContinue)
            return [pscustomobject]@{
                Output = (("$stdout`n$stderr").Trim())
                Code   = $p.ExitCode
            }
        }
        finally {
            Remove-Item $o.FullName, $e.FullName -Force -ErrorAction SilentlyContinue
        }
    }
    & $Exe @Arguments
    if ($LASTEXITCODE -ne 0) { throw "Fallo al ejecutar: $Exe" }
}

try {
    if (-not (Test-Path $KeyPath)) { throw "No encuentro la clave privada en: $KeyPath" }
    New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
    $outPath = (Resolve-Path $OutDir).Path

    $SSH_OPTS = @("-i", (Resolve-Path $KeyPath).Path,
                  "-o", "StrictHostKeyChecking=accept-new",
                  "-o", "LogLevel=ERROR",
                  "-o", "ConnectTimeout=20")
    $target = "$User@$Server"

    Write-Host "`n==> Conectando a $target" -ForegroundColor Cyan
    $res = Invoke-Native ssh ($SSH_OPTS + @($target, "echo CONECTADO")) -Capture
    if ($res.Code -ne 0 -or ($res.Output -join "`n") -notmatch "CONECTADO") {
        throw "No pude conectarme por SSH.`n$($res.Output -join "`n")"
    }

    Write-Host "==> Subiendo el script de backup" -ForegroundColor Cyan
    Invoke-Native scp ($SSH_OPTS + @((Join-Path $PSScriptRoot "remote-backup.sh"), "${target}:/tmp/remote-backup.sh"))

    Write-Host "==> Generando backup en el VPS (mysqldump)" -ForegroundColor Cyan
    $res = Invoke-Native ssh ($SSH_OPTS + @($target, "sh /tmp/remote-backup.sh")) -Capture
    $text = ($res.Output | Out-String).Trim()
    if ($res.Code -ne 0 -or $text -match "ERROR:") { throw $text }
    if ($text -notmatch "LISTO") { throw "El backup no termino correctamente:`n$text" }
    Write-Host $text

    $hashMatch = [regex]::Match($text, '(?m)^([0-9a-f]{64})')
    $remoteHash = $hashMatch.Groups[1].Value

    $stamp = Get-Date -Format "yyyyMMdd-HHmmss"
    $localFile = Join-Path $outPath "tecprendimiento-db-$stamp.sql.gz"

    Write-Host "`n==> Descargando a $localFile" -ForegroundColor Cyan
    Invoke-Native scp ($SSH_OPTS + @("${target}:/tmp/tecprendimiento-db.sql.gz", $localFile))

    Write-Host "`n==> Verificando integridad" -ForegroundColor Cyan
    $localHash = (Get-FileHash $localFile -Algorithm SHA256).Hash.ToLower()
    if ($remoteHash -and $localHash -ne $remoteHash) {
        throw "El SHA256 no coincide. Remoto=$remoteHash Local=$localHash"
    }

    # Extrae el .sql al lado del .gz (Windows trae tar.exe) y lo renombra con fecha
    tar -xzf $localFile -C $outPath
    $sqlFile = Join-Path $outPath "tecprendimiento-db-$stamp.sql"
    Move-Item -Force (Join-Path $outPath "tecprendimiento-db.sql") $sqlFile

    $mb = [math]::Round((Get-Item $localFile).Length / 1MB, 2)
    $mbSql = [math]::Round((Get-Item $sqlFile).Length / 1MB, 2)

    Write-Host "`nBackup OK" -ForegroundColor Green
    Write-Host "  Comprimido : $localFile ($mb MB)"
    Write-Host "  SQL         : $sqlFile ($mbSql MB)"
    Write-Host "  SHA256      : $localHash"
    Write-Host "`nOjo: el .sql tiene datos personales. No lo subas a git ni a la nube sin cifrar." -ForegroundColor Yellow
}
finally {
    Pop-Location
}
