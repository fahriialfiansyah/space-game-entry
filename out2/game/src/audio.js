// Every sound is synthesised with Web Audio at run time: an engine rumble that follows the burn,
// a scanner warble, and short tones for discoveries, hits, docking and warps. No sound files.

/** A sound engine that wakes on the first key or click (browsers require a gesture). */
export function createAudio() {
  let ctx = null;
  let engine = null;
  let scanner = null;
  const wake = () => {
    if (ctx) return;
    const Ctor = window.AudioContext ?? window.webkitAudioContext;
    if (!Ctor) return;
    ctx = new Ctor();
    engine = makeEngineNoise(ctx);
    scanner = makeScannerTone(ctx);
  };
  window.addEventListener('keydown', wake);
  window.addEventListener('mousedown', wake);

  return {
    /** Follow the game: engine loudness by thrust, scanner tone while locking, one-shots for events. */
    update(game) {
      const events = game.events.splice(0);
      if (!ctx) return;
      const t = ctx.currentTime;
      const flying = game.mode === 'flight';
      const thrust = flying ? Math.abs(game.ship.thrusting) : 0;
      engine.gain.gain.setTargetAtTime(thrust * 0.16, t, 0.05);
      engine.filter.frequency.setTargetAtTime(300 + thrust * 500, t, 0.1);
      const locking = flying && game.scanner.holding && game.scanner.target && !game.scanner.target.scanned;
      scanner.gain.gain.setTargetAtTime(locking ? 0.05 : 0, t, 0.05);
      scanner.osc.frequency.setTargetAtTime(420 + game.scanner.progress * 520, t, 0.05);
      for (const event of events) playEvent(ctx, event);
    },
  };
}

function makeEngineNoise(ctx) {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i += 1) {
    last = last * 0.96 + (Math.random() * 2 - 1) * 0.04;
    data[i] = last * 6;
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 300;
  const gain = ctx.createGain();
  gain.gain.value = 0;
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start();
  return { gain, filter };
}

function makeScannerTone(ctx) {
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 9;
  const depth = ctx.createGain();
  depth.gain.value = 40;
  lfo.connect(depth).connect(osc.frequency);
  const gain = ctx.createGain();
  gain.gain.value = 0;
  osc.connect(gain).connect(ctx.destination);
  osc.start();
  lfo.start();
  return { osc, gain };
}

/** Notes as [frequency, start offset, length] for each event's little phrase. */
const PHRASES = {
  discovery: { type: 'triangle', notes: [[523, 0, 0.18], [659, 0.1, 0.18], [784, 0.2, 0.18], [1047, 0.3, 0.4]], level: 0.12 },
  fragment: { type: 'sine', notes: [[392, 0, 0.5], [587, 0.15, 0.5], [880, 0.3, 0.8]], level: 0.12 },
  victory: { type: 'triangle', notes: [[392, 0, 0.4], [523, 0.2, 0.4], [659, 0.4, 0.4], [784, 0.6, 1.2], [1047, 0.8, 1.4]], level: 0.12 },
  hit: { type: 'sawtooth', notes: [[110, 0, 0.18], [70, 0.05, 0.25]], level: 0.12 },
  dock: { type: 'sine', notes: [[660, 0, 0.12], [880, 0.08, 0.15]], level: 0.08 },
  land: { type: 'square', notes: [[220, 0, 0.12], [165, 0.1, 0.2]], level: 0.05 },
  launch: { type: 'square', notes: [[165, 0, 0.12], [220, 0.1, 0.2]], level: 0.05 },
  warp: { type: 'sine', notes: [[200, 0, 0.6], [400, 0.1, 0.6], [800, 0.2, 0.6]], level: 0.1 },
  alarm: { type: 'square', notes: [[440, 0, 0.2], [330, 0.25, 0.2], [440, 0.5, 0.2], [330, 0.75, 0.4]], level: 0.06 },
};

function playEvent(ctx, name) {
  const phrase = PHRASES[name];
  if (!phrase) return;
  const now = ctx.currentTime;
  for (const [freq, at, length] of phrase.notes) {
    const osc = ctx.createOscillator();
    osc.type = phrase.type;
    osc.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, now + at);
    gain.gain.linearRampToValueAtTime(phrase.level, now + at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + at + length);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now + at);
    osc.stop(now + at + length + 0.05);
  }
}
