# Host integration notes

The branch contains two independently playable modules:
- `Games/traffic`: existing catalog card ID `traffic`, now named **Traffic Escape**, original v9 100 levels; retains existing cover.
- `Games/bus-jam`: distinct ID **bus-jam**, 100 levels, original v3 passenger-sorting terminal. Reuses original v2.3 cover SVG; 3D-style procedurally rendered Canvas, not WebGL.

Both use existing bundle tokens; no bundle generator changes are required. The existing native GameHost supplies per-game cover splash, strict local loading, disabled WebView zoom and native pause. Native integration branch wires these games into the shared host with bounded profile-scoped saves and consent-based preview rewards. Android CI is the release gate.

## Native validator

Native integration copies exports `TrafficCheckpoint`, `BusCheckpoint`, `validTraffic`, `validBus` from module-local `checkpoint-contract.ts` to the current `Templates/native-app/gameStore.ts` (or copy into a new template file and import). Extends existing Checkpoint union with both types. In `valid(state, gameId, count)` dispatches `traffic` and `bus-jam` using the corresponding functions. Preserve existing Arrow Escape/Candy Pop/Arrowbud validators and current branch specifics. Both modules' worst-size bounded snapshots fit the original 1024-character incoming message cap; no need to loosen it. Adds both IDs to the central TEST_REWARD_REQUEST allowlist; existing reasons are `hint` and `revive`, so no new reward type needed. User-approved optional test-only reward, no native production ads, no diamond transaction.

- Traffic checkpoints store original generated ID removals, lives/hints/allowances, stars, local sound setting. An in-progress collision restarts its position but does not restore a spent heart; a completed exit remains removed.
- Bus checkpoints store departed IDs, reserved stand IDs and rider counts; in-flight rider animations settle (full buses depart) on reload, queue reconstructs from deterministic level + boarded prefix. This prevents duplicate score and preserves accepted play actions. The original long/conservative collision-safe route coordination remains.

## Verification

From repository root:
```sh
node --check Games/traffic/game.js
node --check Games/bus-jam/game.js
node Games/traffic/test_contract.mjs
node Games/traffic/test_logic.mjs
CHROMIUM_PATH=/path/to/local/chromium python Games/traffic/test_offline.py
```

Tests use an isolated offline browser and send normal SDK messages. Add per-profile SQLite/receiver validation and Android offline emulator checks in the integration PR; physical handset still unverified. Module-local test covers both games and checks 100 deterministic levels each. Stable layout verified in portrait and landscape after the canvas resize observer settles. The native integration updates gameStore and GameHost; no new bundle generator or production ad behavior. Exact deterministic vehicle counts/capacities validate checkpoint bounds and the browser test catches drift.
