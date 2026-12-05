import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SnakeGame } from '../js/games/snake.js';
import { PongGame } from '../js/games/pong.js';
import { BlocksGame, rotateCW, rotateCCW, SHAPES } from '../js/games/blocks.js';
import { createStorage } from '../js/core/storage.js';
import { formatTime, shuffle } from '../js/core/util.js';

const seeded = (seed = 1) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};
const make = (Cls) => new Cls({ storage: createStorage(), rng: seeded(42) });

test('formatTime', () => {
  assert.equal(formatTime(0), '0:00');
  assert.equal(formatTime(61_500), '1:01');
});

test('shuffle keeps all items', () => {
  assert.deepEqual(shuffle([1, 2, 3, 4, 5], seeded(3)).sort(), [1, 2, 3, 4, 5]);
});

test('storage falls back to memory and round-trips JSON', () => {
  const s = createStorage();
  s.set('x', { a: 1 });
  assert.deepEqual(s.get('x'), { a: 1 });
  assert.equal(s.get('missing', 7), 7);
});

test('lifecycle: pause stops the clock', () => {
  const g = make(SnakeGame);
  g.start();
  g.tick(40);
  g.pause();
  g.tick(5000);
  assert.equal(g.state, 'paused');
  assert.equal(g.elapsed, 40);
  g.resume();
  assert.equal(g.state, 'running');
});

test('snake: quick double turn cannot reverse into itself', () => {
  const g = make(SnakeGame);
  g.start(); // heading right
  g.keyDown('ArrowUp');
  g.keyDown('ArrowLeft');
  g.tick(g.stepDelay);
  assert.deepEqual(g.dir, { x: 0, y: -1 });
  g.tick(g.stepDelay);
  assert.deepEqual(g.dir, { x: -1, y: 0 });
  assert.equal(g.state, 'running');
});

test('snake: direct reversal is ignored', () => {
  const g = make(SnakeGame);
  g.start();
  g.keyDown('ArrowLeft');
  assert.equal(g.queue.length, 0);
});

test('snake: eating grows and scores; hitting a wall ends the game and saves best', () => {
  const g = make(SnakeGame);
  g.start();
  const head = g.snake[0];
  g.food = { x: head.x + 1, y: head.y };
  g.step();
  assert.equal(g.score, 10);
  assert.equal(g.snake.length, 4);
  for (let i = 0; i < 30 && g.state === 'running'; i++) g.step();
  assert.equal(g.state, 'over');
  assert.equal(g.best, 10);
  assert.ok(g.newBest);
});

test('snake: moving into the square the tail is leaving is legal', () => {
  const g = make(SnakeGame);
  g.start();
  g.snake = [{ x: 5, y: 5 }, { x: 6, y: 5 }, { x: 6, y: 6 }, { x: 5, y: 6 }];
  g.food = { x: 0, y: 0 };
  g.dir = { x: -1, y: 0 };
  g.queue = [{ x: 0, y: 1 }];
  g.step();
  assert.equal(g.state, 'running');
});

test('snake: placeFood never lands on the snake and reports a full board', () => {
  const g = make(SnakeGame);
  g.start();
  for (let i = 0; i < 50; i++) {
    g.placeFood();
    assert.ok(!g.snake.some((s) => s.x === g.food.x && s.y === g.food.y));
  }
  g.snake = [];
  for (let y = 0; y < g.rows; y++) for (let x = 0; x < g.cols; x++) g.snake.push({ x, y });
  assert.equal(g.placeFood(), false);
});

test('pong: ball cannot tunnel through a paddle at max speed', () => {
  const g = make(PongGame);
  g.setMode('2p');
  g.start();
  g.serveTimer = 0;
  g.left.y = 200;
  Object.assign(g.ball, { x: 85, y: 255, vx: -980, vy: 0, speed: 980 });
  g.tick(50);
  assert.ok(g.ball.vx > 0, 'ball should bounce back');
  assert.equal(g.right.score, 0);
});

test('pong: first to 5 wins, CPU wins are counted', () => {
  const g = make(PongGame);
  g.setMode('cpu');
  g.start();
  for (let i = 0; i < 5; i++) g.point(g.left, -1);
  assert.equal(g.state, 'over');
  assert.equal(g.best, 1);
});

test('blocks: rotation helpers are inverses', () => {
  for (const m of Object.values(SHAPES)) assert.deepEqual(rotateCCW(rotateCW(m)), m);
});

test('blocks: 7-bag deals every piece once per bag', () => {
  const g = make(BlocksGame);
  g.start();
  const dealt = [g.current.key, ...g.bag.slice(0, 6)];
  assert.equal(new Set(dealt).size, 7);
});

test('blocks: clearing lines scores and levels up', () => {
  const g = make(BlocksGame);
  g.start();
  for (let y = 16; y < 20; y++) g.board[y] = Array(10).fill('I');
  assert.equal(g.clearLines(), 4);
  assert.equal(g.score, 800);
  assert.ok(g.board.every((row) => row.every((c) => c === null)));
  g.lines = 9;
  g.board[19] = Array(10).fill('O');
  g.clearLines();
  assert.equal(g.level, 2);
});

test('blocks: hard drop locks the piece and awards 2 points per cell', () => {
  const g = make(BlocksGame);
  g.start();
  const distance = g.ghostY() - g.current.y;
  g.keyDown(' ');
  assert.equal(g.score, distance * 2);
  assert.ok(g.board[19].some(Boolean));
});

test('blocks: hold can only be used once per piece', () => {
  const g = make(BlocksGame);
  g.start();
  const first = g.current.key;
  g.keyDown('c');
  assert.equal(g.holdKey, first);
  const second = g.current.key;
  g.keyDown('c');
  assert.equal(g.current.key, second);
});

test('blocks: holding left auto-repeats until the wall', () => {
  const g = make(BlocksGame);
  g.start();
  g.keyDown('ArrowLeft');
  for (let i = 0; i < 40; i++) g.tick(16);
  const minX = Math.min(...g.current.matrix.flatMap((row, r) => row.map((v, c) => (v ? g.current.x + c : 99))));
  assert.equal(minX, 0);
});

test('blocks: spawning into a filled board ends the game', () => {
  const g = make(BlocksGame);
  g.start();
  for (let y = 0; y < 20; y++) g.board[y] = Array(10).fill('Z').map((v, i) => (i === 0 ? null : v));
  g.spawn();
  assert.equal(g.state, 'over');
});
