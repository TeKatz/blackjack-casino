# Native Windows runtime licensing

The Windows distribution publishes NativeShell, the compatibility launcher and updater as self-contained win-x64 single-file .NET 10 applications. The game uses the installed Evergreen WebView2 browser runtime rather than bundling a Fixed Version browser runtime. This document does not grant a license to the game.

## Packaging

- Directory.Build.targets records the SDK-resolved runtime pack directories and single-file host binary path plus the exact restored project.assets.json after each eligible publish.
- tools/native_license_notices.py reads the three published projects' inputs and copies original package license/notice files (including a NuGet-declared license file) from those exact versions, not from an arbitrary newer cache entry. Both Core and Windows Desktop runtime packs must contain third-party notices. If the installed SDK host pack omits license or third-party notices, the collector retrieves the official NuGet host package of exactly the SDK-resolved version, checks its package identity and copies the original notices without extracting executable code. The source URL is recorded in the manifest. Missing original license files or unavailable official notices still fail the build.
- Licenses/Native/manifest.json lists versions, consuming executables, hashes of notice files and the final shipped executable/DLL/WASM/PCK inventory. Stable and Development validate the completed ZIP, including inventory equality and notice hashes. The CI artwork-only job omits the updater intentionally and cannot satisfy the full release check.
- The inventory is evidence for manual review, not a legal determination for every binary. Review additional redistributables or new dependencies before shipping.

## Microsoft obligations for commercial release (owner/legal review pending)

Microsoft's [Windows .NET license information](https://github.com/dotnet/core/blob/main/license-information.md) distinguishes source licenses from binary distribution licenses. Preserve the actual package notices and review the [Microsoft .NET Library terms](https://dotnet.microsoft.com/en-us/dotnet_library_license.htm), especially section 3: distribute the relevant code as part of the application, not standalone; ensure appropriate terms for distributors and external end users; review the publisher's indemnity obligations, trademark restrictions, excluded-license restrictions and export rules. The Germany/Austria and mandatory consumer-law provisions must be respected. The game's own EULA and mechanism for agreement are not established by this patch.

WebView2 SDK license information is available from the exact NuGet package, currently [1.0.4314.35](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.4314.35). The actual restored license is shipped. The installed Evergreen runtime is separate; if an installer or Fixed Version distribution is introduced, review [Microsoft's distribution guidance](https://learn.microsoft.com/microsoft-edge/webview2/concepts/distribution) and its license terms before adding it. Windows system APIs are not themselves bundled Windows installations; do not copy arbitrary Windows system DLLs into the release.

## Privacy and support review

The game is designed for local gameplay; updates require network access. The independently maintained WebView2 browser runtime and Windows may process diagnostic data according to Microsoft settings and policies. Review the [Microsoft privacy statement](https://privacy.microsoft.com/privacystatement), actual network/telemetry behavior, and applicable GDPR transparency requirements before publishing a final privacy notice. Do not promise zero network activity or invent a final EULA. Reassess notices and security updates whenever .NET, WebView2 or Godot versions change.
