# Custom game-style shell icon set

This pass restores the owner's prior IQ Play Box artwork, not an external stock icon library. No global color palette or gameplay changes are included.

- Categories: prior `category-all.svg`, `category-adventure.svg`, `category-puzzle-realistic.svg`, `category-word.svg`, `Glossy Pink Cartoon Brain Icon.png`, `Glossy Strategy Games Icon.png`, `Glossy 3D Racing Games Icon.png`, `Glossy Neon Arcade Games Icon.png`.
- Shell artwork: prior `nav-profile.svg` and `nav-games.svg`.
- Search/magnifier, next/back arrows, close, play, lock, pause and red heart: original `iq-play-box-gameplay-icons-v2.zip`; favorite inactive heart is the same artwork in a neutral tone.
- Existing custom Home, hint, gift, brand and diamond artwork remains in the app. The native wallet uses the branded diamond instead of platform emoji, and game host controls use the recovered back/play/pause icons.

Optimized 120×120 transparent WebP intermediates are checked into `Assets/icons/` and converted to bundled PNGs during bootstrap. The original asset colors are preserved (no tinting into a stock silhouette). Categories retain real labels, selected background and accessible selection state; controls retain text/accessibility labels and existing touch behavior. The visual set was checked at 26 px on light and selected dark surfaces. Total intermediate art is approximately 139 KB.

The APK test suite still exercises actual offline game launch, pause/resume, native touch, favorites, and tablet/small-screen catalog reflow; extra captures exercise search and selected category states.
