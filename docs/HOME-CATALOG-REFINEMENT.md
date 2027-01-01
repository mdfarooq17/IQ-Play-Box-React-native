# Home catalog refinement

This change is deliberately independent of the app's color theme.

- Start playing and Favorites render small, artwork-only cards with accessible game names. Categories remain visible on full catalog cards.
- Favorites only appears when at least one saved game remains visible in the current catalog. Hiding a game does not erase its existing stored favorite or progress.
- Category icon and label share one horizontal scrolling control, preserving the active state and a 44dp minimum height.
- No favorite heart overlays on thumbnails. Long-press or the screen reader's **Game details** action opens a detail sheet with artwork, name, category, description, access status and add/remove favorite. Normal tap retains existing game details and launch flow, with a second accessible favorite control.
- `catalogVisible:false` retires Glow Grid from all generated consumer lists and launch selection; its game files, regression bundle and stored player data are retained for reversible restoration.

Native smoke coverage verifies the empty and populated Favorites states, long-press details and normal tap, retired card absence, and reflow at small phone and tablet logical viewport sizes. Existing offline game and per-profile SQLite regression coverage remains intact. No production advertising or global color theme change is included.
