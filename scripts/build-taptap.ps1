#Requires -Version 7.0
# Run from a private working copy. No automatic install, account, upload or publish.
param(
    [Parameter(Mandatory)][string]$Gradle,
    [string]$BuildTools = "$env:LOCALAPPDATA\Android\Sdk\build-tools\34.0.0",
    [string]$Out = "output/taptap-review.local",
    [switch]$InitializeSigningKey,
    [switch]$RequireFinalPolicy
)
$ErrorActionPreference = 'Stop'
if (-not $IsWindows) { throw "This script uses Windows current-user protection." }
function Assert-ToolSuccess([string]$step) {
    if ($LASTEXITCODE -ne 0) { throw "$step failed with exit code $LASTEXITCODE" }
}
$root = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path
$gradleTool = (Resolve-Path -LiteralPath $Gradle).Path
$javaBin = Join-Path $env:JAVA_HOME 'bin'
$vault = Join-Path $env:LOCALAPPDATA 'AcademyPublishing\TapTrial'
$p12 = Join-Path $vault 'academy-release.p12'
$protected = Join-Path $vault 'password.dpapi'
$oldChannel = $env:ACADEMY_TAP_TRIAL
$oldTelemetry = $env:CAPACITOR_DISABLE_TELEMETRY
$oldOffline = $env:npm_config_offline
Push-Location -LiteralPath $root
try {
    $channel = Get-Content -Raw -LiteralPath taptap.channel.json | ConvertFrom-Json
    if ($channel.stage -ne 'android/build/tap-channel') { throw 'Unexpected stage directory' }
    $env:CAPACITOR_DISABLE_TELEMETRY = '1'
    $env:npm_config_offline = 'true'
    $env:ACADEMY_TAP_TRIAL = '1'
    $outputs = (New-Item -ItemType Directory -Force -Path $Out).FullName
    $apk = Join-Path $outputs "BaseballAcademy-$($channel.versionName)-TapTap-review.apk"
    if (Test-Path -LiteralPath $apk) { throw 'Choose a new Out directory. The existing APK will not be overwritten.' }
    $policyFlags = @()
    if ($RequireFinalPolicy) { $policyFlags += '--release' }
    node scripts/render-trial-policy.mjs (Join-Path $outputs 'privacy.html') @policyFlags
    Assert-ToolSuccess 'Policy'
    npm.cmd run build:taptap
    Assert-ToolSuccess 'Vite'
    $assets = Join-Path $channel.stage 'app/src/main/assets'
    New-Item -Path $assets -ItemType Directory -Force | Out-Null
    & .\node_modules\.bin\cap.cmd copy android
    Assert-ToolSuccess 'Capacitor'
    # No external Android plugins. Our local bridge registers itself in MainActivity.
    Set-Content -LiteralPath "$assets/capacitor.plugins.json" -Value '[]' -Encoding utf8NoBOM
    & $gradleTool -p android --offline --no-daemon --max-workers=3 '-PacademyTapTrial=true' :app:lintRelease :app:assembleRelease
    Assert-ToolSuccess 'Gradle'
    $unsigned = 'android/app/build/taptap/outputs/apk/release/app-release-unsigned.apk'
    $badging = & "$BuildTools\aapt.exe" dump badging $unsigned
    Assert-ToolSuccess 'aapt'
    if (-not $badging[0].Contains("name='$($channel.appId)' versionCode='$($channel.versionCode)' versionName='$($channel.versionName)'") -or
        ($badging -match 'application-debuggable|android.permission.INTERNET|android.permission.WRITE_EXTERNAL_STORAGE')) {
        throw 'Unexpected channel identity, permission or debug status.'
    }
    & "$BuildTools\zipalign.exe" -c 4 $unsigned
    Assert-ToolSuccess 'Alignment'
    if ($InitializeSigningKey) {
        if (Test-Path -LiteralPath $vault) { throw 'The signing directory already exists. Never regenerate an existing key.' }
        New-Item -ItemType Directory -Path $vault | Out-Null
        $acl = Get-Acl -LiteralPath $vault
        $sid = [Security.Principal.WindowsIdentity]::GetCurrent().User
        $acl.SetAccessRuleProtection($true, $false)
        $acl.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new($sid,'FullControl','ContainerInherit, ObjectInherit','None','Allow'))
        Set-Acl -LiteralPath $vault -AclObject $acl
        $random = [byte[]]::new(36)
        [Security.Cryptography.RandomNumberGenerator]::Fill($random)
        $secure = ConvertTo-SecureString ([Convert]::ToBase64String($random)) -AsPlainText -Force
        [Array]::Clear($random,0,$random.Length)
        ConvertFrom-SecureString $secure | Set-Content -LiteralPath $protected -Encoding ascii -NoNewline
        $secure.Dispose()
    }
    $secure = ConvertTo-SecureString (Get-Content -Raw -LiteralPath $protected)
    try {
        $env:ACADEMY_LOCAL_SIGN_SECRET = [System.Net.NetworkCredential]::new('', $secure).Password
        if ($InitializeSigningKey) {
            & "$javaBin\keytool.exe" -genkeypair -noprompt -keystore $p12 -storetype PKCS12 -storepass:env ACADEMY_LOCAL_SIGN_SECRET -alias academy-tap -keyalg RSA -keysize 3072 -validity 12000 -dname 'CN=Baseball Academy TapTap'
            Assert-ToolSuccess 'Key generation'
        }
        & "$javaBin\java.exe" -jar "$BuildTools\lib\apksigner.jar" sign --ks $p12 --ks-key-alias academy-tap --ks-pass env:ACADEMY_LOCAL_SIGN_SECRET --v4-signing-enabled false --out $apk $unsigned
        Assert-ToolSuccess 'Signing'
    } finally {
        $env:ACADEMY_LOCAL_SIGN_SECRET = $null
        $secure.Dispose()
    }
    & "$BuildTools\apksigner.bat" verify --verbose $apk
    Assert-ToolSuccess 'Signature verification'
    & "$BuildTools\zipalign.exe" -c 4 $apk
    Assert-ToolSuccess 'Final alignment'
    Get-FileHash -Algorithm SHA256 -LiteralPath $apk,(Join-Path $outputs 'privacy.html') | ForEach-Object {
        "$($_.Hash.ToLowerInvariant())  $([IO.Path]::GetFileName($_.Path))"
    } | Set-Content -LiteralPath (Join-Path $outputs 'SHA256SUMS.txt') -Encoding ascii
    Write-Output $apk
} finally {
    $env:ACADEMY_TAP_TRIAL = $oldChannel
    $env:npm_config_offline = $oldOffline
    $env:CAPACITOR_DISABLE_TELEMETRY = $oldTelemetry
    Pop-Location
}
