import { Game } from '../core/game.js';
import { WIDTH, HEIGHT, shuffle, roundRect } from '../core/util.js';

export const SHAPES = {
  I: [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]],
  O: [[1, 1], [1, 1]],
  T: [[0, 1, 0], [1, 1, 1], [0, 0, 0]],
  S: [[0, 1, 1], [1, 1, 0], [0, 0, 0]],
  Z: [[1, 1, 0], [0, 1, 1], [0, 0, 0]],
  J: [[1, 0, 0], [1, 1, 1], [0, 0, 0]],
  L: [[0, 0, 1], [1, 1, 1], [0, 0, 0]],
};
const COLORS = { I: '#68e1ff', O: '#ffd86b', T: '#c18dff', S: '#71f2a4', Z: '#ff7588', J: '#6ba5ff', L: '#ffb36b' };
const KICKS = [[0, 0], [-1, 0], [1, 0], [0, -1], [-2, 0], [2, 0], [-1, -1], [1, -1]];
const LINE_SCORES = [0, 100, 300, 500, 800];
const LINE_NAMES = ['', 'Single', 'Double', 'Triple', 'Quad!'];
const DAS = 160; // delay before auto-repeat, ms
const ARR = 45; // auto-repeat rate, ms
const SOFT_DROP = 35; // ms per row while soft dropping
const LOCK_DELAY = 500;
const MAX_LOCK_RESETS = 15;

export const rotateCW = (m) => m[0].map((_, i) => m.map((row) => row[i]).reverse());
export const rotateCCW = (m) => m[0].map((_, i) => m.map((row) => row[row.length - 1 - i]));
export const gravityFor = (level) => Math.max(50, 1000 * Math.pow(0.8, level - 1));

export class BlocksGame extends Game {
  static id = 'blocks';

  constructor(services) {
    super(services);
    this.cols = 10;
    this.rows = 20;
    this.cell = 26;
    this.boardX = (WIDTH - this.cols * this.cell) / 2;
    this.boardY = (HEIGHT - this.rows * this.cell) / 2;
    this.reset();
  }

  get title() { return 'Blocks'; }
  get subtitle() { return 'Stack falling pieces and clear full lines.'; }
  get help() {
    return [
      'Move <kbd>←</kbd> <kbd>→</kbd> (hold to slide), soft drop <kbd>↓</kbd>.',
      'Rotate <kbd>↑</kbd> / <kbd>X</kbd>, counter-rotate <kbd>Z</kbd>.',
      'Hard drop <kbd>Space</kbd>, hold piece <kbd>C</kbd> / <kbd>Shift</kbd>.',
      'Every 10 lines raises the level and the speed.',
    ];
  }
  get touchControls() {
    return [
      { key: 'ArrowLeft', label: '◀', aria: 'Move left' },
      { key: 'ArrowRight', label: '▶', aria: 'Move right' },
      { key: 'ArrowUp', label: '⟳', aria: 'Rotate' },
      { key: 'ArrowDown', label: '▼', aria: 'Soft drop' },
      { key: ' ', label: '⤓', aria: 'Hard drop' },
      { key: 'c', label: 'Hold', aria: 'Hold piece' },
    ];
  }

  reset() {
    this.board = Array.from({ length: this.rows }, () => Array(this.cols).fill(null));
    this.score = 0;
    this.lines = 0;
    this.level = 1;
    this.bag = [];
    this.holdKey = null;
    this.holdUsed = false;
    this.dropTimer = 0;
    this.lockTimer = 0;
    this.lockResets = 0;
    this.moveDir = 0;
    this.heldDirs = [];
    this.dasTimer = 0;
    this.arrTimer = 0;
    this.softDrop = false;
    this.toast = null;
    this.flash = 0;
    this.refillQueue();
    this.spawn();
  }

  refillQueue() {
    while (this.bag.length < 7) this.bag.push(...shuffle(Object.keys(SHAPES), this.rng));
  }

  get nextPieces() { return this.bag.slice(0, 3); }

