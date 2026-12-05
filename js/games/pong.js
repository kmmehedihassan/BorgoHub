import { Game } from '../core/game.js';
import { WIDTH, HEIGHT, clamp, roundRect } from '../core/util.js';

const MARGIN = 14;
const PADDLE_W = 14;
const PADDLE_H = 110;
const PADDLE_SPEED = 560; // px/s
const BALL_R = 10;
const BALL_START = 360; // px/s
const BALL_MAX = 980;
const MAX_BOUNCE = (60 * Math.PI) / 180;
const SERVE_DELAY = 1000;
const WIN_SCORE = 5;

export class PongGame extends Game {
  static id = 'pong';

  constructor(services) {
    super(services);
    this.keys = new Set();
    this.pointers = new Map();
    this._mode = this.storage.get('pong:mode', 'cpu') === '2p' ? '2p' : 'cpu';
    this.reset();
  }

  get title() { return 'Ping-Pong'; }
  get subtitle() {
    return this._mode === 'cpu' ? 'You vs CPU. First to 5 wins.' : 'Local two-player match. First to 5 wins.';
  }
  get help() {
    return this._mode === 'cpu'
      ? [
          'Move your paddle with <kbd>W</kbd>/<kbd>S</kbd> or <kbd>↑</kbd>/<kbd>↓</kbd>.',
          'On touch screens, drag anywhere on the court.',
          'Hit the ball off the paddle’s edge for sharper angles.',
          'Every return speeds the rally up.',
        ]
      : [
          'Left paddle: <kbd>W</kbd> / <kbd>S</kbd>.',
          'Right paddle: <kbd>↑</kbd> / <kbd>↓</kbd>.',
          'On touch screens, each player drags on their half.',
          'Every return speeds the rally up.',
        ];
  }
  get touchHint() {
    return this._mode === 'cpu' ? 'Drag on the court to move your paddle' : 'Each player drags on their half of the court';
  }
  get modes() {
    return [{ id: 'cpu', label: 'vs CPU' }, { id: '2p', label: '2 Players' }];
  }
  get mode() { return this._mode; }
  setMode(mode) {
    if (mode === this._mode || !['cpu', '2p'].includes(mode)) return;
    this._mode = mode;
    this.storage.set('pong:mode', mode);
    this.state = 'ready';
    this.reset();
  }

  get bestKey() { return 'best:pong-wins'; }

  reset() {
    const y = HEIGHT / 2 - PADDLE_H / 2;
    this.left = { x: 36, y, score: 0, target: null };
    this.right = { x: WIDTH - 36 - PADDLE_W, y, score: 0, target: null };
    this.ball = { x: WIDTH / 2, y: HEIGHT / 2, vx: 0, vy: 0, speed: BALL_START };
    this.trail = [];
    this.rally = 0;
    this.longestRally = 0;
    this.cpuError = 0;
    this.serve(this.rng() < 0.5 ? -1 : 1);
  }

  serve(dir) {
    this.ball.x = WIDTH / 2;
    this.ball.y = HEIGHT / 2;
    this.ball.speed = BALL_START;
    const angle = (this.rng() * 0.6 - 0.3) * Math.PI / 2;
    this.ball.vx = Math.cos(angle) * BALL_START * dir;
    this.ball.vy = Math.sin(angle) * BALL_START;
    this.serveTimer = SERVE_DELAY;
    this.trail = [];
    this.rally = 0;
  }

  keyDown(key) {
    if (!['w', 's', 'ArrowUp', 'ArrowDown'].includes(key)) return false;
    this.keys.add(key);
    return true;
  }

  keyUp(key) { this.keys.delete(key); }

  pointer(type, x, y, id) {
    if (type === 'up') {
      const side = this.pointers.get(id);
      if (side) side.target = null;
      this.pointers.delete(id);
      return;
    }
    if (type === 'down') {
      const side = this._mode === 'cpu' || x < WIDTH / 2 ? this.left : this.right;
      this.pointers.set(id, side);
    }
    const paddle = this.pointers.get(id);
    if (paddle) paddle.target = y - PADDLE_H / 2;
  }

  releaseAll() {
    this.keys.clear();
    for (const p of this.pointers.values()) p.target = null;
    this.pointers.clear();
  }

  movePaddle(p, up, down, s) {
    if (up || down) {
      p.target = null;
      p.y += (down - up) * PADDLE_SPEED * s;
    } else if (p.target != null) {
      const delta = p.target - p.y;
      const maxStep = PADDLE_SPEED * 1.8 * s;
      p.y += clamp(delta, -maxStep, maxStep);
    }
    p.y = clamp(p.y, MARGIN, HEIGHT - MARGIN - PADDLE_H);
  }

  moveCpu(s) {
    const p = this.right;
    const center = p.y + PADDLE_H / 2;
    let target = HEIGHT / 2;
    if (this.ball.vx > 0) target = this.ball.y + this.cpuError;
    // CPU gets a little faster as you score so matches stay close.
    const speed = 330 + this.left.score * 25;
    const delta = target - center;
    if (Math.abs(delta) > 6) p.y += clamp(delta, -speed * s, speed * s);
    p.y = clamp(p.y, MARGIN, HEIGHT - MARGIN - PADDLE_H);
  }

