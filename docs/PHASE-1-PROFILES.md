# Phase 1.1 — Local multi-player preview and checks

## Implemented source changes
- Pure player model supports up to 8 temporary profiles with add, select, rename and remove.
- Native UI preview offers profile switching, adding, renaming and removing in the Profile tab.
- No Firebase dependence; the profile state is intentionally **memory only** and resets on restart.
- Three app screens are still placeholders; actual game loading and native navigation remain later milestones.
- New tests under `Templates/native-app/tests/profiles.test.mjs` exercise basic profile state invariants.

## Run the pure-model tests locally
After bootstrap copies template into `IQ-Play-Box-App`, from repo root:
```powershell
node --experimental-strip-types --test .\IQ-Play-Box-App\src\tests\profiles.test.mjs
```
Requires Node.js with TypeScript type stripping support. This test does **not** verify native UI or Android APK.

## How to verify manually
1. Open app, create 'Player One'; navigate to Profile tab.
2. Tap Add player, create 'Player Two'; switch to Player One.
3. Rename Player One; confirm Player Two remains unchanged.
4. Remove selected profile and verify another becomes active.
5. Force quit/reopen: profiles reset (expected until SQLite is introduced).

## Important limitation
These temporary profiles do not implement age bands, avatars, persistent account/profile linking, diamond wallet isolation, or deletion safeguards. These remain documented Phase 3 work. Do not use this preview as production user storage.
