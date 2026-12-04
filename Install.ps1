#requires -Version 5.1
[CmdletBinding()]
param(
    [ValidateSet('Plan','Install','Verify','Undo')]
    [string]$Action = 'Plan',
    [switch]$Confirmed,
    [switch]$FilesOnly,
    [string]$EffectsRoot = (Join-Path $env:APPDATA 'Woodfish\effects'),
    [string]$StateRoot = (Join-Path $env:LOCALAPPDATA 'Waiguan')
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$utf8 = New-Object System.Text.UTF8Encoding($false, $true)
$theme = Join-Path $PSScriptRoot 'theme'
$effects = [IO.Path]::GetFullPath($EffectsRoot)
$state = [IO.Path]::GetFullPath($StateRoot)
$history = Join-Path $state 'history'
$nl = [Environment]::NewLine
$begin = '/* BEGIN WAIGUAN THEME */'
$end = '/* END WAIGUAN THEME */'
$woodfishVersion = [version]'8.3.0'
$woodfishUrl = 'https://github.com/woodfishhhh/Woodfish-Theme/releases/download/v8.3.0/woodfish.exe'
$woodfishSha = 'CA7322EF789640DF3E2AECF1B744B95D826C37D7532E4A236DD01E10DB6DB8B0'

function Get-Target([string]$Relative) {
    if ($Relative -notmatch '^[a-z0-9.-]+([\\/][a-z0-9.-]+)*$') { throw "非法主题路径 $Relative" }
    $path = $effects
    foreach ($part in ($Relative -split '[\\/]')) {
        if ($part -in '.', '..') { throw "非法主题路径 $Relative" }
        if (Test-Path -LiteralPath $path) {
            $info = Get-Item -Force -LiteralPath $path
            if (!$info.PSIsContainer -or ($info.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
                throw "主题目标目录须为普通目录 $path"
            }
        }
        $path = Join-Path $path $part
    }
    if (Test-Path -LiteralPath $path) {
        $info = Get-Item -Force -LiteralPath $path
        if ($info.PSIsContainer -or ($info.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
            throw "主题目标文件须为普通文件 $path"
        }
    }
    $path
}

function Get-Digest([byte[]]$Bytes) {
    $hash = [Security.Cryptography.SHA256]::Create()
    try { [BitConverter]::ToString($hash.ComputeHash($Bytes)).Replace('-','') }
    finally { $hash.Dispose() }
}

function Get-FileDigest([string]$Path) {
    if ([IO.File]::Exists($Path)) { (Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash }
}

function Set-FileBytes([string]$Path, [byte[]]$Bytes) {
    $parent = Split-Path -Parent $Path
    [IO.Directory]::CreateDirectory($parent) | Out-Null
    $temp = Join-Path $parent ('.waiguan-' + [guid]::NewGuid().ToString('N') + '.tmp')
    try {
        [IO.File]::WriteAllBytes($temp, $Bytes)
        if ([IO.File]::Exists($Path)) { [IO.File]::Replace($temp, $Path, [NullString]::Value) }
        else { [IO.File]::Move($temp, $Path) }
    } finally {
        if ([IO.File]::Exists($temp)) { [IO.File]::Delete($temp) }
    }
}

function Read-ThemeText([string]$Path) {
    $text = [IO.File]::ReadAllText($Path, $utf8)
    $uri = [Uri]::new($effects.TrimEnd([char[]]'\/') + '\')
    $url = $uri.AbsoluteUri -replace '^file:///', 'app://fs/@fs/'
    if (!$url.StartsWith('app://fs/@fs/')) { throw '请使用 Windows 本机磁盘上的效果目录。' }
    $text.Replace('__WAIGUAN_EFFECT_URL__', $url.TrimEnd('/'))
}

function Get-WoodfishCandidates {
    $localJs = Join-Path $env:LOCALAPPDATA 'Woodfish\woodfish.js'
    $node = Get-Command node -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($node -and (Test-Path -LiteralPath $localJs -PathType Leaf)) {
        [pscustomobject]@{ File = $node.Source; Prefix = @($localJs) }
    }
    $binary = Join-Path $env:LOCALAPPDATA 'Programs\Woodfish\woodfish.exe'
    if (Test-Path -LiteralPath $binary -PathType Leaf) {
        [pscustomobject]@{ File = $binary; Prefix = @() }
    }
}

function Invoke-Woodfish($Tool, [string[]]$CommandArguments) {
    $file = $Tool.File
    $prefix = $Tool.Prefix
    $output = & $file @prefix @CommandArguments
    if ($LASTEXITCODE -ne 0) { throw "Woodfish 返回退出码 $LASTEXITCODE。$($output -join ' ')" }
    $output
}

function Get-Woodfish {
    foreach ($tool in @(Get-WoodfishCandidates)) {
        try {
            $reported = (Invoke-Woodfish $tool @('--version')) -join ' '
            if ($reported -match '\b(\d+\.\d+\.\d+)\b' -and [version]$Matches[1] -ge $woodfishVersion) { return $tool }
        } catch { Write-Verbose $_ }
    }
    $dir = Join-Path $state 'dependency\8.3.0'
    $file = Join-Path $dir 'woodfish.exe'
    if ([IO.File]::Exists($file)) {
        if ((Get-FileDigest $file) -ne $woodfishSha) { throw '本地 Woodfish 安装包校验失败。' }
    } else {
        [IO.Directory]::CreateDirectory($dir) | Out-Null
        $download = Join-Path $dir ('download-' + [guid]::NewGuid().ToString('N') + '.tmp')
        try {
            Invoke-WebRequest -UseBasicParsing -Uri $woodfishUrl -OutFile $download -TimeoutSec 180
            if ((Get-FileDigest $download) -ne $woodfishSha) { throw 'Woodfish 官方安装包校验失败。' }
            [IO.File]::Move($download, $file)
        } finally {
            if ([IO.File]::Exists($download)) { [IO.File]::Delete($download) }
        }
    }
    [pscustomobject]@{ File = $file; Prefix = @() }
}

function Confirm-Operation([string]$Word, [string]$Description) {
    if ($Confirmed) { return $true }
    Write-Host $Description
    (Read-Host "输入 $Word 继续，其余输入取消") -ceq $Word
}

function Get-ThemeChanges {
    $desired = [ordered]@{}
    foreach ($folder in @('compact-activity','shuangsha-portraits','waiguan-plush')) {
        foreach ($source in Get-ChildItem -LiteralPath (Join-Path $theme $folder) -File) {
            $relative = "$folder/$($source.Name)"
            if ($relative -eq 'shuangsha-portraits/effect.js') {
                $desired[$relative] = $utf8.GetBytes((Read-ThemeText $source.FullName))
            } else {
                $desired[$relative] = [IO.File]::ReadAllBytes($source.FullName)
            }
        }
    }

    $cssPath = Get-Target 'user.css'
    $base = if ([IO.File]::Exists($cssPath)) { [IO.File]::ReadAllText($cssPath, $utf8) } else { '' }
    $block = $begin + $nl + (Read-ThemeText (Join-Path $theme 'user.css')).TrimEnd() + $nl + $end
    $rx = [regex]::new([regex]::Escape($begin) + '[\s\S]*?' + [regex]::Escape($end))
    $opens = [regex]::Matches($base, [regex]::Escape($begin)).Count
    $closes = [regex]::Matches($base, [regex]::Escape($end)).Count
    if ($opens -eq 1 -and $closes -eq 1 -and $rx.IsMatch($base)) {
        $combined = $rx.Replace($base, [Text.RegularExpressions.MatchEvaluator]{ param($ignored) $block }, 1)
    } elseif ($opens -eq 0 -and $closes -eq 0) {
        $separator = if ($base -and !$base.EndsWith([string][char]10)) { $nl } else { '' }
        $combined = $base + $separator + $block + $nl
    } else {
        throw 'user.css 中已有不完整的 Waiguan 区块。'
    }
    $desired['user.css'] = $utf8.GetBytes($combined)

    $settings = [IO.File]::ReadAllText((Join-Path $theme 'settings.json'), $utf8) | ConvertFrom-Json
    foreach ($entry in $settings.PSObject.Properties) {
        $relative = "$($entry.Name)/params.json"
        $target = Get-Target $relative
        $merged = [ordered]@{}
        if ([IO.File]::Exists($target)) {
            $existing = [IO.File]::ReadAllText($target, $utf8) | ConvertFrom-Json
            if ($existing -isnot [pscustomobject]) { throw "参数须为 JSON 对象 $target" }
            foreach ($p in $existing.PSObject.Properties) { $merged[$p.Name] = $p.Value }
        }
        foreach ($p in $entry.Value.PSObject.Properties) { $merged[$p.Name] = $p.Value }
        $desired[$relative] = $utf8.GetBytes(($merged | ConvertTo-Json -Depth 32) + $nl)
    }

    foreach ($relative in $desired.Keys) {
        $target = Get-Target $relative
        $digest = Get-Digest $desired[$relative]
        $previous = Get-FileDigest $target
        if ($previous -ne $digest) {
            [pscustomobject]@{ Relative = $relative; Target = $target; Bytes = $desired[$relative]; Hash = $digest; Before = $previous }
        }
    }
}

function Get-LatestRecord {
    if (!(Test-Path -LiteralPath $history -PathType Container)) { return }
    foreach ($dir in (Get-ChildItem -LiteralPath $history -Directory | Sort-Object Name -Descending)) {
        $file = Join-Path $dir.FullName 'receipt.json'
        if (![IO.File]::Exists($file)) { continue }
        $record = [IO.File]::ReadAllText($file, $utf8) | ConvertFrom-Json
        if ($record.Root -eq $effects) { return [pscustomobject]@{ Directory = $dir.FullName; File = $file; Record = $record } }
    }
}

function Restore-Item($Item, [string]$BackupDirectory) {
    $path = Get-Target $Item.Relative
    if ($Item.Backup) {
        if ($Item.Backup -notmatch '^\d+\.bin$') { throw '备份名无效。' }
        Set-FileBytes $path ([IO.File]::ReadAllBytes((Join-Path $BackupDirectory $Item.Backup)))
    } elseif ([IO.File]::Exists($path)) { [IO.File]::Delete($path) }
}

function Install-Theme([object[]]$Changes) {
    if (!$Changes.Count) { Write-Output '主题文件已是当前版本。'; return }
    $stamp = [DateTime]::UtcNow.ToString('yyyyMMdd-HHmmss-fffffff') + '-' + [guid]::NewGuid().ToString('N')
    $backup = Join-Path $history $stamp
    [IO.Directory]::CreateDirectory($backup) | Out-Null
    $written = New-Object System.Collections.Generic.List[object]
    try {
        foreach ($change in $Changes) {
            if ((Get-FileDigest $change.Target) -ne $change.Before) {
                throw "安装时文件发生变化 $($change.Target)"
            }
            $name = if ($change.Before) { "$($written.Count).bin" } else { '' }
            if ($name) { Copy-Item -LiteralPath $change.Target -Destination (Join-Path $backup $name) }
            Set-FileBytes $change.Target $change.Bytes
            $written.Add([pscustomobject]@{ Relative = $change.Relative; Backup = $name; Installed = $change.Hash })
        }
        $record = @{ Root=$effects; Files=@($written.ToArray()) } | ConvertTo-Json -Depth 6
        Set-FileBytes (Join-Path $backup 'receipt.json') ($utf8.GetBytes($record))
    } catch {
        for ($i = $written.Count-1; $i -ge 0; $i--) { Restore-Item $written[$i] $backup }
        throw
    }
    Write-Output "已写入 $($written.Count) 个外观文件。备份位于 $backup"
}

if ($Action -eq 'Plan') {
    Write-Output "效果目录 $effects"
    Write-Output "备份目录 $history"
    Write-Output "检查到的 Woodfish 工具路径数量 $(@(Get-WoodfishCandidates).Count)"
    Write-Output "预计更新文件数 $(@(Get-ThemeChanges).Count)"
    Write-Output '安装会应用主题并调整 Woodfish 效果参数。需要时会从官方来源下载并校验 Woodfish、启用本机调试端口并重启 Codex。'
    return
}

if ($Action -in 'Verify','Undo') {
    $active = Get-LatestRecord
    if (!$active) {
        if ($Action -eq 'Verify') { throw '当前效果目录没有 Waiguan 安装记录。' }
        Write-Output '当前效果目录没有 Waiguan 安装记录。'
        return
    }
    foreach ($item in $active.Record.Files) {
        $target = Get-Target $item.Relative
        if ((Get-FileDigest $target) -ne $item.Installed) { throw "安装后已有编辑或文件缺失 $target" }
        if ($Action -eq 'Undo' -and $item.Backup -and ($item.Backup -notmatch '^\d+\.bin$' -or
            ![IO.File]::Exists((Join-Path $active.Directory $item.Backup)))) {
            throw "缺少可用备份 $($item.Relative)"
        }
    }
    if ($Action -eq 'Verify') {
        Write-Output "已核对 $(@($active.Record.Files).Count) 个已安装文件。"
        return
    }
    if (!(Confirm-Operation '撤销' '将从备份恢复最近一次安装改动的文件。')) { return }
    $restored = New-Object System.Collections.Generic.List[object]
    try {
        foreach ($item in $active.Record.Files) {
            $target = Get-Target $item.Relative
            if ((Get-FileDigest $target) -ne $item.Installed) { throw "撤销时文件发生变化 $target" }
            $snapshot = [pscustomobject]@{ Path = $target; Bytes = [IO.File]::ReadAllBytes($target) }
            Restore-Item $item $active.Directory
            $restored.Add($snapshot)
        }
        Move-Item -LiteralPath $active.File -Destination (Join-Path $active.Directory 'undone.json')
    } catch {
        for ($i = $restored.Count-1; $i -ge 0; $i--) { Set-FileBytes $restored[$i].Path $restored[$i].Bytes }
        throw
    }
    Write-Output '已撤销最近一次主题安装。'
    return
}

$default = [IO.Path]::GetFullPath((Join-Path $env:APPDATA 'Woodfish\effects'))
if (!$FilesOnly -and $effects -ne $default) { throw '替代效果目录需使用 -FilesOnly。' }
if (!$FilesOnly -and !(Get-AppxPackage -Name OpenAI.Codex -ErrorAction SilentlyContinue)) {
    throw '请先安装 Windows 版官方 Codex 桌面应用。'
}
$changes = @(Get-ThemeChanges)
$description = '允许安装 Waiguan 外观、备份并调整 Woodfish 配置'
if (!$FilesOnly) { $description += '，以及按需要从官方渠道安装 Woodfish、启用本机调试端口并重启 Codex' }
if (!(Confirm-Operation '安装' ($description + '吗？'))) { Write-Output '已取消安装。'; return }

$tool = if (!$FilesOnly) { Get-Woodfish } else { $null }
Install-Theme $changes
if ($FilesOnly) { return }
$runtime = ((Invoke-Woodfish $tool @('codex','status','--json')) -join $nl) | ConvertFrom-Json
if (!$runtime.PSObject.Properties['debugPortAlive'] -or !$runtime.debugPortAlive) {
    Invoke-Woodfish $tool @('codex','launch','--yes','--accept-risk')
}
Invoke-Woodfish $tool @('codex','effects')
