<p align="center">
  <img src="src/BlackjackCasino.Assets/midnight-club.svg" width="104" alt="The Midnight Club emblem" />
</p>

<h1 align="center">The Midnight Club</h1>
<p align="center"><strong>One club. A whole world of games.</strong></p>
<p align="center">An atmospheric, offline single-player casino and gaming collection for Windows.</p>

<p align="center">
  <a href="https://github.com/TeKatz/blackjack-casino/releases/tag/development"><img alt="Download the Development build" src="https://img.shields.io/badge/PLAY-Development%20build-c9a45b?style=for-the-badge" /></a>
  <a href="https://github.com/TeKatz/blackjack-casino/releases"><img alt="All releases" src="https://img.shields.io/badge/RELEASES-Windows-245347?style=for-the-badge" /></a>
</p>

<p align="center">
  <img alt="Windows x64" src="https://img.shields.io/badge/Windows-x64-245347" />
  <img alt="Offline single player" src="https://img.shields.io/badge/Play-offline-245347" />
  <img alt="English and German" src="https://img.shields.io/badge/Languages-EN%20%2F%20DE-245347" />
  <img alt="Proprietary license" src="https://img.shields.io/badge/License-proprietary-c9a45b" />
  <a href="https://github.com/TeKatz/blackjack-casino/actions/workflows/ci.yml"><img alt="Development CI" src="https://github.com/TeKatz/blackjack-casino/actions/workflows/ci.yml/badge.svg?branch=dev" /></a>
</p>

<p align="center">
  <img src="https://github.com/TeKatz/blackjack-casino/blob/dev/src/BlackjackCasino.Assets/LobbyHero/hero-room.png?raw=true" alt="Original casino lobby artwork" width="960" />
</p>

**Welcome to The Midnight Club.** Settle into a classic casino, challenge AI opponents, discover original slot machines, unwind with puzzles, or venture into a growing collection of standalone games. A shared player profile ties the club together, with long-term progression, collectibles and rewards.

**Play for fun, not for money.** All wagers and rewards use fictional virtual currency. There are no real-money deposits, cashouts or cash-value prizes. Ordinary gameplay does not require an online account or an internet connection.

## Explore the club

The following overview describes the current **Development** version. Individual experiences are still being refined and tested; inclusion here does not mean a game has passed final release acceptance.

| Casino floor | Experience |
| --- | --- |
| **Blackjack** | Classic table play with configurable rules, AI opponents, splitting, doubling, insurance and surrender. |
| **Roulette** | Spin the wheel and place bets using your shared virtual bankroll. |
| **Texas Hold'em** | No-limit poker against AI, cash games, Sit & Go and turbo tournaments. |
| **Midnight Dice** | Kniffel-style dice play, casual or at virtual-credit tables. |
| **Lucky Sevens** | Scratchcards with virtual prizes. |

| Original slots | Experience |
| --- | --- |
| **Midnight Reels** | Classic three-reel slots. |
| **Sunset Ruby** | Five-reel elephant-themed slots, Ruby wilds and a hold-and-respin bonus. |
| **Midnight Manor** | Gothic slots with free spins and an interactive 3D Escape the Manor bonus. |
| **Neon Vault** | 1,024-way slots with expanding Wilds and Vault Break features. |
| **Nine Lives** | Cat-themed slots with Pounce Wilds and bonus spins. |

| Beyond the casino | Experience |
| --- | --- |
| **Midnight Gambit** | Fantasy deck-building combat, progression and story encounters. |
| **Midnight Descent** | Godot-powered action roguelite with dungeon exploration, character builds, relics and bosses. |
| **Midnight Valley** | Cozy pixel-art farming, exploration, storage, local commerce and a creative Asset Lab. |
| **Midnight Merge** | Restore rooms through merging, deliveries and renovations. |
| **Casino Empire** | Build a casino business, upgrade buildings and pursue Prestige. |
| **Midnight Hotline — ASTER** | Narrative hotline simulation on a retro office computer, with increasingly unusual incidents and evidence analysis. |
| **Arcade** | 21 skill-based minigames covering timing, reaction, rhythm, strategy and puzzles. |
| **Chill Lounge** | Sudoku, Solitaire, Word Search, Memory, Jigsaw Puzzle, Tales from the Backroom, Midnight Bastion tower defense, Midnight Sweep minesweeper, Midnight Nonograms and Midnight Mahjong. |

