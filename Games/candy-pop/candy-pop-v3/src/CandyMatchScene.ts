import Phaser from 'phaser';
import { CANDY_DEFS, LevelConfig, LevelGoal } from './gameConfig';

type SpecialType = 'none' | 'striped-h' | 'striped-v' | 'color-bomb';

interface Cell {
  row: number;
  col: number;
  playable: boolean;
  frosting: number; // 0 = none, 1 = thin, 2 = thick
  frostingSprite?: Phaser.GameObjects.Container;
  color: number;
  special: SpecialType;
  sprite?: Phaser.GameObjects.Container;
}

export interface BoardCheckpoint {
  board: string;
  remaining: number[];
  moves: number;
  score: number;
}
const CANDY_CODES = '012345ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const SPECIALS: SpecialType[] = ['none','striped-h','striped-v','color-bomb'];
export interface HudCallbacks {
  onUpdate: (data: {
    moves: number;
    goals: LevelGoal[];
    score: number;
    level: number;
  }) => void;
  onLevelComplete: (score: number, stars: number) => void;
  onSettled: (checkpoint: BoardCheckpoint) => void;
  onLevelFail: (score: number) => void;
}

export class CandyMatchScene extends Phaser.Scene {
  private level!: LevelConfig;
  private callbacks!: HudCallbacks;
  private grid: Cell[][] = [];
  private tileSize = 48;
  private offsetX = 0;
  private offsetY = 0;

  private selectedCell: Cell | null = null;
  private dragStartCell: Cell | null = null;
  private dragStartX = 0;
  private dragStartY = 0;
  private isDragging = false;
  private isBusy = false;

  private movesLeft = 0;
  private goalsState: LevelGoal[] = [];
  private score = 0;
  private comboCount = 0;
  private restored?: BoardCheckpoint;

  constructor() {
    super('CandyMatchScene');
  }

  init(data: { level: LevelConfig; callbacks: HudCallbacks; restored?: BoardCheckpoint }) {
    this.level = data.level;
    this.callbacks = data.callbacks;
    this.restored = data.restored;
    this.movesLeft = this.level.moves;
    this.goalsState = this.level.goals.map((g) => ({ ...g }));
    this.score = 0;
    this.comboCount = 0;
    this.selectedCell = null;
    this.dragStartCell = null;
    this.isDragging = false;
    this.isBusy = false;
  }

  create() {
    const { width, height } = this.scale;
    const maxBoardW = width - 16;
    const maxBoardH = height - 16;
    this.tileSize = Math.floor(
      Math.min(maxBoardW / this.level.cols, maxBoardH / this.level.rows)
    );

    this.offsetX = Math.floor((width - this.tileSize * this.level.cols) / 2);
    this.offsetY = Math.floor((height - this.tileSize * this.level.rows) / 2);

    this.buildBoard();
    if (this.restored) this.restoreBoard(this.restored);
    else if (!this.hasValidMoves()) this.shuffleBoard();
    this.setupInput();
    this.emitHud();
    this.callbacks.onSettled(this.snapshot());
    this.restored = undefined;
  }

  private snapshot(): BoardCheckpoint {
    return {
      board: this.grid.flat().map(c => !c.playable ? '_' : c.frosting === 1 ? 'x' : c.frosting === 2 ? 'X' :
        CANDY_CODES[SPECIALS.indexOf(c.special)*6 + c.color]).join(''),
      remaining: this.goalsState.map(g => Math.max(0,g.count)), moves: this.movesLeft, score: this.score,
    };
  }

