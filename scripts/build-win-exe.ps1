param(
    [switch]$SkipWebBuild
)

$ErrorActionPreference = "Stop"

$projectRoot = Split-Path -Parent $PSScriptRoot
Push-Location $projectRoot
try {
    $pkg = Get-Content -Raw -Path (Join-Path $projectRoot "package.json") | ConvertFrom-Json
    $version = $pkg.version
    if (-not $version) { $version = "1.0.0" }

    if (-not $SkipWebBuild) {
        Write-Host "[1/4] Building web bundle (npm run build)..."
        npm run build
        if ($LASTEXITCODE -ne 0) {
            throw "npm run build failed with exit code $LASTEXITCODE"
        }
    }

    $distDir = Join-Path $projectRoot "dist"
    if (-not (Test-Path (Join-Path $distDir "index.html"))) {
        throw "dist/index.html not found. Run npm run build first."
    }

    $outDir = Join-Path $projectRoot "dist-win"
    $stageDir = Join-Path $outDir "_build_tmp"
    New-Item -ItemType Directory -Force -Path $stageDir | Out-Null

    Write-Host "[2/4] Packing dist/ into embedded ZIP resource..."
    $zipPath = Join-Path $stageDir "dist.zip"
    if (Test-Path $zipPath) { Remove-Item -Force $zipPath }

    Add-Type -AssemblyName System.IO.Compression
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    [System.IO.Compression.ZipFile]::CreateFromDirectory(
        $distDir,
        $zipPath,
        [System.IO.Compression.CompressionLevel]::Optimal,
        $false
    )

    Write-Host "[3/4] Generating Windows .ico from game icon..."
    $icoPath = Join-Path $stageDir "app.ico"
    $pngCandidates = @(
        (Join-Path $projectRoot "public\icons\icon-512.png"),
        (Join-Path $projectRoot "public\apple-touch-icon.png"),
        (Join-Path $distDir "apple-touch-icon.png")
    )
    $sourcePng = $pngCandidates | Where-Object { Test-Path $_ } | Select-Object -First 1

    if ($sourcePng) {
        Add-Type -AssemblyName System.Drawing
        $srcImg = [System.Drawing.Image]::FromFile($sourcePng)
        $bmp = New-Object System.Drawing.Bitmap(256, 256)
        $g = [System.Drawing.Graphics]::FromImage($bmp)
        $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
        $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
        $g.DrawImage($srcImg, 0, 0, 256, 256)
        $g.Dispose()
        $srcImg.Dispose()

        $pngMs = New-Object System.IO.MemoryStream
        $bmp.Save($pngMs, [System.Drawing.Imaging.ImageFormat]::Png)
        $bmp.Dispose()
        $pngBytes = $pngMs.ToArray()
        $pngMs.Dispose()

        $icoFs = [System.IO.File]::Open($icoPath, [System.IO.FileMode]::Create)
        $bw = New-Object System.IO.BinaryWriter($icoFs)
        # ICONDIR header (6 bytes)
        $bw.Write([UInt16]0)
        $bw.Write([UInt16]1)
        $bw.Write([UInt16]1)
        # ICONDIRENTRY (16 bytes): 0x00 means 256px
        $bw.Write([Byte]0)
        $bw.Write([Byte]0)
        $bw.Write([Byte]0)
        $bw.Write([Byte]0)
        $bw.Write([UInt16]1)
        $bw.Write([UInt16]32)
        $bw.Write([UInt32]$pngBytes.Length)
        $bw.Write([UInt32]22)
        # PNG payload
        $bw.Write($pngBytes)
        $bw.Flush()
        $bw.Dispose()
        $icoFs.Dispose()
    }

    Write-Host "[4/4] Compiling single-file Windows EXE via csc.exe..."
    $cscCandidates = @(
        "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe",
        "$env:WINDIR\Microsoft.NET\Framework\v4.0.30319\csc.exe"
    )
    $cscPath = $cscCandidates | Where-Object { Test-Path $_ } | Select-Object -First 1
    if (-not $cscPath) {
        throw "Could not find .NET Framework 4.x csc.exe on this machine."
    }

    $fwDir = Split-Path -Parent $cscPath
    $compressionDll = Join-Path $fwDir "System.IO.Compression.dll"
    if (-not (Test-Path $compressionDll)) {
        throw "System.IO.Compression.dll not found in $fwDir"
    }

    $programCs = Join-Path $projectRoot "scripts\win-launcher\Program.cs"
    $cnTitle = -join ([char[]]@(0x9752,0x6625,0x5168,0x5792,0x6253,0x002D,0x68D2,0x7403,0x5B66,0x9662,0x7269,0x8BED))
    $outExe = Join-Path $outDir ("{0}-v{1}.exe" -f $cnTitle, $version)
    if (Test-Path $outExe) { Remove-Item -Force $outExe }

    $cscArgs = @(
        "/nologo",
        "/target:winexe",
        "/optimize+",
        "/platform:anycpu",
        "/out:$outExe",
        "/resource:$zipPath,dist.zip",
        "/reference:System.dll",
        "/reference:System.Drawing.dll",
        "/reference:System.Windows.Forms.dll",
        "/reference:$compressionDll"
    )
    if (Test-Path $icoPath) {
        $cscArgs += "/win32icon:$icoPath"
    }
    $infoPath = Join-Path $stageDir "VersionInfo.cs"
    $assemblyVersion = "$version.0"
    Set-Content -LiteralPath $infoPath -Encoding ASCII -Value @"
[assembly:System.Reflection.AssemblyVersion("$assemblyVersion")]
[assembly:System.Reflection.AssemblyFileVersion("$assemblyVersion")]
"@
    $cscArgs += @($programCs, $infoPath)

    & $cscPath @cscArgs
    if ($LASTEXITCODE -ne 0) {
        throw "csc.exe compilation failed with exit code $LASTEXITCODE"
    }

    & (Join-Path $PSScriptRoot "build-installer.ps1") -Game $outExe -Version $version
    foreach ($tempFile in @($infoPath, $icoPath, $zipPath)) {
        if (Test-Path -LiteralPath $tempFile) { Remove-Item -LiteralPath $tempFile }
    }
    if (!(Get-ChildItem -Force -LiteralPath $stageDir)) { Remove-Item -LiteralPath $stageDir }

    $fileInfo = Get-Item $outExe
    $hash = (Get-FileHash -Algorithm SHA256 -Path $outExe).Hash
    Write-Host ""
    Write-Host "Build succeeded!"
    Write-Host ("  Output : {0}" -f $fileInfo.FullName)
    Write-Host ("  Size   : {0:N2} MB ({1:N0} bytes)" -f ($fileInfo.Length / 1MB), $fileInfo.Length)
    Write-Host ("  SHA256 : {0}" -f $hash)
}
finally {
    Pop-Location
}
