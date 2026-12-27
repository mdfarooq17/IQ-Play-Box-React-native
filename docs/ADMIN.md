# IQ Play Box Admin — Web and Mobile Specification
Version 1.0 | Dedicated administrative interface.

## Intended experience
Responsive dashboard with secure sign-in and session expiration. Mobile web first; a distinct native mobile admin app is an additional planned delivery. Player app must not expose admin controls.

## Modules
- Overview: total registered users, active users, game sessions, popularity, crashes, basic trends; document which metrics come from Analytics vs Firestore.
- Games: read current bundled game catalog, ID, status, engine, version and thumbnail. Admin can edit diamond unlock price and enabled/visible flags, but **cannot remotely upload executable new game code**.
- Updates: set app version/URL/optional or forced update message via Remote Config or approved Firestore config workflow.
- Announcements: maintain in-app announcements and, where properly configured, send FCM notifications via trusted sender/console.
- Reports: view/respond/resolve submitted bug reports, optional screenshots with privacy safeguards.
- Users: read necessary account metadata, suspend admin-managed privileges where allowed; no access to user passwords.
- Activities: create/edit/publish structured data-only quizzes/activities with age, category, version, validation and review.
- Analytics: aggregate activity and popular games with freshness/source indicators and no fabricated live data.
- Audit: record sensitive config changes; note that direct admin-client logs are not tamper-proof.

## Auth and rules
Firebase Auth email/password; require verified email, explicit UID allowlisted in protected `admins/{uid}`, role=admin and active=true. Firestore rules are deny-by-default; never trust frontend hiding controls. No Firebase Admin SDK or service-account key in browser or mobile binaries.

## App management vs deployed code
Changing prices/flags and content metadata is allowed. Adding a new playable game requires source integration, testing and shipping updated app build. New activity *data* may load from Firestore if schema-validated.

## Usability
Use clear tables/cards, date range controls, confirmation before sensitive changes, optimistic updates only when rollback available, error notices and helpful audit details. Mobile layouts use stacked cards rather than overflowing tables.

## Operational constraints
Sending arbitrary FCM notifications, strong audit guarantees and secure account-wide diamond grants may require trusted backend service; do not implement them with exposed secrets in admin frontend. Keep Spark-compatible admin scope honest until backend decision.
