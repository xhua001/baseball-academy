param(
  [switch]$DryRun,
  [switch]$NoBrowser,
  [int]$Port = 4173
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $root
try { $Host.UI.RawUI.WindowTitle = '青春全垒打：棒球学院物语 - 启动器' } catch {}

function Write-Info([string]$msg) { Write-Host "[启动器] $msg" -ForegroundColor Cyan }
function Write-Ok([string]$msg)   { Write-Host "[启动器] $msg" -ForegroundColor Green }
function Stop-WithError([string]$msg) {
  Write-Host "[错误] $msg" -ForegroundColor Red
  if (-not $DryRun) { Read-Host '按回车键退出' | Out-Null }
  exit 1
}

function Get-BuildStatus {
  $distIndex = Join-Path $root 'dist\index.html'
  if (-not (Test-Path -LiteralPath $distIndex)) {
    return [pscustomobject]@{ NeedsBuild = $true; Reason = '尚未生成 dist 构建包' }
  }
  $distTime = (Get-Item -LiteralPath $distIndex).LastWriteTimeUtc

  $files = @()
  foreach ($dir in @('src', 'public')) {
    $full = Join-Path $root $dir
    if (Test-Path -LiteralPath $full) { $files += Get-ChildItem -LiteralPath $full -Recurse -File }
  }
  foreach ($f in @('index.html', 'package.json', 'vite.config.ts', 'tsconfig.json')) {
    $full = Join-Path $root $f
    if (Test-Path -LiteralPath $full) { $files += Get-Item -LiteralPath $full }
  }

  $newest = $files | Sort-Object LastWriteTimeUtc -Descending | Select-Object -First 1
  if ($newest -and $newest.LastWriteTimeUtc -gt $distTime) {
    $rel = $newest.FullName.Substring($root.Length).TrimStart('\')
    return [pscustomobject]@{ NeedsBuild = $true; Reason = "源码有更新：$rel" }
  }
  return [pscustomobject]@{ NeedsBuild = $false; Reason = 'dist 已是最新' }
}

Write-Host ''
Write-Host '  ⚾ 青春全垒打：棒球学院物语 · 一键启动器' -ForegroundColor Yellow
Write-Host '  ------------------------------------------' -ForegroundColor DarkGray

# 1. Node.js 环境检查
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  Stop-WithError '未检测到 Node.js，请先安装 Node.js 18 或更高版本：https://nodejs.org/zh-cn'
}
Write-Info "Node.js 版本：$(node --version)"

# 2. 依赖检查
$depsReady = Test-Path -LiteralPath (Join-Path $root 'node_modules\vite')
$build = Get-BuildStatus

if ($DryRun) {
  Write-Info ("依赖状态：" + $(if ($depsReady) { '已安装' } else { '需要安装' }))
  if ($build.NeedsBuild) { Write-Info "构建判断：需要重新构建（$($build.Reason)）" }
  else { Write-Info "构建判断：可以秒开（$($build.Reason)）" }
  exit 0
}

if (-not $depsReady) {
  Write-Info '首次运行，正在安装依赖（npm install），请稍候...'
  & npm.cmd install
  if ($LASTEXITCODE -ne 0) { Stop-WithError '依赖安装失败，请检查网络后重试。' }
  $build = Get-BuildStatus
}

# 3. 智能构建
if ($build.NeedsBuild) {
  Write-Info "$($build.Reason)，正在重新构建游戏..."
  & npm.cmd run build
  if ($LASTEXITCODE -ne 0) { Stop-WithError '游戏构建失败，请查看上方报错信息。' }
  Write-Ok '构建完成！'
} else {
  Write-Ok "$($build.Reason)，跳过构建直接启动。"
}

# 4. 启动本地服务并打开浏览器
Write-Info "正在启动游戏服务（端口 $Port 被占用时会自动换用空闲端口）..."
Write-Host '  >>> 关闭本窗口即可停止游戏服务 <<<' -ForegroundColor Yellow
Write-Host ''

$viteArgs = @('vite', 'preview', '--host', '127.0.0.1', '--port', "$Port")
if (-not $NoBrowser) { $viteArgs += '--open' }
& npx.cmd @viteArgs
if ($LASTEXITCODE -ne 0) { Stop-WithError '游戏服务异常退出。' }
