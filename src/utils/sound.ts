let audioCtx: AudioContext | null = null;
let soundEnabled = true;

export function setSoundEnabled(enabled: boolean) {
  soundEnabled = enabled;
}

function getCtx(): AudioContext | null {
  if (!soundEnabled || typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextCtor =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextCtor) return null;
    audioCtx = new AudioContextCtor();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function tone(
  freq: number,
  duration: number,
  startOffset = 0,
  type: OscillatorType = 'sine',
  gainPeak = 0.08
) {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playEquip() {
  tone(660, 0.11, 0, 'sine', 0.06);
  tone(880, 0.14, 0.045, 'triangle', 0.05);
}

export function playSparkle() {
  tone(587.33, 0.12, 0, 'sine', 0.055);
  tone(783.99, 0.13, 0.06, 'sine', 0.055);
  tone(1046.5, 0.22, 0.12, 'triangle', 0.06);
}

export function playSave() {
  tone(523.25, 0.14, 0, 'sine', 0.07);
  tone(659.25, 0.14, 0.075, 'sine', 0.07);
  tone(783.99, 0.18, 0.15, 'sine', 0.075);
  tone(1046.5, 0.34, 0.23, 'triangle', 0.08);
}

export function playUndo() {
  tone(520, 0.09, 0, 'sine', 0.045);
  tone(400, 0.12, 0.04, 'sine', 0.04);
}

export function playBoxToggle(toBox: boolean) {
  if (toBox) {
    tone(440, 0.14, 0, 'triangle', 0.06);
    tone(554.37, 0.14, 0.08, 'triangle', 0.06);
    tone(659.25, 0.24, 0.16, 'sine', 0.065);
  } else {
    tone(659.25, 0.12, 0, 'sine', 0.055);
    tone(523.25, 0.18, 0.07, 'sine', 0.055);
  }
}

export function playWin() {
  const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
  notes.forEach((f, i) => tone(f, i === notes.length - 1 ? 0.38 : 0.14, i * 0.07, 'triangle', 0.065));
}
