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
/* ---------- 초성퀴즈 배경음악 ----------
   8분음표 16칸을 한 마디로 반복해요. 숫자는 MIDI 음 번호, 0은 쉼표예요. 13-quiz-play.js의 MOODS 이름과 같아요. */
const midi = (n) => 440 * 2 ** ((n - 69) / 12);
const BGM = {
  normal: {
    bpm: 116,
    wave: 'triangle',
    bass: [48, 0, 55, 0, 52, 0, 55, 0, 45, 0, 52, 0, 50, 0, 55, 0],
    lead: [72, 76, 79, 76, 72, 0, 74, 0, 69, 72, 76, 72, 74, 0, 71, 0],
  },
  close: {
    bpm: 140,
    wave: 'square',
    bass: [45, 45, 57, 45, 45, 45, 57, 45, 41, 41, 53, 41, 43, 43, 55, 43],
    lead: [69, 0, 72, 0, 76, 0, 72, 0, 65, 0, 69, 0, 71, 72, 74, 76],
  },
  blowout: {
    bpm: 104,
    wave: 'sine',
    bass: [43, 0, 0, 50, 43, 0, 0, 50, 48, 0, 0, 55, 50, 0, 47, 0],
    lead: [79, 0, 83, 86, 0, 83, 79, 0, 84, 0, 81, 0, 79, 78, 79, 0],
  },
  matchpoint: {
    bpm: 152,
    wave: 'sawtooth',
    bass: [40, 52, 40, 52, 40, 52, 40, 52, 36, 48, 36, 48, 38, 50, 38, 50],
    lead: [64, 0, 67, 0, 71, 0, 72, 71, 64, 0, 67, 0, 74, 72, 71, 67],
  },
  comeback: {
    bpm: 132,
    wave: 'square',
    bass: [43, 0, 43, 50, 45, 0, 45, 52, 47, 0, 47, 54, 48, 50, 52, 55],
    lead: [67, 71, 74, 79, 69, 72, 76, 81, 71, 74, 78, 83, 84, 0, 84, 0],
  },
  equalize: {
    bpm: 124,
    wave: 'triangle',
    bass: [41, 0, 48, 0, 43, 0, 50, 0, 45, 0, 52, 0, 43, 0, 50, 0],
    lead: [72, 0, 72, 74, 76, 0, 74, 72, 74, 0, 74, 76, 77, 0, 76, 0],
  },
  rally: {
    bpm: 144,
    wave: 'square',
    bass: [38, 38, 50, 38, 40, 40, 52, 40, 41, 41, 53, 41, 43, 43, 55, 43],
    lead: [62, 0, 65, 0, 64, 0, 67, 0, 65, 0, 69, 0, 67, 69, 71, 72],
  },
  streak: {
    bpm: 138,
    wave: 'sawtooth',
    bass: [36, 0, 48, 36, 0, 48, 36, 0, 39, 0, 51, 39, 0, 51, 41, 43],
    lead: [72, 75, 77, 75, 72, 0, 70, 72, 75, 77, 79, 77, 75, 0, 79, 84],
  },
  deuce: {
    bpm: 168,
    wave: 'sawtooth',
    bass: [33, 0, 33, 0, 33, 0, 33, 0, 34, 0, 34, 0, 34, 0, 34, 0],
    lead: [69, 70, 71, 72, 73, 74, 75, 76, 76, 0, 76, 0, 77, 0, 77, 0],
    beat: true,
  },
};
let bgmNow = null;
function bgm(name) {
  if ((bgmNow?.name ?? null) === name) return;
  if (bgmNow) clearInterval(bgmNow.iv);
  bgmNow = null;
  const a = name && ac();
  if (!a) return;
  const p = BGM[name],
    step = 60 / p.bpm / 2;
  let at = a.currentTime + 0.08,
    k = 0;
  const iv = setInterval(() => {
    while (at < a.currentTime + 0.35) {
      const i = k % 16,
        when = at - a.currentTime;
      if (p.bass[i]) tone(midi(p.bass[i]), step * 0.9, 'triangle', 0.07, when);
      if (p.lead[i]) tone(midi(p.lead[i]), step * 0.8, p.wave, 0.025, when);
      if (p.beat && i % 4 === 0) tone(60, 0.18, 'sine', 0.22, when, 40);
      at += step;
      k++;
    }
  }, 90);
  bgmNow = { name, iv };
}
// 분위기가 바뀔 때 한 번 울리는 효과음
const MOOD_SFX = {
  close: () => [69, 72, 69, 72].forEach((n, i) => tone(midi(n + 12), 0.12, 'square', 0.07, i * 0.12)),
  blowout: () => [79, 83, 86, 91].forEach((n, i) => tone(midi(n), 0.16, 'sine', 0.1, i * 0.09)),
  matchpoint: () => [52, 55, 59, 64].forEach((n, i) => tone(midi(n + 12), 0.3, 'sawtooth', 0.08, i * 0.14)),
  deuce: () => {
    [40, 40, 40].forEach((n, i) => tone(midi(n), 0.5, 'sawtooth', 0.12, i * 0.35, midi(n - 5)));
    tone(midi(76), 1.2, 'square', 0.06, 1.05, midi(88));
  },
};
MOOD_SFX.comeback = () => [55, 59, 62, 67, 71, 74, 79].forEach((n, i) => tone(midi(n + 12), 0.14, 'square', 0.07, i * 0.07));
MOOD_SFX.equalize = () => [72, 72].forEach((n, i) => tone(midi(n), 0.25, 'triangle', 0.14, i * 0.22));
MOOD_SFX.rally = () => [60, 62, 64, 65, 67, 69, 71, 72].forEach((n, i) => tone(midi(n), 0.09, 'square', 0.06, i * 0.05));
MOOD_SFX.streak = () => [84, 88, 91, 96].forEach((n, i) => tone(midi(n), 0.2, 'sawtooth', 0.05, i * 0.08));
const sfxMood = (key) => MOOD_SFX[key]?.();
// 연속으로 넘어갈수록 더 길게 축 처지는 소리
function sfxPassStreak(n) {
  const steps = Math.min(8, n);
  for (let i = 0; i < steps; i++) tone(midi(60 - i * 2), 0.22, 'sawtooth', 0.06, i * 0.16);
  tone(midi(36), 0.9, 'sine', 0.2, steps * 0.16, midi(24));
}
