/* ---------- 사운드 ---------- */
let AC = null;
function ac() {
  if (!AC) {
    try {
      AC = new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) {
      return null;
    }
  }
  if (AC.state === 'suspended') AC.resume().catch(() => {});
  return AC;
}
function tone(f, dur, type = 'sine', vol = 0.15, when = 0, f2) {
  if (!S.sound) return;
  const a = ac();
  if (!a) return;
  const t = a.currentTime + when;
  const o = a.createOscillator(),
    g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + dur + 0.03);
}
function sfxRoll(dur) {
  if (!S.sound) return;
  const a = ac();
  if (!a) return;
  const len = Math.floor(a.sampleRate * dur),
    buf = a.createBuffer(1, len, a.sampleRate),
    d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    const t = i / a.sampleRate;
    const env = (t * 24) % 1 < 0.3 ? 1 : 0.2;
    d[i] = (Math.random() * 2 - 1) * env * (0.25 + (0.75 * t) / dur);
  }
  const s = a.createBufferSource();
  s.buffer = buf;
  const f = a.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = 700;
  f.Q.value = 0.8;
  const g = a.createGain();
  g.gain.value = 0.5;
  s.connect(f).connect(g).connect(a.destination);
  s.start();
}
const sfxTick = (n) => tone(520 + (n % 10) * 55, 0.05, 'square', 0.045);
const sfxPop = (w = 0) => tone(420, 0.16, 'sine', 0.2, w, 1100);
const sfxDing = () => {
  tone(1046, 0.3, 'triangle', 0.16);
  tone(1568, 0.45, 'triangle', 0.1, 0.09);
};
const sfxClick = () => tone(880, 0.04, 'sine', 0.06);
function sfxFanfare() {
  [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.28, 'triangle', 0.16, i * 0.11));
  [1046, 1318, 1568].forEach((f) => tone(f, 0.9, 'triangle', 0.08, 0.48));
}
