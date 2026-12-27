# Build and Release Guide
Version 1.0 | Procedures to execute after native app exists.

## Android
1. Confirm applicationId `com.skyfartechdigital.iqplaybox` and matched Firebase Android config.
2. Confirm Java/Gradle/Android tooling against current RN template.
3. Build signed internal test APK and release AAB; signing keystore lives outside repo in secret storage.
4. Verify install, upgrade from prior signed version, offline first launch and navigation.
5. Add release signing SHA fingerprints to Firebase; review Google Sign-In setup.
6. Configure Google Play app content, privacy and data safety disclosures, targeted ages, AdMob settings and testing tracks.
7. Publish through test tracks before production.
8. Store version code/name, change notes and reproducible build details; keep generated binaries out of source-controlled folders.

## iOS
1. Configure bundle ID `com.skyfartechdigital.iqplaybox`, registered Firebase plist and Apple team/capabilities.
2. Configure APNs and iOS-specific ads IDs; build with supported macOS/Xcode toolchain.
3. Verify device launch, orientation/audio, offline games and app lifecycle.
4. Prepare App Store privacy, age rating and review disclosures.

## Security / reproducibility
Do not commit signing keys or Apple private certificates. Use CI secrets and least-privileged credentials; test app signing before release. Never claim an APK exists unless build artifact is actually produced and install-tested.
