# Rules — Product, Security and Engineering
Version 1.0 | Applies to every app, game, SDK package and admin dashboard.

## Immutable principles
1. App and bundled games must launch and play offline with no cloud connection.
2. GitHub old repo is read-only reference; new repo is source of truth for migration.
3. Keep package `com.skyfartechdigital.iqplaybox`; Android and iOS settings must match registered Firebase apps.
4. Preserve game stable IDs and saved data across refactors.
5. Games report events but cannot mutate wallet, self-unlock, call privileged cloud APIs or initialize AdMob.
6. All admin writes require Firebase Auth + backend-enforced UID/verified-email/role access.
7. No private secrets in source control, app bundle, public web frontend or chat screenshots.
8. Minimize child/user data and prevent personalized child advertising until compliance has been reviewed.
9. Do not represent planned services or mocks as production features.
10. Every change to behavior updates related specs, tests and decision log.

## Wallet and rewards
- Diamonds replace coins. **Never** retain 1-coin-per-minute access rules in production without explicit new approval.
- Free cost 0; price >= 0 integer; reject negative, NaN or invalid remote prices.
- Purchase is atomic: check balance, deduct once, create permanent entitlement, log transaction with unique ID; insufficient balance never deducts.
- Prices are versioned cached data; only admin may change cloud price; changing price must not revoke ownership.
- Offline unlocks use locally cached trusted-enough price; warn that modified device storage can be forged.
- Offer a one-time 50-diamond registration incentive only when verified eligible account has not claimed; without trusted backend cannot guarantee account-wide uniqueness across all devices. Do not trust client-supplied 'alreadyClaimed' flag for universal enforcement.
- If rewarded ad grants diamonds, require successful reward callback and local idempotency. Never treat clicking an ad as sufficient.
- Account-level vs profile-level wallet remains a proposed policy; document final decision before writing migrations.

## Profiles and auth
- Allow local guest player profiles; profile data separation by stable local profile ID.
- Email login optional; authentication errors must not interrupt offline play.
- Register/signout, verify email, password reset and deletion flow must be testable.
- Never persist raw passwords. Logout must specify whether local profiles are retained or detached from account.
- Admin record creation/role assignment only through trusted console or backend; never public client writes.

## Firestore & RTDB rules
- Deny all unrecognized paths. User private records allow authenticated owner and approved admin only.
- Admin collection client-write locked; admin checks use verified auth and explicit privileged UID record.
- Public read on games/config only for intentionally publishable fields; no secrets/personal user data there.
- Prevent user-crafted stats, balances, unlocked entitlements and admin promotion from client writes.
- For reports/results, verify request userId == authenticated UID, field types and limits, then append immutable event; updates reserved for admin.
- Test rules as guest, normal user, account owner and admin; deny attempts must fail.
- Realtime Database currently unused: `{".read": false, ".write": false}` (inside rules object).

## Security and safety
- Any local persistence can be modified on rooted/jailbroken devices; design for integrity and recovery, not impossible total anti-tamper guarantee.
- Verify remote config JSON schema/version and reject unexpected values; keep last known good defaults.
- Do not download remote executable JS/game code at runtime.
- Rate-limit abuse where possible; accept that robust enforcement may require backend.
- Keep ad placements out of accidental touch targets and children-sensitive surfaces.
- Use accessibility labels, crash recovery, data deletion and privacy notices.
- Maintain repo .gitignore and scan credentials before commits.
- Release only after functional, offline, ad compliance, security and device test gates pass.

## Development and review etiquette
- Explain each step in simple language: what, why, where to click, code location, command, and verification.
- Small changes with clear commits; avoid changing functioning game behavior unrelated to task.
- Run tests/build after each meaningful modification; report pass/fail and limitations accurately.
- Use docs/DECISIONS or DECISIONS.md for unresolved architecture/product choices.
