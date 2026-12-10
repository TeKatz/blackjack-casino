# Midnight Jewels — playable prototype

An offline Match-3 game in the Chill Lounge. Three fixed-seed rooms introduce a score objective (Emerald Room), emerald/ruby collection (Ruby Chamber) and score plus ruby/sapphire collection (Sapphire Suite). There are no lives, entry fees, boosters, time limits, ads or purchases. Win a room to unlock the next; repeated attempts use the same initial seed, and earned stars and best scores stay in the current player profile. The prototype intentionally omits special gems, blockers, daily/endless modes, central statistics, challenges and Mastery until the core game feel has been accepted.

## Mechanics and presentation

Swap orthogonally adjacent gems by click or drag. Horizontal and vertical runs of three or more are counted once at intersections. Invalid swaps do not advance the RNG or consume moves. A valid swap costs one move; matched gems disappear, remaining gems fall, and new ones fill the columns. Each subsequent cascade multiplies the 50 points per cleared gem by its chain number. A dead board reshuffles deterministically without costing another move. Wins take priority over exhausted moves. The starting boards are match-free and have legal moves. Core owns all game state, progression, score, RNG and level goals.

Every valid move and campaign result is committed through the existing native player aggregate journal. The versioned bridge sends authoritative intermediate frames and final snapshots; browser animations cannot change results. Stable gem identities enable smooth swaps and falling animations, while atlas frame rotation, particles, selection/hover, rejected-swap feedback, animated scores, combo displays and the original resonant chime remain presentation-only. Motion and sound settings are respected independently. UI is designed for both target desktop resolutions, with a square bounded board and responsive side panels. The actual graphical feel and difficulty require manual acceptance.

## Art and verification

[Rotating Jewels by KillGorack](../../src/BlackjackCasino.Assets/Jewels/README.md) supplies the six authentic gemstone cuts and OGG effect under CC0. The assets are unchanged and tracked in the canonical asset directory. All three room seeds have deterministic winning paths covered by a greedy solver test; this demonstrates playability, not difficulty balance. Native and frontend tests check the bridge, match and gravity behavior, campaign, resume, real geometry and navigation.
