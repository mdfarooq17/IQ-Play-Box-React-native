# Requirements and Acceptance Criteria
Version 1.0 | Every ID is a testable commitment or a planned gate, not a claim of completion.

## Functional requirements
| ID | Priority | Requirement | Acceptance criterion |
|---|---|---|---|
| APP-01 | P0 | Offline boot | Launch, browse and open bundled free games with airplane mode on. |
| APP-02 | P0 | Native shell | React Native app on Android; iOS project prepared, platform-specific settings isolated. |
| APP-03 | P0 | Screen flow | Splash, onboarding, home, search, details, player, pause/results, activities, wallet, favorites, profile/settings and update dialog. |
| APP-04 | P0 | Multiple profiles | Add/select/edit/delete profiles; no cross-profile progress leakage. |
| APP-05 | P0 | Logout | Registered user can sign out without making local guest mode unavailable; explain local data handling. |
| GME-01 | P0 | Game isolation | Each bundled game has unique stable ID, assets, manifest, source files, levels/config when relevant and README. |
| GME-02 | P0 | SDK events | Start, ready, pause, resume, finish, error, checkpoint and exit use typed bridge with session ID. |
| GME-03 | P0 | Lifecycle safety | Switching app/background pauses, destroys resources and returns to hub safely. |
| GME-04 | P1 | Multiple engines | Phaser, Three.js and plain HTML5 games use the same contract when integrated. |
| WAL-01 | P0 | Diamonds | Replace the legacy coin/minute-pass preview with persistent diamond balance and one-time game unlocks. |
| WAL-02 | P0 | Price | Admin can set per-game diamond cost; packaged fallback and versioned local cache work offline. |
| WAL-03 | P0 | Ledger | Atomic balance/entitlement record, nonnegative balance, unique transaction ID, duplicate protection. |
| WAL-04 | P1 | Signup incentive | Eligible verified first-time email signup grants exactly 50 diamonds, subject to trusted anti-duplication design. |
| AUTH-01 | P0 | Guest mode | No account or network is required to play bundled games. |
| AUTH-02 | P1 | Email auth | Sign up, verify, sign in, forgot password and sign out via Firebase only when requested. |
| ADM-01 | P0 | Admin access | Authenticated verified email plus allowlisted UID/role; protected Firestore rules. |
| ADM-02 | P1 | Management | Games/pricing, updates, notifications, users, activities, reports and dashboards. |
| ADM-03 | P1 | Audit trail | Log sensitive changes with actor, timestamp and before/after. Client-origin logs are not tamper-proof. |
| CLD-01 | P1 | Analytics | Game opened/started/finished/failed and time-played events with privacy constraints. |
| CLD-02 | P1 | Activity content | Online quiz/activity data downloaded from Firebase with optional offline cache; no remote executable code. |
| CLD-03 | P1 | Reports | User-submitted bug reports queued offline and sent with auth/consent. |
| CLD-04 | P1 | Updates | Remote Config controls optional/forced version message; local defaults and connectivity failure behavior. |
| ADS-01 | P1 | Centralized ads | Native Ads service exposes supported formats and test IDs in development. |
| ADS-02 | P0 | Safety | Disable ads until age, consent, store and platform rules are verified; never interrupt critical game input. |
| QA-01 | P0 | Data protection | Versioned migrations, transaction rollback, no accidental profile/wallet reset. |
| QA-02 | P0 | Security | User cannot self-promote to admin or directly write privileged balance/price/aggregate stats. |
| QA-03 | P0 | Production gates | Smoke tests on real Android hardware, offline play, navigation, ads, auth and crash recovery. |

## Nonfunctional requirements
- Performance: target responsive home launch on midrange Android; determine measurable budgets with benchmark hardware.
- Reliability: deterministic game cleanup on WebView exit; avoid duplicate listeners/timers and corrupted checkpoints.
- Privacy: collect only necessary data, avoid child personal identifiers in analytics, support data deletion.
- Accessibility: readable labels, scalable text where practical, touch targets, reduced-motion options, adequate contrast.
- Maintainability: strict TypeScript boundaries, package-level tests, documented API changes and changelog.
- Localization: design for future languages, do not embed UI strings inside game SDK.
- Build security: signing keystores, service-account keys and private tokens must stay out of Git.

## Traceability
Every completed feature needs a test case. Maintain coverage matrix in TESTING.md. P0 requirements block release if unsatisfied.
