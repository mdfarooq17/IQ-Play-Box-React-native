export interface LevelGoal {
  type: 'color' | 'frosting' | 'score';
  color?: number;
  count: number;
  label: string;
}

export interface LevelConfig {
  id: number;
  name: string;
  rows: number;
  cols: number;
  moves: number;
  numColors: number; // 4 (easy) -> 5 (medium) -> 6 (hard)
  targetScore: number;
  goals: LevelGoal[];
  /** 1 = playable, 0 = empty hole, 2 = 1-layer frosting, 3 = 2-layer frosting */
  layout: number[][];
}

export interface CandyDef {
  name: string;
  base: number;
  light: number;
  dark: number;
  shape: 'drop' | 'square' | 'bean' | 'diamond' | 'heart' | 'star';
}

export const CANDY_DEFS: CandyDef[] = [
  { name: 'Blue Drop',    base: 0x0ea5e9, light: 0xbae6fd, dark: 0x0369a1, shape: 'drop' },
  { name: 'Green Gem',    base: 0x22c55e, light: 0xbbf7d0, dark: 0x15803d, shape: 'square' },
  { name: 'Orange Bean',  base: 0xf97316, light: 0xfed7aa, dark: 0xc2410c, shape: 'bean' },
  { name: 'Purple Plum',  base: 0xa855f7, light: 0xe9d5ff, dark: 0x7e22ce, shape: 'diamond' },
  { name: 'Red Heart',    base: 0xef4444, light: 0xfecaca, dark: 0xb91c1c, shape: 'heart' },
  { name: 'Yellow Star',  base: 0xeab308, light: 0xfef08a, dark: 0xa16207, shape: 'star' },
];

const THEMES = [
  'Sugar Meadow', 'Frosting Forest', 'Berry Cascade', 'Caramel Canyon',
  'Lollipop Lagoon', 'Toffee Tower', 'Jelly Jungle', 'Choco Summit',
  'Mint Mountain', 'Honey Haven'
];

// Deterministic layout generator so every one of the 100 levels is unique & playable
function generateLayout(levelId: number, rows: number, cols: number): { layout: number[][]; frostingCount: number } {
  const layout: number[][] = [];
  let frostingCount = 0;
  const pattern = levelId % 6;

  for (let r = 0; r < rows; r++) {
    const row: number[] = [];
    for (let c = 0; c < cols; c++) {
      let val = 1;

      // Shape cutouts (starting from level 4)
      if (levelId >= 4) {
        if (pattern === 1 && (r === 0 || r === rows - 1) && (c === 0 || c === cols - 1)) val = 0;
        if (pattern === 2 && r === 0 && (c === 0 || c === cols - 1)) val = 0;
        if (pattern === 3 && Math.abs(r - 3) + Math.abs(c - 3) > 4) val = 0;
        if (pattern === 4 && (r === 3 && c === 3)) val = 0;
        if (pattern === 5 && ((r === 0 && c === 3) || (r === rows - 1 && c === 3))) val = 0;
      }

      // Add frosting blockers gradually as difficulty increases
      if (val === 1 && levelId >= 2) {
        const isCenter = r >= 2 && r <= rows - 3 && c >= 2 && c <= cols - 3;
        const isCross = r === 3 || c === 3;
        const hasFrosting =
          (levelId % 2 === 0 && isCenter && ((r + c + levelId) % 2 === 0 || levelId > 20)) ||
          (levelId >= 10 && levelId % 3 === 0 && isCross && c > 0 && c < cols - 1 && r > 0 && r < rows - 1);

        if (hasFrosting) {
          val = levelId >= 35 && (r + c) % 3 === 0 ? 3 : 2;
          frostingCount += val === 3 ? 2 : 1;
        }
      }

      row.push(val);
    }
    layout.push(row);
  }
  return { layout, frostingCount };
}

export function build100Levels(): LevelConfig[] {
  const levels: LevelConfig[] = [];
  const rows = 7;
  const cols = 7;

  for (let id = 1; id <= 100; id++) {
    const theme = THEMES[Math.floor((id - 1) / 10) % THEMES.length];
    const numColors = id <= 8 ? 4 : id <= 30 ? 5 : 6;
    const moves = Math.max(14, 26 - Math.floor((id - 1) / 10));
    const targetScore = 800 + id * 160;

    const { layout, frostingCount } = generateLayout(id, rows, cols);
    const goals: LevelGoal[] = [];

    if (id === 1) {
      goals.push({ type: 'color', color: 0, count: 15, label: 'Blue Drops' });
    } else if (frostingCount > 0 && id % 2 === 0) {
      goals.push({ type: 'frosting', count: frostingCount, label: 'Frosting' });
    } else {
      const c1 = (id - 1) % numColors;
      const count1 = Math.min(40, 14 + Math.floor(id * 0.3));
      goals.push({ type: 'color', color: c1, count: count1, label: CANDY_DEFS[c1].name });
    }

    // Dual-target levels starting from Level 7
    if (id >= 7 && id % 3 === 0) {
      const c2 = (id + 1) % numColors;
      const existing = goals.find((g) => g.type === 'color' && g.color === c2);
      if (!existing) {
        goals.push({
          type: 'color',
          color: c2,
          count: Math.min(30, 10 + Math.floor(id * 0.2)),
          label: CANDY_DEFS[c2].name,
        });
      }
    }

    levels.push({
      id,
      name: `${theme} #${id}`,
      rows,
      cols,
      moves,
      numColors,
      targetScore,
      goals,
      layout,
    });
  }
  return levels;
}

export const LEVELS: LevelConfig[] = build100Levels();
