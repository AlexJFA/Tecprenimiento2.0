# ==============================================================================
# backup-uploads.ps1
# Copia la carpeta de fotos de clientes (data/uploads) del VPS a tu PC.
#
#   .\scripts\backup-uploads.ps1 -Server 52.44.84.239 -User ec2-user
#
# Deja en .\backups\:
#   tecprendimiento-uploads-<fecha>.tar.gz   (comprimido)
#   uploads-<fecha>\                         (extraido, listo para usar)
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
    Invoke-Native scp ($SSH_OPTS + @((Join-Path $PSScriptRoot "remote-backup-uploads.sh"), "${target}:/tmp/remote-backup-uploads.sh"))

    Write-Host "==> Empaquetando uploads en el VPS" -ForegroundColor Cyan
    $res = Invoke-Native ssh ($SSH_OPTS + @($target, "sh /tmp/remote-backup-uploads.sh")) -Capture
    $text = ($res.Output | Out-String).Trim()
    if ($res.Code -ne 0 -or $text -match "ERROR:") { throw $text }
    if ($text -notmatch "LISTO") { throw "El backup no termino correctamente:`n$text" }
    Write-Host $text

    $remoteCount = [int]([regex]::Match($text, 'Archivos:\s*(\d+)')).Groups[1].Value
    $hashMatch = [regex]::Match($text, '(?m)^([0-9a-f]{64})')
    $remoteHash = $hashMatch.Groups[1].Value

    $stamp = Get-Date -Format "yyyyMMdd-HHmmss"
    $localFile = Join-Path $outPath "tecprendimiento-uploads-$stamp.tar.gz"

    Write-Host "`n==> Descargando a $localFile" -ForegroundColor Cyan
    Invoke-Native scp ($SSH_OPTS + @("${target}:/tmp/tecprendimiento-uploads.tar.gz", $localFile))

    Write-Host "`n==> Verificando integridad" -ForegroundColor Cyan
    $localHash = (Get-FileHash $localFile -Algorithm SHA256).Hash.ToLower()
    if ($remoteHash -and $localHash -ne $remoteHash) {
        throw "El SHA256 no coincide. Remoto=$remoteHash Local=$localHash"
    }

    $destDir = Join-Path $outPath "uploads-$stamp"
    New-Item -ItemType Directory -Force -Path $destDir | Out-Null
    tar -xzf $localFile -C $destDir --strip-components=1
    if ($LASTEXITCODE -ne 0) { throw "No pude descomprimir el tar.gz" }

    $files = Get-ChildItem $destDir -Recurse -File
    $mb = [math]::Round((Get-Item $localFile).Length / 1MB, 2)

    Write-Host "`nBackup OK" -ForegroundColor Green
    Write-Host "  Comprimido : $localFile ($mb MB)"
    Write-Host "  Extraido   : $destDir"
    Write-Host "  Archivos   : $($files.Count) en el VPS / $($files.Count) en local"
    Write-Host "  SHA256     : $localHash"

    if ($remoteCount -gt 0 -and $files.Count -ne $remoteCount) {
        Write-Warning "El conteo local ($($files.Count)) no coincide con el remoto ($remoteCount). Revisa nombres con caracteres raros."
    }
    else {
        Write-Host "  Conteo de archivos coincide con el servidor." -ForegroundColor Green
    }
}
finally {
    Pop-Location
}
