# Build, Tests and GitHub Actions — Beginner Guide
Updated 2026-12-28

## What is GitHub Actions?
It is a computer provided by GitHub that can automatically run tests and builds when code changes. A check running on GitHub is not the same as an APK installed on a real phone.

## Two workflows
1. **Validate IQ Play Box foundation** runs the local profile-model tests after relevant commits or pull requests, and can be started manually from Actions.
2. **Android debug APK (on demand)** is a manually triggered build. It creates a temporary native React Native 0.89 project using the official CLI, inserts our template, runs profile tests, compiles an unsigned-for-store Android *debug* APK, and uploads it as a short-lived Actions artifact if successful.

## How to request an APK build
1. Open https://github.com/mdfarooq17/IQ-Play-Box-React-native/actions.
2. Select **Android debug APK (on demand)**.
3. Click **Run workflow**, choose `main`, and click the green **Run workflow** action.
4. Open the run to see whether it succeeds. When green, scroll to **Artifacts** and select `iq-play-box-debug-apk`.
5. Extract the ZIP and install the APK on a test device only. This is a debug build, **not** a Play Store signed release.
6. If red, open the failed step and capture its error log for troubleshooting.

## Status limitations
- These workflows require repository Actions to be enabled and access to npm, Maven/Gradle and Android SDK servers.
- A GitHub workflow file alone does **not** prove the app compiles; inspect each run.
- This bootstrap-based build currently regenerates native files on each run instead of versioning Android/iOS. Once the template is generated and checked in, revise this workflow to build checked-in native projects rather than regenerate.
- The app preview contains no working game, production wallet, permanent profile storage, Firebase or ads.
- Debug APK may be installed for testing, but production credentials and release signing must be separate.

## Local Windows instructions
From the NEW repo root:
```powershell
git pull origin main
node --version
java -version
adb --version
powershell -ExecutionPolicy Bypass -File .\Scripts\bootstrap-react-native.ps1
cd IQ-Play-Box-App
npm start
```
In a second terminal in `IQ-Play-Box-App`:
```powershell
npm run android
```
Do not run bootstrap twice: it refuses to overwrite existing app files.
