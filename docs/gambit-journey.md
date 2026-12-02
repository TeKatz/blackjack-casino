# Midnight Gambit journey map

The native Gambit engine now generates an immutable, seed-derived route graph for each run. Three acts still contain six encounters each. Each act has three lanes, two or three adjacent choices at most after a normal room, and a single final boss. Opening and third rooms guarantee combat; other rows mix merchants, camps, events and fights. A route choice is restricted to the next connected node by the native engine, not by the frontend.

Map generation uses a separate deterministic seed; combat randomness cannot reroll the graph. The save records the original map seed, the selected node IDs and the migration offset. Existing campaigns are migrated from their current position: already visited room types and choices already offered are preserved; the remaining graph is generated at the first new action. Older room history is displayed separately. No reset of decks, gold, health or relics is required.

The map is also available in the Journey dialog. It displays the selected path, immediately selectable rooms, future routes and inaccessible branches. Only a connected room can be entered, even if a forged UI command supplies another node ID.
