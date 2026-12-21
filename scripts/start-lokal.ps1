<#
.SYNOPSIS
Menyiapkan stack SITELUR di localhost sampai siap dipakai untuk pengujian.

.DESCRIPTION
Langkah yang dijalankan:
  1. Cek apakah Docker Desktop sudah merespons (`docker info`).
  2. Jika belum, jalankan Docker Desktop.exe dan tunggu hingga siap.
  3. Pastikan file override compose ada (memetakan API ke porta 8090).
  4. Jalankan `docker compose up -d` untuk layanan sitelur-db/seed/api/web.
  5. Tunggu /health mengembalikan status ok dan web merespons di :8081.
  6. Buka aplikasi web di http://localhost:8081/.
     Swagger UI tetap tersedia di http://localhost:8090/docs.

Porta 8080 sengaja tidak dipakai karena dipakai proyek lain
(dina-catering-*). Jangan menghentikan container tersebut.

.PARAMETER Rebuild
Build ulang image api dan web sebelum menjalankan container.

.PARAMETER NoBrowser
Jangan membuka browser otomatis di akhir (berguna untuk pengujian skrip).

.PARAMETER ForceRestartDocker
Matikan Docker Desktop lebih dulu lalu jalankan ulang. Pakai HANYA jika GUI
Docker macet/backend lama masih berjalan ("backend server is already running").
Perhatikan: ini menghentikan semua container Docker untuk sementara, termasuk
proyek lain; container dengan restart unless-stopped akan hidup kembali.

.EXAMPLE
.\scripts\start-lokal.ps1

.EXAMPLE
.\scripts\start-lokal.ps1 -Rebuild -NoBrowser
#>

[CmdletBinding()]
param(
    [switch]$Rebuild,
    [switch]$NoBrowser,
    [switch]$ForceRestartDocker
)

$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new()

$ROOT = Split-Path -Parent $PSScriptRoot
$OVERRIDE = Join-Path $env:LOCALAPPDATA 'Temp\sitelur-override.yml'
$DESKTOP = 'C:\Program Files\Docker\Docker\Docker Desktop.exe'
$CLI = 'C:\Program Files\Docker\Docker\DockerCli.exe'

function Info([string]$pesan) { Write-Host "[INFO]  $pesan" -ForegroundColor Cyan }
function Ok([string]$pesan) { Write-Host "[OK]    $pesan" -ForegroundColor Green }
function Warn([string]$pesan) { Write-Host "[PERINGATAN] $pesan" -ForegroundColor Yellow }
function Gagal([string]$pesan) { Write-Host "[GAGAL] $pesan" -ForegroundColor Red; exit 1 }

function Docker-Siap {
    docker info --format '{{.ServerVersion}}' 2>$null | Out-Null
    return ($LASTEXITCODE -eq 0)
}

function Tunggu-Docker {
    param([int]$BatasDetik = 240)
    Info "Menunggu Docker siap (maksimal $BatasDetik detik)..."
    for ($i = 0; $i -lt $BatasDetik; $i += 5) {
        if (Docker-Siap) { return $true }
        Start-Sleep -Seconds 5
    }
    return $false
}

# --- 1. Docker Desktop ---
if (-not (Test-Path $DESKTOP)) {
    Gagal "Docker Desktop tidak ditemukan di: $DESKTOP"
}

if ($ForceRestartDocker) {
    Warn "Memulai ulang Docker Desktop - semua container berhenti sebentar."
    if (Test-Path $CLI) { & $CLI -Shutdown }
    Start-Sleep -Seconds 10
}

if (Docker-Siap) {
    Ok "Docker Desktop sudah berjalan."
} else {
    Info "Docker belum merespons. Menjalankan Docker Desktop..."
    Start-Process -FilePath $DESKTOP
    if (-not (Tunggu-Docker)) {
        Warn "Docker tetap tidak merespons."
        Warn "Coba jalankan: & '$CLI' -Shutdown"
        Warn "lalu ulangi skrip ini dengan parameter -ForceRestartDocker."
        Gagal "Docker Desktop gagal dimulai."
    }
    Ok "Docker Desktop siap."
}

# --- 2. Override compose ---
if (-not (Test-Path $OVERRIDE)) {
    Info "Membuat override compose di $OVERRIDE"
    $isi = @'
services:
  api:
    ports: !override
      - "8090:8080"
'@
    Set-Content -Path $OVERRIDE -Value $isi -Encoding utf8
} else {
    Ok "Override compose sudah ada: $OVERRIDE"
}

# --- 3. Jalankan stack ---
Push-Location $ROOT
try {
    $argCompose = @('-f', 'docker-compose.yml', '-f', $OVERRIDE, 'up', '-d')
    if ($Rebuild) {
        Info "Build ulang image api dan web..."
        docker compose -f docker-compose.yml -f $OVERRIDE build api web
        if ($LASTEXITCODE -ne 0) { Gagal "Gagal membangun image." }
    }

    Info "Menjalankan layanan SITELUR..."
    & docker compose @argCompose
    if ($LASTEXITCODE -ne 0) { Gagal "Gagal menjalankan docker compose up." }
    Ok "Container sitelur-db, sitelur-seed, sitelur-api, dan sitelur-web sudah dimulai."
}
finally {
    Pop-Location
}

# --- 4. Tunggu API sehat ---
Info "Menunggu API di http://localhost:8090/health ..."
$sehat = $false
for ($i = 0; $i -lt 60; $i++) {
    try {
        $r = Invoke-RestMethod -Uri 'http://localhost:8090/health' -TimeoutSec 5
        if ($r.data.status -eq 'ok') {
            $sehat = $true
            Ok "API sehat (versi $($r.data.versi))."
            break
        }
    } catch {
        # belum siap
    }
    Start-Sleep -Seconds 2
}
if (-not $sehat) {
    Gagal "API belum sehat. Cek: docker compose -f docker-compose.yml -f '$OVERRIDE' logs api"
}

Info "Menunggu web di http://localhost:8081/ ..."
$webSiap = $false
for ($i = 0; $i -lt 30; $i++) {
    try {
        $resp = Invoke-WebRequest -Uri 'http://localhost:8081/' -UseBasicParsing -TimeoutSec 5
        if ($resp.StatusCode -eq 200) {
            $webSiap = $true
            Ok "Web merespons (HTTP 200)."
            break
        }
    } catch {
        # belum siap
    }
    Start-Sleep -Seconds 2
}
if (-not $webSiap) {
    Gagal "Web belum merespons. Cek: docker compose -f docker-compose.yml -f '$OVERRIDE' logs web"
}

# --- 5. Ringkasan & buka browser ---
Write-Host ''
Write-Host 'SITELUR siap di localhost:' -ForegroundColor White
Write-Host '  Web        : http://localhost:8081/' -ForegroundColor White
Write-Host '  API        : http://localhost:8090/api/v1' -ForegroundColor White
Write-Host '  Swagger UI : http://localhost:8090/docs' -ForegroundColor White
Write-Host '  Health     : http://localhost:8090/health' -ForegroundColor White
Write-Host '  Login demo : pengurus / pengurus123' -ForegroundColor White
Write-Host ''

if (-not $NoBrowser) {
    Info "Membuka aplikasi web di browser..."
    Start-Process 'http://localhost:8081/'
}
Ok "Selesai."
