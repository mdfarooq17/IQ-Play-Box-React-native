# Existing game migration tracker — first batch

This is a source inventory, not a claim that all listed games are playable in the native app. Use the latest verified original source, preserving separate gameplay, distinct IDs, covers, profile saves and existing game rules. Historical source locations are read-only.

| Game | Source | Native migration status |
|---|---|---|
| Glow Grid | Existing native source | Existing 12-level playable baseline |
| Arrow Escape (2D) | User-supplied Arrow Escape v3 HTML; legacy packages/games/arrow-escape | Implemented in first batch, pending all CI / emulator gates |
| Arrowbud (3D) | User-supplied arrowbud-android ZIP / Arrowbud APK | Pending separate 3D card, source/asset audit and host adapter |
| Candy Pop | User-supplied Candy Pop v3 HTML / ZIP | Pending source validation and adapter |
| Ridge Jet | Legacy packages/games/ridge-jet, user-supplied RidgeJet v1.5 ZIP; separate 32-track trials | Pending 3D bundle and size/performance audit |
| RideZone | User-supplied RideZone v1.5 source ZIP | Pending 3D bundle and size/performance audit |
| Super Drive (Amber Run rename) | User-supplied Amber Run v1.7 APK / earlier HTML | Recover latest authorized source, audit assets, pending |
| Dewdrop Rally | User-supplied v0.12 backup, possibly APK-only | Recover exact authorized embedded source; pending |
| Bus Jam, 2048 Merge, Color Switch Rush, Dog Rescue, Dunk Rush, Marble Rush, Number Match 10, Pipe Flow, Rope Shape, Single Line Draw, Traffic Jam | Corresponding legacy packages/games modules | Pending original-version comparison and per-game adapter/QA |
| Color Sort, Jigsaw, Maze, Memory, Spot Difference, Sudoku, Tic Tac Toe, Word Find | Legacy mindgo-puzzles/src/classics with shared runtime | Pending standalone packaging and per-game QA |

Do not create executable code from inaccessible source or conflate same-name games. Do not claim a device run from source inventory alone. Before merging each playable module: offline test, gameplay and saved-data validation, no excessive zoom/scroll, no direct wallet mutation, native host lifecycle and device/emulator checks. Consolidate revisions of the same game, not genuinely distinct variants. New original trend-based games are separate from this migration.
