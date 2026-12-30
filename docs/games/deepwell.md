# Deepwell

Lobby → Relaxed → Deepwell opens Lantern Ridge, a persistent offline mine. The world is 32 columns wide and scrolls vertically through 116 rows. The opening seams, slate caverns and Lantern Heart keep their original coordinates. Below them, a basalt fault leads into granite galleries and then through obsidian and dense bedrock to the violet survey relic.

## First trip and the journal

Walk with **A/D** or the arrow keys, jump with **Space** and climb with **W/S**. Enter under the winch. The surrounding surface protects the buildings and acts as a continuous walking floor. Hold the pointer on a rock face, or use **E** with **W/S** to dig vertically. Pointer digging can continue while walking, jumping or climbing. The target marker and cracks show the active cell.

Toggle the winch feed with **R**. It pays out rope into cleared cells as you dig or climb. The starter winch supports 17 m including four installed segments. Upgrade it for longer trips. The contextual journal introduces movement, mining, rope, first sale, equipment, ore and solar. Press **J**, or use the pause menu, to review current and completed goals. Settings lets you rebind every gameplay key per profile, shows conflicts and restores the defaults. The tutorial and HUD show the current bindings. The pause menu contains emergency return.

Return west to the trade cabin. **F** or a click opens nearby buildings and machines. Sell backpack cargo or choose a single stored unit to sell. The stock you keep for components stays available to the workshop. The first pick costs 24 dw and the first backpack and winch upgrades cost 36 and 32 dw. Copper and iron ore sell for 8 and 12 dw each. No stamina or hunger applies.

## First power and production

The trade cabin installs solar panels and the smelter on fixed pads. One 30 dw panel provides 3 kW. The smelter costs 54 dw and uses 4 kW for copper or 5 kW for iron. Operate the smelter and each panel locally. A batch reserves two ore and pauses in place when power is insufficient. When the crafting storage is full, a finished batch waits for a free slot before releasing its ingot. Copper takes 5.5 seconds and sells for 27 dw per ingot. Iron takes 8 seconds and sells for 39 dw per ingot.

The first ingot sale opens the workshop, west of the winch. Keep a supply of stone, copper and iron for the expedition. The trade cabin and restored depots sell replacement raw ore at 13 dw per copper and 20 dw per iron, delivered to the backpack. The premium separates insurance purchases from mining profit.

## The lower expedition

Recover the Lantern Heart in the slate cavern, then turn west into its side chamber to find the damaged station. The lower station has an east alcove off the granite gallery. Both have level short platforms beside the shaft. Bring eight stone, one copper ingot and one iron ingot to restore it. Repairing a station unlocks local trade, warehouse and fabrication, enables its charging pylon and adds 32 m of rope. The emergency-return dialog can take you to the most recent restored station above you or directly to the surface while retaining cargo.

Fabricate two copper windings from two copper ingots. One winding and one iron ingot make a power cell. The cell, the second winding and another iron ingot make the laser drill. Press **L** to swap tools. Only the laser cuts the hard basalt and later layers. Targets must lie in a straight line with clear space to the rock face. The drill begins with a 2 m reach and 240 charge. It draws four charge per productive tick and automatically gains six per tick when nearby a powered pylon, or near the surface winch with 3 kW of surplus solar. Holding a tool against blocked space or a full pack draws no charge.

Bind the recovered Lantern Heart once at a workshop for +100 charge and −1 charge per productive tick. Reach, capacity, efficiency and drilling speed each have two upgrade levels. Restore the lower station with three basalt, one winding and one iron ingot. Find the unique survey relic below the obsidian galleries, then use two violet crystals and one winding to calibrate the beacon at a workshop. The journal records both unique discoveries.

## Crafting storage

The trading post and repaired depots share 12 slots for ingots and crafted parts. Withdraw or deposit an individual item or an entire stack that fits. Equipment upgrades at 45, 110 and 210 dw each add 12 slots. The workshop spends ingredients atomically from the same storage and the backpack and lists each cost and upgrade effect. Smelter and workshop outputs use this storage, including a slot freed by consuming a stored part. Raw ore and excavated rock use backpack capacity.

## Saves and rendering

Version 4 migrates earlier profile saves with their economy, tunnels, installed ropes, depot repairs, batch state and recovered Heart. The side rooms only add open space. Their redundant excavated coordinates are normalized. Any previous raw warehouse stock can be sold or withdrawn and all over-capacity processed stock is preserved. Damaged surface tiles are restored and any miner occupying a filled surface tile is lifted onto the walking surface. Cargo and legitimate tunnels under the restored surface remain. Deepwell has its own fictional credit balance and stores transactions atomically in `deepwell.json`. Bindings are saved separately in the profile’s `deepwell-controls.json`.

Native C# owns the mine simulation and save. React runs local station panels. PixiJS draws only bounded visible terrain strips and animates sprites independently from the native tick. Reduced Motion quiets ambient movement and cosmetic effects. [Art sources](../../src/BlackjackCasino.Assets/Deepwell/README.md)
