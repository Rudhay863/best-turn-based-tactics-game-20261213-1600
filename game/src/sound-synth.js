// Synthesized sound: no audio files, just oscillators shaped per event.
// A soft drum for steps, a thock for hits, a chime for mending. Mutable,
// and silent until the first user gesture unlocks the audio context.

let context = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensureContext() {
  if (muted) return null;
  if (!context) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    context = new AudioCtor();
  }
  if (context.state === 'suspended') context.resume();
  return context;
}

function tone(freqFrom, freqTo, seconds, type, gainPeak, delay) {
  const ctx = ensureContext();
  if (!ctx) return;
  const start = ctx.currentTime + (delay || 0);
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqFrom, start);
  osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqTo), start + seconds);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(gainPeak, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  osc.connect(gain).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + seconds + 0.02);
}

export function playSound(name) {
  if (name === 'step') tone(140, 90, 0.07, 'sine', 0.05);
  else if (name === 'select') tone(520, 660, 0.06, 'triangle', 0.04);
  else if (name === 'swing') tone(700, 180, 0.12, 'sawtooth', 0.03);
  else if (name === 'hit') { tone(180, 60, 0.16, 'square', 0.09); tone(90, 45, 0.2, 'sine', 0.12); }
  else if (name === 'crit') { tone(220, 50, 0.22, 'square', 0.12); tone(880, 1320, 0.14, 'triangle', 0.06, 0.02); }
  else if (name === 'miss') tone(900, 1400, 0.1, 'sine', 0.03);
  else if (name === 'mend') { tone(523, 523, 0.14, 'sine', 0.06); tone(784, 784, 0.18, 'sine', 0.06, 0.09); }
  else if (name === 'burst') { tone(120, 40, 0.35, 'sawtooth', 0.1); tone(60, 30, 0.4, 'sine', 0.14); }
  else if (name === 'death') tone(300, 55, 0.4, 'triangle', 0.09);
  else if (name === 'turn') tone(392, 392, 0.09, 'triangle', 0.045);
  else if (name === 'victory') [523, 659, 784, 1046].forEach((f, i) => tone(f, f, 0.22, 'triangle', 0.07, i * 0.13));
  else if (name === 'defeat') [392, 330, 262, 196].forEach((f, i) => tone(f, f * 0.94, 0.26, 'triangle', 0.07, i * 0.16));
}
