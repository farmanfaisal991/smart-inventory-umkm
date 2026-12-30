# Menjalankan demo Smart Inventory dari laptop: backend Laravel, frontend hasil build,
# dan Cloudflare Quick Tunnel untuk link publik. Semua proses berjalan di latar belakang,
# jadi jendela ini boleh ditutup setelah link muncul. Hentikan dengan stop-demo.bat.

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'demo-common.ps1')

function Stop-WithError([string] $Message) {
    Write-Host ''
    Write-Host "GAGAL: $Message" -ForegroundColor Red
    Write-Host 'Jalankan stop-demo.bat untuk mengembalikan pengaturan, perbaiki masalahnya, lalu coba lagi.'
    Read-Host 'Tekan Enter untuk menutup'
    exit 1
}

function Wait-Until([scriptblock] $Condition, [int] $Seconds) {
    $deadline = (Get-Date).AddSeconds($Seconds)
    while ((Get-Date) -lt $deadline) {
        if (& $Condition) {
            return $true
        }
        Start-Sleep -Milliseconds 700
    }
    return $false
}

function Get-Health([string] $Url) {
    try {
        return Invoke-RestMethod -Uri $Url -TimeoutSec 10 -Headers @{ Accept = 'application/json' }
    } catch {
        return $null
    }
}

function Get-TunnelHostname([int] $MetricsPort) {
    try {
        return (Invoke-RestMethod -Uri "http://127.0.0.1:$MetricsPort/quicktunnel" -TimeoutSec 3).hostname
    } catch {
        return $null
    }
}

function Get-TunnelConnections([int] $MetricsPort) {
    try {
        $metrics = (Invoke-WebRequest -Uri "http://127.0.0.1:$MetricsPort/metrics" -UseBasicParsing -TimeoutSec 3).Content
        $match = [regex]::Match($metrics, '(?m)^cloudflared_tunnel_ha_connections\s+(\d+)')
        if ($match.Success) {
            return [int]$match.Groups[1].Value
        }
    } catch {
        return 0
    }
    return 0
}

function Show-Result([string] $PublicUrl) {
    Set-Content -Path $LinkFile -Value $PublicUrl -Encoding ASCII
    try {
        Set-Clipboard -Value $PublicUrl
    } catch {
        Write-Host 'Link tidak bisa disalin ke clipboard; salin dari link-demo.txt.'
    }
    Write-Host ''
    Write-Host 'DEMO BERJALAN' -ForegroundColor Green
    Write-Host 'Link untuk HP (pakai data seluler; jaringan kantor bisa memblokir link ini):'
    Write-Host "  $PublicUrl" -ForegroundColor Yellow
    Write-Host "Tampilan di komputer ini: http://127.0.0.1:$PreviewPort"
    Write-Host 'Link sudah disalin ke clipboard dan disimpan di deploy\local-demo\link-demo.txt.'
    Write-Host 'Login demo: owner@berkah.test / password'
    Write-Host 'Untuk berhenti: klik dua kali stop-demo.bat'
    Start-Process "http://127.0.0.1:$PreviewPort"
    Write-Host ''
    Read-Host 'Tekan Enter untuk menutup jendela ini (demo tetap berjalan)'
    exit 0
}

Write-Host 'Smart Inventory - Mulai Demo' -ForegroundColor Green

$phpCommand = Get-Command php -ErrorAction SilentlyContinue
$npmCommand = Get-Command npm.cmd -ErrorAction SilentlyContinue
if (-not $phpCommand) {
    Stop-WithError 'PHP tidak ditemukan di PATH.'
}
if (-not $npmCommand) {
    Stop-WithError 'Node.js/npm tidak ditemukan di PATH.'
}
if (-not (Test-Path $EnvFile)) {
    Stop-WithError 'File backend\.env tidak ditemukan.'
}

$cloudflaredPath = @(
    (Join-Path $ScriptDir 'cloudflared.exe'),
    (Join-Path $env:USERPROFILE 'Downloads\cloudflared-windows-amd64.exe'),
    (Join-Path $env:USERPROFILE 'Downloads\cloudflared.exe')
) | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $cloudflaredPath) {
    $cloudflaredCommand = Get-Command cloudflared -ErrorAction SilentlyContinue
    if ($cloudflaredCommand) {
        $cloudflaredPath = $cloudflaredCommand.Source
    }
}
if (-not $cloudflaredPath) {
    Stop-WithError ('cloudflared tidak ditemukan. Unduh dari ' +
        'https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe ' +
        'lalu simpan di folder Downloads, atau di folder deploy\local-demo dengan nama cloudflared.exe.')
}

New-Item -ItemType Directory -Force -Path $LogDir | Out-Null

$previous = Read-State
if ($previous -and $previous.publicUrl -and (Get-RecordedProcess $previous.cloudflared)) {
    Write-Host 'Demo sudah berjalan.'
    Show-Result $previous.publicUrl
}

Write-Step 'Mengatur backend\.env untuk demo (APP_DEBUG=false, alamat gambar relatif)'
$envText = Read-EnvFile
if ($previous -and $previous.original) {
    # Demo sebelumnya belum dihentikan dengan stop-demo.bat: pakai nilai asli yang tersimpan.
    $original = $previous.original
} else {
    $original = [ordered]@{
        APP_URL = Get-EnvValue $envText 'APP_URL'
        APP_DEBUG = Get-EnvValue $envText 'APP_DEBUG'
    }
}
$state = [ordered]@{
    original = $original
    backend = $null
    preview = $null
    cloudflared = $null
    publicUrl = $null
    startedAt = (Get-Date).ToString('s')
}
Save-State $state

