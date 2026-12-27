# Development Plan — Milestones and Gates
Version 1.0 | Planning only. Update this document when scope or order changes.

## Principles
- Keep legacy repo read-only. Use new GitHub repository for all new implementation.
- Deliver a **working vertical slice** (navigation + local storage + one real game) before broad feature expansion.
- Every milestone finishes with runnable builds/tests and documentation updates.
- Use feature branches/PRs for risky changes, even when one developer works alone.
- Distinguish complete vs prototype vs planned status.

## Milestones
| Phase | Goal | Deliverables | Exit gate |
|---|---|---|---|
| 0 | Documentation | PRD, requirements, architecture, SDK, backend, rules, designs, migration plan | Docs committed and open decisions recorded |
| 1 | React Native foundation | Native Android/iOS workspace, navigation/theme, asset pipeline, test setup, CI | Android debug build launches offline |
| 2 | UI migration | Splash, local first run, home/catalog, search, details, activities, profile, settings, modals | Mobile UI parity checked against old preview |
| 3 | Local core | SQLite schemas/migrations, multiple profiles, wallet ledger, permanent entitlements, favorites/progress | Offline data persistence, atomic wallet tests |
| 4 | SDK bridge | Typed WebView bridge, game host, lifecycle, asset resolver and errors | SDK demo and one existing game fully playable offline |
| 5 | Game integration | Inspect, port, optimize, register games one by one | Per-game controls, progress, levels, pause, performance tests |
| 6 | Cloud adapters | Firebase Auth, verified login, config cache, analytics, crash reporting, reports and optional online activities | Firebase failure has no effect on offline play |
| 7 | Ads | Native centralized AdMob (test IDs first), remote flag and compliance review | Safe placements, reward integrity and child/privacy approval |
| 8 | Administration | Responsive web: pricing, games, reports, updates, activities, notifications, stats; later mobile wrapper/native app | Authorized admin only, audit/validation tests |
| 9 | Release | QA devices, security/privacy, accessibility, build/signing, store assets | Zero P0 blockers, verified install + upgrade paths |

## Work order details
### Phase 1
- Set Node/Java/Android SDK versions as tested by generated RN template; do not pin arbitrary latest versions.
- Setup package alias/workspaces, lint/format/typecheck/unit tests.
- Setup React Navigation and safe areas; confirm Android applicationId and iOS bundle.
### Phase 2
- Compare old `apps/mobile-web/src/screens.tsx`, `App.css`, `FirstRun.tsx`, art directory against native screens.
- Preserve visual identity; replace browser routing/history and CSS with native components.
- Introduce accessible empty/error/loading states.
### Phase 3
- Implement versioned SQLite repository; migrations, ledgers and transaction constraints.
- Define wallet ownership and profile/account relation before data schema is locked.
- Perform backup/restore/reinstall tests with clear limitations.
### Phase 4–5
- Extract packages without duplicating code; TypeScript core shared where platform independent.
- Convert game import/build output into bundled WebView assets. Do not require network origin.
- For every game: manifest validation, launch, stop/resume, deterministic output, sound handling, permissions, and orientation.
### Phase 6–8
- Only initialize cloud and ads after local baseline works.
- Admin actions must be protected in Firestore rules; central API must never leak privileged credentials.
- Trusted deduplication/global reward enforcement deferred unless server capability approved.
### Phase 9
- Test physical phones at different Android versions; review iOS separately.
- Configure Play signing, test tracks, data safety, privacy policy, family/child ads classifications.

## Risk register
| Risk | Impact | Mitigation |
|---|---|---|
| Legacy HTML mounting expects DOM | Games fail in native UI | WebView host adapter with versioned bridge |
| Multiple profiles + local wallet policy unclear | Data conflicts | Record decision before implementing schema |
| Offline diamond tampering | Fraud/local inconsistency | Transaction ledger; scope claims honestly; optional trusted server later |
| Cloud unavailable | Broken navigation | Background-only sync, local fallback |
| Children advertising requirements | Store rejection/privacy harm | Ads off by default until review |
| Mixed game engines and large assets | APK size/startup delays | Lazy loading packaged assets, benchmark, asset optimization |
| Firebase security rule errors | Data leakage or blocked usage | Emulator/Rules Playground tests, deny-by-default |

## Definition of done for any feature
Code, typed interfaces, tests, device smoke test, update docs/decisions, screenshots when UI, performance/security implications, and a descriptive commit. Do not call design mocks production-ready.
