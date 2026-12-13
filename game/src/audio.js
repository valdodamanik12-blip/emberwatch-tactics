// Emberwatch Tactics — synthesized sound, no audio files.
// WebAudio oscillators and noise shaped into sword clashes, bowstrings,
// ember whooshes and a quiet dusk pad. Starts on first user gesture.

let ctx = null;
let muted = false;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    startPad();
  } catch { ctx = null; }
}

export function toggleMute() {
  muted = !muted;
  return muted;
}
export function isMuted() { return muted; }

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noise(dur, gain = 0.1, filterFreq = 1200, delay = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay;
  const length = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq;
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  source.connect(filter).connect(amp).connect(ctx.destination);
  source.start(t);
}

function startPad() {
  // A slow two-note dusk drone under everything, very quiet.
  const notes = [110, 164.8, 130.8, 196];
  let step = 0;
  const play = () => {
    if (!ctx) return;
    tone(notes[step % notes.length], 4.5, 'triangle', 0.018);
    tone(notes[step % notes.length] * 2, 4.5, 'sine', 0.008);
    step += 1;
    setTimeout(play, 4200);
  };
  play();
}

export const sfx = {
  select: () => tone(660, 0.07, 'triangle', 0.06),
  move: () => noise(0.12, 0.04, 500),
  sword: () => { noise(0.16, 0.14, 2600); tone(190, 0.12, 'square', 0.05, 90); },
  bow: () => { noise(0.2, 0.08, 900); tone(880, 0.18, 'sine', 0.04, 440); },
  magic: () => { tone(320, 0.35, 'sawtooth', 0.05, 980); noise(0.3, 0.06, 1800); },
  heal: () => { tone(523, 0.3, 'sine', 0.07); tone(784, 0.4, 'sine', 0.07, null, 0.12); },
  miss: () => noise(0.14, 0.05, 700),
  crit: () => { noise(0.25, 0.18, 3200); tone(140, 0.25, 'square', 0.09, 60); },
  death: () => tone(220, 0.6, 'triangle', 0.1, 55),
  turn: () => tone(440, 0.12, 'triangle', 0.05),
  victory: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.5, 'triangle', 0.09, null, i * 0.16)),
  defeat: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.6, 'triangle', 0.09, null, i * 0.2)),
};
