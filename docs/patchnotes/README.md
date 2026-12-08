# Player-facing patchnotes

Create a new uniquely named JSON fragment in this directory for each meaningful player-visible feature, fix, improvement or performance change. Include it in the same commit series as the implementation. Keep the two languages equivalent, concrete and short; describe what players notice, not the implementation. Do not copy raw commit subjects or claim unmeasured speedups.

Example shape:

```json
{
  "schemaVersion": 1,
  "areas": ["dice"],
  "entries": [
    {
      "category": "fix",
      "title": "Smoother dice rolls",
      "titleDe": "Flüssigere Würfelwürfe",
      "description": "The dice animation now ends with the roll sound.",
      "descriptionDe": "Die Würfelanimation endet jetzt passend zum Würfelgeräusch."
    }
  ]
}
```

Categories: feature, improvement, fix, performance, maintenance. Titles are limited to 90 characters, descriptions to 280 characters; both languages are required. Supported area IDs are defined by `AREA_IDS` in [the generator](../../tools/generate_release_notes.py). Use specific affected areas, not general, when possible. Keep previously published fragments immutable; a revision is a new entry in the release delta. Pure internal changes need no fragment.

Development automatically compares the previous published commit and the current build. Stable compares the previous reachable release tag. Only changed fragments from that delta appear. The generator supplements uncovered areas using changed production file paths and commit scopes, including the actual net release delta for merge-only changes. New modes have their own area IDs. Hotline notes name affected subsystems without exposing case spoilers. Only genuine maintenance builds without separate gameplay or presentation changes receive a maintenance entry. Re-running a published Development commit recovers its previous comparison base rather than comparing the commit to itself. Maximum 24 entries; consolidate related notes rather than silently dropping them.

The same structured entries power both the offline News panel and the bilingual GitHub release description. No API key, AI service, or runtime network access is required. This is deterministic automation, not a general-purpose language model: detailed descriptions must be written with the corresponding code change. To preview, run from the repo root:

```sh
python tools/test_player_news.py
python tools/generate_release_notes.py --version 1.0.0-dev.1 --channel development --previous-ref PREVIOUS_COMMIT --output-json artifacts/release-notes.json --output-markdown artifacts/release-notes.md
```

Release checks validate the generated notes through the real native lobby and the final ZIP. Do not repoint the published release manually to update patchnotes.
