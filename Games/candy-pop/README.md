# Candy Pop — original v3 native migration

Recovered from Muhammad Farooq's supplied `candy-pop-v3.zip` (SHA-256
`427efc394166c98f22bae7a8da41efdd0ffe8c1f872d0421f739ada42ef69d74`) and the
corresponding user-supplied `Candy-Pop-V3.html` reference (SHA-256
`aa592a14e4815d8df5d453babd02d0fe4a5367a5610c097c42ce9eb115fa8d18`).
The source archive includes the original React UI, Phaser engine scene, six
candy shapes, frosting, striped candies, color bombs, cascades, ten themes
and 100 level configurations. The original gameConfig.ts is unchanged.
The WebView bundle uses original procedural game graphics; no external art,
remote fonts, music, CDN assets or ad provider are required. The 710x500
cover.webp is a composition of the actual tested source game's candy canvas.
The old SVG catalog placeholder is retained in the directory.

## Build & play
- Tap or swipe adjacent candies to match at least three. A successful match
  costs a move; clear each target before running out of moves.
- All 100 levels are selectable during app testing. Star records and highest
  score are persisted separately per native profile.
- The original standalone 15-minute timer, localStorage and coins-ended
  screen were removed; session time, diamond pricing and persistence are
  exclusively host decisions. The runtime has no network or direct ad calls.
- The optional single +5-move preview reward is hidden unless the native
  host explicitly enables testRewards; it uses only SDK TEST_REWARD_REQUEST
  with reason revive. Refusal leaves the loss screen unchanged; free restart
  remains available. No advertising or currency is simulated or awarded.
- Canvas renderer, unchanged game logic with fixes for stable initialization,
  color-bomb cascades, duplicate special anchors and dead-board reshuffles.
  Explicit board/candy/particle/callout render layers and settled sprite transforms
  ensure moved candies remain fully visible and match their restored checkpoints.
  Input, board fitting and map scrolling support small portrait and landscape.
- Native host's game-specific cover + loading state are the splash screen.
  Pause/resume halts Phaser animation and input; only settled boards are saved.
  Exiting in the middle of a cascade returns to the last settled turn.
- No standalone browser storage migration is attempted, because the new app
  has only a preview card and the old files' localStorage is inaccessible
  to the new app.

To rebuild the bundled JS, CSS and exact 100 level JSON:
```sh
cd candy-pop-v3
npm ci
npm run typecheck
npm run build:offline
```
React and Phaser are distributed under MIT; bundled legal comments and the full Phaser license are preserved. The official pinned Phaser 3.90.0 pre-minified vendor is offline and only packaged once, reducing the combined game JS from 1.73 MB to 1.44 MB. Dependencies are locked (no test browser package is a production dependency).

Local offline Chromium browser test from this directory:
```sh
CHROMIUM_PATH=/path/to/chromium python test_offline.py
```
The test uses the actual common SDK bridge, original Phaser canvas, touch
events, checkpoint reload, winner and next-level flow, pause, separate
fresh-profile baseline, loss/reward decline/approval/one-time cap, small
portrait and landscape sizes. It records zero network requests and page
errors. Native SQLite/profile integration tests pass, including strict per-level validation and separate Arrow Escape/Arrowbud records. Manifest is playable in this isolated QA branch only. Full Android emulator build/launch must pass before merging into main.

See HOST-INTEGRATION.md for the native code contract and CI verification.
