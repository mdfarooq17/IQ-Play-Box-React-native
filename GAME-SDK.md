# IQ Play Box Common Game SDK
Version 1.0 specification | Adapt existing `@iqplaybox/game-sdk` v0.1.0 rather than replacing without audit.

## Role
Games stay independent source modules; only the host controls identity, entitlements, diamonds, ads, global navigation, analytics consent, persistent progress and Firebase. Support HTML/CSS/JS/TS, Phaser.js and Three.js through a common browser-side bridge.

## Package convention
```text
Games/super-drive/
├── game.json            # stable ID, title, version, engine, age, orientation
├── index.html
├── src/                 # *.js or *.ts, build as needed
├── styles.css
├── levels.json          # when level-based
├── assets/              # bundled local art, sounds and 3D models
└── README.md            # controls, builds, limitations, licensing
```
Game IDs must remain stable across versions; never conflate name and ID. Manifest records no wallet value or security entitlement.

## Message envelope (proposed v1)
```ts
type GameMessage = {
  protocol: 'iqplaybox-game/1';
  sessionId: string;
  gameId: string;
  messageId: string;
  type:
    | 'GAME_READY' | 'GAME_STARTED' | 'GAME_PAUSED' | 'GAME_RESUMED'
    | 'SCORE_CHANGED' | 'LEVEL_COMPLETED' | 'GAME_COMPLETED'
    | 'CHECKPOINT_SAVE' | 'GAME_ERROR' | 'EXIT_REQUEST'
    | 'HOST_PAUSE' | 'HOST_RESUME' | 'HOST_SETTINGS' | 'HOST_ACK';
  payload?: unknown;
};
```
Validate type, payload schema, active session, gameId, size limit and monotonic/unique message IDs on both sides. Reject messages from unknown sessions. Never evaluate script received through a message.

## Lifecycle requirements
- Host creates one session and loads a locally packaged game.
- GAME_READY only after assets/game setup completes. Host starts play only when ready.
- Host can pause/resume and request a checkpoint; game responds safely in both orientations.
- Completion is idempotent; score is information, **not** a direct diamond credit request.
- Exit destroys timers, sound, physics world, listeners, WebGL contexts and storage handles.
- Crash or failed mount returns user to safe game-detail/home state.
- WebView and native AppState use the same pause semantics; rotate only by game-specific orientation request.

## Public host-facing methods (illustrative)
```ts
IQPlayBox.game.ready();
IQPlayBox.game.start();
IQPlayBox.game.pause();
IQPlayBox.game.resume();
IQPlayBox.game.complete({score: 100, levelId: '1'});
IQPlayBox.progress.save({levelId: '1', checkpoint: {}});
IQPlayBox.analytics.track('level_completed', {levelId:'1'});
IQPlayBox.ads.requestRewarded(); // host decides whether allowed
IQPlayBox.navigation.exitGame();
```
Actual SDK names and types will be finalized against legacy API. A game may request an ad opportunity, not directly show AdMob or award diamonds.

## Game registration
1. Implement manifest with id, version, engine, orientation, entrypoint, age/capabilities.
2. Bundle assets and game source at build time, with content checks and license review.
3. Register ID -> local entrypoint and lazy-load metadata.
4. Validate SDK contract, startup, pause, resume, score, duplicate results, checkpoint, cleanup, offline, orientation.
5. Add thumbnail and game detail; mark playable only after tests pass.
6. Document game-level limitations in README.

## Compatibility
Keep bridge protocol version separately from game version and SDK semantic version. Add adapters or migrations for older modules. Use stable canonical game IDs and preserve saved progress when reorganizing file paths. No runtime downloading executable HTML/JS game bundles.

## First implementation

The legacy SDK defines game identity, orientation, categories and lifecycle states. Glow Grid uses those concepts with the local WebView transport. It has its own stable ID. Old browser game modules still need adapters.

Scripts/bundle-game.mjs embeds the manifest, level data, styles, game logic and SDK/bridge.js into gameBundle.ts. No remote game URL is accepted. The host creates a new session and inserts only validated numeric checkpoint data and host configuration. Game-specific checkpoint validation supports Glow Grid and Arrow Escape (2D). The manifest-keyed bundle registry selects the correct game per card and preserves the existing SQLite owner/game key.

1. After rendering, the game calls IQPlayBox(config, {pause}) and sends GAME_READY.
2. The host posts HOST_RESUME or HOST_PAUSE. Backgrounding pauses until an explicit resume. Each direction numbers messages from "1" per session.
3. The game saves level, moves, score and a 9-bit tile mask after each change via CHECKPOINT_SAVE. A mask of 511 restores the results screen. Scores never grant currency.
4. The host queues SQLite writes in order and drains received saves before exit. Invalid messages are dropped. GAME_ERROR, startup timeout and process failure show an exit option.

Arrow Escape's optional hint/restart/revive sends TEST_REWARD_REQUEST through the same host; the host shows explicit test-only approval and sends HOST_TEST_REWARD. No ad network or diamond transaction is triggered. All playable game cards currently launch free for testing; configured prices remain in manifests for the future entitlement system. Analytics, production ads, other engines and cloud saves remain pending.
