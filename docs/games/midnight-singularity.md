# Midnight Singularity — prototype 02: Galactic Collapse

Open via Chill Lounge → Development · DEV or page two. This replaces the generator economy, but the original v1 local save remains untouched. A separate profile-bound v2 save starts with a black hole of 1,000 fictional mass units and exactly 10^60 additional units distributed across 58 finite bands.

The exact ledger stores swallowed and disk mass as decimal strings of integer milli-units; BigInt prevents cancellation and overshoot. Uncaptured mass is the remainder, not a repeatedly subtracted floating-point total. Energy is earned only as captured material leaves the disk and is spent on six research paths (reach, orbital drag, horizon, efficiency, tides and automatic pulse). The black hole never loses mass through research. The finite bands open in sequence as the previous band is absorbed; the pulse boosts attraction for 12 seconds with 45 seconds cooldown.

Base capture schedule totals 500 hours before disk processing delays or optional acceleration. A numerical run of the model reached exact completion after 500.39 unboosted simulated hours; an aggressive scripted strategy that purchases every affordable research path every 15 seconds and pulses on cooldown took 132.70 simulated hours. These are model results, not measured player playtime; long-term balance remains provisional. Online and offline share identical one-second economic steps (8-hour offline cap), no generators or respawns. There is no prestige in this version.

Pixi renders a deterministic three-arm galaxy, with finite representative markers tied to each band's captured and swallowed fractions. Near material follows a stylized analytic inspiral; the aggregate rate model is not a full gravitational N-body simulation. Rendering cannot mint mass; animation settings or renderer failure do not change progression. The game has a galaxy/core camera toggle, local v2 save, region and band indicators, and no global rewards.

Native profile export does not include this prototype save. Full HD/QHD layout and long-term balance require playtesting.
