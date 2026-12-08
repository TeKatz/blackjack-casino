# Imported CC0 music

These four imported audio tracks are normalized MP3s in the source asset folder:

| File | Plays in | Source file |
| --- | --- | --- |
| `midnight-manor.mp3` | Midnight Manor gameplay | `forest.ogg` |
| `chill-lounge.mp3` | Chill Lounge hub/menu only; activities retain original score | `07 HoliznaCC0 - Glad To Be Stuck Inside.mp3.ogg` |
| `lobby.mp3` | Main casino lobby, not the Blackjack table | `03 HoliznaCC0 - Pretty Little Lies.mp3` |
| `midnight-dice.mp3` | Midnight Dice gameplay | `02 HoliznaCC0 - Everything You Ever Dreamed.mp3` |

Two OGG/Vorbis sources were transcoded to MP3 for built-in Windows playback.
The two source MP3s were left unchanged.

The NativeShell project copies present `*.mp3` files to `Music/Licensed/` under
the build and published application directory. If a track is absent or fails
to open, the original synthesized soundtrack remains available. The existing
music toggle, per-area volume and area exit cleanup apply to these tracks.
The music is not downloaded at runtime.

## Source and license inventory (2026-12-08)

| Packaged track | Work / artist | Source | Selected license |
| --- | --- | --- | --- |
| midnight-manor.mp3 | Creepy Forest (F) — Augmentality (Brandon Morris) | https://opengameart.org/content/creepy-forest-f | CC0-1.0 (also offered under OGA-BY 3.0) |
| chill-lounge.mp3 | Glad To Be Stuck Inside — HoliznaCC0 | https://freemusicarchive.org/music/holiznacc0/lo-fi-and-chill/glad-to-be-stuck-insidemp3/ | CC0-1.0 |
| lobby.mp3 | Pretty Little Lies — HoliznaCC0 | https://freemusicarchive.org/music/holiznacc0/lo-fi-and-chill/pretty-little-lies-1/ | CC0-1.0 |
| midnight-dice.mp3 | Everything You Ever Dreamed. — HoliznaCC0 | https://freemusicarchive.org/music/holiznacc0/lo-fi-and-chill/everything-you-ever-dreamed/ | CC0-1.0 |

Artist album: https://holiznacc0.bandcamp.com/album/lofi-and-chill . CC0 legal text: https://creativecommons.org/publicdomain/zero/1.0/ . All four source recordings were independently matched to the shipped MP3s in the [audio comparison report](../../../../docs/development/audio-comparison.json). Lobby and Midnight Dice are byte-identical to their source MP3s. Midnight Manor and Chill Lounge match across the full duration, with 0.99994 and 0.97398 median waveform correlation and corroborating Chromaprint fingerprints, respectively. No audio bytes were changed by this audit. Preserve voluntary attribution in the central credits.
