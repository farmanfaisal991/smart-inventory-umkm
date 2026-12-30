# Menghentikan demo yang dijalankan mulai-demo.bat dan mengembalikan backend\.env.
# Backend hanya dihentikan bila dinyalakan oleh launcher (backend yang Anda jalankan sendiri tetap hidup).

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'demo-common.ps1')

Write-Host 'Smart Inventory - Stop Demo' -ForegroundColor Green
$state = Read-State

Write-Step 'Menghentikan tunnel dan frontend demo'
Get-Process | Where-Object { $_.ProcessName -like 'cloudflared*' } | ForEach-Object {
    Stop-ProcessTree $_.Id 'Tunnel Cloudflare'
}
if ($state) {
    $previewProcess = Get-RecordedProcess $state.preview
    if ($previewProcess) {
        Stop-ProcessTree $previewProcess.Id 'Frontend (preview)'
    }
}
Get-NetTCPConnection -State Listen -LocalPort $PreviewPort -ErrorAction SilentlyContinue |
    Select-Object -ExpandProperty OwningProcess -Unique |
    ForEach-Object { Stop-ProcessTree $_ 'Frontend (preview)' }

if ($state) {
    $backendProcess = Get-RecordedProcess $state.backend
    if ($backendProcess) {
        Write-Step 'Menghentikan backend yang dinyalakan launcher'
        Stop-ProcessTree $backendProcess.Id 'Backend'
    }
}

if ($state -and $state.original) {
    Write-Step 'Mengembalikan backend\.env'
    $text = Read-EnvFile
    foreach ($key in 'APP_URL', 'APP_DEBUG') {
        $value = $state.original.$key
        if ($null -ne $value) {
            $text = Set-EnvValue $text $key ([string]$value)
        }
    }
    Write-EnvFile $text
    Write-Host 'APP_URL dan APP_DEBUG kembali seperti sebelum demo.'
} else {
    Write-Host 'Tidak ada catatan demo, backend\.env tidak diubah.'
}

Remove-Item -Path $StateFile, $LinkFile -ErrorAction SilentlyContinue
Write-Host ''
Write-Host 'Demo dihentikan.' -ForegroundColor Green
Read-Host 'Tekan Enter untuk menutup'
