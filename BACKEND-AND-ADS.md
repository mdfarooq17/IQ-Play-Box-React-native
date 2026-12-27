# Firebase Backend and AdMob Plan
Version 1.0 | Supports offline-first standalone gameplay; Firebase/AdMob are optional adapters, never core runtime dependencies.

## Firebase project registration (user provided)
Project ID: `iq-play-box-sftd`; Android package & proposed iOS bundle: `com.skyfartechdigital.iqplaybox`. Registered Android, iOS and Web configs exist separately. Do not copy configuration files into the repo before choosing exact native paths and .gitignore policy. **Never commit private service-account JSON or admin keys.**

## Service responsibilities
| Firebase service | Use | Offline treatment |
|---|---|---|
| Authentication | Optional email login, verification, recovery; admin login | Guest profile works without auth |
| Firestore | Game metadata/prices, users, reports, admins, data-only online activities | Use validated local cached game config |
| Analytics | Game launches/completions/popularity/retention | Send only with allowed privacy settings |
| Remote Config | Version flags, update popup, global safe settings | Bundled defaults / last fetched snapshot |
| Cloud Messaging | Notifications | No push offline; local inbox possible |
| Crashlytics | Native crashes / diagnostics | Upload when network is available if allowed |
| Realtime Database | Not required now | Leave read/write locked |
| Cloud Storage | Deferred | Bundle game assets in APK/IPA |
| Cloud Functions | Deferred on Spark | Do not pretend local grants are anti-fraud secure |
| Hosting | Admin web deploy option | Admin online-only |

## Example Firestore resources (schemas detailed in DATA-MODEL.md)
`admins/{uid}`, `games/{gameId}`, `appConfig/{key}`, `activities/{id}`, `reports/{reportId}`, `users/{uid}`, `notifications/{id}`, `gameStats/{id}`, `auditLogs/{id}`.

Firestore Security Rules guard all client operations. No open wildcard permissions; user UIDs are bound to request.auth.uid; admin UID & verified email must match trusted record. Review query shape vs rules: rules are not data filters.

## Analytics events
Recommended: `game_opened`, `game_started`, `level_completed`, `game_finished`, `game_failed`, `game_exit`, `game_unlock`, `activity_completed`, `report_submitted`. Use safe game IDs, aggregate duration and nonidentifying flags. Do not transmit player nicknames, passwords, email or children's personal data as analytics parameters. Avoid Firestore writes for every frame. Popularity charts require appropriate reporting/aggregation pipeline and may not be instantly available in custom admin on Spark.

## App updates
Existing planned Remote Config keys: `update_enabled`, `latest_app_version`, `minimum_app_version`, `force_update`, `update_title`, `update_message`, `update_url`, `online_activities_enabled`, `ads_enabled`. Compare semantic versions safely; never force-update from blank URL; handle offline and store failures; release native changes through stores.

## AdMob Android production IDs (provided by developer)
- App ID: `ca-app-pub-7304832388125703~3600126088`
- Banner: `ca-app-pub-7304832388125703/2502666836`
- Interstitial: `ca-app-pub-7304832388125703/9158052019`
- Rewarded: `ca-app-pub-7304832388125703/2999837771`
- Native: `ca-app-pub-7304832388125703/7703022628`
- App Open: `ca-app-pub-7304832388125703/5380111614`
- Rewarded Interstitial: `ca-app-pub-7304832388125703/7671021001`
These are Android IDs; obtain *separate* iOS AdMob app and unit IDs.

## Ads policy/technical rules
- Use Google test IDs or test devices for development; disable real monetization in debug.
- One native AdService centrally owns initialization, format loading, frequency capping and lifecycle.
- Banner only in planned stable UI slots, not over touch controls.
- Interstitial only at natural breaks and age/consent-eligible points; do not surprise users while driving/playing.
- Rewarded requires explicit user choice, callback validation and idempotent local credit; server verification if stronger guarantees needed.
- App-open formats must not block app startup/offline access; rewarded interstitial needs compliant opt-in/notice where applicable.
- For child-directed/family audiences, review Google Play Families, AdMob child-directed settings, data disclosure and consent law; disable ineligible ad formats/targeting.
- Remote flags may disable ads; a remote flag cannot override legal/child-safety policy.
- Never share ad unit IDs with individual games; SDK only asks host for an eligible opportunity.

## Operations and costs
Start on Spark and budget free quotas; avoid misleading claim of unlimited zero-cost usage. Add Blaze only if a feature truly requires it and billing approval is explicit. Add App Check after testing platform attestation and release signing. Never put admin credentials, FCM service account or signing keys in app source.
