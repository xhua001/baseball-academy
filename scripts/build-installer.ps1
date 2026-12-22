param(
    [Parameter(Mandatory=$true)][string]$Game,
    [Parameter(Mandatory=$true)][string]$Version
)
# Only Windows-provided tools. MSI owns installation, shortcut, rollback and removal.
$ErrorActionPreference = 'Stop'
if ($Version -notmatch '^\d+\.\d+\.\d+$') { throw 'Expected a numeric release version' }
$binary = Get-Item -LiteralPath $Game
$stage = Join-Path $binary.Directory.FullName ("msi-" + [guid]::NewGuid().ToString('N'))
New-Item -Path $stage -ItemType Directory | Out-Null
$msi = Join-Path $stage 'Baseball.msi'
$target = Join-Path $binary.Directory.FullName ("BaseballAcademy-" + $Version + "-Setup.exe")

function Add-InstallerTable([string]$definition) {
    $table = ($definition.Trim().Split("`n")[2].Split('|'))[0]
    $idt = "$table.idt"
    $rows = $definition.Trim().Replace('|',"`t").Replace("`r","").Replace("`n","`r`n")
    [IO.File]::WriteAllText((Join-Path $stage $idt), $rows + "`r`n", [Text.Encoding]::ASCII)
}

Push-Location $stage
try {
    Copy-Item -LiteralPath $binary.FullName -Destination 'GameFile'
    & "$env:WINDIR\System32\makecab.exe" /D CompressionType=MSZIP GameFile Game.cab | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'makecab failed' }

    Add-InstallerTable @"
Property|Value
s72|l0
Property|Property
ProductName|Baseball Academy
ProductCode|{CBBAFEDE-67DF-4304-A66A-7AEBE1F94100}
ProductLanguage|1033
ProductVersion|$Version
Manufacturer|Baseball Academy
UpgradeCode|{36B9686E-22DC-4F6A-8A2F-65C84DEBF104}
ARPNOMODIFY|1
"@
    Add-InstallerTable @"
Directory|Directory_Parent|DefaultDir
s72|S72|l255
Directory|Directory
TARGETDIR||SourceDir
LocalAppDataFolder|TARGETDIR|.
ProgramMenuFolder|TARGETDIR|.
INSTALLDIR|LocalAppDataFolder|BaseballAcademyGame
"@
    Add-InstallerTable @"
Feature|Feature_Parent|Title|Description|Display|Level|Directory_|Attributes
s38|S38|L64|L255|I2|i2|S72|i2
Feature|Feature
Baseball||Baseball Academy||1|1|INSTALLDIR|0
"@
    Add-InstallerTable @"
Component|ComponentId|Directory_|Attributes|Condition|KeyPath
s72|S38|s72|i2|S255|S72
Component|Component
Game|{88FC7827-E86A-442E-8D17-45C51BAFAF37}|INSTALLDIR|0||GameFile
"@
    Add-InstallerTable @"
Feature_|Component_
s38|s72
FeatureComponents|Feature_|Component_
Baseball|Game
"@
    Add-InstallerTable @"
File|Component_|FileName|FileSize|Version|Language|Attributes|Sequence
s72|s72|l255|i4|S72|S20|I2|i2
File|File
GameFile|Game|Baseball.exe|$($binary.Length)|$Version.0||512|1
"@
    Add-InstallerTable @"
Shortcut|Directory_|Name|Component_|Target|Arguments|Description|Hotkey|Icon_|IconIndex|ShowCmd|WkDir
s72|s72|l128|s72|s72|S255|L255|I2|S72|I2|I2|S72
Shortcut|Shortcut
BaseballShortcut|ProgramMenuFolder|Baseball Academy|Game|[#GameFile]||Baseball Academy||||1|INSTALLDIR
"@
    Add-InstallerTable @"
DiskId|LastSequence|DiskPrompt|Cabinet|VolumeLabel|Source
i2|i4|L64|S255|S32|S72
Media|DiskId
1|1||#Game.cab||
"@
    Add-InstallerTable @"
Action|Condition|Sequence
s72|S255|I2
InstallExecuteSequence|Action
CostInitialize||800
FileCost||900
CostFinalize||1000
InstallValidate||1400
InstallInitialize||1500
ProcessComponents||1600
UnpublishFeatures||1800
RemoveShortcuts||3200
RemoveFiles||3500
InstallFiles||4000
CreateShortcuts||4500
RegisterUser||6000
RegisterProduct||6100
PublishFeatures||6300
PublishProduct||6400
InstallFinalize||6600
"@
    if (!("BaseballPackage" -as [type])) { Add-Type -Path (Join-Path $PSScriptRoot "win-launcher\Package.cs") }
    [BaseballPackage]::Build($stage)
    $config = Join-Path $stage 'Install.sed'
    @"
[Version]
Class=IEXPRESS
SEDVersion=3
[Options]
PackagePurpose=InstallApp
ShowInstallProgramWindow=1
HideExtractAnimation=0
UseLongFileName=1
InsideCompressed=0
CAB_FixedSize=0
CAB_ResvCodeSigning=0
RebootMode=N
InstallPrompt=Install Baseball Academy $Version for this Windows account?
DisplayLicense=
FinishMessage=
TargetName=$target
FriendlyName=Baseball Academy $Version
AppLaunched=msiexec.exe /i Baseball.msi /qb /norestart
PostInstallCmd=<None>
AdminQuietInstCmd=
UserQuietInstCmd=
SourceFiles=SourceFiles
[Strings]
FILE0="Baseball.msi"
[SourceFiles]
SourceFiles0=$stage\
[SourceFiles0]
%FILE0%=
"@ | Set-Content -LiteralPath $config -Encoding ASCII
    $proc = Start-Process -FilePath "$env:WINDIR\System32\iexpress.exe" -ArgumentList '/N /Q Install.sed' -WindowStyle Hidden -Wait -PassThru
    if ($proc.ExitCode -ne 0 -or !(Test-Path -LiteralPath $target)) { throw "IExpress exited $($proc.ExitCode)" }
    Write-Output "Installer source: $msi"
    Get-FileHash -LiteralPath $target -Algorithm SHA256
}
finally { Pop-Location }

