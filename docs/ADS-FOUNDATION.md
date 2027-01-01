# Centralized ads foundation (development only)

Status: standalone native-host policy and adapter contract implemented. The game SDK/host and actual Google Mobile Ads native package are not yet wired. No production ad units, native SDK or network requests were added by this commit. Gameplay and local progression remain unchanged.

## One app-owned path

```
Game (local HTML/JS; no ad unit ID)
  -> Common SDK (authenticated session, validated natural break/reward offer event)
  -> Native GameHost (checks profile, screen, event, per-level reward rules)
  -> AdService (eligibility, dedup, lifecycle, app-wide 120 s cap)
  -> TestAdAdapter (native provider; no-op by default)
  -> native reward ledger (only actually earned; atomic idempotent local award)
```

`Templates/native-app/ads.ts` is intentionally independent of React Native packages so tests run with Node 24. Create exactly one service instance for the application, not per game, and keep its cooldown while changing games or players. Native host must call `updateContext` on foreground, screen, profile, connectivity and session changes. It must send trusted active-game-play elapsed time, not wall-clock background time or a value from the game. With every event use a unique, host-authenticated opportunity ID; never retry a skipped event. `prepare()` is opportunistic and does not block offline play. `show()` never queues/waits for a load. `NoAdsAdapter` is the safe default in builds not explicitly using a native development QA adapter. The test-only whitelist has no override for release IDs.

| Format | Implementation policy / placement |
|---|---|
| Interstitial | Test developer preview only. Level completion or game over in result view, after 120 seconds of active play, and at least 120 seconds since any attempted fullscreen was dismissed/failed. |
| Rewarded / rewarded interstitial | Transparent opt-in + decline and clear reward before viewing; eligible result/details/explicitly paused reward offer only. Same cooldown after a previous fullscreen. Cap per game/level/reward/profile is supplied by a trusted host. Only the verified SDK earned event permits a durable, single claim. Dismissal or failure never awards. |
| Anchored / inline adaptive or fixed banner, native and native video | Format support in central ID map and adapter contract. One clearly labeled, reserved, away-from-controls slot only in home/details/result; not in gameplay. Hidden on transition, background and fullscreen. Native layout and labeling must be verified. |
| App-open | **Not eligible for apps complying with Google Play Families policy.** Test IDs are listed for completeness only, excluded from preload, denied on every request. Never display on startup. |

All ad serving requires explicitly enabled dev-only flag, adult audience, verified parent/developer preview, online and foreground. For child, protected teen/under-consent and unknown profiles default to **no ads/no native SDK initialization**. The host must use a trustworthy age/consent classification and jurisdiction-specific eligibility; an unverified age or consent status must stay unknown, and a teen who needs protective treatment cannot be assigned adult merely for monetization. This development foundation deliberately does not decide legal eligibility from a numeric age. Ads never change age or upload profile data; do not encourage children to pass age gates. The reward ledger contract requires an atomic persistent check+apply keyed by original player/game/level/reward/opportunity; unit tests use a fake ledger, not a production ledger. If offline or unavailable, activities and normal progression continue; no ad is required to access an existing game.

## Native adapter integration checklist (not completed here)

1. Verify a current Google Play Families self-certified SDK version for the native build; check the native wrapper's documented version/dependencies. Do not install any mediation adapters until separately approved and certified for the actual audience. Verify merged Android manifests remove `AD_ID` for this child-directed app and verify no advertising ID or children's personal data is transmitted. Review request configuration (G maximum content rating, child-directed/age treatment, no personalization/remarketing; current Google TFAT APIs where supported) and comply with applicable consent laws. Set request configuration **before initialization and requests**. A build that cannot demonstrate these conditions stays no-op. Prefer isolating SDK dependency/initialization in development-only build variant while preparing the policy review; release remains disabled.
2. Put the official demo app ID and format-specific demo unit ID configuration in native setup. Test IDs are `TEST_AD_UNIT_IDS`; an actual adapter must receive only the allowed map from `prepare`, never request app-open. Do not initialize or preload if user is child/protected teen/unknown, offline, backgrounded or not in verified developer preview. Abort pending loads and dispose/remove ad views on invalidation; do not submit ad requests from HTML or embed ad-network JavaScript in games.
3. Bridge actual SDK loaded, failure, displayed, dismiss and earned callbacks. Resolve each fullscreen promise only after closure or failure; treat only the SDK earned callback as `earned=true`, guard duplicates and preserve the original owner if a profile changes. On native foreground, never auto-show an ad simply because a previous request was skipped. Test offline, cancellation, cold/warm launch, repeated failures, 30-second game-over loops, back/home handling, and parent preview cancellation.
4. Use a labeled fixed/native reserved view for one eligible slot, dimensions appropriate to Android/iOS viewport, no overlays or accidental taps. For reward opt-in in a future compliant release, follow Families ad-format requirements including dismissibility within five seconds for advertising interfering with normal app/gameplay. Test actual creatives; a timer in this service is not a guarantee of ad compliance. Disable an incompatible format rather than forcing the ad.
5. Add persistent native ledger and explicit game capability map when working on host/SDK. Cap hints/lives/time/restart according to the actual game rules; a nonreward show, dismissed ad, duplicate callback, and failed load must not increase the wallet. Add integration tests with seeded distinct players and per-game saves, test ad ID assertion, screenshots, and actual SDK build/emulator validation. Never use production IDs before separate release approval and documented policy/data-safety review.

## Verification

```sh
node --experimental-strip-types --test Templates/native-app/tests/ads.test.mjs
```

Tests cover child/unknown/offline release gating, no app-open requests, authoritative test IDs, natural break and clock, shared cooldown across players and formats, opt-in and reward cap/session, single reserved banner, concurrency, no replay on unready/failure, lifecycle during reward checks, and the no-op path. This does **not** prove native SDK integration, actual ad impressions, device lifecycle or Play release compliance.

Official references (checked 2027-01-02 PKT):
- https://developers.google.com/admob/android/test-ads
- https://developers.google.com/admob/ios/test-ads
- https://support.google.com/googleplay/android-developer/answer/9893335
- https://support.google.com/admob/answer/9620632
- https://developers.google.com/admob/android/targeting
- https://support.google.com/googleplay/android-developer/answer/12918983