  spawn(key = null) {
    if (!key) {
      key = this.bag.shift();
      this.refillQueue();
    }
    const matrix = SHAPES[key].map((r) => [...r]);
    const firstRow = matrix.findIndex((r) => r.some(Boolean));
    this.current = { key, matrix, x: Math.floor((this.cols - matrix[0].length) / 2), y: -firstRow };
    this.dropTimer = 0;
    this.lockTimer = 0;
    this.lockResets = 0;
    if (this.collides(matrix, this.current.x, this.current.y)) {
      this.sfx.play('lose');
      this.end('Game over', `Score ${this.score} · ${this.lines} lines`);
    }
  }

  collides(matrix, ox, oy) {
    for (let y = 0; y < matrix.length; y++) {
      for (let x = 0; x < matrix[y].length; x++) {
        if (!matrix[y][x]) continue;
        const nx = ox + x;
        const ny = oy + y;
        if (nx < 0 || nx >= this.cols || ny >= this.rows) return true;
        if (ny >= 0 && this.board[ny][nx]) return true;
      }
    }
    return false;
  }

  get grounded() {
    return this.collides(this.current.matrix, this.current.x, this.current.y + 1);
  }

  /** Moving or rotating a grounded piece buys more time before it locks (capped). */
  onSuccessfulManoeuvre() {
    if (this.grounded && this.lockResets < MAX_LOCK_RESETS) {
      this.lockTimer = 0;
      this.lockResets += 1;
    }
  }

  tryMove(dx, dy) {
    const { matrix, x, y } = this.current;
    if (this.collides(matrix, x + dx, y + dy)) return false;
    this.current.x += dx;
    this.current.y += dy;
    return true;
  }

  shift(dir) {
    if (!this.tryMove(dir, 0)) return false;
    this.sfx.play('move');
    this.onSuccessfulManoeuvre();
    return true;
  }

  rotate(dir) {
    if (this.current.key === 'O') return false;
    const rotated = dir > 0 ? rotateCW(this.current.matrix) : rotateCCW(this.current.matrix);
    for (const [kx, ky] of KICKS) {
      if (!this.collides(rotated, this.current.x + kx, this.current.y + ky)) {
        this.current.matrix = rotated;
        this.current.x += kx;
        this.current.y += ky;
        this.sfx.play('rotate');
        this.onSuccessfulManoeuvre();
        return true;
      }
    }
    return false;
  }

  hardDrop() {
    let cells = 0;
    while (this.tryMove(0, 1)) cells += 1;
    this.score += cells * 2;
    this.sfx.play('drop');
    this.lock();
  }

  hold() {
    if (this.holdUsed) return;
    const key = this.current.key;
    const swap = this.holdKey;
    this.holdKey = key;
    this.holdUsed = true;
    this.sfx.play('hold');
    this.spawn(swap);
  }

  ghostY() {
    let gy = this.current.y;
    while (!this.collides(this.current.matrix, this.current.x, gy + 1)) gy += 1;
    return gy;
  }

  lock() {
    const { matrix, x, y, key } = this.current;
    for (let r = 0; r < matrix.length; r++) {
      for (let c = 0; c < matrix[r].length; c++) {
        if (matrix[r][c] && y + r >= 0) this.board[y + r][x + c] = key;
      }
    }
    const cleared = this.clearLines();
    if (cleared === 0 && matrix.some((row, r) => row.some(Boolean) && y + r < 0)) {
      // Piece locked entirely above the visible board.
      this.sfx.play('lose');
      this.end('Game over', `Score ${this.score} · ${this.lines} lines`);
      return;
    }
    this.holdUsed = false;
    this.spawn();
  }

  clearLines() {
    const kept = this.board.filter((row) => !row.every(Boolean));
    const cleared = this.rows - kept.length;
    if (cleared === 0) return 0;
    while (kept.length < this.rows) kept.unshift(Array(this.cols).fill(null));
    this.board = kept;
    this.score += LINE_SCORES[cleared] * this.level;
    this.lines += cleared;
    this.level = Math.floor(this.lines / 10) + 1;
    this.toast = { text: LINE_NAMES[cleared], t: 900 };
    this.flash = 160;
    this.sfx.play(cleared === 4 ? 'quad' : 'line');
    return cleared;
  }

