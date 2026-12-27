# Firebase Setup — Beginner-Friendly Reference
Version 1.0 | Project `iq-play-box-sftd`.

## Current project setup (reported by developer)
- Android `google-services.json`, iOS `GoogleService-Info.plist` and Web app config registered.
- Email/Password and Google sign-in enabled; Phone also appeared enabled and is optional/unnecessary unless product requires it.
- Admin email account `iqplaybox@gmail.com` created; admin verified and rules reportedly configured, **not independently tested**.
- Cloud Firestore `(default)` created. Realtime Database exists but remains unused and denied.
- Remote Config parameters configured according to project plan.
- Spark plan; avoid cloud deployment costs until explicitly approved.

## Console verification
1. Authentication > Sign-in method: check Email/Password Enabled; disable unused Phone if desired.
2. Authentication > Users: verify admin UID is correct and email verification status is valid.
3. Firestore > Data: `admins/{adminUid}` with correct email, role=admin and active=true.
4. Firestore > Rules: deny by default and check admin UID + email_verified.
5. Firestore Rules Playground/Emulator: test unauthenticated, normal user, owner, verified/unverified admin.
6. Remote Config: publish values and confirm versions/settings are correctly typed.
7. Analytics integrations and Cloud Messaging API V1: confirm enabled before app integration.
8. Add Android SHA-1/SHA-256 after signing setup; prepare separate APNs/iOS capabilities in iOS development.

## Safety and implementation
- Firebase web client config identifies the project but is NOT an admin credential. Restrict API keys where supported and enforce backend security.
- Never upload service-account credentials, private FCM sender keys or keystore passwords to GitHub.
- Use separate development/test app variants where feasible to prevent production data pollution.
- Do not claim app Firebase is tested just because configuration files have been downloaded.
- On offline launch: local profiles/catalog/gameplay must work; failures to authenticate/sync must remain non-blocking.
- For local user data deletion/recovery, document and test the consequence of reinstall/signout.
- Firestore/RTDB rules are independent; changing one does not change the other.

## Deployment note
Cloud Functions may require Blaze; Spark supports early prototyping but do not assume zero-cost unlimited server-based analytics or secure global rewards. Only enable paid services after a concrete feature decision and budget review.
