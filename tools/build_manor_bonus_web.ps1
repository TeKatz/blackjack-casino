param(
    [Parameter(Mandatory = $true)][string]$OutputDirectory
)
$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"
$root = Split-Path -Parent $PSScriptRoot
$project = Join-Path $root "games/manor-bonus-3d"
$output = [IO.Path]::GetFullPath($OutputDirectory)
New-Item -ItemType Directory -Force $output | Out-Null
. (Join-Path $PSScriptRoot "godot_toolchain.ps1")
$editor = Get-CasinoGodotEditor -RequiredTemplates @("web_nothreads_release.zip", "windows_release_x86_64.exe")

Invoke-CasinoGodot -Editor $editor -StrictImportErrors -Arguments @("--headless", "--path", $project, "--editor", "--import")
$testOutput = Invoke-CasinoGodot -Editor $editor -StrictImportErrors -Arguments @("--headless", "--path", $project, "--script", "res://smoke_test.gd")
if (($testOutput -join [Environment]::NewLine) -notmatch "Manor 3D web bonus smoke PASS") {
    throw "Manor 3D runtime smoke did not pass."
}
$roomTest = Invoke-CasinoGodot -Editor $editor -StrictImportErrors -Arguments @("--headless", "--path", $project, "--script", "res://room_geometry_test.gd")
if (($roomTest -join [Environment]::NewLine) -notmatch "Manor 3D room geometry PASS") {
    throw "Manor room geometry and texture contract did not pass."
}
Invoke-CasinoGodot -Editor $editor -StrictImportErrors -Arguments @("--headless", "--path", $project, "--export-release", "Web", (Join-Path $output "index.html"))

foreach ($name in @("index.html", "index.js", "index.wasm", "index.pck")) {
    if (!(Test-Path (Join-Path $output $name))) {
        throw "Godot Web export is incomplete: $name"
    }
}
if ((Get-Item (Join-Path $output "index.wasm")).Length -lt 1000000) {
    throw "The Godot WebAssembly engine is suspiciously small."
}
Copy-CasinoGodotNotices -OutputDirectory $output
Write-Host "Validated single-threaded Manor 3D web bonus at $output"