  private restoreBoard(saved: BoardCheckpoint) {
    // Treat stored progress as untrusted, even though the native host validates it.
    if (saved.board.length !== this.level.rows*this.level.cols ||
        saved.remaining.length !== this.level.goals.length ||
        saved.remaining.some((v,i) => !Number.isInteger(v) || v < 0 || v > this.level.goals[i].count) ||
        !Number.isInteger(saved.moves) || saved.moves < 0 || saved.moves > this.level.moves) {
      throw new Error('Invalid Candy Pop checkpoint');
    }
    const cells = this.grid.flat();
    const frostingRemaining = [...saved.board].filter(c=>c==='x').length + 2*[...saved.board].filter(c=>c==='X').length;
    const frostGoal = this.level.goals.findIndex(g=>g.type==='frosting');
    if (frostGoal >= 0 && saved.remaining[frostGoal] !== frostingRemaining) throw new Error('Invalid frosting checkpoint');
    cells.forEach((cell,i) => {
      const c = saved.board[i], original=this.level.layout[cell.row][cell.col];
      if (c === '_') { if (cell.playable) throw new Error('Invalid hole'); return; }
      if (!cell.playable) throw new Error('Invalid tile');
      cell.sprite?.destroy(); cell.sprite=undefined;
      cell.frostingSprite?.destroy(); cell.frostingSprite=undefined;
      if (c==='x'||c==='X') {
        cell.frosting = c==='x'?1:2;
        if (cell.frosting > original-1) throw new Error('Invalid frosting');
        cell.color=-1; cell.special='none';
        cell.frostingSprite=this.createFrostingSprite(cell.row,cell.col,cell.frosting);
      } else {
        const index=CANDY_CODES.indexOf(c);
        if (index<0||index>=24||index%6>=this.level.numColors) throw new Error('Invalid candy');
        cell.frosting=0; cell.color=index%6; cell.special=SPECIALS[Math.floor(index/6)];
        cell.sprite=this.createCandySprite(cell.row,cell.col,cell.color,cell.special);
      }
    });
    this.movesLeft=saved.moves; this.score=saved.score;
    this.goalsState=this.level.goals.map((g,i)=>({...g,count:saved.remaining[i]}));
  }

  private emitHud() {
    this.callbacks.onUpdate({
      moves: this.movesLeft,
      goals: this.goalsState.map((g) => ({ ...g, count: Math.max(0, g.count) })),
      score: this.score,
      level: this.level.id,
    });
  }

  private getCellPos(row: number, col: number) {
    return {
      x: this.offsetX + col * this.tileSize + this.tileSize / 2,
      y: this.offsetY + row * this.tileSize + this.tileSize / 2,
    };
  }

  private buildBoard() {
    this.grid = [];
    for (let r = 0; r < this.level.rows; r++) {
      const rowArr: Cell[] = [];
      for (let c = 0; c < this.level.cols; c++) {
        const val = this.level.layout[r][c];
        const playable = val !== 0;
        const frosting = val === 3 ? 2 : val === 2 ? 1 : 0;

        if (playable) {
          const { x, y } = this.getCellPos(r, c);
          const isEven = (r + c) % 2 === 0;
          const tileColor = isEven ? 0x2e1f47 : 0x3b2859;
          this.add
            .rectangle(x, y, this.tileSize - 3, this.tileSize - 3, tileColor, 0.92)
            .setStrokeStyle(1, 0x7c3aed, 0.3).setDepth(0);
        }

        const cell: Cell = {
          row: r,
          col: c,
          playable,
          frosting,
          color: -1,
          special: 'none',
        };

        if (frosting > 0) {
          cell.frostingSprite = this.createFrostingSprite(r, c, frosting);
        } else if (playable) {
          cell.color = this.pickNonMatchingColor(r, c, rowArr);
          cell.sprite = this.createCandySprite(r, c, cell.color, 'none');
        }

        rowArr.push(cell);
      }
      this.grid.push(rowArr);
    }
  }

