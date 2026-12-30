# Deepwell

Deepwell is an offline mining sandbox in Lobby → Relaxed. Lantern Ridge is a fixed, 32-column mine with 56 underground rows, six mineable materials and a find in the lower caverns. The map uses metres as its logical tile units. It fills the width of the viewport and scrolls vertically. Progress carries over when you leave; there is no clock, reset, hunger or character energy.

## First trip

The starter shaft is under the winch, next to the spawn point. Its four attached rope segments show how to climb. Use **A/D** or the arrow keys to walk, **Space** to jump and **W/S** to climb. Hold **E** to mine in the direction you face or **E + W/S** to dig up/down. You can also hold the pointer on an adjoining rock face. Fracture marks show how long the selected face takes to clear.

Press **R** to engage the winch. It anchors a rope at your position, then feeds the next segment along the shaft as you climb or dig. Ropes stay in the mine, including across saves. Press **B** at ground level to open the station. Emergency return brings you and your cargo to the surface if you have fallen past a rope or run out of length.

For the first upgrade, fill one backpack along the starter shaft, climb to the surface and sell enough material to buy the first pick. Use **Unload backpack** or sell individual stocks to retain ore for smelting. The Warehouse and backpack columns show which stock each sale covers. A per-material sale includes that material from both. The station can be opened from anywhere at ground level.

## Prototype balance

| Item | Starting value or price | Notes |
| --- | ---: | --- |
| Backpack | 10 items | Upgrades cost 36, 105 and 198 dw; each adds five |
| Winch | 17 m total, including the 4 m starter line | Upgrades cost 32, 90 and 175 dw; each adds 19 m |
| Pick | 0.35–1.15 seconds per tile | Upgrades cost 24, 78 and 162 dw; each adds half the base work per tick |
| Earth / stone / slate / coal | 2 / 3 / 4 / 5 dw each | Every mined tile produces one unit |
| Copper / iron ore | 8 / 12 dw each | Starter pick can mine both |
| Solar | 30 dw per installed panel | Three fixed surface bays, 3 kW per connected panel |
| Smelter | 54 dw | One installed batch at a time; inputs come from storage first, then backpack |
| Copper ingot | 27 dw | 2 copper ore, 5.5 seconds, 4 kW; ore sells for 16 dw |
| Iron ingot | 39 dw | 2 iron ore, 8 seconds, 5 kW; ore sells for 24 dw |

With one connected panel, a loaded smelter waits for power. Two panels support either recipe. Switch panels off and on to disconnect or reconnect them. The progress bar retains partial work while the batch is underpowered. Production also runs during active underground play. It pauses in the pause menu, when the window is inactive and between visits. Completed batches place one ingot in the warehouse without a separate collection step.

## Storage and extension

The native C# Core has the authoritative movement, mining, rope, recipe, power and transaction rules. React renders the lobby subroute, station interface and Canvas 2D viewport. The rock renderer caches visible five-row strips and invalidates only strips touched by mining. Art, text and synthesis work offline.

The profile owns a separate `deepwell.json` save under its existing native profile directory. Its schema version and fixed map ID are independent. The map is code data and the save contains coordinates for excavated cells and ropes, player position, gear, stock, funds, solar slots, machine progress, discovery and the local sound preference. Atomic save replacement preserves together the charged materials, batch and output. Active play autosaves, and station transactions, the discovery and completed batches take checkpoints. New Game explicitly confirms replacement of an existing slot. Invalid data disables Continue and remains on disk unless replaced by a confirmed New Game.

Future depths should retain the authored rows and coordinates in this map ID or register a new compatible world ID. Resolve new recipes and machines by stable IDs and use an explicit schema upgrade when adding required save data. Oil, generators, industrial chains and lifts are future extensions.
