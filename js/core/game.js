import { WIDTH, HEIGHT } from './util.js';
import { silentSfx } from './audio.js';
import { createStorage } from './storage.js';

/**
 * Base class for every game. Owns the lifecycle state machine:
 *   ready -> running <-> paused -> over -> (start) running
 * Subclasses implement reset(), update(dt), draw(ctx) and the input hooks.
 * Game logic never touches the DOM, so it can be unit-tested in Node.
 */
export class Game {
  /** @param {{sfx?: object, storage?: object, rng?: () => number}} services */
  constructor(services = {}) {
    this.sfx = services.sfx ?? silentSfx;
    this.storage = services.storage ?? createStorage();
    this.rng = services.rng ?? Math.random;
    this.state = 'ready';
    this.elapsed = 0;
    this.overText = null;
    this.newBest = false;
  }

  // ---- metadata (override) ----
  static id = 'game';
  get title() { return 'Game'; }
  get subtitle() { return ''; }
  /** Array of HTML strings (static, trusted) describing controls. */
  get help() { return []; }
  /** On-screen buttons for touch devices: [{ key, label, aria, wide? }]. */
  get touchControls() { return []; }
  get touchHint() { return ''; }
  /** Optional selectable modes: [{ id, label }]. */
  get modes() { return null; }
  get mode() { return null; }
  setMode() {}

  // ---- lifecycle ----
  get running() { return this.state === 'running'; }

  start() {
    this.reset();
    this.state = 'running';
    this.elapsed = 0;
    this.overText = null;
    this.newBest = false;
    this.sfx.play('start');
  }

  pause() {
    if (this.state === 'running') {
      this.state = 'paused';
      this.releaseAll();
    }
  }

  resume() {
    if (this.state === 'paused') this.state = 'running';
  }

  togglePause() {
    if (this.state === 'running') this.pause();
    else if (this.state === 'paused') this.resume();
  }

  /** End the round. `title`/`subtitle` are shown in the overlay. */
  end(title, subtitle = '') {
    if (this.state === 'over') return;
    this.state = 'over';
    this.releaseAll();
    const score = this.bestCandidate();
    if (score != null && score > this.best) {
      this.storage.set(this.bestKey, score);
      this.newBest = score > 0;
    }
    this.overText = { title, subtitle: this.newBest ? `${subtitle} · New best!`.replace(/^ · /, '') : subtitle };
  }

  /** Advance the simulation; dt in milliseconds. */
  tick(dt) {
    if (this.state !== 'running') return;
    this.elapsed += dt;
    this.update(dt);
  }

  // ---- best score ----
  get bestKey() { return `best:${this.constructor.id}`; }
  get best() { return Number(this.storage.get(this.bestKey, 0)) || 0; }
  /** Value compared against the stored best when a round ends; null to skip. */
  bestCandidate() { return null; }

  // ---- hooks (override) ----
  reset() {}
  update() {}
  draw() {}
  /** Return true if the key was consumed. */
  keyDown() { return false; }
  keyUp() {}
  /** type: 'down' | 'move' | 'up'; coordinates in logical canvas space. */
  pointer() {}
  releaseAll() {}

  /** { score, detail } for the stats panel. */
  stats() { return { score: 0, detail: '–' }; }

  statusLabel() {
    return { ready: 'Ready', running: 'Playing', paused: 'Paused', over: 'Game over' }[this.state];
  }

  overlay() {
    if (this.state === 'ready') return { title: this.title, subtitle: this.subtitle, hint: 'Press Start · Enter · Tap' };
    if (this.state === 'paused') return { title: 'Paused', subtitle: 'Take a breather', hint: 'Press P to resume' };
    if (this.state === 'over') return { ...this.overText, hint: 'Press Enter to play again' };
    return null;
  }

  render(ctx) {
    ctx.save();
    this.draw(ctx);
    ctx.restore();
    const o = this.overlay();
    if (o) drawOverlay(ctx, o);
  }
}

const DISPLAY_FONT = '"Orbitron", system-ui, -apple-system, "Segoe UI", sans-serif';
const BODY_FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

export function drawOverlay(ctx, { title, subtitle, hint }) {
  const t = typeof performance !== 'undefined' ? performance.now() : 0;
  ctx.save();
  const bg = ctx.createRadialGradient(WIDTH / 2, HEIGHT / 2, 40, WIDTH / 2, HEIGHT / 2, WIDTH * 0.7);
  bg.addColorStop(0, 'rgba(20, 8, 48, 0.72)');
  bg.addColorStop(1, 'rgba(3, 2, 12, 0.88)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const titleText = title.toUpperCase();
  ctx.font = `900 46px ${DISPLAY_FONT}`;
  const grad = ctx.createLinearGradient(WIDTH / 2 - 220, 0, WIDTH / 2 + 220, 0);
  grad.addColorStop(0, '#22f5d0');
  grad.addColorStop(0.5, '#ffffff');
  grad.addColorStop(1, '#ff3ea5');
  ctx.shadowColor = 'rgba(139, 92, 255, 0.95)';
  ctx.shadowBlur = 28;
  ctx.fillStyle = grad;
  ctx.fillText(titleText, WIDTH / 2, HEIGHT / 2 - 28, WIDTH - 60);
  ctx.shadowBlur = 0;

  if (subtitle) {
    ctx.fillStyle = '#d6d2ff';
    ctx.font = `600 20px ${BODY_FONT}`;
    ctx.fillText(subtitle, WIDTH / 2, HEIGHT / 2 + 22, WIDTH - 60);
  }
  if (hint) {
    // Classic arcade blinking "insert coin" prompt.
    ctx.globalAlpha = 0.55 + 0.45 * Math.abs(Math.sin(t / 420));
    ctx.fillStyle = '#ffd23f';
    ctx.shadowColor = 'rgba(255, 210, 63, 0.8)';
    ctx.shadowBlur = 14;
    ctx.font = `700 16px ${DISPLAY_FONT}`;
    ctx.fillText(hint.toUpperCase(), WIDTH / 2, HEIGHT / 2 + 66);
  }
  ctx.restore();
}