  private createFrostingSprite(row: number, col: number, layers: number) {
    const { x, y } = this.getCellPos(row, col);
    const s = this.tileSize - 6;
    // Candy and frosting must stay above ALL board tiles after gravity moves them.
    const container = this.add.container(x, y).setDepth(10);
    const g = this.add.graphics();
    if (layers >= 2) {
      g.fillStyle(0x93c5fd, 1);
      g.fillRoundedRect(-s / 2, -s / 2, s, s, 9);
      g.fillStyle(0xeff6ff, 0.95);
      g.fillRoundedRect(-s / 2 + 5, -s / 2 + 5, s - 10, s - 12, 6);
      g.lineStyle(2, 0x3b82f6, 1);
      g.strokeRoundedRect(-s / 2, -s / 2, s, s, 9);
    } else {
      g.fillStyle(0xdbeafe, 0.95);
      g.fillRoundedRect(-s / 2, -s / 2, s, s, 9);
      g.fillStyle(0xffffff, 0.85);
      g.fillRoundedRect(-s / 2 + 4, -s / 2 + 4, s - 8, s - 10, 6);
      g.lineStyle(2, 0x93c5fd, 1);
      g.strokeRoundedRect(-s / 2, -s / 2, s, s, 9);
    }
    container.add(g);
    return container;
  }

  private pickNonMatchingColor(r: number, c: number, currentRow: Cell[]): number {
    const maxColors = this.level.numColors;
    let color = Phaser.Math.Between(0, maxColors - 1);
    let attempts = 0;
    while (attempts < 20) {
      const horizMatch =
        c >= 2 &&
        currentRow[c - 1].color === color &&
        currentRow[c - 2].color === color;
      const vertMatch =
        r >= 2 &&
        this.grid[r - 1][c].color === color &&
        this.grid[r - 2][c].color === color;
      if (!horizMatch && !vertMatch) break;
      color = (color + 1) % maxColors;
      attempts++;
    }
    return color;
  }

