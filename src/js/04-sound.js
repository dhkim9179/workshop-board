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
/* 북·심벌 같은 소리는 잡음을 걸러서 만들어요. 시각은 AudioContext 시계(초)로 정해요. */
let NOISE = null;
function noiseHit(t, dur, vol, freq, type = 'bandpass', dest) {
  const a = ac();
  if (!a) return;
  if (!NOISE) {
    NOISE = a.createBuffer(1, a.sampleRate, a.sampleRate);
    const d = NOISE.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const s = a.createBufferSource(),
    f = a.createBiquadFilter(),
    g = a.createGain();
  s.buffer = NOISE;
  f.type = type;
  f.frequency.value = freq;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f).connect(g).connect(dest || a.destination);
  s.start(t, Math.random() * 0.5);
  s.stop(t + dur + 0.02);
}
const sfxCrash = () => {
  const a = S.sound && ac();
  if (a) noiseHit(a.currentTime, 1.6, 0.35, 6000, 'highpass');
};
// 두구두구: 점점 빨라지고 커지는 스네어 롤. 돌려준 함수를 부르면 멈춰요.
function sfxDrumroll(ms) {
  const a = S.sound && ac();
  if (!a) return () => {};
  const out = a.createGain(),
    t0 = a.currentTime,
    end = t0 + ms / 1000;
  out.connect(a.destination);
  for (let t = t0, k = 0; t < end; k++) {
    const p = (t - t0) / (end - t0);
    noiseHit(t, 0.09, (0.08 + 0.22 * p) * (k % 2 ? 0.75 : 1), 1800, 'bandpass', out);
    if (k % 2 === 0) noiseHit(t, 0.12, 0.05 + 0.1 * p, 180, 'lowpass', out);
    t += 0.095 - 0.05 * p;
  }
  return () => {
    out.gain.setTargetAtTime(0, a.currentTime, 0.03);
    setTimeout(() => out.disconnect(), 300);
  };
}
/* ---------- 배경음악 ----------
   트랙은 16분음표 한 칸(step)마다 소리를 예약하는 함수예요. 50ms마다 0.2초 앞까지 미리 예약해요. */
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
function syn(dest, t, m, dur, type, vol, m2) {
  const a = AC,
    o = a.createOscillator(),
    g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(hz(m), t);
  if (m2 !== undefined) o.frequency.exponentialRampToValueAtTime(hz(m2), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(dest);
  o.start(t);
  o.stop(t + dur + 0.02);
}
const kick = (o, t) => syn(o, t, 43, 0.22, 'sine', 0.5, 24);
const hat = (o, t, v = 0.05) => noiseHit(t, 0.04, v, 8000, 'highpass', o);
const snare = (o, t, v = 0.16) => noiseHit(t, 0.13, v, 1800, 'bandpass', o);
// 화음은 근음(MIDI 번호)과 장(0)·단(1)으로 적어요
const triad = ([r, mi]) => [r, r + (mi ? 3 : 4), r + 7];
const TRACKS = {
  lobby: {
    bpm: 96,
    play(s, t, d, o) {
      const ch = triad([[60, 0], [57, 1], [53, 0], [55, 0]][Math.floor(s / 16) % 4]);
      if (s % 8 === 0) syn(o, t, ch[0] - 12, d * 7, 'triangle', 0.12);
      if (s % 2 === 0) syn(o, t, ch[(s / 2) % 3] + 12, d * 2, 'triangle', 0.035);
      if (s % 8 === 4) hat(o, t, 0.03);
    },
  },
  calm: {
    bpm: 118,
    play(s, t, d, o) {
      const ch = triad([[60, 0], [55, 0], [57, 1], [53, 0]][Math.floor(s / 16) % 4]),
        i = s % 16;
      if (i % 4 === 0) kick(o, t);
      if (i % 4 === 2) hat(o, t);
      if (i % 2 === 0) syn(o, t, ch[0] - (i % 4 ? 12 : 24), d * 1.6, 'square', 0.05);
      const lead = { 0: 0, 3: 1, 6: 2, 8: 1, 11: 2, 14: 0 }[i]; // 칸 → 화음의 몇 번째 음
      if (lead !== undefined) syn(o, t, ch[lead] + 12, d * 1.5, 'square', 0.025);
    },
  },
  // 응원: 쿵쿵 북에 맞춰 '짝짝 짝짝짝' 박수, 위로 차오르는 밝은 나팔 가락
  cheer: {
    bpm: 132,
    play(s, t, d, o) {
      const ch = triad([[60, 0], [65, 0], [67, 0], [60, 0]][Math.floor(s / 16) % 4]),
        i = s % 16;
      if (i % 4 === 0) kick(o, t);
      if ([0, 4, 8, 10, 12].includes(i)) [0, 0.012].forEach((k) => noiseHit(t + k, 0.08, 0.14, 1500, 'bandpass', o));
      if (i % 2 === 0) syn(o, t, ch[0] - 24, d * 1.5, 'square', 0.05);
      const lead = { 0: ch[0], 2: ch[1], 4: ch[2], 8: ch[0] + 12 }[i];
      if (lead) syn(o, t, lead + 12, d * (i === 8 ? 5 : 1.8), 'sawtooth', 0.035);
    },
  },
  hot: {
    bpm: 136,
    play(s, t, d, o) {
      const ch = triad([[57, 1], [53, 0], [60, 0], [55, 0]][Math.floor(s / 16) % 4]),
        i = s % 16;
      if (i % 4 === 0) kick(o, t);
      if (i === 4 || i === 12) snare(o, t);
      if (i % 2 === 0) hat(o, t, i % 4 ? 0.06 : 0.03);
      if (i % 2 === 0) syn(o, t, ch[0] - 24 + (i % 4 ? 12 : 0), d * 1.5, 'square', 0.06);
      if (i % 4 === 2) ch.forEach((n) => syn(o, t, n + 12, d * 1.2, 'square', 0.018));
    },
  },
  match: {
    bpm: 152,
    play(s, t, d, o) {
      const bar = Math.floor(s / 16) % 2,
        i = s % 16,
        root = bar ? 46 : 45;
      if (i % 4 === 0 || i === 14) kick(o, t);
      if (i === 4 || i === 12) snare(o, t, 0.2);
      hat(o, t, i % 2 ? 0.025 : 0.05);
      syn(o, t, root - (i % 2 ? 0 : 12), d * 0.9, 'sawtooth', 0.045);
      if (i === 0) syn(o, t, 81 + bar, d * 8, 'triangle', 0.05, 88 + bar);
    },
  },
  deuce: {
    bpm: 170,
    play(s, t, d, o) {
      const bar = Math.floor(s / 16) % 2,
        i = s % 16;
      if (i % 4 === 0) kick(o, t);
      if (i === 4 || i === 12 || (bar && i >= 12)) snare(o, t, bar && i >= 12 ? 0.12 + (i - 12) * 0.03 : 0.2);
      hat(o, t, i % 4 === 0 ? 0.06 : 0.03);
      syn(o, t, i % 2 ? 46 : 33, d * 0.9, 'sawtooth', 0.05);
      if (i % 4 === 0) syn(o, t, i % 8 ? 87 : 81, d * 3, 'square', 0.03);
    },
  },
};
const BGM = { name: null, timer: 0, next: 0, step: 0, out: null };
function bgm(name) {
  if (!S.sound) name = null;
  if (name === BGM.name) return;
  const a = ac();
  if (!a) return;
  clearInterval(BGM.timer);
  if (BGM.out) {
    const o = BGM.out;
    o.gain.setTargetAtTime(0, a.currentTime, 0.15);
    setTimeout(() => o.disconnect(), 1000);
  }
  BGM.name = name;
  BGM.out = null;
  if (!name) return;
  BGM.out = a.createGain();
  BGM.out.gain.value = 0.8;
  BGM.out.connect(a.destination);
  BGM.next = a.currentTime + 0.05;
  BGM.step = 0;
  BGM.timer = setInterval(() => {
    const tr = TRACKS[BGM.name],
      d = 60 / tr.bpm / 4;
    while (BGM.next < a.currentTime + 0.2) {
      tr.play(BGM.step++, BGM.next, d, BGM.out);
      BGM.next += d;
    }
  }, 50);
}
