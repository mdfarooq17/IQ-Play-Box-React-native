# Legacy-to-React-Native Migration Map
Version 1.0 | Source repo: https://github.com/mdfarooq17/IQ-Play-Box (read-only).

## Verified starting point (from repository inspection)
- Old project: React + TypeScript + Vite mobile-web UI preview.
- Legacy `apps/mobile-android`: Java single-Activity local WebView test app, package `com.skyfartech.iqplaybox`. It is NOT production React Native.
- Existing shareable foundation: `packages/game-sdk`, `game-registry`, `game-host`, `domain`, `storage`, `platform`, design system, game packages, Game Lab.
- `apps/mobile-web/src/App.tsx` controls browser routes and local preview, `screens.tsx` contains screen views, `FirstRun.tsx` contains splash/onboarding.
- `app-state.ts` uses browser `localStorage`; `GamePassDialog.tsx` uses coin-per-minute unlocks.
- No production Firebase, persistent native SQLite wallet, production AdMob, iOS native project or full admin app in old repo.
- Registered game modules exist beyond old README summary, but runtime completeness **must be audited per module**. No automatic claim that they are finished.

## Migration mapping
| Old source | Destination/approach | Policy |
|---|---|---|
| `apps/mobile-web/src/App.tsx` | RN navigation + feature controllers | Rebuild DOM/browser history mechanics |
| `apps/mobile-web/src/screens.tsx` | RN screens/components | Recreate UI, not copy JSX DOM elements verbatim |
| `App.css`, visual assets, design system | RN theme/tokens/assets | Preserve look, replace CSS unsupported by RN |
| `FirstRun.tsx`, `kid-profile.ts` | First run + multi-profile service | Extend to multiple stable IDs; optional login |
| `app-state.ts` | SQLite repository + Zustand/React state | Migrate preview data only with explicit compatibility path |
| `GamePassDialog.tsx`, `game-access.ts` | Diamond price/unlock UI + wallet ledger | Remove timed coin-pass implementation |
| `packages/game-sdk` | Framework-independent core | Preserve manifest/lifecycle/result contracts |
| `packages/game-registry` | Game catalog registration | Preserve canonical game IDs |
| `packages/game-host` | Native WebView host coordinator | Adapt HTMLElement mounting to bridge |
| `packages/games/*` | Local bundled games | Build/QA each module, preserve assets/license |
| `apps/game-lab` | Developer-only Game Lab (optional retain) | Keep separate from shipped product |
| `apps/mobile-android` | Replace with RN Android project | Never copy old package ID/test signing |
| Old docs | Historical design/reference | Current docs supersede conflicting coin/timer decisions |

## Compatibility audit checklist
1. Inventory actual game folders, SDK manifests, build output, thumbnails and levels.
2. Identify games with localStorage, browser APIs, external CDN links, missing assets or hardcoded dimensions.
3. Check canonical ID stability before moving folders.
4. Test onboarding, cards, favorites, search and detail routes against screenshots.
5. Map each old persistence key/format and decide whether real migration is needed; do not silently erase users' data.
6. Test audio focus, Android back, pause/resume, rendering, keyboard/gesture handling and orientation.
7. Use one game vertical slice before batch migration.
8. Link per-game QA results and limitations to integration tracker.

## Migration safety
No modifications to old repository, no unreviewed bulk copying, no secrets, and no claim of production readiness until tested. New package identity is `com.skyfartechdigital.iqplaybox`.
