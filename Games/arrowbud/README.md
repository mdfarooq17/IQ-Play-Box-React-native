# Arrowbud 3D
Distinct from flat Arrow Escape. Original game source recovered from the owner's
**Arrowbud v1.0 APK** and **arrowbud-android.zip**, including original geometry,
faces and arrow placement, 40 shape/size/difficulty stages, sound effects,
mascot, victory/lose UI, and visual identity. Three.js is bundled locally; MIT
notice in assets. Original maintained cover from earlier IQ Play Box website.

The original solver-friendly placement algorithm runs during asset generation,
seeded by level so exact boards can be resumed. The resulting levels.json
preserves the 40 original stage definitions and is checked for solvability. Run
`cd Games/arrowbud && node tools/generate-levels.cjs` to regenerate and verify.
No runtime level generator search is needed; the hosted game draws the exact
pre-generated layout. The old home preview shows a lightweight subset of the
original Dodeca scene to keep launch fast; all playable boards remain complete.

Shared IQPlayBox protocol: profile-specific level, remaining arrows (compact
bitset), hearts, hints, stars, preferences, elapsed time and camera rotation/zoom
persist locally. Native host supplies the splash. Model drag/pinch changes the
camera only, never WebView page scale; the host owns pause and optional test
rewards. All levels are accessible in testing mode. No app-open ads, network
dependencies, standalone Android bridge, external links or demo sponsors.

Checks: `Scripts/check-arrowbud.py` launches actual software WebGL, exercises
touch/rotation/zoom, checks restore and all 40 boards; Android workflow adds
visual 3D touch, native pause/resume and profile isolation tests. No claim of
physical phone/GPU or iOS performance until separately tested.
