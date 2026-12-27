# Product Requirements Document (PRD)
Version 1.0 | 2026-12-28 | Status: approved direction, implementation pending

## Vision
IQ Play Box is an offline-first mobile hub for original educational, puzzle, arcade, racing and other games. It works without an account or internet. Optional Firebase connectivity adds email sign-in, lightweight telemetry, remotely editable game prices, notifications, online quizzes, bug reports and app-update announcements.

## Audience and platforms
- Primary: family-friendly mobile gaming. Specific ages, parental controls and advertising classifications require release review.
- Android first; iOS planned using the same React Native product architecture.
- Admin: responsive web dashboard and mobile client, separate from the player app.
- Game engines: local HTML5/JS/TS, Phaser, Three.js; engine choice varies by game.

## Key journeys
1. Open app > splash > choose/create local player profile > browse/search/filter games > game details > free play or diamond unlock > play > result > progress saved locally.
2. Guest can play offline. Optional email registration requires network and verification; a one-time 50-diamond welcome grant is offered per eligible verified account, with anti-abuse limits documented in RULES.md.
3. Profile switching changes player-specific progress, preferences and favorites. Account-level diamond wallet is proposed; confirm before implementation.
4. Admin signs in with authorized email/UID > manages per-game unlock prices, games, announcements, release prompts, activities, bug reports, users and summarized analytics.
5. If Firebase fails, show cached configuration and continue local gameplay; queue *minimal* permitted telemetry if consent and policy allow.

## Scope — must have
- Responsive, polished native shell retaining legacy branding, game cards, category discovery and screen flow.
- Multi-profile local onboarding, profile switching, account/logout controls.
- Bundled source games launched with common SDK and native WebView bridge.
- Free games plus one-time diamond unlocking; admin-configurable amount per game, locally cached until new config arrives.
- Persistent local progress, wallet ledger and ownership, crash recovery and safe migrations.
- Native Android AdMob mediation layer; eligibility and placements controlled centrally.
- Firebase Authentication (optional), Firestore config, Firebase Analytics/Crashlytics, Remote Config, FCM.
- Admin web app and mobile-friendly UX; mobile native admin app is a later milestone.
- User-reporting UI, update popup and some downloadable *data-only* activity content.

## Out of scope for first playable milestone
- Multiplayer, paid diamond purchases, web-hosted downloadable executable game packs, public leaderboards, full remote anti-fraud system.
- iOS App Store publication or complete admin mobile binary before Android MVP works.

## Product rules
- **Offline first:** no boot, game-launch or progress-saving dependency on Firebase.
- **Game ownership:** diamond unlock grants permanent local entitlement unless a clearly documented exceptional policy applies; changing a price does not revoke purchased access.
- **Prices:** each game has packaged default; admin writes remote override, app caches with config version/updatedAt, uses last good value when offline.
- **Wallet:** only app-owned service may mutate diamonds; ensure atomic local ledger and idempotency. An entirely local balance is tamperable; never advertise it as fraud-proof.
- **Welcome reward:** 50 diamonds once after verified email signup, not on each login/profile/reinstall. Prevent duplicate grants across devices using a trusted authoritative service or explicitly limit guarantee and avoid launch promises.
- **Ads:** no ads without consent/policy eligibility; rewarded ads require explicit opt-in and completed reward verification before awarding.
- **Kids and families:** age suitability, privacy, consent, non-personalized child treatment, store policies and clear reporting required before launch.

## Success measures
- App starts offline; bundled games launch reliably and progress survives restarts.
- No wallet balances below zero or double charge/reward under normal device conditions.
- Games cannot access global wallet or Firebase/AdMob directly.
- Admin price change appears after successful sync, remains cached after going offline.
- Verified non-admin account cannot write admin config or read other users' private reports.
- Native build, game integration, offline and security tests pass before release.

## Questions tracked separately
Use DECISIONS.md for confirmed vs proposed ownership semantics, exact game portfolio, kid-age policy, profiles and iOS timeline. Do not assume legacy Dec 2026 v1.1 PRD decisions supersede the user's current plan.
