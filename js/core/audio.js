/**
 * Synthesised sound effects via Web Audio — no audio files to download.
 * Each sound is a list of [frequencyHz, durationSec, waveform] notes played in sequence.
 */
const SOUNDS = {
  start: [[440, 0.06, 'square'], [660, 0.06, 'square'], [880, 0.09, 'square']],
  eat: [[660, 0.05, 'square'], [990, 0.07, 'square']],
  move: [[220, 0.02, 'triangle']],
  rotate: [[520, 0.03, 'triangle']],
  drop: [[140, 0.08, 'sawtooth']],
  hold: [[380, 0.04, 'triangle'], [300, 0.04, 'triangle']],
  line: [[523, 0.06, 'square'], [659, 0.06, 'square'], [784, 0.1, 'square']],
  quad: [[523, 0.05, 'square'], [659, 0.05, 'square'], [784, 0.05, 'square'], [1047, 0.14, 'square']],
  paddle: [[480, 0.04, 'square']],
  wall: [[300, 0.03, 'triangle']],
  point: [[392, 0.08, 'square'], [262, 0.12, 'square']],
  win: [[523, 0.08, 'square'], [659, 0.08, 'square'], [784, 0.08, 'square'], [1047, 0.2, 'square']],
  lose: [[330, 0.12, 'sawtooth'], [247, 0.14, 'sawtooth'], [165, 0.24, 'sawtooth']],
};

export function createSfx(storage) {
  let ctx = null;
  let muted = Boolean(storage?.get('muted', false));

  function ensureContext() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    }
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  return {
    /** Must be called from a user gesture so browsers allow audio. */
    unlock: ensureContext,
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      storage?.set('muted', muted);
      return muted;
    },
    play(name) {
      if (muted || !ctx || ctx.state !== 'running') return;
      const notes = SOUNDS[name];
      if (!notes) return;
      let t = ctx.currentTime;
      for (const [freq, dur, type] of notes) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(0.06, t + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        osc.connect(gain).connect(ctx.destination);
        osc.start(t);
        osc.stop(t + dur + 0.02);
        t += dur;
      }
    },
  };
}

export const silentSfx = { unlock() {}, play() {}, toggleMute() { return true; }, muted: true };