  private createCandySprite(
    row: number,
    col: number,
    colorIdx: number,
    special: SpecialType
  ) {
    const { x, y } = this.getCellPos(row, col);
    const r = this.tileSize * 0.37;
    // Candy and frosting must stay above ALL board tiles after gravity moves them.
    const container = this.add.container(x, y).setDepth(10);
    const g = this.add.graphics();

    if (special === 'color-bomb') {
      g.fillStyle(0x271710, 1);
      g.fillCircle(0, 2, r);
      g.fillStyle(0x523124, 1);
      g.fillCircle(0, 0, r * 0.94);
      const colors = [0x38bdf8, 0xfef08a, 0xf87171, 0x4ade80, 0xc084fc, 0xfb923c];
      for (let i = 0; i < 12; i++) {
        const angle = (i / 12) * Math.PI * 2;
        const dist = (i % 2 === 0 ? 0.56 : 0.28) * r;
        g.fillStyle(colors[i % colors.length], 1);
        g.fillCircle(Math.cos(angle) * dist, Math.sin(angle) * dist, 3);
      }
      container.add(g);
    } else {
      const def = CANDY_DEFS[colorIdx];
      // Drop shadow
      g.fillStyle(0x000000, 0.3);
      g.fillCircle(0, 3, r * 0.92);

      if (def.shape === 'drop') {
        g.fillStyle(def.dark, 1);
        g.fillCircle(0, r * 0.16, r * 0.85);
        g.fillStyle(def.base, 1);
        g.fillCircle(0, r * 0.08, r * 0.82);
        g.beginPath();
        g.moveTo(0, -r * 0.98);
        g.lineTo(-r * 0.68, -r * 0.04);
        g.lineTo(r * 0.68, -r * 0.04);
        g.closePath();
        g.fillPath();
        g.fillStyle(def.light, 0.78);
        g.fillEllipse(-r * 0.24, -r * 0.1, r * 0.3, r * 0.16);
      } else if (def.shape === 'square') {
        const s = r * 1.56;
        g.fillStyle(def.dark, 1);
        g.fillRoundedRect(-s / 2, -s / 2 + 2, s, s, 8);
        g.fillStyle(def.base, 1);
        g.fillRoundedRect(-s / 2, -s / 2, s, s - 2, 8);
        g.fillStyle(def.light, 0.7);
        g.fillRoundedRect(-s / 2 + 4, -s / 2 + 3, s * 0.65, s * 0.26, 4);
      } else if (def.shape === 'bean') {
        g.fillStyle(def.dark, 1);
        g.fillRoundedRect(-r * 0.9, -r * 0.62 + 2, r * 1.8, r * 1.24, r * 0.6);
        g.fillStyle(def.base, 1);
        g.fillRoundedRect(-r * 0.9, -r * 0.62, r * 1.8, r * 1.24, r * 0.6);
        g.fillStyle(def.light, 0.75);
        g.fillEllipse(-r * 0.25, -r * 0.26, r * 0.62, r * 0.22);
      } else if (def.shape === 'diamond') {
        g.fillStyle(def.dark, 1);
        g.beginPath();
        g.moveTo(0, -r * 0.95 + 2); g.lineTo(r * 0.92, 2);
        g.lineTo(0, r * 0.95 + 2); g.lineTo(-r * 0.92, 2);
        g.closePath(); g.fillPath();
        g.fillStyle(def.base, 1);
        g.beginPath();
        g.moveTo(0, -r * 0.95); g.lineTo(r * 0.92, 0);
        g.lineTo(0, r * 0.95); g.lineTo(-r * 0.92, 0);
        g.closePath(); g.fillPath();
        g.fillStyle(def.light, 0.7);
        g.beginPath();
        g.moveTo(0, -r * 0.65); g.lineTo(r * 0.35, -r * 0.08); g.lineTo(-r * 0.35, -r * 0.08);
        g.closePath(); g.fillPath();
      } else if (def.shape === 'heart') {
        g.fillStyle(def.dark, 1);
        g.fillCircle(-r * 0.36, -r * 0.16, r * 0.48);
        g.fillCircle(r * 0.36, -r * 0.16, r * 0.48);
        g.beginPath(); g.moveTo(-r * 0.8, 0); g.lineTo(0, r * 0.92); g.lineTo(r * 0.8, 0); g.closePath(); g.fillPath();
        g.fillStyle(def.base, 1);
        g.fillCircle(-r * 0.36, -r * 0.19, r * 0.48);
        g.fillCircle(r * 0.36, -r * 0.19, r * 0.48);
        g.beginPath(); g.moveTo(-r * 0.8, -r * 0.05); g.lineTo(0, r * 0.88); g.lineTo(r * 0.8, -r * 0.05); g.closePath(); g.fillPath();
        g.fillStyle(def.light, 0.75);
        g.fillCircle(-r * 0.42, -r * 0.3, r * 0.18);
      } else {
        // Starburst candy
        g.fillStyle(def.dark, 1);
        g.fillCircle(0, 2, r * 0.86);
        g.fillStyle(def.base, 1);
        g.fillCircle(0, 0, r * 0.86);
        g.fillStyle(def.light, 0.78);
        g.fillEllipse(-r * 0.24, -r * 0.28, r * 0.4, r * 0.2);
      }

      if (special === 'striped-h') {
        g.fillStyle(0xffffff, 0.9);
        g.fillRoundedRect(-r * 0.82, -r * 0.28, r * 1.64, r * 0.18, 2);
        g.fillRoundedRect(-r * 0.82, r * 0.12, r * 1.64, r * 0.18, 2);
      } else if (special === 'striped-v') {
        g.fillStyle(0xffffff, 0.9);
        g.fillRoundedRect(-r * 0.28, -r * 0.82, r * 0.18, r * 1.64, 2);
        g.fillRoundedRect(r * 0.12, -r * 0.82, r * 0.18, r * 1.64, 2);
      }

      container.add(g);
    }

    container.setSize(this.tileSize, this.tileSize);
    return container;
  }

  private getCellAtPointer(x: number, y: number): Cell | null {
    const col = Math.floor((x - this.offsetX) / this.tileSize);
    const row = Math.floor((y - this.offsetY) / this.tileSize);
    if (row < 0 || row >= this.level.rows || col < 0 || col >= this.level.cols) return null;
    const cell = this.grid[row][col];
    if (!cell.playable || cell.frosting > 0 || !cell.sprite) return null;
    return cell;
  }