  keyDown(key) {
    const handled = ['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', ' ', 'x', 'z', 'c', 'Shift', 'a', 'd', 's', 'w'];
    if (!handled.includes(key)) return false;
    if (this.state !== 'running') return true;
    switch (key) {
      case 'ArrowLeft': case 'a': this.pressDir(-1); break;
      case 'ArrowRight': case 'd': this.pressDir(1); break;
      case 'ArrowDown': case 's':
        this.softDrop = true;
        this.dropTimer = SOFT_DROP; // step immediately
        break;
      case 'ArrowUp': case 'x': case 'w': this.rotate(1); break;
      case 'z': this.rotate(-1); break;
      case ' ': this.hardDrop(); break;
      case 'c': case 'Shift': this.hold(); break;
      default: break;
    }
    return true;
  }

  keyUp(key) {
    if (key === 'ArrowLeft' || key === 'a') this.releaseDir(-1);
    if (key === 'ArrowRight' || key === 'd') this.releaseDir(1);
    if (key === 'ArrowDown' || key === 's') this.softDrop = false;
  }

  pressDir(dir) {
    this.heldDirs = this.heldDirs.filter((d) => d !== dir).concat(dir);
    this.moveDir = dir;
    this.dasTimer = 0;
    this.arrTimer = 0;
    this.shift(dir);
  }

  releaseDir(dir) {
    this.heldDirs = this.heldDirs.filter((d) => d !== dir);
    const next = this.heldDirs.length ? this.heldDirs[this.heldDirs.length - 1] : 0;
    if (next !== this.moveDir) {
      this.moveDir = next;
      this.dasTimer = 0;
      this.arrTimer = 0;
    }
  }

  releaseAll() {
    this.heldDirs = [];
    this.moveDir = 0;
    this.softDrop = false;
  }

  update(dt) {
    if (this.toast && (this.toast.t -= dt) <= 0) this.toast = null;
    if (this.flash > 0) this.flash = Math.max(0, this.flash - dt);

    if (this.moveDir) {
      this.dasTimer += dt;
      if (this.dasTimer >= DAS) {
        this.arrTimer += dt;
        while (this.arrTimer >= ARR) {
          this.arrTimer -= ARR;
          if (!this.shift(this.moveDir)) {
            this.arrTimer = 0;
            break;
          }
        }
      }
    }

    const gravity = gravityFor(this.level);
    const interval = this.softDrop ? Math.min(SOFT_DROP, gravity) : gravity;
    this.dropTimer += dt;
    while (this.dropTimer >= interval) {
      this.dropTimer -= interval;
      if (!this.tryMove(0, 1)) {
        this.dropTimer = 0;
        break;
      }
      if (this.softDrop) this.score += 1;
    }

    if (this.grounded) {
      this.lockTimer += dt;
      if (this.lockTimer >= LOCK_DELAY) this.lock();
    } else {
      this.lockTimer = 0;
    }
  }

  bestCandidate() { return this.score; }

  stats() {
    return { score: this.score, detail: `Level ${this.level} · ${this.lines} lines` };
  }

  drawCell(ctx, px, py, size, color, alpha = 1) {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    roundRect(ctx, px + 1, py + 1, size - 2, size - 2, 4);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(px + 4, py + 3, size - 10, 4);
    ctx.globalAlpha = 1;
  }

  drawMini(ctx, key, cx, cy, size, alpha = 1) {
    if (!key) return;
    const m = SHAPES[key];
    const rows = m.map((r, i) => (r.some(Boolean) ? i : -1)).filter((i) => i >= 0);
    const cols = m[0].map((_, c) => (m.some((r) => r[c]) ? c : -1)).filter((c) => c >= 0);
    const w = cols.length * size;
    const h = rows.length * size;
    for (const r of rows) {
      for (const c of cols) {
        if (!m[r][c]) continue;
        this.drawCell(ctx, cx - w / 2 + (c - cols[0]) * size, cy - h / 2 + (r - rows[0]) * size, size, COLORS[key], alpha);
      }
    }
  }

