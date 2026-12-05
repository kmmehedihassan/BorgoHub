import { WIDTH, HEIGHT, formatTime, normalizeKey } from './core/util.js';
import { createStorage } from './core/storage.js';
import { createSfx } from './core/audio.js';
import { SnakeGame } from './games/snake.js';
import { PongGame } from './games/pong.js';
import { BlocksGame } from './games/blocks.js';

const $ = (sel) => document.querySelector(sel);
const storage = createStorage();
const sfx = createSfx(storage);
const services = { storage, sfx };

const games = {
  snake: new SnakeGame(services),
  pong: new PongGame(services),
  blocks: new BlocksGame(services),
};
const ALIASES = { snakes: 'snake', pingpong: 'pong', tetris: 'blocks' };
const ORDER = Object.keys(games);

const canvas = $('#gameCanvas');
const ctx = canvas.getContext('2d');
const playfield = $('.playfield');
const el = {
  title: $('#gameTitle'),
  subtitle: $('#gameSubtitle'),
  help: $('#helpList'),
  status: $('#statusText'),
  score: $('#scoreText'),
  best: $('#bestText'),
  detail: $('#detailText'),
  time: $('#timeText'),
  start: $('#startBtn'),
  pause: $('#pauseBtn'),
  mute: $('#muteBtn'),
  fullscreen: $('#fullscreenBtn'),
  modes: $('#modeSwitch'),
  touch: $('#touchControls'),
  touchHint: $('#touchHint'),
  live: $('#liveRegion'),
  menu: [...document.querySelectorAll('.game-card')],
  bests: [...document.querySelectorAll('[data-best]')],
};

// Show on-screen controls on touch-first devices, or as soon as someone touches the screen.
const root = document.documentElement;
if (window.matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && !window.matchMedia('(hover: hover)').matches)) {
  root.classList.add('touch');
}
window.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'touch' && !root.classList.contains('touch')) {
    root.classList.add('touch');
    fitCanvas();
  }
}, { passive: true });

let activeId = 'snake';
let active = games[activeId];

// ---------- Canvas sizing (crisp on HiDPI, fits the available space) ----------
let dpr = 0;
function setupBackingStore() {
  const next = Math.min(window.devicePixelRatio || 1, 3);
  if (next === dpr) return;
  dpr = next;
  canvas.width = Math.round(WIDTH * dpr);
  canvas.height = Math.round(HEIGHT * dpr);
}

const stackedLayout = window.matchMedia('(max-width: 1080px)');
function fitCanvas() {
  setupBackingStore();
  const style = getComputedStyle(playfield);
  const padX = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
  const padY = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
  const availW = playfield.clientWidth - padX;
  const fullscreen = document.fullscreenElement === playfield;
  const availH = stackedLayout.matches && !fullscreen
    ? window.innerHeight * 0.62
    : playfield.clientHeight - padY;
  const scale = Math.max(0.1, Math.min(availW / WIDTH, availH / HEIGHT));
  canvas.style.width = `${Math.floor(WIDTH * scale)}px`;
  canvas.style.height = `${Math.floor(HEIGHT * scale)}px`;
}
new ResizeObserver(fitCanvas).observe(playfield);
window.addEventListener('resize', fitCanvas);

// ---------- UI rendering ----------
const cache = new Map();
function setText(node, value) {
  const str = String(value);
  if (cache.get(node) !== str) {
    cache.set(node, str);
    node.textContent = str;
  }
}

function announce(msg) {
  el.live.textContent = '';
  // Re-set on next frame so screen readers notice repeated messages.
  requestAnimationFrame(() => { el.live.textContent = msg; });
}

function renderModes() {
  const modes = active.modes;
  el.modes.hidden = !modes;
  el.modes.replaceChildren();
  if (!modes) return;
  for (const m of modes) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'seg';
    b.textContent = m.label;
    b.setAttribute('aria-pressed', String(m.id === active.mode));
    b.addEventListener('click', (e) => {
      active.setMode(m.id);
      renderGameInfo();
      blurIfMouse(e);
    });
    el.modes.append(b);
  }
}

