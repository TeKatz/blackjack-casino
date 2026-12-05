# Frontend maintenance

The casino keeps its individual React/PixiJS presentations, local CSS cascade and authoritative native game protocols. Shared infrastructure is extracted only when behavior is equivalent.

- `frontend/src/bridge/guards.ts`: common record, safe integer, decimal and hyphenated GUID validators. Game-specific bounds and snapshot validators remain local; Manor V2, Empire V2 and bounded lounge fields retain their own contracts.
- `frontend/src/bridge/transport.ts`: V1 command envelope and listener disposal using the original WebView instance. Existing request correlation, message names, session and revision fields remain unchanged.
- `frontend/src/audio/contextLifecycle.ts`: common optional audio resume and close operations. Per-game synthesis, timing, volume, gesture unlock and ownership stay local.

Run the frontend regression suite and NativeShell WebView2 smoke tests after changes. Browser-only tests cover command envelopes, validation boundaries, listener cleanup and rejected audio operations. Real Windows visual/audio review remains a separate acceptance step.

The first-paint inline loading masks and game-specific CSS intentionally remain unchanged. Extracting these styles into a new shared loading dependency could change first-paint behavior or cascade order; review such changes separately with screenshots and real WebView2 testing.

### Lobby grid compositing

The game thumbnails share a single grid-local PixiJS canvas inside the scrolling game grid. Its coordinate origin follows the grid itself, not the viewport; scrolling is composited with the DOM cards without asynchronous viewport-relative masks. The shell-level ambient renderer remains responsible for banner and shop effects. The grid renderer bounds its backing resolution, resizes with the grid, retains keyed scenes across filters, and pauses when the lobby is hidden. Original artwork and hover scenes are preserved. Midnight Valley shows an Under Construction label and uses a local launch confirmation gate for development access. The gate is not a security or authentication boundary; the offline application remains inspectable.