  drawPanel(ctx, x, y, w, h, label) {
    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    roundRect(ctx, x, y, w, h, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#98a7d7';
    ctx.font = '700 13px system-ui, -apple-system, "Segoe UI", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(label.toUpperCase(), x + 14, y + 12);
  }

  draw(ctx) {
    const { cell, cols, rows, boardX: bx, boardY: by } = this;
    ctx.fillStyle = '#080913';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Board
    ctx.fillStyle = '#121730';
    roundRect(ctx, bx - 6, by - 6, cols * cell + 12, rows * cell + 12, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1;
    for (let x = 1; x < cols; x++) {
      ctx.beginPath();
      ctx.moveTo(bx + x * cell + 0.5, by);
      ctx.lineTo(bx + x * cell + 0.5, by + rows * cell);
      ctx.stroke();
    }
    for (let y = 1; y < rows; y++) {
      ctx.beginPath();
      ctx.moveTo(bx, by + y * cell + 0.5);
      ctx.lineTo(bx + cols * cell, by + y * cell + 0.5);
      ctx.stroke();
    }
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const key = this.board[y][x];
        if (key) this.drawCell(ctx, bx + x * cell, by + y * cell, cell, COLORS[key]);
      }
    }

    if (this.current && this.state !== 'ready') {
      const { matrix, x, y, key } = this.current;
      const gy = this.ghostY();
      for (let r = 0; r < matrix.length; r++) {
        for (let c = 0; c < matrix[r].length; c++) {
          if (!matrix[r][c]) continue;
          if (gy + r >= 0) {
            ctx.strokeStyle = COLORS[key];
            ctx.globalAlpha = 0.45;
            ctx.lineWidth = 2;
            roundRect(ctx, bx + (x + c) * cell + 3, by + (gy + r) * cell + 3, cell - 6, cell - 6, 4);
            ctx.stroke();
            ctx.globalAlpha = 1;
          }
          if (y + r >= 0) this.drawCell(ctx, bx + (x + c) * cell, by + (y + r) * cell, cell, COLORS[key]);
        }
      }
    }

    if (this.flash > 0) {
      ctx.fillStyle = `rgba(255,255,255,${(this.flash / 160) * 0.18})`;
      ctx.fillRect(bx, by, cols * cell, rows * cell);
    }

    // Side panels
    const leftX = 40;
    const panelW = bx - leftX - 40;
    const rightX = bx + cols * cell + 40;
    this.drawPanel(ctx, leftX, by, panelW, 130, 'Hold');
    this.drawMini(ctx, this.holdKey, leftX + panelW / 2, by + 76, 24, this.holdUsed ? 0.4 : 1);

    this.drawPanel(ctx, leftX, by + 150, panelW, 220, 'Stats');
    ctx.textAlign = 'left';
    const rowsData = [['Score', this.score], ['Level', this.level], ['Lines', this.lines], ['Best', Math.max(this.best, this.score)]];
    rowsData.forEach(([label, value], i) => {
      const ty = by + 186 + i * 44;
      ctx.fillStyle = '#98a7d7';
      ctx.font = '500 13px system-ui, -apple-system, "Segoe UI", sans-serif';
      ctx.fillText(label, leftX + 14, ty);
      ctx.fillStyle = '#edf2ff';
      ctx.font = '800 20px system-ui, -apple-system, "Segoe UI", sans-serif';
      ctx.fillText(String(value), leftX + 14, ty + 16);
    });

    this.drawPanel(ctx, rightX, by, panelW, 330, 'Next');
    this.nextPieces.forEach((key, i) => this.drawMini(ctx, key, rightX + panelW / 2, by + 80 + i * 92, i === 0 ? 24 : 20));

    if (this.toast) {
      ctx.globalAlpha = Math.min(1, this.toast.t / 300);
      ctx.fillStyle = '#5ae6c3';
      ctx.font = '800 30px system-ui, -apple-system, "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(this.toast.text, bx + (cols * cell) / 2, by + rows * cell * 0.3);
      ctx.globalAlpha = 1;
    }
  }
}
