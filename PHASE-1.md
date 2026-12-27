# Phase 1 — React Native Foundation (In Progress)

## Current delivery
A PowerShell bootstrap script and a minimal responsive React Native UI template have been committed. This repository does **not yet contain generated Android/iOS native sources or a verified runnable APK**. The template deliberately uses only built-in React Native UI components with no Firebase, AdMob, navigator, DB or game engine integration.

## Why a bootstrap script?
React Native's official Community CLI generates many version-matched Gradle, Kotlin, iOS and JS files. Hand-writing those files creates brittle incompatible projects. Running the script on a developer PC generates the official template before applying the source preview.

## Windows prerequisites
1. Install Node.js compatible with React Native 0.89, Java JDK and Android Studio + Android SDK (use the official React Native environment setup for current versions).
2. Open PowerShell in the NEW repository root (not the old IQ-Play-Box repo).
3. Confirm `node --version`, `npm --version`, `java -version`, and `adb --version` all work. If not, repair environment first.
4. Run: `powershell -ExecutionPolicy Bypass -File .\Scripts\bootstrap-react-native.ps1`
5. Enter `IQ-Play-Box-App`. In one terminal run `npm start`; in another run `npm run android` with Android emulator or USB-debugging phone connected.
6. Verify splash/onboarding preview, tabs, search/categories, coming-soon game details and background/relaunch behavior. Player nickname deliberately resets on restart; local storage is next milestone.
7. Commit and push the officially generated `IQ-Play-Box-App/android`, `ios`, JS project and lock file after testing. Do not commit node_modules, credentials or build outputs.

## Tech baseline
- React Native: 0.89.0 (2026-12 stable minor). Community CLI 21 matches RN 0.89.
- Package name: `com.skyfartechdigital.iqplaybox` (Android and iOS).
- Native project name: `IQPlayBox` / display title `IQ Play Box`.
- Windows can build Android; iOS native testing requires compatible macOS/Xcode or a suitable CI/macOS host.

## Tested / not tested
- Official CLI syntax and compatibility checked against contemporary official docs.
- npm registry fetch in the execution environment timed out, so scaffolding and compilation **could not be run here**. Do not describe this as an installed or build-verified project.
- Cloud services and ads intentionally remain disconnected.

## Next after bootstrap
Check generated native files and reproducible install; move template code from `Templates/native-app` to actual project (bootstrap already copies), add screen navigation and local storage, migrate legacy visual assets and screenshots.
