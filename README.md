# IQ Play Box — React Native

**Prototype** · The React Native template includes on-device SQLite player profiles, game search, preview cards and a test diamond wallet per player. Glow Grid is a free offline game with 12 levels and per-player saves. The Arrow Escape 2D v3 source adds 30 offline puzzles through the common WebView host, with profile-scoped saves and temporary free testing. The other 13 cards remain previews; 3D Arrowbud is a separate future migration. Favorites persist per player. Firebase and ads remain pending. Each Games subfolder owns its game.json and cover. Scripts/catalog.mjs packages artwork for the native build.

IQ Play Box is an **offline-first multi-game mobile application** built with React Native. Bundled HTML5, JavaScript, TypeScript, Phaser.js and Three.js games communicate with the native app through a shared Game SDK. The optional Firebase backend supports authentication, analytics, admin configuration, notifications, online activities and issue reports. AdMob is centralized at the native application layer.

- **Android package:** `com.skyfartechdigital.iqplaybox`
- **Firebase project:** `iq-play-box-sftd`
- **Developer:** Muhammad Farooq / SkyFarTech Digital
- **Legacy reference:** https://github.com/mdfarooq17/IQ-Play-Box

## Documentation index

| File | Purpose |
| --- | --- |
| [PRD.md](PRD.md) | Product requirements and user journeys |
| [REQUIREMENTS.md](REQUIREMENTS.md) | Testable functional and nonfunctional requirements |
| [DESIGN.md](DESIGN.md) | UI, UX and visual direction |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Architecture, modules and boundaries |
| [GAME-SDK.md](GAME-SDK.md) | SDK contract and game integration lifecycle |
| [BACKEND-AND-ADS.md](BACKEND-AND-ADS.md) | Firebase and AdMob integration plan |
| [RULES.md](RULES.md) | Security, engineering and business rules |
| [DEVELOPMENT-PLAN.md](DEVELOPMENT-PLAN.md) | Delivery phases, acceptance gates and risks |
| [MIGRATION.md](MIGRATION.md) | Source-to-target migration map |
| [DATA-MODEL.md](DATA-MODEL.md) | Local and cloud schema planning |
| [TESTING.md](TESTING.md) | Test strategy and release gates |
| [DECISIONS.md](DECISIONS.md) | Decision log and open questions |
| [docs/ADMIN.md](docs/ADMIN.md) | Admin application requirements |
| [docs/FIREBASE-SETUP.md](docs/FIREBASE-SETUP.md) | Beginner-friendly Firebase setup checklist |
| [docs/GAME-INTEGRATION.md](docs/GAME-INTEGRATION.md) | Per-game integration checklist |
| [docs/RELEASE.md](docs/RELEASE.md) | Android/iOS build and publish guidance |
| [docs/SECURITY-PRIVACY.md](docs/SECURITY-PRIVACY.md) | Privacy, abuse resistance and child safety |
| [skills/iq-play-box-development/SKILL.md](skills/iq-play-box-development/SKILL.md) | Reusable development workflow instructions |

## Development rules

1. Preserve the old repository as reference; write new code only in this repository.
2. Keep core gameplay and bundled games usable without the internet or Firebase.
3. Treat the old web UI as a **design reference**, not copy-pastable React Native UI.
4. Never let a game directly change diamonds, show ads or access Firebase credentials.
5. Keep per-game prices admin-configurable with versioned local cache and offline fallback.
6. Record open decisions in [DECISIONS.md](DECISIONS.md) and update affected docs alongside code changes.
7. Do not claim that a documented feature is implemented until it passes its acceptance tests.

## Start here

Read [DEVELOPMENT-PLAN.md](DEVELOPMENT-PLAN.md), [PRD.md](PRD.md), [ARCHITECTURE.md](ARCHITECTURE.md) and [MIGRATION.md](MIGRATION.md) before adding source code. See [Android preview testing](TESTING.md#android-preview) for the test APK and offline checklist.

The player form uses four age groups and five avatars. Activities includes a 12-question offline skills check per age group. Completion earns five trial diamonds once per local day per player. Local logout returns to the picker and preserves saves.
