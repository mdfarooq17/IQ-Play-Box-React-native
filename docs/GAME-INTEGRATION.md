# Game Integration Guide
Version 1.0 | For game authors and main-app integrators.

## Required inputs
Original legal source, entrypoint, assets, game identity, orientation, intended platform, control scheme, level data/conditions, demo video or expected user flow, and license/attribution information.

## Procedure
1. Audit source: HTML/JS/TS/CSS, npm dependencies, external URLs, media, game engine versions.
2. Place code and assets under `Games/<stable-id>/`; add README, manifest, levels.json if level-based.
3. Ensure no hidden network runtime dependencies. Bundle all required source/media at build time.
4. Implement SDK adapter: ready/start/pause/resume/checkpoint/finish/error/exit.
5. Add explicit registry entry with stable ID and correct thumbnail.
6. Integrate with RN WebView using packaged safe origin and typed messaging.
7. Connect app-owned progress and entitlement; game cannot write wallet or query Firebase.
8. Test real Android controls, back/pause, lifecycle, high refresh rates, orientation, sound, frame performance, level reset/complete.
9. Review assets/content rights, age policy, accessibility.
10. Mark playable only after tests pass; keep incomplete games Coming soon or hidden.

## Game manifest minimum
```json
{
  "id": "super-drive",
  "name": "Super Drive",
  "version": "1.0.0",
  "engine": "three",
  "entry": "index.html",
  "orientation": "landscape",
  "offline": true,
  "levelsFile": "levels.json",
  "sdkProtocol": "iqplaybox-game/1"
}
```
This is a proposed packaging manifest, not necessarily the legacy TypeScript GameManifest; adapt validator during migration.

## Asset considerations
Avoid licensing uncertainty and external CDN runtime loads. Optimize textures/models/sound without changing source gameplay unintentionally; record provenance and acknowledgements.