# APP_URL kosong membuat URL gambar menjadi /storage/..., sehingga bisa dibuka lewat
# alamat apa pun (127.0.0.1 maupun link tunnel) karena /storage diteruskan ke backend.
$demoText = Set-EnvValue (Set-EnvValue $envText 'APP_URL' '') 'APP_DEBUG' 'false'
if ($demoText -cne $envText) {
    Write-EnvFile $demoText
}

Write-Step "Menjalankan backend Laravel (port $BackendPort)"
if (Test-Port $BackendPort) {
    Write-Host 'Backend sudah berjalan, dipakai ulang (php artisan serve memuat ulang .env otomatis).'
    Start-Sleep -Seconds 4
} else {
    $backendProcess = Start-Process -FilePath $phpCommand.Source `
        -ArgumentList 'artisan', 'serve', '--host=127.0.0.1', "--port=$BackendPort" `
        -WorkingDirectory $BackendDir -WindowStyle Hidden -PassThru `
        -RedirectStandardOutput (Join-Path $LogDir 'backend.log') `
        -RedirectStandardError (Join-Path $LogDir 'backend-error.log')
    $state.backend = Get-ProcessRecord $backendProcess
    Save-State $state
    if (-not (Wait-Until { Test-Port $BackendPort } 30)) {
        Stop-WithError 'Backend tidak menyala. Lihat deploy\local-demo\logs\backend-error.log'
    }
}

$health = $null
Wait-Until {
    $script:health = Get-Health "http://127.0.0.1:$BackendPort/api/v1/health"
    [bool]$script:health
} 20 | Out-Null
if (-not $health) {
    Stop-WithError 'Backend tidak menjawab di /api/v1/health.'
}
if ($health.database -ne 'ok') {
    Stop-WithError 'Database tidak tersambung. Pastikan layanan MySQL berjalan.'
}

Write-Step 'Membangun frontend (npm run build)'
# Frontend dan API dilayani dari alamat yang sama, jadi frontend memanggil /api/v1.
$env:VITE_API_URL = '/api/v1'
$buildProcess = Start-Process -FilePath $npmCommand.Source -ArgumentList 'run', 'build' `
    -WorkingDirectory $FrontendDir -WindowStyle Hidden -PassThru -Wait `
    -RedirectStandardOutput (Join-Path $LogDir 'build.log') `
    -RedirectStandardError (Join-Path $LogDir 'build-error.log')
if ($buildProcess.ExitCode -ne 0) {
    Stop-WithError 'Build frontend gagal. Lihat deploy\local-demo\logs\build-error.log'
}

Write-Step "Menjalankan frontend (port $PreviewPort)"
if (Test-Port $PreviewPort) {
    Write-Host 'Frontend sudah berjalan, dipakai ulang.'
} else {
    $previewProcess = Start-Process -FilePath $npmCommand.Source -ArgumentList 'run', 'preview' `
        -WorkingDirectory $FrontendDir -WindowStyle Hidden -PassThru `
        -RedirectStandardOutput (Join-Path $LogDir 'preview.log') `
        -RedirectStandardError (Join-Path $LogDir 'preview-error.log')
    $state.preview = Get-ProcessRecord $previewProcess
    Save-State $state
    if (-not (Wait-Until { Test-Port $PreviewPort } 30)) {
        Stop-WithError 'Frontend tidak menyala. Lihat deploy\local-demo\logs\preview-error.log'
    }
}

$viaPreview = $null
Wait-Until {
    $script:viaPreview = Get-Health "http://127.0.0.1:$PreviewPort/api/v1/health"
    [bool]$script:viaPreview
} 15 | Out-Null
if (-not $viaPreview) {
    Stop-WithError 'Frontend tidak meneruskan /api ke backend. Tutup jendela "npm run preview" yang lama, lalu jalankan launcher lagi.'
}

Write-Step 'Membuka tunnel Cloudflare'
Get-Process | Where-Object { $_.ProcessName -like 'cloudflared*' } | ForEach-Object {
    Stop-ProcessTree $_.Id 'Tunnel lama'
}
$metricsPort = 20241..20260 | Where-Object { -not (Test-Port $_) } | Select-Object -First 1
$tunnelProcess = Start-Process -FilePath $cloudflaredPath `
    -ArgumentList 'tunnel', '--no-autoupdate', '--metrics', "127.0.0.1:$metricsPort", '--url', "http://127.0.0.1:$PreviewPort" `
    -WindowStyle Hidden -PassThru `
    -RedirectStandardOutput (Join-Path $LogDir 'tunnel.log') `
    -RedirectStandardError (Join-Path $LogDir 'tunnel-error.log')
$state.cloudflared = Get-ProcessRecord $tunnelProcess
Save-State $state

$hostname = $null
Wait-Until {
    $script:hostname = Get-TunnelHostname $metricsPort
    [bool]$script:hostname -or $tunnelProcess.HasExited
} 60 | Out-Null
if (-not $hostname) {
    Stop-WithError 'Tunnel gagal dibuat. Lihat deploy\local-demo\logs\tunnel-error.log'
}
if (-not (Wait-Until { (Get-TunnelConnections $metricsPort) -ge 1 } 45)) {
    Stop-WithError 'Tunnel belum tersambung ke Cloudflare. Coba sambungkan komputer ke hotspot HP, lalu jalankan launcher lagi.'
}

$state.publicUrl = "https://$hostname"
Save-State $state
Show-Result $state.publicUrl