function renderTouch() {
  el.touch.replaceChildren();
  const controls = active.touchControls;
  el.touch.dataset.count = String(controls.length);
  for (const c of controls) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'touch-btn';
    b.textContent = c.label;
    b.setAttribute('aria-label', c.aria);
    const release = () => {
      if (!b.classList.contains('down')) return;
      b.classList.remove('down');
      active.keyUp(c.key);
    };
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      sfx.unlock();
      b.setPointerCapture?.(e.pointerId);
      b.classList.add('down');
      if (active.state === 'ready' || active.state === 'over') startGame();
      else active.keyDown(c.key);
    });
    b.addEventListener('pointerup', release);
    b.addEventListener('pointercancel', release);
    b.addEventListener('lostpointercapture', release);
    b.addEventListener('contextmenu', (e) => e.preventDefault());
    el.touch.append(b);
  }
  setText(el.touchHint, active.touchHint);
}

function renderGameInfo() {
  setText(el.title, active.title);
  setText(el.subtitle, active.subtitle);
  el.help.innerHTML = active.help.map((h) => `<li>${h}</li>`).join(''); // static, trusted strings
  renderModes();
  renderTouch();
  document.title = `${active.title} · BorgoHub`;
}

function renderStats() {
  const s = active.stats();
  setText(el.status, active.statusLabel());
  setText(el.score, s.score);
  setText(el.detail, s.detail);
  setText(el.best, typeof s.score === 'number' ? Math.max(active.best, s.score) : active.best);
  setText(el.time, active.state === 'ready' ? '0:00' : formatTime(active.elapsed));
  const pauseLabel = active.state === 'paused' ? 'Resume' : 'Pause';
  setText(el.pause, pauseLabel);
  el.pause.disabled = !(active.state === 'running' || active.state === 'paused');
  setText(el.start, active.state === 'ready' ? '▶ Start' : '↻ Restart');
  el.start.classList.toggle('attract', active.state === 'ready' || active.state === 'over');
}

function renderCardBests() {
  for (const node of el.bests) {
    const game = games[node.dataset.best];
    setText(node, `${game === games.pong ? 'Wins' : 'Best'} ${game.best}`);
  }
}

// ---------- Game selection ----------
function selectGame(id, { updateHash = true } = {}) {
  id = ALIASES[id] ?? id;
  if (!games[id]) id = 'snake';
  if (active && active !== games[id]) active.pause();
  activeId = id;
  active = games[id];
  el.menu.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.game === id)));
  renderGameInfo();
  if (updateHash && location.hash.slice(1) !== id) history.replaceState(null, '', `#${id}`);
  fitCanvas();
}

function startGame() {
  sfx.unlock();
  active.start();
  announce(`${active.title} started`);
}

function togglePause() {
  active.togglePause();
  if (active.state === 'paused') announce('Paused');
  else if (active.state === 'running') announce('Resumed');
}

// Clicking a button with the mouse shouldn't leave it focused, otherwise
// Space/Enter would "click" it again mid-game (e.g. restart instead of hard drop).
function blurIfMouse(e) {
  if (e.detail > 0) e.currentTarget.blur();
}

el.menu.forEach((b) => b.addEventListener('click', (e) => {
  selectGame(b.dataset.game);
  blurIfMouse(e);
}));
el.start.addEventListener('click', (e) => { startGame(); blurIfMouse(e); });
el.pause.addEventListener('click', (e) => { togglePause(); blurIfMouse(e); });

function syncMute() {
  el.mute.setAttribute('aria-pressed', String(sfx.muted));
  el.mute.textContent = sfx.muted ? '🔇' : '🔊';
  el.mute.title = sfx.muted ? 'Sound off (M)' : 'Sound on (M)';
}
el.mute.addEventListener('click', (e) => { sfx.unlock(); sfx.toggleMute(); syncMute(); blurIfMouse(e); });
syncMute();

