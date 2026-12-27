# Data Model and Storage Contract
Version 1.0 | Proposed SQLite + Firestore schema; finalize after account/profile ownership decision.

## Current local profile storage

The mobile preview opens iqplaybox.sqlite with OP-SQLite 19.0.8. The profiles table stores id, nickname and is_active. A single batch saves up to eight players with exactly one selected when any exist. Read failures offer retry and never initialize a replacement roster. An uninstall or app data reset can remove these local profiles.

## Offline wallet trial

The diamond_entries table records owner, mode, unique source, optional game, signed delta and creation time. Sum deltas for balance. One purchase row acts as the receipt and entitlement, even at zero cost. A conditional insert checks the active profile, price and remaining funds together. A profile deletion trigger clears its entries. Test transactions use preview mode only.

The shared game_prices table keeps the last accepted nonnegative integer price per game. cachePrice accepts only increasing positive integer revisions. The packaged price applies until a trusted update arrives. Admin publishing and Firebase synchronization remain pending.

## Game progress

The first game uses game_progress(owner, game, checkpoint) with a composite primary key and a validated JSON checkpoint. Deleting a player removes their saves. Keep this data when adding the proposed fields below.

## Proposed extensions

Migrate the existing profiles table before adding the columns below. Preserve IDs, nickname and active selection.
```text
profiles(id PK, account_uid nullable, nickname, avatar, age_band, created_at, updated_at)
wallets(id PK, owner_kind, owner_id, balance, version, updated_at)
wallet_transactions(id PK, wallet_id, kind, delta, source_key UNIQUE, created_at, metadata_json)
game_entitlements(id PK, wallet_owner_id, game_id, acquired_price, acquired_at, purchase_tx_id UNIQUE)
game_progress(profile_id, game_id, level_id, score, stars, checkpoint_json, updated_at)
game_sessions(id PK, profile_id, game_id, started_at, finished_at, duration_ms, status)
favorites(profile_id, game_id, created_at)
preferences(scope_id, key, value_json, updated_at)
game_catalog(game_id PK, title, status, default_price, engine, manifest_version, local_entry)
game_price_cache(game_id PK, price, remote_version, fetched_at)
activity_cache(activity_id PK, version, data_json, updated_at)
outgoing_reports(id PK, profile_id, user_uid nullable, type, body, send_state, updated_at)
sync_queue(id PK, kind, payload_json, retry_count, next_attempt_at)
schema_migrations(version PK, applied_at)
```
Wallet schema ownership is **not final**: propose account-level diamonds and profile-level progress. Decide behavior for guests, linked accounts, profile switching and offline sign-out before release.

## Transaction requirements
- Diamonds are integers >=0; costs integers >=0.
- Purchase transaction inserts ledger delta and entitlement in *one SQLite transaction*. Duplicate source_key must not double charge.
- Deduct only when purchase is valid and entitlement absent; free games create free entitlement or bypass purchase according to catalog.
- Restore/recover inconsistent state through ledger reconciliation and safe migration.
- Never overwrite entitlements on remote price refresh.

## Remote Firestore proposed documents
| Path | Example fields | Write authority |
|---|---|---|
| `admins/{uid}` | email, role, active | trusted console/server only |
| `games/{gameId}` | title, unlockPrice, enabled, version, updatedAt | admin |
| `appConfig/{key}` | value, version, updatedAt | admin |
| `activities/{id}` | type, title, ageBand, questions/data, revision, enabled | admin |
| `users/{uid}` | displayName, verifiedEmail, createdAt | self restricted/admin |
| `reports/{reportId}` | userId, gameId, summary, status, createdAt | owner create/admin manage |
| `notifications/{id}` | title, body, audience, publishedAt | admin |
| `gameStats/{id}` | aggregate counters, period | trusted collector/admin |
| `auditLogs/{id}` | actorUid, action, before, after, at | trusted backend/admin (not tamper proof if admin client writes) |

Avoid storing users' local wallet balances in mutable cloud documents unless backed by robust server-side transaction validation; it would create contradictory authorities.

## Sync protocol
- Cache valid signed-in scope and public game config separately.
- Fetch remote settings with version/timestamp; validate schema and apply in transaction.
- Last known good cache remains valid offline; packaged fallback for first boot.
- Use retry/backoff with capped queue sizes; exclude secrets and sensitive child identifiers from queued telemetry.
- User reports and online activities are optional; privacy/consent and policies govern usage.

## Migration strategy
Version each SQLite schema; unit-test migrations against old sample DBs. Browser preview localStorage is not automatically a production mobile database. Data transfer from old test APK requires explicit feasibility review; do not promise it.
