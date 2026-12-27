# System Architecture
Version 1.0 | Offline-first, native shell plus packaged HTML5 games.

## System boundaries
```text
React Native Android/iOS App
  ├─ Screens, navigation, profile selector
  ├─ Local SQLite + settings/cache + wallet ledger
  ├─ Game Catalog / entitlement / session orchestrator
  ├─ React Native WebView <=> typed Game SDK message bridge
  │    └─ Bundled HTML5/JS/TS/Phaser/Three.js Games
  ├─ Native AdMob service (test/disabled/approved production)
  └─ Optional Cloud adapters
       ├─ Firebase Auth (optional email identity)
       ├─ Firestore (games prices, activities, reports, admin metadata)
       ├─ Remote Config (app update flags and global settings)
       ├─ Analytics / Crashlytics / Messaging
       └─ Admin Web + future Admin Mobile (independent app)
```

## Guiding principles
1. **Offline-first:** local repository is always usable; cloud operates asynchronously with bounded retries.
2. **Native host ownership:** games cannot debit diamonds, issue durable rewards, call Firebase directly or display ads.
3. **Single game contract:** game engine is internal; stable game ID and message protocol are external.
4. **Local authority:** profiles/progress/entitlements/diamond ledger are stored in app database. This is an availability choice, **not** a security guarantee.
5. **Admin security:** all Firebase writes enforce claims/UID allowlist and Firestore rules; never trust a client role flag.
6. **No code over network:** only signed app builds introduce new executable game code. Firebase may deliver reviewed data-only quiz content.
7. **Build boundaries:** Android/iOS sources live under the React Native workspace; release artifacts go to a separate ignored build-output folder.

## Proposed workspace structure
```text
IQ-Play-Box/
├── App/Android/                 # ignored APK/AAB output
├── App/iOS/                     # ignored IPA/archive output
├── IQ-Play-Box-App/
│   ├── android/ ├── ios/
│   ├── src/screens/
│   ├── src/navigation/
│   ├── src/components/
│   ├── src/features/{profiles,wallet,catalog,gameplay,activities}/
│   ├── src/services/{storage,firebase,ads,analytics}/
│   └── src/themes/
├── Admin-App/{Web,Mobile,Shared}/
├── Assets/{Images,Icons,Sounds,Animations,Fonts}/
├── Games/<game-id>/{assets,src,levels.json,game.json,index.html,README.md}
├── SDK/{Core,WebView-Bridge,Game-Lifecycle,Types}/
├── Packages/{Domain,Storage,Game-Registry,Game-Host,Design-System}/
├── Firebase/{rules,indexes,functions-optional}/
├── Ads/{Config,Services}/
├── Tests/ ├── Scripts/ ├── Docs/ └── Requirements/
```
Directories are **proposed**; no empty directories or placeholders are asserted to exist in this documentation commit. Package names may be normalized to lowercase npm workspaces at implementation.

## Startup and synchronization
1. Load local profiles + game catalog + ledger and cached config.
2. Render home and allow offline play immediately.
3. In background check connectivity and applicable privacy consent.
4. Fetch remote game prices / Remote Config; validate schemas + version, write transactional local cache; keep last known good on failure.
5. Batch/privacy-filter game analytics; do not make navigation wait for telemetry.
6. Sync optional activity data and outgoing reports when the user permits.
7. Display version notice only if a valid remote config update is newer than installed build.

## Game-host lifecycle
idle -> loading -> ready -> playing <-> paused -> completed/failed -> destroyed.
App background/interruptions pause. Idempotently handle finish, duplicate bridge messages, exit and cleanup. The former web host uses HTMLElement; its controller must be adapted to React Native WebView.

## Local data proposal
Use SQLite for profiles, progress, wallet ledger and entitlements; AsyncStorage for non-sensitive prefs and config cache; OS-secure store for sensitive tokens. Do not put secrets in AsyncStorage. IndexedDB/localStorage data migration from old browser preview requires explicit assessment.

## Cloud notes
Firestore for managed config/admin and optional content; Firebase Analytics for telemetry, not per-frame writes. Crashlytics native errors. Remote Config for global update parameters. FCM topics require privacy review and user permission. Cloud Functions are deferred on Spark; security-sensitive global 50-diamond reward cannot be guaranteed without a trusted authority.

## Dependence and error strategy
When offline, show small connectivity indicator where relevant, never block play. Caches have schema validation, fallback and migrations. All Firebase requests have timeouts/retries and do not corrupt local data. Admin features are online-only; player features are not.
