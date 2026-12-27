# Glow Grid

An original offline HTML puzzle for IQ Play Box. Light all nine tiles by tapping a tile to flip its state and those of its orthogonal neighbors. Reset retries the current puzzle. Each win adds 110 minus ten times the moves, with a minimum of ten points. Play again starts a fresh run.

Each level lists zero-based tile indices in row-major order. Applying these flips to a lit board constructs a solvable puzzle. Applying them again solves it. All visual elements use CSS and text. There are no external assets or runtime downloads.

From the repository root, run `node Scripts/bundle-game.mjs IQ-Play-Box-App/src/gameBundle.ts` after editing. The bootstrap script also does this automatically. The HTML entry is a template that requires packaging and a host. The browser test uses Playwright with Chrome and a simulated host.
