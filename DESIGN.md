# UI / UX Design Specification
Version 1.0 | Migration target; verify visual details from legacy UI in device previews before locking tokens.

## Design objective
Preserve the recognizable IQ Play Box playful, polished game-hub look while converting DOM/CSS screens to native React Native. The legacy app in `apps/mobile-web` is a *visual and flow reference* and is not production-ready. Reuse original licensed local art and assets.

## Information architecture
1. Splash/loading > first-run profile chooser/creator > Home (Games).
2. Main navigation: Games, Activities, Rewards/Diamonds, Favorites, Profile.
3. Home: compact header (brand/avatar/diamond balance), featured carousel, search, category chips, game grid, section cards, optional announcement.
4. Game details: artwork, information, age/engine/levels, unlock cost, game progress, Play/Unlock.
5. Game player: immersive orientation-aware WebView, visible pause/exit, stage/error/result overlay; never overlay input with unexpected ads.
6. Activities: subject/age filters, locally available tasks and online-loaded tasks; states for loading/error/complete.
7. Profile: switch/create/edit/remove profiles, account status, login/register, logout (registered only), privacy/settings.
8. Admin screens are independent, responsive and authenticated.

## Native visual system (proposed tokens)
- Brand: retain old purple-family accents, bright game-specific artwork, dark ink and neutral backgrounds; derive precise hex values after visual QA.
- Spacing: 4px base unit, 8/12/16/24/32 scales.
- Cards: rounded 12–20px, clear image hierarchy and accessible shadows.
- Type: distinct heading/body/caption scale; support platform scaling and fallback fonts.
- Navigation: native stack + bottom tabs; deep links deferred.
- Motion: quick transitions and tactile presses; reduced-motion option disables nonessential movement.
- Portrait-first home; specific games opt into landscape via manifest/orientation policy.
- Ads should occupy known safe placements; no deceptive close controls.

## Screen-state matrix
| Screen | Happy path | Alternate states |
|---|---|---|
| First run | Create player | invalid nickname/age, recover saved profile |
| Home | Game cards/filter | no games found, remote config offline |
| Game detail | Play/unlock | not enough diamonds, locked, unavailable |
| Player | Active game | loading, pause, failed mount, crash, resume, completion |
| Activity | Answer/reward | downloaded-content unavailable, already claimed |
| Wallet | Balance/history | pending reward, inconsistent ledger recovery |
| Profile | Switch/log out | guest, verified/unverified email, offline |
| Update | Optional/forced | URL unavailable, store unreachable, cached config |

## Interaction principles
- Never block game launch for network-dependent banners/analytics.
- A tap on a coming-soon game clearly explains unavailable status; do not pretend it is playable.
- Password and admin roles stay out of guest screens.
- Friendly errors should tell users what action to take (retry, return home, continue offline).
- Distinguish 'unlocked permanently' from 'free to play', 'coming soon', and temporary availability.

## Visual QA gate
Capture old web screen references, then capture matched native screens on representative phone sizes. Compare layout/typography/artwork/navigation, fix keyboard, safe areas, notch, rotation, dark mode, accessibility and performance before marking parity complete.

## Android v2.1 reference review

The uploaded build uses bundled web screens. Its purple splash, overlapping white onboarding card, four age bands, five avatars, game shelves, two-column library and player picker guide the native preview. Use its original logo and artwork. Home links to activities and the balance opens Rewards. Keep diamonds and avoid the old timed coin model.

The native preview offers local logout and age-based practice. The reference parent area, PIN, time limits, weekly assessment scheduling and theme switch remain separate work. Trial credits use the device date and have no monetary value.
