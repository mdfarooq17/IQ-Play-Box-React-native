# Architecture and Product Decision Log
Version 1.0 | Each entry is Confirmed / Proposed / Open. Update alongside behavior changes.

| ID | Topic | Status | Decision or question |
|---|---|---|---|
| D-001 | Product | Confirmed | IQ Play Box / developer Muhammad Farooq / SkyFarTech Digital |
| D-002 | Android ID | Confirmed | `com.skyfartechdigital.iqplaybox` |
| D-003 | Mobile framework | Confirmed | React Native; Android then iOS |
| D-004 | Games | Confirmed | Bundled HTML5/JS/TS + Three.js/Phaser via common SDK |
| D-005 | Network | Confirmed | App and bundled gameplay independent from cloud |
| D-006 | Backend | Confirmed | Firebase project `iq-play-box-sftd` for optional auth, config, stats, activities/reports |
| D-007 | Currency | Confirmed | Diamonds replace coins; fixed per-game price admin-editable; local cache |
| D-008 | Registration | Confirmed intention | One-time 50-diamond eligible verified email signup reward; true cross-device enforcement requires trusted backend |
| D-009 | Profiles | Confirmed | Multiple local profiles, logout in user/profile screen |
| D-010 | Admin | Confirmed | Responsive web and mobile app; authorized email/UID only |
| D-011 | Persistence | Proposed | SQLite for durable local state; AsyncStorage for prefs; secure OS store for tokens |
| D-012 | Wallet ownership | Proposed | Account-shared diamonds, progress per profile; decide before coding schema |
| D-013 | Entitlement lifetime | Proposed | Permanent per-game unlock |
| D-014 | Ads | Confirmed | Six Android AdMob format IDs provided; eligibility/safety remains conditional |
| D-015 | Realtime Database | Confirmed | Exists but not needed; keep locked |
| D-016 | Admin mobile form | Open | Native separate React Native app vs mobile web install/PWA initially |
| D-017 | Offline guest reward earning | Open | Exact earning methods, limits, and anti-abuse strategy |
| D-018 | Source game roster | Open | Audit real working modules vs placeholders before launch |
| D-019 | Family/age policy | Open | Target audience, parental controls, child-directed ads/consent settings |
| D-020 | Server trust | Open | Whether Blaze/trusted service will be allowed for stronger global wallet enforcement |
| D-021 | iOS Ads | Open | Separate iOS AdMob registration/units |
| D-022 | App update handling | Confirmed | Firebase Remote Config popup and safe local fallback |
| D-023 | Admin analytics | Open | Spark-compatible aggregation/reporting solution with reliable permissions |

## Change format
Date | ID | Old decision | New decision | Reason | Impacted docs/tests | Owner/approval

Do not silently treat proposals as confirmed.

## Offline wallet trial

Use separate trial balances for each guest profile. Each may opt into 30 test diamonds once. This is disposable preview data. The account wallet policy in D-012 remains open. No trial credit or unlock will transfer to a real account. The verified email bonus remains reserved for the later authentication flow.
