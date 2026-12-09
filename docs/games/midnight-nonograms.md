# Midnight Nonograms

The Pixel Atelier contains 25 existing uniquely solvable puzzles in five collections (5×5 through 25×25). All are selectable, with separate saved marks and permanent completion records. The native puzzle studio remains authoritative for moves, hints, completion and persistence. Left click uses the selected fill/cross/erase tool; right click toggles a cross; keys 1–3 switch tools. Matching clue lines are indicated from visible marks only. The temporary cell preview is reconciled with the next native snapshot and never grants completion or rewards.

The full clue grid fits the available table area on release viewports, without shrinking every puzzle to a fixed cell size. The completion card displays the solved image and offers replay, next puzzle and the library. Existing puzzle definitions and save IDs are unchanged.

Twenty bilingual challenges use distinct completed boards, five size collections, hint-free clears and clears without hints or corrections. Corrections are additional mark changes beyond the final nonempty cells; marking an empty square with a cross once does not disqualify a clean clear. Completion and quality records survive replay and are synchronized into the native profile for central reward claims. Past completion records count; quality can be reconstructed only when a qualifying completed run remains available.

Windows WebView2 regression covers all 25 boards at 1920×1080 and 2560×1440. Manual visual acceptance remains separate.

Large (20×20 and 25×25) boards use the full-height workspace, with the heading and tools moved into the side panel. Hover uses two pointer-transparent overlays rather than React state or per-cell class updates. Unchanged cell components are memoized; rapid input is queued as absolute marks and reconciled with revision-checked native batches of up to 128 edits. In-progress batches keep durable atomic preference saves but do not rewrite the unrelated profile; completion still uses the normal persistence path. Rejected requests discard unconfirmed previews and display the native error.
