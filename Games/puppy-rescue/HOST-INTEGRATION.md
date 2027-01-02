# Native host handoff

Keep stable registry ID `puppy-rescue`; rename preview card to original title Puppy Save. Manifest is playable in the isolated native QA branch; do not merge until real Android tests pass. Reuse current game splash, Android/iOS common WebView and existing test-only SDK policy/continuation. The vendor+license path and assets are offline and supported by existing bundled game generator.

Accept exact checkpoint keys only:
```ts
{ version: 1; level: number; screen: 'menu' | 'draw' | 'lost'; stars: number[];
  hint: boolean; usedHint: boolean }
```
Require integer level 1…24, stars array exactly 24 integer values 0…3, both flags boolean, hint implies usedHint, and menu implies both false. Match the six exact keys; existing host size bound applies. Save per selected profile and game ID. Keep all 24 levels selectable for QA; no diamond spend. A completed level persists stars immediately, even before the victory dialog; a later cold resume enters the map. Lost checkpoint records actual loss for reward eligibility, but cold resume enters an uncompleted fresh drawing attempt. Cold restore restarts the selected uncompleted puzzle rather than trying to serialize the four- or five-second physics attempt. Same-WebView pause/resume preserves exact active simulation.

Optional reason `hint` is allowed only after a verified lost checkpoint, at most two explicit test-dialog requests per loss, through host QA flag `testRewards:true` and central test reward gate, never production ads. An ordinary free hint and retry remain available. Ensure child/unknown age receives safe global defaults. No data outside native bridge.

Native smoke requirements: open from actual catalog and wait until decoded art, verify no zoom and responsive clear controls; draw incomplete line and observe loss, use original free hint, deny/approve test reward separately, draw safe Level 1 route [72,203] → [275,203] (straight roof verified in original physics; browser authored path also verified) mapped from 360×448 logical board; observe four-second Level 1 win, next level and retained best stars; pause during swarm, resume without fast-forward; reenter after closing and confirm selected level/hint persistence; switch profile to confirm empty progress. Verify all prior games' suites unchanged.
