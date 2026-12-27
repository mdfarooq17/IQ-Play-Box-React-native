---
name: iq-play-box-development
description: Guide implementation, migration, testing, Firebase, AdMob, documentation, and releases for the IQ Play Box React Native offline-first multi-game repository. Use when changing project architecture, integrating HTML5/Phaser/Three.js games with the common SDK, building admin experiences, modifying diamonds or profiles, maintaining docs, or verifying builds and security.
---

# IQ Play Box Development Workflow

## Project identity
- Product: IQ Play Box, developer Muhammad Farooq / SkyFarTech Digital.
- New repo: `mdfarooq17/IQ-Play-Box-React-native`; old repo `mdfarooq17/IQ-Play-Box` is reference only.
- Android ID: `com.skyfartechdigital.iqplaybox`.
- Firebase: `iq-play-box-sftd`, supportive/optional; bundled games must work offline.

## Mandatory workflow
1. Read `README.md`, `PRD.md`, `REQUIREMENTS.md`, `ARCHITECTURE.md`, `GAME-SDK.md`, `RULES.md`, `DECISIONS.md` and relevant specialist document before implementation.
2. Explain to the user in simple, beginner-friendly steps: what/why/where/how/code location/how to verify; do not assume advanced skills.
3. Identify whether requested behavior is confirmed, proposed or open. Do not silently resolve major product changes; record decision and affected acceptance criteria.
4. Inspect existing files and tests; preserve stable game IDs, assets and working logic. Never edit old repository.
5. Implement the smallest working vertical slice, typecheck and test relevant modules, then run available emulator/device check. State clearly when device verification is impossible.
6. Verify offline-first behavior: local boot, progress, unlock and playable games need no Firebase availability.
7. Enforce game isolation: SDK reports events only; app-owned wallet, navigation, ads and Firebase services keep authority.
8. Validate admin rules, data privacy, consent, ads safety and any secret-handling before deployment.
9. Update docs, tests and `DECISIONS.md` in same PR/commit whenever behavior or contracts change.
10. Summarize changed files, results, limitations, commit SHA and next action.

## Special workflows
- **New game:** use `docs/GAME-INTEGRATION.md` and `GAME-SDK.md`; no runtime executable downloads.
- **Wallet/unlocking:** use `DATA-MODEL.md`, `RULES.md`; enforce transactional ledger and idempotency.
- **Admin/backend:** use `docs/ADMIN.md`, `BACKEND-AND-ADS.md` and `docs/SECURITY-PRIVACY.md`; no privileged keys in clients.
- **Ads:** start with test IDs, host-owned integration, age/consent check, never block gameplay.
- **Release:** use `docs/RELEASE.md`, `TESTING.md` and exact package/build identities.

## Do not
- Claim a feature works based on docs or mock-only UI.
- Use a Firebase lookup as a blocker for core gameplay.
- Place Firebase Admin SDK/FCM service account or signing keys in client repositories.
- Grant diamonds from unvalidated game-origin messages.
- Push work that wasn't tested without disclosing that limitation.
