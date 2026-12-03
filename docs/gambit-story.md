# Midnight Gambit · The Last Hand Ledger

The Gambit menu opens a separate offline story. Four champions use the current class rules and card rewards across eleven stations in three chapters. Merchant or shrine, workshop or camp, and camp or Inquisitor change the rooms visited. The Dealer, Clock Emperor and Midnight Prince use their existing encounter formations and signatures.

## State and progression

The native host commits `AppPreferences.GambitStory` and the profile projection in the existing lobby aggregate journal. The classic `Gambit` slot remains independently resumable. Old preferences default to an empty story slot. Each story command carries the V1 request envelope and the last committed story revision. The current page, answers, witness and ending are saved at each step. Entry into each fight captures the initialized run, including all RNG streams and piles. A retry restores that snapshot. Dialogue reads use stable IDs in `LedgerDialogue`.

The global casino ledger has a separate story statistics entry. Victories by class record the best battle count in a single story. Combat time excludes dialogue and caps idle gaps using the existing Gambit activity window. Three global challenges use the standard casino claim record and cosmetic coins. The first completion unlocks the Last Hand title for claim. The casino bankroll receives no story payout.

## Presentation

The story uses a viewport-sized pixel-art stage with locally packaged backgrounds, the saved campaign hero's existing sprite atlas, and a wide bottom dialogue window. A foreground speaker is highlighted while the other character recedes; chapter titles and narration have dedicated compositions. Mara and Nils use the licensed Gothicvania Town animated sprites; the merchant uses a cropped Gipsy idle/dialogue sheet. The three bosses retain their encounter atlases. A conversational counterpart remains visible and subdued during the player's replies. The prologue and epilogue share a composed club interior and furniture layer, with midnight versus dawn lighting; the catacombs, shrine, archive, workshop, Astral Court and town scenes use curated local Gothicvania pixel art. Non-speaking ambience includes a keeper, witness, cleric and blacksmith without adding story choices. Pixi renders bounded atmospheric particles and pointer parallax, while CSS supplies lighting and readable speaker transitions. The sprite animation and Pixi layer respect motion settings, pauses and hidden documents; no runtime network dependency or native progression change. The lamp and ventilation tones are synthesized locally. One-shot cues reuse the bundled rubberduck CC0 RPG sounds listed in the Gambit credits. The battle renderer, class portraits and room UI use the established asset mapping. All choices can be read at the player's pace in German and English. Reduced motion cuts scene animations.

## Acceptance

Core tests play the opening routes and both endings with every class. They cover reloading, exact battle retry, the independent classic campaign, claim replay and an unconfirmed final decision. The native WebView2 smoke enters through the casino tile and the Gambit menu, skips to the opening choice, resumes the saved dialogue and enters the first duel.

The native story smoke also selects the Arcanist, verifies the actual sprite canvas fits the scene above the dialogue box, checks both speaker identities, and verifies the saved hero after resume. Frontend tests cover hero selection precedence, chapter composition and the existing NPC mappings. The story-art manifest records every selected graphic's provenance and checksum. The new artwork is packaged locally, with no new runtime dependency.

## Story campaign catalog

The primary Stories menu action opens a dedicated catalog using the separate story channel. The Last Hand Ledger is the only listed campaign. Its card reflects the existing saved champion, chapter and completion state; opening the card opens the existing campaign menu without sending a start or replace command. Back/Escape navigates from dialogue to the campaign menu, then the catalog, then Midnight Gambit. The catalog is data-driven for future campaign entries, while the current native story slot remains unchanged. The merchant is anchored at a smaller civilian scale and the speech cells no longer contain the detached balloon remnants. The Astral Court uses a uniform same-source pixel panorama rather than mixed rectangular backgrounds.
