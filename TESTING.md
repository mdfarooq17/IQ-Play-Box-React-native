# Testing and Quality Assurance
## Android preview

1. Open [Android offline preview APK](https://github.com/mdfarooq17/IQ-Play-Box-React-native/actions/workflows/android-debug.yml). Changes to the app template, bootstrap script or build workflow on main start a build. You can also choose **Run workflow** on main.
2. Open a successful run and download **iq-play-box-preview** under Artifacts within seven days. Extract the ZIP. The file inside is **IQ-Play-Box-preview.apk**.
3. Use a test phone. This build uses the generated template's test key and a release bundle so Metro can stay off. Never publish this APK. The workflow checks signing, package ID and a nonempty bundled script.
4. After installing, enable airplane mode before opening. Verify the player form loads without a computer. Try a one-letter nickname, then a valid name. Confirm an invalid edit leaves the original name intact.
5. Create and switch between two players. Search games, open details, then return. Rename one player and select the other. Force stop and reopen offline. Check both names and the selected player. Delete the selected player, reopen and verify the remaining player is active. Delete the last player and reopen to a blank form.

Record the commit, phone model, Android version and result. A successful build alone does not confirm offline launch.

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

## Wallet preview

In airplane mode, open Diamonds and claim 30 test diamonds. Open Super Drive and cancel the unlock. Confirm the balance stays at 30. Repeat and confirm the 25-diamond test unlock. Expect 5 remaining and two history entries. Check that Puppy Rescue at 10 is blocked. Reopen offline and verify Super Drive still shows the test unlock. Switch profiles and check that a new player has zero and an empty history. Wallet preview cards are separate from the free game.

## Glow Grid device check

Open Games in airplane mode and select Glow Grid. Tap the center to solve level one. Advance and tap one corner. Pause, resume, background and return. Confirm it stays paused until Resume. Exit, force stop and reopen. Verify the board, score and moves. Check another player starts on level one. Test Android Back and rotation. Chrome simulates the bridge and cannot verify native device behavior.

## Catalog

Check the home screen on a narrow phone. Verify 15 entries, profile-specific favorites after restart, search, category filtering, Rewards, and return from Glow Grid. Only Glow Grid launches. All other entries are previews and use sample test prices.

## Family flows

Check upgrade from an existing nickname-only player. Edit age and avatar, relaunch and verify saves. Log out and relaunch into the picker. Switch players and verify favorites, score and wallet isolation. A completed practice session awards five trial diamonds once per device day per player. Repeating updates the score only. Check Android Back from details, search, profile editing and game play.

### Arrow Escape migration gate
- Node profile and bridge regression tests include strict Arrow Escape state, malformed rewards and isolation across two fictional profiles and Glow Grid.
- Browser smoke solves the 12 original Glow Grid levels and checks all 30 deterministic Arrow Escape boards for solvability, actual level completion, save/reload, pause, test reward decline/approval and mobile widths.
- Android smoke launches Arrow Escape offline from its existing card, tests its level screen and native pause/resume/exit.
- Do not merge this first migration batch until required CI checks are green. Physical phone testing and cross-version APK installation are still required separately.