  update(dt) {
    const s = dt / 1000;
    const k = this.keys;
    if (this._mode === 'cpu') {
      this.movePaddle(this.left, k.has('w') || k.has('ArrowUp'), k.has('s') || k.has('ArrowDown'), s);
      this.moveCpu(s);
    } else {
      this.movePaddle(this.left, k.has('w'), k.has('s'), s);
      this.movePaddle(this.right, k.has('ArrowUp'), k.has('ArrowDown'), s);
    }

    if (this.serveTimer > 0) {
      this.serveTimer -= dt;
      return;
    }

    // Sub-step so a fast ball can never tunnel through a paddle.
    const b = this.ball;
    const dist = Math.hypot(b.vx, b.vy) * s;
    const steps = Math.max(1, Math.ceil(dist / 5));
    for (let i = 0; i < steps && this.state === 'running' && this.serveTimer <= 0; i++) {
      this.stepBall(s / steps);
    }
    this.trail.push({ x: b.x, y: b.y });
    if (this.trail.length > 8) this.trail.shift();
  }

  stepBall(s) {
    const b = this.ball;
    b.x += b.vx * s;
    b.y += b.vy * s;

    if (b.y - BALL_R < MARGIN && b.vy < 0) {
      b.y = MARGIN + BALL_R;
      b.vy *= -1;
      this.sfx.play('wall');
    } else if (b.y + BALL_R > HEIGHT - MARGIN && b.vy > 0) {
      b.y = HEIGHT - MARGIN - BALL_R;
      b.vy *= -1;
      this.sfx.play('wall');
    }

    if (b.vx < 0 && this.hits(this.left)) this.bounce(this.left, 1);
    else if (b.vx > 0 && this.hits(this.right)) this.bounce(this.right, -1);

    if (b.x < -BALL_R) this.point(this.right, 1);
    else if (b.x > WIDTH + BALL_R) this.point(this.left, -1);
  }

  hits(p) {
    const b = this.ball;
    return b.x - BALL_R < p.x + PADDLE_W && b.x + BALL_R > p.x && b.y + BALL_R > p.y && b.y - BALL_R < p.y + PADDLE_H;
  }

  bounce(p, dir) {
    const b = this.ball;
    const offset = clamp((b.y - (p.y + PADDLE_H / 2)) / (PADDLE_H / 2), -1, 1);
    const angle = offset * MAX_BOUNCE;
    b.speed = Math.min(BALL_MAX, b.speed * 1.06);
    b.vx = Math.cos(angle) * b.speed * dir;
    b.vy = Math.sin(angle) * b.speed;
    b.x = dir > 0 ? p.x + PADDLE_W + BALL_R : p.x - BALL_R;
    this.rally += 1;
    this.longestRally = Math.max(this.longestRally, this.rally);
    this.cpuError = (this.rng() - 0.5) * (PADDLE_H * 0.9);
    this.sfx.play('paddle');
  }

  point(scorer, serveDir) {
    scorer.score += 1;
    if (scorer.score >= WIN_SCORE) {
      const leftWon = scorer === this.left;
      if (this._mode === 'cpu') {
        this.sfx.play(leftWon ? 'win' : 'lose');
        this.end(leftWon ? 'You win!' : 'CPU wins', `Final ${this.left.score} – ${this.right.score}`);
      } else {
        this.sfx.play('win');
        this.end(`${leftWon ? 'Left' : 'Right'} player wins!`, `Final ${this.left.score} – ${this.right.score}`);
      }
      return;
    }
    this.sfx.play('point');
    this.serve(serveDir);
  }

  /** Best = total wins against the CPU (stored as a running counter). */
  bestCandidate() {
    if (this._mode !== 'cpu' || this.left.score < WIN_SCORE) return null;
    return this.best + 1;
  }

  stats() {
    const detail = this.state === 'running' || this.state === 'paused'
      ? `Rally ${this.rally} · ${Math.round(this.ball.speed)} px/s`
      : `Longest rally ${this.longestRally}`;
    return { score: `${this.left.score} – ${this.right.score}`, detail };
  }

  draw(ctx) {
    ctx.fillStyle = '#071120';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 2;
    roundRect(ctx, MARGIN / 2, MARGIN / 2, WIDTH - MARGIN, HEIGHT - MARGIN, 12);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 4;
    ctx.setLineDash([12, 16]);
    ctx.beginPath();
    ctx.moveTo(WIDTH / 2, MARGIN + 6);
    ctx.lineTo(WIDTH / 2, HEIGHT - MARGIN - 6);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = 'rgba(220,229,255,0.85)';
    ctx.font = '800 54px system-ui, -apple-system, "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(String(this.left.score), WIDTH / 2 - 70, 28);
    ctx.fillText(String(this.right.score), WIDTH / 2 + 70, 28);

    ctx.font = '600 14px system-ui, -apple-system, "Segoe UI", sans-serif';
    ctx.fillStyle = 'rgba(169,183,231,0.8)';
    ctx.fillText(this._mode === 'cpu' ? 'YOU' : 'P1', WIDTH / 2 - 70, 88);
    ctx.fillText(this._mode === 'cpu' ? 'CPU' : 'P2', WIDTH / 2 + 70, 88);

    for (const [p, color] of [[this.left, '#7c9cff'], [this.right, '#5ae6c3']]) {
      ctx.fillStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = 16;
      roundRect(ctx, p.x, p.y, PADDLE_W, PADDLE_H, 7);
      ctx.fill();
    }
    ctx.shadowBlur = 0;

    this.trail.forEach((t, i) => {
      ctx.fillStyle = `rgba(255,255,255,${(i + 1) / this.trail.length * 0.18})`;
      ctx.beginPath();
      ctx.arc(t.x, t.y, BALL_R * ((i + 1) / this.trail.length), 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(this.ball.x, this.ball.y, BALL_R, 0, Math.PI * 2);
    ctx.fill();

    if (this.state === 'running' && this.serveTimer > 0) {
      ctx.fillStyle = '#5ae6c3';
      ctx.font = '800 28px system-ui, -apple-system, "Segoe UI", sans-serif';
      ctx.textBaseline = 'middle';
      ctx.fillText('Get ready…', WIDTH / 2, HEIGHT / 2 + 54);
    }
  }
}
