# Royal Jewels — original art and audio

The current Midnight Jewels presentation uses six project-authored SVG drawings created programmatically with ChatGPT assistance, under the project's repository license. Each SVG is a standalone transparent vector drawing with a distinct faceted cut, metallic bezel and gold prongs. All six share the same 100 × 100 viewBox and preserve the original native color index: diamond (0), emerald (1), ruby (2), sapphire (3), violet topaz (4), golden garnet (5). The frontend maps these to local aliases via `frontend/shared-assets.json`; board, room cards, results and Living Gallery reuse these same assets.

The audio is synthesized locally by `frontend/src/lounge/royalJewelsSound.ts` with oscillators, short envelopes, chord voicings and bounded simultaneous voices. Selection, swaps, invalid moves, matches, cascades and result cues use no recordings, samples, music files or network requests. Playback honors the sound setting and begins only after a user action.

The former imported CC0 atlas and chime are retired: both source files and their generated runtime aliases are removed from the current revision and future packages. Historical attribution and exact original hashes remain in the previous Git revision; current third-party notices cover material actually distributed. Existing saves and native match rules are unaffected.
