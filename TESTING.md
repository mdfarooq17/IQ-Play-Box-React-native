# Testing and Quality Assurance
Version 1.0 | No tests claimed to have passed in new React Native repository yet.

## Test pyramid
- Unit: pricing, wallet transactions, navigation reducers, schema validation, manifest parsing.
- Contract: SDK bridge message envelope, duplicates, host state transitions and game lifecycle.
- Integration: SQLite persistence/recovery, bundled WebView loading, Firebase rules in emulator, native AdMob mocks.
- E2E: Android phone onboarding > catalog > unlock > gameplay > pause/exit > reopen, guest and signed-in.
- Manual/device: rotation, background, memory pressure, offline, poor network, ad consent, accessibility, crash resilience.

## Must-pass scenarios
| ID | Scenario | Expected |
|---|---|---|
| T-01 | Launch airplane mode | Home and bundled games work; no crash/spinner deadlock |
| T-02 | Change profile | Separate favorites/progress, no accidental data mixing |
| T-03 | Buy game with enough diamonds | Deduct once, persistent entitlement, survives restart |
| T-04 | Retry unlock/duplicate callback | No double deduction |
| T-05 | Insufficient diamonds | No entitlement and no balance change |
| T-06 | Remote price updated | Validated cache changes; old entitlement preserved |
| T-07 | Firebase offline on start | Play remains available; retry runs only in background |
| T-08 | Game crashes | Report safe error; exit to hub; no timer/audio leak |
| T-09 | Pause on app background | Game pauses, audio stopped; resumes intentionally |
| T-10 | Normal user changes price | Denied by Firestore rules |
| T-11 | Unverified/suspended admin | Admin writes denied |
| T-12 | Ads disabled | No ad rendering, no forced wait to play |
| T-13 | Rewarded success callback duplicated | Only one local reward grant |
| T-14 | Existing saved progress upgraded | Migration retains data |
| T-15 | No network with cached appConfig | App works; update popup does not block incorrectly |
| T-16 | Remote content malformed | Rejected; prior safe content retained |

## Per-game checklist
[ ] Manifest and assets complete
[ ] Starts in required orientation offline
[ ] Touch/keyboard controls correct
[ ] Timer/physics pauses and resumes
[ ] Errors handled, cleanup verified
[ ] Levels/finish/restart consistent
[ ] Progress checkpoint restored
[ ] No direct wallet/AdMob/Firebase access
[ ] Accessibility, audio volume and media license reviewed
[ ] Memory/performance checked on target device

## CI proposal
PR checks: install locked dependencies, format/lint/typecheck, SDK/domain tests, bundle verification. Build Android debug with a reproducible toolchain and perform release signing separately with protected secrets. CI setup is future work, not currently operational.

## Release gate
No P0 blocker, no privileged security bypass, no data-loss bug, no known accidental live-ad usage in development, verified package identity/signing, privacy & age policy reviewed.
