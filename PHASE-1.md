# Phase 1 — React Native Foundation (In progress)

The first milestone is a reproducible **Android debug build** and a UI preview that runs fully offline.

## Current source status
- React Native 0.89 official template generator: `Scripts/bootstrap-react-native.ps1`.
- UI preview: `Templates/native-app/App.tsx` with home, search, category filtering, placeholder game details, tabs.
- Temporary multi-player profiles: `Templates/native-app/profiles.ts`; currently in memory, not persistent.
- Automated checks: `.github/workflows/validate.yml` and manual `.github/workflows/android-debug.yml`.
- **Not yet verified:** native Android app compilation or installation on a device. An Actions YAML file is only a build recipe, not proof it ran.

## Quick start
1. Install Node.js >=22.13, JDK 17, Android Studio and SDK (see official RN environment setup).
2. Clone/pull new repo, then run `powershell -ExecutionPolicy Bypass -File .\Scripts\bootstrap-react-native.ps1`.
3. `cd IQ-Play-Box-App`, run `npm start`. In a second terminal there run `npm run android`.
4. Inspect native build issues before adding Firebase/AdMob or full game source.
5. See `docs/BUILD-AND-CI.md` to trigger a GitHub-hosted APK debug build and retrieve its artifact.

## Local test run
```powershell
node --experimental-strip-types --test .\Templates\native-app\tests\profiles.test.mjs
```
Four profile-model tests have passed in a standalone Node 22.16 runtime. That result does not establish native build correctness.

## Exit gate
- Android debug APK built successfully and installed on a test device.
- Onboarding and tabs work offline, no forced cloud calls.
- Current registered package is `com.skyfartechdigital.iqplaybox`.
- No secrets checked in, no sample-game card claims to be playable.
- Commit generated Android/iOS native source for deterministic future development.

## Next after build
Migrate actual legacy brand artwork and screens, implement persistent local profiles and add one SDK demo as a true offline WebView playable.
