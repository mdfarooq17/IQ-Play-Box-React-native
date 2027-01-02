# Candy Pop native migration and verification contract

This integration branch marks Candy Pop playable for offline QA. Main stays
unchanged until the Android workflow is green. The stable game id is unchanged
from the existing preview card: candy-pop. The default price stays 20 diamonds;
the existing temporary FREE_PLAY_TEST_MODE controls access.

## Native contracts
- Checkpoint typed in Templates/native-app/gameStore.ts: version, screen,
  one-based level, 100-character stars string, 100 highest scores, 49-character
  board encoding, one or two target counts, moves, score, 0/1 revive count.
- The native validator uses exact source-derived level rules (immutable
  moves cap, colors, original layout, target caps and frosting target index).
  It verifies 100 original levels, exact hole positions, blocker layers,
  valid per-level colors, target counts, score limits and completion state.
  Board encoding: 0..5 normal, A..F striped horizontal, G..L striped vertical,
  M..R bomb, x thin frosting, X thick frosting, _ hole.
- The 2048-character receiver bound is specific to Candy Pop, so 100 best
  scores can be saved; prior game bounds remain 1024. All messages still
  require the correct game/session/protocol and next message ID, and do not
  provide wallet, ad-provider, or Firebase privileges.
- The preview revive is opt-in, host-owned and enabled only by the existing
  native FREE_PLAY_TEST_MODE. The receiver allows reason revive for Candy
  Pop only after a valid lost state with revives=0. The native confirmation
  clearly says no ad, payment or deduction. Cancel retains free restart;
  approval resumes the exact board with five moves and one-time cap.
- Game progress uses existing SQLite (owner, game) key. Host waits for
  acknowledged writes on exit; fresh profiles do not inherit progress.
  Arrow Escape and Arrowbud checkpoints and original levels are unchanged.
- The already-existing vendor packer in Scripts/bundle-game.mjs embeds the
  official local minified Phaser bundle + MIT license; React/game code is
  separately bundled. No URL, runtime download, storage or network is used.
- If gameConfig.ts level rules change, update the native candyRules table
  using levels.json. Each row is [moves, numColors, layout.flat().join(''),
  goals.map(g=>g.count), goals.findIndex(g=>g.type==='frosting')].
  The profile tests compare each original level with native validation.

## Verification
Local passed: TypeScript source and gameStore, reproducible build, actual
generated native game bundle offline Chromium play (100 level count, touch,
win/next, restore, pause, test reward, 320x480/390x650/720x350 layout), and
profile SQLite tests including malformed high-score and board data.
The original source level config remains byte-identical to supplied ZIP.

The Android workflow uses the actual APK and two fictional local profiles
from the existing Android smoke-test. Scripts/candy-android-ui.py finds the
rendered 7x7 board from framebuffer candy colors and performs a real legal
swipe (no test fixture injection). Verifies actual moves, pause/resume,
same board on exit/re-entry, cold restart and distinct Sam/Alex profiles.
Before launch it starts a fresh native activity with saved profiles.
Browser/CI workflow still verifies 2D Arrow Escape and 3D Arrowbud separately.
No production ads, no Play Store changes, no release claims before full CI.
