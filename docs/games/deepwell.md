# Deepwell

Deepwell is an offline mining sandbox in Lobby → Relaxed. Lantern Ridge is a fixed 32-column mine with 56 underground rows, six mineable materials and an amber find in the lower caverns. It fills the width of the viewport and scrolls vertically. Progress carries over when you leave. The miner has no stamina or hunger meter.

## First trip and the journal

The journal guides your first excavation, return, sale and equipment purchase. The starter shaft is under the timber winch, next to the spawn point. Use **A/D** or the arrow keys to walk, **Space** to jump and **W/S** to climb. Hold the pointer on adjacent rock or use **E** to mine in the direction you face, with **E + W/S** to dig vertically. Pointer digging can continue while you walk, jump or climb. The targeting outline and cracks show which nearby cell will break.

The starter line has four segments. Use **R** to feed rope into cleared cells as you climb or dig. Ropes stay in the mine across visits. Emergency return takes the miner and cargo to the permanent starter rope. Use the other ropes for routine travel.

Climb out and travel west to the trading post. Open it with **F** nearby or click the painted building when within reach. Sell individual stocks or unload the backpack to keep ore for later. The first pick costs 24 dw. Gear comes into the journal after the first sale, and the first discovered ore opens the route to infrastructure. All rock is mineable with the starter pick.

## Solar and smelting

The trading post installs solar panels into three fixed bays and the smelter on its fixed pad. Your first panel unlocks the smelter offer. Walk east from the winch to operate the installed smelter, or continue east to inspect and switch individual panels. Each local panel opens with **F** or a click when nearby. Installations and panels remain in place across visits.

Load a batch at the smelter. The panel shows input stock, recipe time, power demand and output. One connected panel cannot run a batch. Production pauses at its current progress when power falls short and resumes when enough panels are connected. Completed ingots go to the warehouse, ready to sell at the trading post. The journal then leads to the slate caverns and the Lantern Heart.

| Equipment or material | Balance |
| --- | --- |
| Backpack | 10 items. Upgrades add 5 and cost 36, 105 and 198 dw |
| Winch | 17 m including the 4 m starter line. Upgrades add 19 m and cost 32, 90 and 175 dw |
| Pick | Base rock time 0.35–1.15 s. Upgrades add half the base work per tick and cost 24, 78 and 162 dw |
| Earth, stone, slate, coal | 2, 3, 4, 5 dw each |
| Copper and iron ore | 8 and 12 dw each |
| Solar and smelter | 30 dw per solar bay with 3 kW when connected. The smelter costs 54 dw |
| Copper ingot | 2 copper ore, 5.5 s, 4 kW. Sells for 27 dw |
| Iron ingot | 2 iron ore, 8 s, 5 kW. Sells for 39 dw |

## Saves and renderer

The native profile has a separate `deepwell.json`. Version 2 adds journal facts. Loading a v1 file preserves the mine, player, ropes, currency, gear, panels, stock and active batch. The migration uses excavation, surviving stock, equipment costs and documented sale premiums to recognize existing progress. Atomic saves preserve batch inputs, progress and completed products together. A replacement still requires confirmation.

The C# Core resolves movement, reach, equipment, purchases, work and progress. React displays the panels and journal. PixiJS animates the painted miner independently of the native tick and uses a bounded cache of terrain strips. Strips use world-aligned material textures and irregular exposed edges over the cavern backdrop. [Art sources](../../src/BlackjackCasino.Assets/Deepwell/README.md)