## Make it your club

- **Progression:** levels, Prestige, daily rewards, challenges, seasonal rewards and player statistics.
- **Collection:** collectible album, cosmetic Coins, titles, profile frames and shop unlocks.
- **Casino Vault:** manage virtual credits and your in-game finances.
- **Offline saves:** profiles and progress are stored locally, independently of application updates.
- **Presentation:** an animated lobby, original artwork, distinct soundtracks, English and German interfaces, and display and audio settings.

## Download & play

**[Download the current Windows Development build](https://github.com/TeKatz/blackjack-casino/releases/tag/development)**

1. Download the `blackjack-casino-win-x64.zip` asset from the release page, not GitHub's automatic source-code archives.
2. Extract the entire archive into a folder.
3. Launch `BlackjackCasino.NativeShell.exe`.

Requires 64-bit Windows and the Microsoft Edge WebView2 Runtime. The application is packaged as a self-contained .NET build. Internet access is needed for checking and downloading updates, not for ordinary local gameplay.

Player data is stored in `%LOCALAPPDATA%\BlackjackCasino`. Existing profiles and the in-app updater retain their established compatibility identifiers.

> **Development status:** The Midnight Club is actively in development. Full HD (1920 × 1080) and QHD (2560 × 1440) are the current display targets, not a guarantee of final acceptance for every mode. Development builds may contain regressions. A commercial launch date, storefront, price and final distribution method have not been announced. Stable releases remain separately reviewed and explicitly tagged.

## Technology

| Layer | Technology |
| --- | --- |
| Native Windows host and game logic | .NET 10, C#, WinForms, WebView2 |
| Local interface and rendering | React, TypeScript, PixiJS |
| 3D Manor bonus and Midnight Descent | Godot |
| Delivery | GitHub Actions, self-contained Windows packages, verified updates |

This repository is publicly readable, with `dev` as the active development branch and `main` as the integration baseline. The source is not released under an open-source license.

- [Development documentation](https://github.com/TeKatz/blackjack-casino/blob/dev/docs/index.md)
- [Architecture](https://github.com/TeKatz/blackjack-casino/blob/dev/docs/architecture.md)
- [Build and contribution guide](https://github.com/TeKatz/blackjack-casino/blob/dev/CONTRIBUTING.md)
- [Report an issue](https://github.com/TeKatz/blackjack-casino/issues)
- [Release history](https://github.com/TeKatz/blackjack-casino/releases)

## License & community

The Midnight Club is proprietary software. Protected project-owned material is reserved under the [project license](https://github.com/TeKatz/blackjack-casino/blob/dev/LICENSE). Public source visibility is not an unrestricted reuse permission.

Gameplay videos, screenshots, monetized streams and noncommercial fan art are welcome within the [community content policy](https://github.com/TeKatz/blackjack-casino/blob/dev/COMMUNITY-CONTENT.md). The [third-party notices](https://github.com/TeKatz/blackjack-casino/blob/dev/THIRD-PARTY-NOTICES.txt) and [asset provenance](https://github.com/TeKatz/blackjack-casino/blob/dev/docs/development/asset-provenance.md) identify original component terms, which remain unaffected.

## Deutsch

**Ein Club, eine ganze Welt voller Spiele.** The Midnight Club vereint klassische Casinospiele, eigene Spielautomaten, Strategiespiele, Rollenspiel-Elemente, Arcade und entspannte Rätsel in einer atmosphärischen Windows-Spielesammlung. Gespielt wird ausschließlich mit virtueller Währung ohne Echtgeldgewinne. Der Spielstand liegt lokal auf deinem Rechner. Die aktuelle [Development-Version](https://github.com/TeKatz/blackjack-casino/releases/tag/development) befindet sich noch in aktiver Entwicklung. Ein kommerzieller Veröffentlichungstermin und eine Vertriebsplattform stehen noch nicht fest.

---

<p align="center"><strong>THE MIDNIGHT CLUB</strong><br/>The night is yours.</p>
