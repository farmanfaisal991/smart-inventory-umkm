# Lokasi dan fungsi bersama untuk mulai-demo.ps1 dan stop-demo.ps1.

$ScriptDir = $PSScriptRoot
$ProjectDir = Split-Path -Parent (Split-Path -Parent $ScriptDir)
$BackendDir = Join-Path $ProjectDir 'backend'
$FrontendDir = Join-Path $ProjectDir 'frontend'
$EnvFile = Join-Path $BackendDir '.env'
$StateFile = Join-Path $ScriptDir '.demo-state.json'
$LinkFile = Join-Path $ScriptDir 'link-demo.txt'
$LogDir = Join-Path $ScriptDir 'logs'
$BackendPort = 8000
$PreviewPort = 4173
$Utf8NoBom = New-Object System.Text.UTF8Encoding($false)

function Write-Step([string] $Message) {
    Write-Host ''
    Write-Host "==> $Message" -ForegroundColor Cyan
}

function Test-Port([int] $Port) {
    return [bool](Get-NetTCPConnection -State Listen -LocalPort $Port -ErrorAction SilentlyContinue)
}

function Get-EnvValue([string] $Text, [string] $Key) {
    $match = [regex]::Match($Text, "(?m)^$Key=([^\r\n]*)")
    if ($match.Success) {
        return $match.Groups[1].Value
    }
    return $null
}

function Set-EnvValue([string] $Text, [string] $Key, [string] $Value) {
    $pattern = "(?m)^$Key=[^\r\n]*"
    $replacement = "$Key=" + $Value.Replace('$', '$$')
    if ([regex]::IsMatch($Text, $pattern)) {
        return [regex]::Replace($Text, $pattern, $replacement)
    }
    return $Text.TrimEnd() + "`r`n$Key=$Value`r`n"
}

function Read-EnvFile {
    return [System.IO.File]::ReadAllText($EnvFile)
}

function Write-EnvFile([string] $Text) {
    [System.IO.File]::WriteAllText($EnvFile, $Text, $Utf8NoBom)
}

function Get-ProcessRecord($Process) {
    return [ordered]@{
        id = $Process.Id
        started = $Process.StartTime.ToString('o')
    }
}

# Windows bisa memakai ulang PID, jadi proses dianggap sama bila PID dan waktu mulainya cocok.
function Get-RecordedProcess($Record) {
    if (-not $Record -or -not $Record.id) {
        return $null
    }
    $process = Get-Process -Id $Record.id -ErrorAction SilentlyContinue
    if ($process -and $process.StartTime.ToString('o') -eq $Record.started) {
        return $process
    }
    return $null
}

function Stop-ProcessTree([int] $ProcessId, [string] $Label) {
    if (Get-Process -Id $ProcessId -ErrorAction SilentlyContinue) {
        & taskkill.exe /PID $ProcessId /T /F | Out-Null
        Write-Host "$Label dihentikan."
    }
}

function Read-State {
    if (Test-Path $StateFile) {
        return Get-Content -Path $StateFile -Raw | ConvertFrom-Json
    }
    return $null
}

function Save-State($State) {
    $State | ConvertTo-Json -Depth 5 | Set-Content -Path $StateFile -Encoding UTF8
}