  private setupInput() {
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.isBusy || this.movesLeft <= 0 || this.goalsState.every(g=>g.count<=0)) return;
      const cell = this.getCellAtPointer(pointer.x, pointer.y);
      if (!cell) return;

      this.dragStartCell = cell;
      this.dragStartX = pointer.x;
      this.dragStartY = pointer.y;
      this.isDragging = true;

      if (this.selectedCell && this.selectedCell !== cell) {
        const isAdj =
          Math.abs(this.selectedCell.row - cell.row) +
          Math.abs(this.selectedCell.col - cell.col) === 1;
        if (isAdj) {
          const prev = this.selectedCell;
          this.tweens.add({ targets: prev.sprite, scale: 1.0, duration: 80 });
          this.selectedCell = null;
          this.isDragging = false;
          this.dragStartCell = null;
          void this.attemptSwap(prev, cell).catch(e => window.dispatchEvent(new ErrorEvent('error',{error:e,message:String(e)})));
          return;
        }
        this.tweens.add({ targets: this.selectedCell.sprite, scale: 1.0, duration: 80 });
      }

      this.selectedCell = cell;
      this.tweens.add({ targets: cell.sprite, scale: 1.18, duration: 90 });
    });

    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (!this.isDragging || !this.dragStartCell || this.isBusy) return;
      const dx = pointer.x - this.dragStartX;
      const dy = pointer.y - this.dragStartY;
      const threshold = this.tileSize * 0.32;

      if (Math.abs(dx) < threshold && Math.abs(dy) < threshold) return;

      let tr = this.dragStartCell.row;
      let tc = this.dragStartCell.col;
      if (Math.abs(dx) > Math.abs(dy)) tc += dx > 0 ? 1 : -1;
      else tr += dy > 0 ? 1 : -1;

      const startCell = this.dragStartCell;
      this.isDragging = false;
      this.dragStartCell = null;
      if (startCell.sprite) {
        this.tweens.add({ targets: startCell.sprite, scale: 1.0, duration: 80 });
      }
      this.selectedCell = null;

      if (tr >= 0 && tr < this.level.rows && tc >= 0 && tc < this.level.cols) {
        const targetCell = this.grid[tr][tc];
        if (targetCell.playable && targetCell.frosting === 0 && targetCell.sprite) {
          void this.attemptSwap(startCell, targetCell).catch(e => window.dispatchEvent(new ErrorEvent('error',{error:e,message:String(e)})));
        }
      }
    });

    this.input.on('pointerup', () => {
      this.isDragging = false;
      this.dragStartCell = null;
    });
  }

  private async attemptSwap(a: Cell, b: Cell) {
    this.isBusy = true;
    await this.animateSwap(a, b);
    this.swapCellData(a, b);

    // Special Color Bomb swap
    if (a.special === 'color-bomb' || b.special === 'color-bomb') {
      this.movesLeft--;
      this.comboCount = 1;
      const bombCell = a.special === 'color-bomb' ? a : b;
      const otherCell = bombCell === a ? b : a;
      const targetColor = otherCell.color;
      const cleared = new Set<Cell>([bombCell]);
      for (let r = 0; r < this.level.rows; r++) {
        for (let c = 0; c < this.level.cols; c++) {
          const cell = this.grid[r][c];
          if (cell.playable && cell.frosting === 0 && cell.color === targetColor) {
            cleared.add(cell);
          }
        }
      }
      this.showCallout('Divine!');
      await this.clearCellsAndCascade(cleared);
      await this.resolveBoard(this.findMatches());
      this.finishTurn();
      return;
    }

    const matches = this.findMatches();
    if (matches.length === 0) {
      await this.animateSwap(a, b);
      this.swapCellData(a, b);
      this.isBusy = false;
      return;
    }

    this.movesLeft--;
    this.comboCount = 0;
    this.emitHud();

    await this.resolveBoard(matches, b);
    this.finishTurn();
  }

  private settleSprites() {
    // The board checkpoint is logical and settled; remove any residual
    // tween transform so the displayed board is exactly the restored board.
    // Particle bursts and celebration callouts are independent and keep running.
    for (const cell of this.grid.flat()) {
      const pos = this.getCellPos(cell.row, cell.col);
      for (const sprite of [cell.sprite,cell.frostingSprite]) {
        if (!sprite) continue;
        this.tweens.killTweensOf(sprite);
        sprite.setPosition(pos.x,pos.y).setScale(1).setAlpha(1).setDepth(10);
      }
    }
  }

  private finishTurn() {
    const allGoalsDone = this.goalsState.every((g) => g.count <= 0);
    if (!allGoalsDone && this.movesLeft > 0 && !this.hasValidMoves()) {
      this.showCallout('Shuffling!');
      this.shuffleBoard();
    }
    this.settleSprites();
    this.isBusy = false;
    this.emitHud();
    this.callbacks.onSettled(this.snapshot());
    if (allGoalsDone) {
      const stars = this.movesLeft >= 8 ? 3 : this.movesLeft >= 3 ? 2 : 1;
      this.callbacks.onLevelComplete(this.score, stars);
    } else if (this.movesLeft <= 0) {
      this.callbacks.onLevelFail(this.score);
    }
  }

  private swapCellData(a: Cell, b: Cell) {
    const tc = a.color, ts = a.special, tsp = a.sprite;
    a.color = b.color; a.special = b.special; a.sprite = b.sprite;
    b.color = tc; b.special = ts; b.sprite = tsp;
  }

  private animateSwap(a: Cell, b: Cell): Promise<void> {
    return new Promise((resolve) => {
      const posA = this.getCellPos(a.row, a.col);
      const posB = this.getCellPos(b.row, b.col);
      this.tweens.add({ targets: a.sprite, x: posB.x, y: posB.y, duration: 130, ease: 'Sine.easeInOut' });
      this.tweens.add({
        targets: b.sprite, x: posA.x, y: posA.y, duration: 130, ease: 'Sine.easeInOut',
        onComplete: () => resolve(),
      });
    });
  }

  private spawnPopParticles(x: number, y: number, colorHex: number) {
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2 + Math.random() * 0.4;
      const speed = 26 + Math.random() * 34;
      const p = this.add.circle(x, y, 4 + Math.random() * 3, colorHex, 1).setDepth(20);
      this.tweens.add({
        targets: p,
        x: x + Math.cos(angle) * speed,
        y: y + Math.sin(angle) * speed,
        alpha: 0,
        scale: 0.2,
        duration: 300,
        onComplete: () => p.destroy(),
      });
    }
  }

  private findMatches(): Cell[][] {
    const groups: Cell[][] = [];
    for (let r = 0; r < this.level.rows; r++) {
      let run: Cell[] = [];
      for (let c = 0; c < this.level.cols; c++) {
        const cell = this.grid[r][c];
        if (cell.playable && cell.frosting === 0 && cell.color !== -1 && cell.special !== 'color-bomb' &&
            (run.length === 0 || run[0].color === cell.color)) {
          run.push(cell);
        } else {
          if (run.length >= 3) groups.push(run);
          run = cell.playable && cell.frosting === 0 && cell.color !== -1 && cell.special !== 'color-bomb' ? [cell] : [];
        }
      }
      if (run.length >= 3) groups.push(run);
    }
    for (let c = 0; c < this.level.cols; c++) {
      let run: Cell[] = [];
      for (let r = 0; r < this.level.rows; r++) {
        const cell = this.grid[r][c];
        if (cell.playable && cell.frosting === 0 && cell.color !== -1 && cell.special !== 'color-bomb' &&
            (run.length === 0 || run[0].color === cell.color)) {
          run.push(cell);
        } else {
          if (run.length >= 3) groups.push(run);
          run = cell.playable && cell.frosting === 0 && cell.color !== -1 && cell.special !== 'color-bomb' ? [cell] : [];
        }
      }
      if (run.length >= 3) groups.push(run);
    }
    return groups;
  }

  private async resolveBoard(initialMatches: Cell[][], swappedTarget?: Cell) {
    let matches = initialMatches;
    while (matches.length > 0) {
      this.comboCount++;
      const toClear = new Set<Cell>();
      const specialToSpawn: { cell: Cell; color: number; type: SpecialType }[] = [];

      for (const group of matches) {
        if (group.length >= 5) {
          const anchor = swappedTarget && group.includes(swappedTarget) ? swappedTarget : group[2];
          specialToSpawn.push({ cell: anchor, color: anchor.color, type: 'color-bomb' });
        } else if (group.length === 4) {
          const anchor = swappedTarget && group.includes(swappedTarget) ? swappedTarget : group[1];
          const isHoriz = group[0].row === group[1].row;
          specialToSpawn.push({ cell: anchor, color: anchor.color, type: isHoriz ? 'striped-v' : 'striped-h' });
        }
        for (const cell of group) {
          toClear.add(cell);
          if (cell.special === 'striped-h') {
            for (let cc = 0; cc < this.level.cols; cc++) toClear.add(this.grid[cell.row][cc]);
          } else if (cell.special === 'striped-v') {
            for (let rr = 0; rr < this.level.rows; rr++) toClear.add(this.grid[rr][cell.col]);
          }
        }
      }

      if (this.comboCount === 2) this.showCallout('Sweet!');
      else if (this.comboCount === 3) this.showCallout('Tasty!');
      else if (this.comboCount >= 4) this.showCallout('Divine!');

      await this.clearCellsAndCascade(toClear, specialToSpawn);
      matches = this.findMatches();
    }
  }

  private async clearCellsAndCascade(
    toClear: Set<Cell>,
    specialToSpawn: { cell: Cell; color: number; type: SpecialType }[] = []
  ) {
    const frostingToHit = new Set<Cell>();
    toClear.forEach((c) => {
      if (!c.playable) return;
      if (c.frosting>0) { frostingToHit.add(c); return; }
      if (c.color===-1) return;
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      for (const [dr, dc] of dirs) {
        const nr = c.row + dr, nc = c.col + dc;
        if (nr >= 0 && nr < this.level.rows && nc >= 0 && nc < this.level.cols) {
          if (this.grid[nr][nc].frosting > 0) frostingToHit.add(this.grid[nr][nc]);
        }
      }
    });

    frostingToHit.forEach((fc) => {
      const pos = this.getCellPos(fc.row, fc.col);
      this.spawnPopParticles(pos.x, pos.y, 0xbfdbfe);
      fc.frosting--;
      fc.frostingSprite?.destroy();
      if (fc.frosting > 0) {
        fc.frostingSprite = this.createFrostingSprite(fc.row, fc.col, fc.frosting);
      } else {
        fc.frostingSprite = undefined;
      }
      this.goalsState.forEach((g) => {
        if (g.type === 'frosting') g.count--;
      });
      this.score += 60;
    });

    toClear.forEach((cell) => {
      if (!cell.playable || cell.frosting > 0 || cell.color === -1) return;
      const pos = this.getCellPos(cell.row, cell.col);
      const pColor = cell.special === 'color-bomb' ? 0xfef08a : CANDY_DEFS[cell.color].light;
      this.spawnPopParticles(pos.x, pos.y, pColor);
      this.goalsState.forEach((g) => {
        if (g.type === 'color' && g.color === cell.color) g.count--;
      });
      this.score += 25 * this.comboCount;
      cell.sprite?.destroy();
      cell.sprite = undefined;
      cell.color = -1;
      cell.special = 'none';
    });

    const unique = new Map<Cell,{cell:Cell;color:number;type:SpecialType}>();
    for (const sp of specialToSpawn) if (!unique.has(sp.cell)||sp.type==='color-bomb') unique.set(sp.cell,sp);
    for (const sp of unique.values()) {
      sp.cell.color = sp.color;
      sp.cell.special = sp.type;
      sp.cell.sprite = this.createCandySprite(sp.cell.row, sp.cell.col, sp.color, sp.type);
    }

    this.emitHud();
    await this.delay(180);
    await this.applyGravityAndRefill();
  }

  private async applyGravityAndRefill() {
    for (let c = 0; c < this.level.cols; c++) {
      let writeRow = this.level.rows - 1;
      for (let r = this.level.rows - 1; r >= 0; r--) {
        const cell = this.grid[r][c];
        if (!cell.playable || cell.frosting > 0) continue;

        if (cell.color !== -1) {
          while (writeRow > r && (!this.grid[writeRow][c].playable || this.grid[writeRow][c].frosting > 0)) {
            writeRow--;
          }
          if (writeRow !== r) {
            const dest = this.grid[writeRow][c];
            dest.color = cell.color; dest.special = cell.special; dest.sprite = cell.sprite;
            cell.color = -1; cell.special = 'none'; cell.sprite = undefined;
            const pos = this.getCellPos(writeRow, c);
            this.tweens.add({ targets: dest.sprite, x: pos.x, y: pos.y, duration: 200, ease: 'Bounce.easeOut' });
          }
          writeRow--;
        }
      }

      for (let r = writeRow; r >= 0; r--) {
        const cell = this.grid[r][c];
        if (!cell.playable || cell.frosting > 0 || cell.color !== -1) continue;
        cell.color = Phaser.Math.Between(0, this.level.numColors - 1);
        cell.special = 'none';
        const sp = this.createCandySprite(r, c, cell.color, 'none');
        sp.y -= 90;
        cell.sprite = sp;
        const target = this.getCellPos(r, c);
        this.tweens.add({ targets: sp, y: target.y, duration: 240, ease: 'Bounce.easeOut' });
      }
    }
    await this.delay(250);
  }

  private showCallout(text: string) {
    const { width, height } = this.scale;
    const t = this.add.text(width / 2, height / 2, text, {
      fontSize: '36px', fontStyle: 'bold', color: '#fef08a', stroke: '#831843', strokeThickness: 7,
    }).setOrigin(0.5).setScale(0.6).setDepth(30);

    this.tweens.add({
      targets: t, y: height / 2 - 55, scale: 1.15, alpha: 0, duration: 850, ease: 'Back.easeOut',
      onComplete: () => t.destroy(),
    });
  }

  private hasValidMoves(): boolean {
    for (let r = 0; r < this.level.rows; r++) {
      for (let c = 0; c < this.level.cols; c++) {
        const cur = this.grid[r][c];
        if (!cur.playable || cur.frosting > 0) continue;
        for (const [nr, nc] of [[r, c + 1], [r + 1, c]]) {
          if (nr < this.level.rows && nc < this.level.cols) {
            const nb = this.grid[nr][nc];
            if (!nb.playable || nb.frosting > 0) continue;
            if (cur.special === 'color-bomb' || nb.special === 'color-bomb') return true;
            this.swapCellData(cur, nb);
            const ok = this.findMatches().length > 0;
            this.swapCellData(cur, nb);
            if (ok) return true;
          }
        }
      }
    }
    return false;
  }

  private shuffleBoard() {
    for (let attempt=0;attempt<120;attempt++) {
      for (let r=0;r<this.level.rows;r++) for (let c=0;c<this.level.cols;c++) {
        const cell=this.grid[r][c];
        if (cell.playable && cell.frosting===0) {
          cell.color=this.pickNonMatchingColor(r,c,this.grid[r]);
          cell.special='none';
        }
      }
      if (!this.findMatches().length && this.hasValidMoves()) {
        for (const cell of this.grid.flat()) if (cell.playable && cell.frosting===0) {
          cell.sprite?.destroy();
          cell.sprite=this.createCandySprite(cell.row,cell.col,cell.color,'none');
        }
        return;
      }
    }
    throw new Error('Unable to create a playable candy arrangement');
  }

  private delay(ms: number) {
    return new Promise((res) => this.time.delayedCall(ms, res));
  }
}
