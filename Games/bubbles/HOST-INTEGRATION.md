# Native host integration handoff

Existing card ID remains `bubbles`, cover unchanged, status playable only in the private QA feature branch until verification. Native gameStore includes the exact original bounded checkpoint shape and validates `gameId==='bubbles'`; all existing game schemas remain independent. The common SDK lifecycle ACK is opt-in, and the Bubble document keeps real controls accessible while the native overlay blocks input during host pause. No new TEST_REWARD_REQUEST allowlist needed: original game has no ads, and module sends no requests.

Progress includes exact insertion-order cell data in compact base36 ID/color triples, original score counts, per-level best scores, completion mask, vibration preference, and pending initial shot velocity. On interruption an accepted in-flight shot replays from the original launch with the same velocity and already-spent shot; landing commits once. Host pauses freeze flight; native SQLite owner+game key keeps profile separation. Largest physically possible checkpoint fits 1024-character existing host raw-message cap.

Run from root:
```sh
node --check Games/bubbles/game.js
node Games/bubbles/test_model.mjs
node Games/bubbles/test_contract.mjs
CHROMIUM_PATH=/path/to/chromium python Games/bubbles/test_offline.py
```
Native receiver/SQLite tests, bundled browser fixture tests, and a fresh independent Android Bubble lane are required. The native lane performs seven actual pointer shots, verifies all 94 valid lattice positions by color/empty and exact HUD, then verifies same restored snapshot across pause/reentry/cold restart and two fictional local players. Merge only after exact-head CI. Physical Android/iOS and native Dart platform random equivalence are not yet independently verified. The user-provided compiled web random stream was exactly recovered.