if (playfield.requestFullscreen) {
  el.fullscreen.addEventListener('click', (e) => {
    if (document.fullscreenElement) document.exitFullscreen();
    else playfield.requestFullscreen().catch(() => {});
    blurIfMouse(e);
  });
  document.addEventListener('fullscreenchange', () => {
    el.fullscreen.setAttribute('aria-pressed', String(Boolean(document.fullscreenElement)));
    fitCanvas();
  });
} else {
  el.fullscreen.hidden = true;
}

window.addEventListener('hashchange', () => selectGame(location.hash.slice(1), { updateHash: false }));

// ---------- Keyboard ----------
const SCROLL_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ']);
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const onControl = e.target instanceof HTMLElement && e.target.closest('button, a, input, select, textarea');
  const key = normalizeKey(e.key);
  sfx.unlock();

  // Let focused buttons keep their native Enter/Space behaviour (keyboard accessibility).
  if (onControl && (key === 'Enter' || key === ' ')) return;

  if (SCROLL_KEYS.has(key)) e.preventDefault();
  if (e.repeat) return; // games implement their own auto-repeat

  if (key === 'Enter') {
    if (active.state === 'paused') togglePause();
    else if (active.state !== 'running') startGame();
    return;
  }
  if (key === 'p' || key === 'Escape') { togglePause(); return; }
  if (key === 'm') { sfx.toggleMute(); syncMute(); return; }
  if (/^[1-9]$/.test(key) && ORDER[Number(key) - 1]) { selectGame(ORDER[Number(key) - 1]); return; }

  if (active.keyDown(key)) e.preventDefault();
});
window.addEventListener('keyup', (e) => active.keyUp(normalizeKey(e.key)));

// ---------- Pointer / touch on the canvas ----------
function toLogical(e) {
  const r = canvas.getBoundingClientRect();
  return [((e.clientX - r.left) / r.width) * WIDTH, ((e.clientY - r.top) / r.height) * HEIGHT];
}
canvas.addEventListener('pointerdown', (e) => {
  sfx.unlock();
  canvas.setPointerCapture?.(e.pointerId);
  if (active.state === 'ready' || active.state === 'over') {
    startGame();
    return;
  }
  if (active.state === 'paused') {
    togglePause();
    return;
  }
  active.pointer('down', ...toLogical(e), e.pointerId);
});
canvas.addEventListener('pointermove', (e) => active.pointer('move', ...toLogical(e), e.pointerId));
for (const type of ['pointerup', 'pointercancel']) {
  canvas.addEventListener(type, (e) => active.pointer('up', ...toLogical(e), e.pointerId));
}

// ---------- Auto-pause when the player looks away ----------
function autoPause() {
  if (active.state === 'running') {
    active.pause();
    announce('Paused');
  }
  active.releaseAll();
}
document.addEventListener('visibilitychange', () => { if (document.hidden) autoPause(); });
window.addEventListener('blur', autoPause);

// ---------- Main loop ----------
let last = performance.now();
let lastState = null;
function frame(now) {
  // Clamp dt so a stalled tab or debugger pause can't teleport objects.
  const dt = Math.min(now - last, 50);
  last = now;
  active.tick(dt);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  active.render(ctx);
  renderStats();
  if (lastState !== active.state) {
    renderCardBests();
    if (active.state === 'over' && active.overText) announce(`${active.overText.title}. ${active.overText.subtitle}`);
    lastState = active.state;
  }
  requestAnimationFrame(frame);
}

$('#year').textContent = String(new Date().getFullYear());
selectGame(location.hash.slice(1) || storage.get('lastGame', 'snake'));
window.addEventListener('pagehide', () => storage.set('lastGame', activeId));
requestAnimationFrame(frame);

// ---------- Offline support ----------
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
