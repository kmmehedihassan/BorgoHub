<div align="center">

<img src="assets/favicon.svg" alt="BorgoHub logo" width="96" height="96" />

# BorgoHub

### 🕹️ A free, neon-styled browser arcade. Play instantly with no install, no ads and no sign-up.

[![Play Now](https://img.shields.io/badge/▶_PLAY_NOW-borgohub.netlify.app-22f5d0?style=for-the-badge&labelColor=07041a)](https://borgohub.netlify.app)

[![CI](https://github.com/kmmehedihassan/BorgoHub/actions/workflows/ci.yml/badge.svg)](https://github.com/kmmehedihassan/BorgoHub/actions/workflows/ci.yml)
![PWA](https://img.shields.io/badge/PWA-offline_ready-8b5cff?logo=pwa&logoColor=white)
![Dependencies](https://img.shields.io/badge/dependencies-0-ff3ea5)
![HTML5](https://img.shields.io/badge/HTML5-E34F26?logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-ES_Modules-F7DF1E?logo=javascript&logoColor=black)

<br />

<img src="Borgo.png" alt="BorgoHub home screen" width="100%" />

</div>

---

## 📑 Contents

- [Games](#-games)
- [Screenshots](#-screenshots)
- [Features](#-features)
- [Controls](#-controls)
- [Getting started](#-getting-started)
- [Project structure](#-project-structure)
- [Deploy for free](#-deploy-for-free)
- [Author](#-author)

---

## 🎮 Games

<table>
  <tr>
    <td align="center" width="33%">
      <img src="assets/games/snake.svg" width="160" alt="Snake" /><br />
      <b>🐍 Snake</b><br />
      <sub>Eat apples, grow longer and go faster. Fast turns are buffered, so you never bite yourself by accident.</sub>
    </td>
    <td align="center" width="33%">
      <img src="assets/games/pong.svg" width="160" alt="Ping-Pong" /><br />
      <b>🏓 Ping-Pong</b><br />
      <sub>Play <b>vs CPU</b> or a friend in <b>2-player</b> mode. Edge hits give sharper angles, and every rally speeds up.</sub>
    </td>
    <td align="center" width="33%">
      <img src="assets/games/blocks.svg" width="160" alt="Blocks" /><br />
      <b>🧱 Blocks</b><br />
      <sub>A falling-block puzzle with hold, next preview, ghost piece, wall kicks and hold-to-slide controls.</sub>
    </td>
  </tr>
</table>

---

## 📸 Screenshots

<table>
  <tr>
    <td><img src="docs/screenshots/snake.png" alt="Snake gameplay" /></td>
    <td><img src="docs/screenshots/pong.png" alt="Ping-Pong vs CPU" /></td>
  </tr>
  <tr>
    <td align="center"><b>Snake</b></td>
    <td align="center"><b>Ping-Pong</b> with vs CPU / 2 Players modes</td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/screenshots/blocks.png" alt="Blocks gameplay" /></td>
  </tr>
  <tr>
    <td colspan="2" align="center"><b>Blocks</b> with hold, next queue, ghost piece and live stats</td>
  </tr>
</table>

### 📱 On mobile

<p align="center">
  <img src="docs/screenshots/mobile.png" alt="BorgoHub on a phone" width="280" />
  &nbsp;&nbsp;
  <img src="docs/screenshots/mobile-blocks.png" alt="Blocks on a phone with touch controls" width="280" />
</p>

<p align="center"><sub>On-screen touch pad, swipe and drag controls, fullscreen mode and a layout sized for phones.</sub></p>

---

## ✨ Features

| | Feature | Details |
|---|---|---|
| 🌈 | **Neon arcade UI** | Synthwave grid background, glowing cards, an arcade-cabinet frame around the board and a HUD-style scoreboard |
| 📱 | **Plays everywhere** | Keyboard on desktop. Touch pad, swipes and paddle dragging on phones and tablets |
| ⚡ | **Installable and offline** | A PWA with a service worker. Add it to your home screen and play without internet |
| 🏆 | **Best scores** | Saved on your device for each game, plus your total wins against the CPU |
| 🔊 | **Retro sound effects** | Generated live with the Web Audio API, so there are no audio files to download. Press `M` to mute |
| ⏸️ | **Smart pause** | Pauses automatically when you switch tabs, apps or games |
| 🖥️ | **Sharp graphics** | The board stays crisp on Retina and HiDPI screens. There's a fullscreen mode too |
| ♿ | **Accessible** | Semantic HTML, keyboard navigation, a skip link, focus outlines, screen-reader announcements and reduced-motion support |
| 🔒 | **Secure** | Strict Content-Security-Policy and security headers, with zero third-party scripts |
| 🧪 | **Tested** | Game logic is unit-tested with Node's built-in test runner, and the tests run in CI on every push |
| 🔗 | **Deep links** | Share a direct link to any game: `#snake`, `#pong` or `#blocks` |

---

## ⌨️ Controls

**Global shortcuts**

| Key | Action |
|---|---|
| `Enter` | Start / restart |
| `P` / `Esc` | Pause / resume |
| `M` | Mute / unmute |
| `1` `2` `3` | Switch game |

**Per game**

| Game | Keyboard | Touch |
|---|---|---|
| 🐍 Snake | `↑ ↓ ← →` or `W A S D` | Swipe on the board or use the D-pad |
| 🏓 Ping-Pong | vs CPU: `W`/`S` or `↑`/`↓`. 2P: left uses `W`/`S`, right uses `↑`/`↓` | Drag on the court (in 2P, each player drags on their own half) |
| 🧱 Blocks | `← →` move · `↓` soft drop · `↑`/`X` rotate · `Z` rotate back · `Space` hard drop · `C`/`Shift` hold | On-screen buttons |

---

## 🚀 Getting started

There's no build step and nothing to install. Clone the repo and serve the folder:

```bash
git clone https://github.com/kmmehedihassan/BorgoHub.git
```

```bash
cd BorgoHub
```

```bash
python3 -m http.server 8080
```

Then open **http://localhost:8080**.

> The games use ES modules, so open the site through a local server (`http://`) rather than directly as a file (`file://`).

### Run the tests

The tests need Node 18 or newer.

```bash
npm test
```

---

## 🗂️ Project structure

```
BorgoHub/
├── index.html              # App shell (no inline JS/CSS, so a strict CSP works)
├── css/styles.css          # Neon theme and responsive layout
├── js/
│   ├── main.js             # UI wiring, input, game loop, canvas scaling
│   ├── core/
│   │   ├── game.js         # Base Game class: ready → running ⇄ paused → over
│   │   ├── audio.js        # Synthesised sound effects
│   │   ├── storage.js      # Safe localStorage wrapper
│   │   └── util.js         # Shared helpers
│   └── games/
│       ├── snake.js
│       ├── pong.js
│       └── blocks.js
├── assets/                 # Icons, game artwork, self-hosted font
├── sw.js                   # Service worker (offline cache)
├── manifest.webmanifest    # PWA manifest
├── tests/                  # Unit tests (node:test)
├── netlify.toml            # Netlify config and security headers
├── vercel.json             # Vercel config and security headers
└── .github/workflows/      # CI tests and GitHub Pages deploy
```

Each game is a small class that extends `Game`. The game logic never touches the DOM, which keeps it easy to test and easy to extend. To add a new game, create a file in `js/games/`, register it in `main.js`, and add a card to `index.html`.

---

## 🌍 Deploy for free

BorgoHub is 100% static, so you can host it anywhere for free:

| Host | How |
|---|---|
| **Netlify** (live) | Connect the repo. `netlify.toml` handles the rest |
| **Vercel** | Import the repo with the "Other" preset. `vercel.json` adds the headers |
| **GitHub Pages** | In **Settings → Pages**, set the source to **GitHub Actions**. Each push to `main` then deploys automatically |

> 💡 When you change cached files, bump `VERSION` in `sw.js` so returning players get the update straight away.

---

## 🛠️ Built with

**HTML5** · **CSS3** · **JavaScript (ES modules)** · **Canvas 2D** · **Web Audio API** · **Service Workers** · **Orbitron** font (SIL OFL)

---

## 👤 Author

**Mehedi Hassan**: [@kmmehedihassan](https://github.com/kmmehedihassan)

If you enjoyed BorgoHub, consider giving the repo a ⭐!

<sub>© 2026 Mehedi Hassan. All rights reserved.</sub>
