# The Midnight Club

<p align="center">
  <img src="src/BlackjackCasino.Assets/Empire/rooms-atlas.png" alt="The Midnight Club — illustrated casino rooms" width="720" />
</p>

**An atmospheric, offline single-player casino and game collection for Windows.**

[![CI](https://github.com/TeKatz/blackjack-casino/actions/workflows/ci.yml/badge.svg?branch=dev)](https://github.com/TeKatz/blackjack-casino/actions/workflows/ci.yml) [![Development](https://github.com/TeKatz/blackjack-casino/actions/workflows/development-release.yml/badge.svg?branch=dev)](https://github.com/TeKatz/blackjack-casino/releases/tag/development)

Play classic table games, original slot machines, puzzles, management games and an action roguelite in one connected experience. **The feature list below reflects the current Development build.** Everything uses **virtual credits**: no real-money gambling, payments, account registration, ads or online connection are required to play.

## Games

| Experience | What to expect |
| --- | --- |
| **Blackjack** | Classic Blackjack with configurable table rules, solo play and AI opponents, including splitting, doubling, insurance and surrender. |
| **Roulette** | Casino roulette with a shared virtual bankroll. |
| **Midnight Reels** | A classic three-reel slot machine. |
| **Sunset Ruby** | Five-reel elephant-themed slot with Ruby wilds and a hold-and-respin Elephant Bonus, entered under Slots in the left navigation. |
| **Midnight Manor** | A gothic five-reel slot with free spins and an interactive, integrated **3D Escape the Manor** bonus. |
| **Neon Vault** | A futuristic 1,024-ways video slot with expanding Wilds, jackpots and Vault Break features. |
| **Nine Lives** | A cat-themed slot with Pounce Wilds and bonus spins. |
| **Midnight Dice** | A Kniffel-style dice game, casually or at paid tables against AI. |
| **Midnight Merge** | Restore a casino room by room through matching, deliveries and unlockable renovations. |
| **Midnight Valley** | Persistent cozy pixel-art farming across five connected areas, with voluntary sleep, expandable storage, local commerce and an in-game Asset Lab with a visual library, workspace undo/redo and animation tools. [Details](docs/midnight-valley-prototype.md). |
| **Casino Empire** | Grow a casino with a satisfying chip-stack clicker, twelve evolving buildings and prestige. |
| **Chill Lounge** | Ten activities: Sudoku, Solitaire, Word Search, Memory, Jigsaw Puzzle, Tales from the Backroom, **Midnight Bastion** tower defense, **Midnight Sweep** minesweeper, **Midnight Nonograms** and **Midnight Mahjong**. |
| **Arcade** | 21 small skill-based games with independent high scores and challenges. |
| **Midnight Descent** | A separate Godot action roguelite with dungeon exploration, combat, character builds, relics and bosses. |

## Beyond the games

- **One virtual casino bankroll** for wagering modes, with a separate incremental clicker economy in Casino Empire.
- **Long-term progression:** levels, Prestige, seasonal rewards, challenges, daily bonuses and player statistics.
- **Customization and collecting:** cosmetic Coins, unlockable titles and frames, shop items, the **Collector's Album** and Casino Vault.
- **Designed for offline play:** locally bundled game artwork, sound and music; progress is saved on your computer.
- **English and German** interface support, with ongoing translation work for some larger story content.
- **Modern Windows presentation:** responsive casino lobby and game interfaces, animations, audio settings and fullscreen support.

## Download and play

Get a packaged Windows build from **[GitHub Releases](https://github.com/TeKatz/blackjack-casino/releases)**. The currently available package is the **Development pre-release**; a native Stable build has not yet been publicly tagged. A GitHub *Source code* archive is **not** a playable build.

1. Download the Windows `blackjack-casino-win-x64.zip` package for your chosen release.
2. Extract it to a normal folder, keeping its contents together.
3. Launch **`BlackjackCasino.NativeShell.exe`**.

The game is distributed as a self-contained Windows application. It uses the Microsoft Edge **WebView2 Runtime** for its local interface. Internet access is not required for ordinary gameplay; checking for and downloading updates does require a connection.

**Release channels:** [Development](https://github.com/TeKatz/blackjack-casino/releases/tag/development) provides the currently published native casino and may contain regressions. Stable is reserved for explicitly reviewed, tagged builds and is not automatically published from Development. The in-game updater checks your selected channel and verifies downloaded packages before installation.

Player profiles are stored separately from the application files under `%LOCALAPPDATA%\BlackjackCasino`. Existing NativeShell profiles and imported saves are preserved during updates. Back up that folder before testing experimental builds or making manual changes to saved data.

## Technology and project documentation

The casino uses **.NET 10 / C#** for game logic, payouts, progression and saved transactions. A native **WinForms/WebView2** host displays locally bundled **React, TypeScript and PixiJS** interfaces; Godot powers Midnight Descent and the Manor 3D bonus. Both `dev` and `main` now contain the WPF-free native host. Publishing a new native Stable release remains a separate, explicitly tagged and validated step.

For contributors and curious players:

- **[Documentation hub](docs/index.md)** — gameplay guides, architecture, save behavior and historical design notes.
- **[Architecture](docs/architecture.md)** — C# authority, local browser security and recovery.
- **[Contributing and building](CONTRIBUTING.md)** — Windows SDK requirements, build steps and tests.
- **[Asset pipeline and provenance](docs/development/asset-pipeline.md)** — offline assets, source ownership and packaging checks.
- **[Releases and branches](docs/branching-and-release-policy.md)** — Stable and Development delivery.

## License and community content

The Midnight Club is proprietary software — all rights reserved for protected project-owned material. This public repository is available for viewing and GitHub's permitted forking functionality; it is not an open-source license grant. Lawfully obtained official builds may be played for personal use. Monetized gameplay videos and streams, screenshots and noncommercial fan art are permitted under the separate community policy.

- [Project license](LICENSE) — bilingual scope, reservations and statutory exceptions.
- [Community content policy](COMMUNITY-CONTENT.md) — gameplay, streaming, fan art and monetization.
- [Third-party notices](THIRD-PARTY-NOTICES.txt) — original component licenses remain in effect.

Commercial end-user terms and the privacy notice are separate release requirements.

**The Midnight Club is a fictional play-money game. Virtual credits have no cash value.**
