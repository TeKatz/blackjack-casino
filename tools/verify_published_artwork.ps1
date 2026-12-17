param(
    [Parameter(Mandatory = $true)][string]$AppDirectory,
    [Parameter(Mandatory = $true)][string]$OutputDirectory
)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

$app = (Resolve-Path $AppDirectory).Path
$output = [System.IO.Path]::GetFullPath($OutputDirectory)
New-Item -ItemType Directory -Path $output -Force | Out-Null
$reportFile = Join-Path $output 'packaged-artwork.json'
$source = Join-Path $PSScriptRoot '../src/BlackjackCasino.Assets'
$checked = [System.Collections.Generic.List[object]]::new()

function Require-PackageFile([string]$relative, [string]$expectedSha = '') {
    $path = Join-Path $app $relative
    if (!(Test-Path -LiteralPath $path -PathType Leaf)) {
        throw "Native release is missing $relative"
    }
    $file = Get-Item -LiteralPath $path
    if ($file.Length -le 0) { throw "Native release has an empty file: $relative" }
    $sha = (Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash
    if ($expectedSha -and $sha -ne $expectedSha) {
        throw "Published art checksum mismatch: $relative"
    }
    $checked.Add([ordered]@{ path = $relative; bytes = $file.Length; sha256 = $sha })
}

try {
    Require-PackageFile 'BlackjackCasino.NativeShell.exe'
    Require-PackageFile 'BlackjackCasino.Desktop.exe'
    Require-PackageFile 'LICENSE.txt' (Get-FileHash (Join-Path $PSScriptRoot '../LICENSE') -Algorithm SHA256).Hash
    Require-PackageFile 'COMMUNITY-CONTENT.md' (Get-FileHash (Join-Path $PSScriptRoot '../docs/legal/COMMUNITY-CONTENT.md') -Algorithm SHA256).Hash
    Require-PackageFile 'THIRD-PARTY-NOTICES.txt' (Get-FileHash (Join-Path $PSScriptRoot '../docs/legal/THIRD-PARTY-NOTICES.txt') -Algorithm SHA256).Hash
    Require-PackageFile 'Licenses/ASSET-LICENSES.json' (Get-FileHash (Join-Path $PSScriptRoot '../frontend/src/lobby/asset-licenses.json') -Algorithm SHA256).Hash
    Require-PackageFile 'Licenses/GeneralUser-GS-license.txt' (Get-FileHash (Join-Path $source 'Music/GeneralUser-GS-license.txt') -Algorithm SHA256).Hash
    Require-PackageFile 'ModernFrontend/licenses/frontend-dependencies.txt'
    Require-PackageFile 'ModernFrontend/lobby.html'
    Require-PackageFile 'ModernFrontend/index.html'
    Require-PackageFile 'ModernFrontend/empire.html'
    Require-PackageFile 'ModernFrontend/reels.html'
    $manifest = Get-Content (Join-Path $source 'CollectionArt/manifest.json') -Raw |
        ConvertFrom-Json
    if ($manifest.Version -ne 1 -or @($manifest.Atlases).Count -ne 16) {
        throw 'Authoritative album atlas manifest changed unexpectedly.'
    }
    foreach ($atlas in $manifest.Atlases) {
        Require-PackageFile "ModernFrontend/album/atlas/$($atlas.File)" $atlas.Sha256
    }
    $aliases = Get-Content (Join-Path $PSScriptRoot '../frontend/shared-assets.json') -Raw | ConvertFrom-Json
    $reserve = Get-Content (Join-Path $PSScriptRoot '../frontend/reserve-art.json') -Raw | ConvertFrom-Json
    foreach ($alias in $aliases) {
        if (!$alias.target.StartsWith('frontend/public/')) { continue }
        $relative = $alias.target.Substring('frontend/public/'.Length)
        if ($relative.EndsWith('.png') -and ($reserve | Where-Object { $relative.StartsWith($_) })) {
            if (Test-Path -LiteralPath (Join-Path $app "ModernFrontend/$relative")) {
                throw "Reserve artwork still packaged: $relative"
            }
            continue
        }
        $original = Join-Path (Join-Path $PSScriptRoot '..') $alias.source
        Require-PackageFile "ModernFrontend/$relative" (Get-FileHash -LiteralPath $original -Algorithm SHA256).Hash
    }
    $retired = Get-Content (Join-Path $PSScriptRoot '../frontend/retired-artwork.json') -Raw | ConvertFrom-Json
    foreach ($alias in $retired) {
        $relative = $alias.target.Substring('frontend/public/'.Length)
        if (Test-Path -LiteralPath (Join-Path $app "ModernFrontend/$relative")) {
            throw "Duplicate retired artwork still packaged: $relative"
        }
    }
    $empireArt = @(Get-ChildItem (Join-Path $source 'Empire') -Filter '*.png' -File)
    if ($empireArt.Count -ne 11) { throw 'Empire room artwork set is incomplete.' }
    foreach ($art in $empireArt) {
        Require-PackageFile "ModernFrontend/empire-art/$($art.Name)" (Get-FileHash $art.FullName -Algorithm SHA256).Hash
    }
    $nineLives = @(Get-ChildItem (Join-Path $source 'NineLives') -Filter '*.jpg' -File)
    if ($nineLives.Count -ne 8) { throw 'Expected eight original Nine Lives images.' }
    foreach ($art in $nineLives) {
        Require-PackageFile "ModernFrontend/nine-lives-art/$($art.Name)" (Get-FileHash $art.FullName -Algorithm SHA256).Hash
    }
    $soundtracks = @(Get-ChildItem (Join-Path $source 'Music/Licensed') -Filter '*.mp3' -File)
    if ($soundtracks.Count -lt 4) { throw 'Original licensed soundtrack set is incomplete.' }
    foreach ($audio in $soundtracks) {
        Require-PackageFile "Music/Licensed/$($audio.Name)" (Get-FileHash $audio.FullName -Algorithm SHA256).Hash
    }
    $report = [ordered]@{
        Success = $true
        Host = 'NativeShell'
        AtlasCount = @($manifest.Atlases).Count
        EmpireCount = $empireArt.Count
        NineLivesCount = $nineLives.Count
        LicensedSoundtracks = $soundtracks.Count
        Files = $checked.ToArray()
    }
    $report | ConvertTo-Json -Depth 5 |
        Set-Content -LiteralPath $reportFile -Encoding utf8NoBOM
    Write-Host "PASS: NativeShell package contains $($checked.Count) verified frontend, artwork and audio files."
}
catch {
    $report = [ordered]@{ Success = $false; Error = $_.Exception.Message; Files = $checked.ToArray() }
    $report | ConvertTo-Json -Depth 5 |
        Set-Content -LiteralPath $reportFile -Encoding utf8NoBOM
    throw
}
