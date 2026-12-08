# Asset provenance and licensing

The repository is publicly readable, but does not contain a root source-code license. No new license is granted by this document. Establish the intended source-code distribution terms explicitly before adding a license.

| Material | Source / evidence |
| --- | --- |
| Album artwork and crop hashes | [CollectionArt](../../src/BlackjackCasino.Assets/CollectionArt/manifest.json) |
| Lobby hero parallax plates | [Artwork source and composition notes](../../src/BlackjackCasino.Assets/LobbyHero/README.md) |
| Empire room illustrations | [Original art and prompt notes](../../src/BlackjackCasino.Assets/Empire/README.md) |
| Shop portrait artwork | [Portrait sources](../../src/BlackjackCasino.Assets/Portraits/README.md) |
| Nine Lives art | [Original symbol artwork](../../src/BlackjackCasino.Assets/NineLives/README.md) |
| Synthesized music and soundfont | [Music notes](../../src/BlackjackCasino.Assets/Music/README.md), [GeneralUser GS license](../../src/BlackjackCasino.Assets/Music/GeneralUser-GS-license.txt) |
| Midnight Valley UI | [Pixemith original asset manifest](../../src/BlackjackCasino.Assets/Valley/Pixemith/manifest.json), [CC0 license included in upload](../../src/BlackjackCasino.Assets/Valley/Pixemith/LICENSE.txt), [original source](https://arslaneren-dev.itch.io/free-pixel-ui-pack) |
| Imported soundtracks | [Track inventory and source licenses](../../src/BlackjackCasino.Assets/Music/Licensed/README.md) |
| Godot and included fonts | [Godot license](../../games/shared/licenses/GODOT-LICENSE.txt), [copyright](../../games/shared/licenses/GODOT-COPYRIGHT.txt), [Alegreya Sans](../../games/midnight-descent/fonts/OFL-AlegreyaSans.txt), [Cinzel](../../games/midnight-descent/fonts/OFL-Cinzel.txt) |

## Central release notices

- [Asset registry](../../frontend/src/lobby/asset-licenses.json): known external media, attribution, source and modification records, plus outstanding project-art provenance checks.
- [Third-party notices](../../THIRD-PARTY-NOTICES.txt): shipped at package root; the registry and full font/SoundFont licenses are shipped under Licenses/.
- Lobby Settings > Credits & licenses displays the same media registry offline. Existing per-mode credits and source manifests remain intact.
- The frontend build generates ModernFrontend/licenses/frontend-dependencies.txt from installed lockfile production dependencies and original license files, failing if a license is missing. Native package verification checks notice presence and source hashes.

The four imported soundtrack source pages and CC0 offers are identified; independent audio matching remains pending. The archive and source evidence of Gambit, Hotline and Valley remain authoritative for individual source files. Native Windows runtime and WebView2 SDK notices are now collected from the actual publish inputs; see [native runtime licensing](native-runtime-licensing.md). Final release review still needs to address Microsoft distribution terms, platform disclosure requirements, privately supplied photo rights and any remaining original-art provenance gaps. No license for the game itself is granted or changed here.
