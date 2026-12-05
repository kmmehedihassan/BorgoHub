import { Game } from '../core/game.js';
import { WIDTH, HEIGHT, roundRect } from '../core/util.js';

const DIRS = {
  ArrowUp: { x: 0, y: -1 }, w: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 }, s: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 }, a: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 }, d: { x: 1, y: 0 },
};
const START_DELAY = 150;
const MIN_DELAY = 70;
const SWIPE_THRESHOLD = 28;

export class SnakeGame extends Game {
  static id = 'snake';

  constructor(services) {
    super(services);
    this.cols = 20;
    this.rows = 14;
    this.cell = 36;
    this.reset();
  }

  get title() { return 'Snake'; }
  get subtitle() { return 'Eat, grow and speed up — don’t bite yourself.'; }
  get help() {
    return [
      'Steer with <kbd>↑</kbd> <kbd>↓</kbd> <kbd>←</kbd> <kbd>→</kbd> or <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>.',
      'On touch screens, swipe on the board or use the pad.',
      'Each apple is +10 and makes you faster.',
      'Walls and your own tail end the run.',
    ];
  }
  get touchControls() {
    return [
      { key: 'ArrowLeft', label: '◀', aria: 'Left' },
      { key: 'ArrowUp', label: '▲', aria: 'Up' },
      { key: 'ArrowDown', label: '▼', aria: 'Down' },
      { key: 'ArrowRight', label: '▶', aria: 'Right' },
    ];
  }
  get touchHint() { return 'Swipe on the board to steer'; }

  reset() {
    const y = Math.floor(this.rows / 2);
    this.snake = [{ x: 6, y }, { x: 5, y }, { x: 4, y }];
    this.dir = { x: 1, y: 0 };
    this.queue = [];
    this.score = 0;
    this.stepDelay = START_DELAY;
    this.acc = 0;
    this.swipe = null;
    this.placeFood();
  }

  placeFood() {
    const taken = new Set(this.snake.map((s) => s.y * this.cols + s.x));
    const free = [];
    for (let i = 0; i < this.cols * this.rows; i++) if (!taken.has(i)) free.push(i);
    if (free.length === 0) {
      this.food = null;
      return false;
    }
    const idx = free[Math.floor(this.rng() * free.length)];
    this.food = { x: idx % this.cols, y: Math.floor(idx / this.cols) };
    return true;
  }

  /** Queue a turn. Validated against the last *queued* direction so quick double-taps can't reverse into the body. */
  turn(next) {
    const last = this.queue.length ? this.queue[this.queue.length - 1] : this.dir;
    if ((next.x === last.x && next.y === last.y) || (next.x === -last.x && next.y === -last.y)) return;
    if (this.queue.length < 3) this.queue.push(next);
  }

  keyDown(key) {
    const next = DIRS[key];
    if (!next) return false;
    if (this.state === 'running') this.turn(next);
    return true;
  }

  pointer(type, x, y) {
    if (this.state !== 'running') return;
    if (type === 'down') this.swipe = { x, y };
    else if (type === 'up') this.swipe = null;
    else if (type === 'move' && this.swipe) {
      const dx = x - this.swipe.x;
      const dy = y - this.swipe.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_THRESHOLD) return;
      this.turn(Math.abs(dx) > Math.abs(dy) ? { x: Math.sign(dx), y: 0 } : { x: 0, y: Math.sign(dy) });
      this.swipe = { x, y };
    }
  }

  update(dt) {
    this.acc += dt;
    while (this.acc >= this.stepDelay && this.state === 'running') {
      this.acc -= this.stepDelay;
      this.step();
    }
  }

  step() {
    if (this.queue.length) this.dir = this.queue.shift();
    const head = { x: this.snake[0].x + this.dir.x, y: this.snake[0].y + this.dir.y };
    const eating = this.food && head.x === this.food.x && head.y === this.food.y;
    // The tail moves away this step unless we're growing, so it's a legal square.
    const body = eating ? this.snake : this.snake.slice(0, -1);
    const hitsWall = head.x < 0 || head.y < 0 || head.x >= this.cols || head.y >= this.rows;
    if (hitsWall || body.some((s) => s.x === head.x && s.y === head.y)) {
      this.sfx.play('lose');
      this.end('Game over', `Score ${this.score} · Length ${this.snake.length}`);
      return;
    }
    this.snake.unshift(head);
    if (eating) {
      this.score += 10;
      this.stepDelay = Math.max(MIN_DELAY, this.stepDelay - 4);
      this.sfx.play('eat');
      if (!this.placeFood()) {
        this.sfx.play('win');
        this.end('You filled the board!', `Score ${this.score}`);
      }
    } else {
      this.snake.pop();
    }
  }

  bestCandidate() { return this.score; }

  stats() {
    return { score: this.score, detail: `Length ${this.snake.length}` };
  }

  draw(ctx) {
    const { cell, cols, rows } = this;
    const ox = (WIDTH - cols * cell) / 2;
    const oy = (HEIGHT - rows * cell) / 2;

    ctx.fillStyle = '#05170f';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.fillStyle = '#0b3320';
    roundRect(ctx, ox - 6, oy - 6, cols * cell + 12, rows * cell + 12, 14);
    ctx.fill();

    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.06)';
        ctx.fillRect(ox + x * cell + 1, oy + y * cell + 1, cell - 2, cell - 2);
      }
    }

    if (this.food) {
      const fx = ox + this.food.x * cell + cell / 2;
      const fy = oy + this.food.y * cell + cell / 2;
      const pulse = 1 + Math.sin(this.elapsed / 180) * 0.06;
      ctx.fillStyle = '#ff6b81';
      ctx.shadowColor = 'rgba(255,107,129,0.7)';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(fx, fy, (cell / 2 - 6) * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#7dffb0';
      ctx.fillRect(fx - 1, fy - cell / 2 + 4, 3, 7);
    }

    const n = this.snake.length;
    this.snake.forEach((seg, i) => {
      const t = n > 1 ? i / (n - 1) : 0;
      const light = 72 - t * 22;
      ctx.fillStyle = i === 0 ? '#9dffc6' : `hsl(150, 70%, ${light}%)`;
      roundRect(ctx, ox + seg.x * cell + 3, oy + seg.y * cell + 3, cell - 6, cell - 6, 10);
      ctx.fill();
    });

    // Eyes on the head, facing the direction of travel.
    const head = this.snake[0];
    const cx = ox + head.x * cell + cell / 2;
    const cy = oy + head.y * cell + cell / 2;
    const { x: dx, y: dy } = this.dir;
    ctx.fillStyle = '#062215';
    for (const side of [-1, 1]) {
      const ex = cx + dx * 6 + (dy !== 0 ? side * 7 : 0);
      const ey = cy + dy * 6 + (dx !== 0 ? side * 7 : 0);
      ctx.beginPath();
      ctx.arc(ex, ey, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
