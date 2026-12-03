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
// 자주 나는 소리는 여러 버전 중 하나를 골라 울려서 덜 질리게 해요.
const POPS = [
  [420, 1100],
  [360, 980],
  [480, 1250],
  [520, 880],
];
const sfxPop = (w = 0) => {
  const [f, f2] = pick(POPS);
  tone(f, 0.16, 'sine', 0.2, w, f2);
};
const DINGS = [
  () => {
    tone(1046, 0.3, 'triangle', 0.16);
    tone(1568, 0.45, 'triangle', 0.1, 0.09);
  },
  () => [1318, 1760].forEach((f, i) => tone(f, 0.35, 'sine', 0.14, i * 0.08)),
  () => [988, 1318, 1976].forEach((f, i) => tone(f, 0.3, 'triangle', 0.11, i * 0.06)),
];
const sfxDing = () => pick(DINGS)();
const sfxClick = () => tone(880, 0.04, 'sine', 0.06);
const sfxSwoosh = () => tone(pick([260, 300, 340]), 0.14, 'sine', 0.05, 0, pick([900, 1100]));
const FANFARES = [
  () => {
    [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.28, 'triangle', 0.16, i * 0.11));
    [1046, 1318, 1568].forEach((f) => tone(f, 0.9, 'triangle', 0.08, 0.48));
  },
  // 빠밤빠~밤!
  () => {
    [784, 784, 784].forEach((f, i) => tone(f, 0.1, 'square', 0.08, i * 0.1));
    tone(1046, 0.9, 'square', 0.09, 0.32);
    [523, 659, 784].forEach((f) => tone(f, 0.9, 'triangle', 0.08, 0.32));
  },
  // 위로 쭉 올라가는 축하
  () => {
    [523, 587, 659, 698, 784, 880, 988, 1046].forEach((f, i) => tone(f, 0.12, 'triangle', 0.12, i * 0.05));
    [1046, 1318, 1568, 2093].forEach((f) => tone(f, 1, 'sine', 0.06, 0.42));
  },
];
const sfxFanfare = () => pick(FANFARES)();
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
  /* 화면별 곡(SCENE_BGM). 두 마디(32칸)짜리이고, 말소리를 덮지 않게 작게(vol) 틀어요.
     drums는 칸마다 x면 울려요. k=킥, s=스네어, h=하이햇 */
  lobby: {
    bpm: 100,
    wave: 'triangle',
    vol: 0.6,
    bass: [48, 0, 55, 0, 52, 0, 55, 0, 45, 0, 52, 0, 48, 0, 52, 0, 41, 0, 48, 0, 45, 0, 48, 0, 43, 0, 50, 0, 47, 0, 50, 0],
    lead: [76, 0, 79, 0, 77, 76, 74, 0, 72, 0, 76, 0, 74, 72, 69, 0, 69, 0, 72, 0, 74, 72, 69, 0, 71, 0, 74, 0, 72, 71, 67, 0],
    drums: { k: 'x.......x.......', h: '..x...x...x...x.' },
  },
  bossa: {
    bpm: 112,
    wave: 'sine',
    vol: 0.7,
    bass: [50, 0, 0, 57, 50, 0, 0, 57, 43, 0, 0, 50, 43, 0, 0, 50, 48, 0, 0, 55, 48, 0, 0, 55, 45, 0, 0, 52, 45, 0, 0, 52],
    lead: [77, 0, 76, 0, 74, 0, 72, 0, 71, 0, 0, 74, 0, 77, 0, 0, 76, 0, 0, 72, 0, 0, 67, 0, 73, 0, 76, 0, 79, 0, 76, 0],
    drums: { k: 'x..x....x..x....', h: '.x.x.x.x.x.x.x.x' },
  },
  suspense: {
    bpm: 128,
    wave: 'square',
    vol: 0.6,
    bass: [45, 45, 45, 45, 45, 45, 45, 45, 41, 41, 41, 41, 41, 41, 41, 41, 38, 38, 38, 38, 38, 38, 38, 38, 40, 40, 40, 40, 40, 40, 40, 40],
    lead: [69, 0, 72, 0, 76, 0, 72, 0, 65, 0, 69, 0, 72, 0, 69, 0, 62, 0, 65, 0, 69, 0, 65, 0, 64, 0, 68, 0, 71, 0, 74, 0],
    drums: { k: 'x...x...x...x...', h: '..x...x...x...x.' },
  },
  pulse: {
    bpm: 140,
    wave: 'sawtooth',
    vol: 0.55,
    bass: [40, 0, 40, 0, 40, 0, 41, 0, 40, 0, 40, 0, 40, 0, 43, 0],
    lead: [0, 0, 76, 0, 0, 0, 75, 0, 0, 0, 76, 0, 0, 0, 79, 77],
    drums: { k: 'x..x..x.x..x..x.', s: '....x.......x...' },
  },
  naming: {
    bpm: 124,
    wave: 'square',
    vol: 0.55,
    bass: [41, 0, 53, 0, 41, 0, 53, 0, 48, 0, 60, 0, 48, 0, 60, 0, 43, 0, 55, 0, 43, 0, 55, 0, 48, 0, 60, 0, 48, 52, 55, 0],
    lead: [77, 0, 81, 0, 84, 0, 81, 0, 79, 0, 76, 0, 72, 0, 0, 0, 74, 0, 79, 0, 83, 0, 79, 0, 84, 0, 79, 0, 72, 0, 0, 0],
    drums: { k: 'x...x...x...x...', s: '....x.......x...', h: '..x...x...x...x.' },
  },
  party: {
    bpm: 132,
    wave: 'sawtooth',
    vol: 0.6,
    bass: [48, 60, 48, 60, 48, 60, 48, 60, 43, 55, 43, 55, 43, 55, 43, 55, 45, 57, 45, 57, 45, 57, 45, 57, 41, 53, 41, 53, 41, 53, 43, 55],
    lead: [72, 0, 72, 74, 76, 0, 79, 0, 79, 0, 77, 76, 74, 0, 71, 0, 72, 0, 72, 74, 76, 0, 81, 0, 79, 0, 77, 0, 76, 74, 72, 0],
    drums: { k: 'x...x...x...x...', s: '....x.......x...', h: 'xxxxxxxxxxxxxxxx' },
  },
  march: {
    bpm: 120,
    wave: 'square',
    vol: 0.55,
    bass: [43, 0, 50, 0, 43, 0, 50, 0, 48, 0, 55, 0, 48, 0, 55, 0, 50, 0, 57, 0, 50, 0, 57, 0, 43, 0, 47, 0, 50, 0, 55, 0],
    lead: [79, 0, 79, 81, 83, 0, 79, 0, 84, 0, 83, 0, 81, 0, 79, 0, 81, 0, 81, 83, 84, 0, 81, 0, 79, 0, 0, 0, 74, 0, 0, 0],
    drums: { k: 'x...x...x...x...', s: '....x.......x.xx' },
  },
  arcade: {
    bpm: 150,
    wave: 'square',
    vol: 0.5,
    bass: [40, 52, 40, 52, 40, 52, 40, 52, 36, 48, 36, 48, 36, 48, 36, 48, 38, 50, 38, 50, 38, 50, 38, 50, 35, 47, 35, 47, 35, 47, 39, 47],
    lead: [76, 0, 79, 0, 83, 0, 79, 76, 72, 0, 76, 0, 79, 0, 76, 72, 74, 0, 78, 0, 81, 0, 78, 74, 71, 0, 75, 0, 78, 0, 83, 0],
    drums: { k: 'x...x...x...x...', h: '..x...x...x...x.' },
  },
  casino: {
    bpm: 108,
    wave: 'triangle',
    vol: 0.65,
    bass: [48, 0, 52, 0, 55, 0, 57, 0, 45, 0, 48, 0, 52, 0, 54, 0, 50, 0, 53, 0, 57, 0, 59, 0, 43, 0, 47, 0, 50, 0, 49, 0],
    lead: [84, 0, 0, 83, 0, 79, 0, 0, 81, 0, 0, 79, 0, 76, 0, 0, 77, 0, 81, 0, 84, 0, 86, 0, 83, 0, 0, 0, 79, 0, 0, 0],
    drums: { k: 'x.......x.......', h: 'x.xx.xx.xx.xx.x.' },
  },
};
/* ---------- 녹음된 사운드 파일 (초성퀴즈) ----------
   빌드가 sound/ 폴더의 WAV 중 아래 표에 적힌 것만 index.html 안에 base64로 넣어요(SOUND_DATA).
   그래서 index.html 한 파일만 옮겨도 소리가 나요. 불러지지 않은 키는 합성음으로 대신 울려요. */
const SOUND_FILES = {
  correct: 'sfx/correct.wav',
  wrong: 'sfx/wrong.wav',
  tick: 'sfx/tick.wav',
  tock: 'sfx/tock.wav',
  time_up: 'sfx/time_up.wav',
  score_up: 'sfx/score_up.wav',
  round_start: 'sfx/round_start.wav',
  reveal: 'sfx/reveal.wav',
  match_point: 'sfx/match_point.wav',
  lead_change: 'sfx/lead_change.wav',
  win_fanfare: 'sfx/win_fanfare.wav',
  'bgm:normal': 'chosung_bgm.wav',
  'bgm:close': 'bgm/bgm_close.wav',
  'bgm:comeback': 'bgm/bgm_comeback.wav',
  'bgm:seesaw': 'bgm/bgm_seesaw.wav',
  'bgm:oneside': 'bgm/bgm_oneside.wav',
  'jingle:close': 'jingle/jingle_close.wav',
  'jingle:comeback': 'jingle/jingle_comeback.wav',
  'jingle:seesaw': 'jingle/jingle_seesaw.wav',
  'jingle:oneside': 'jingle/jingle_oneside.wav',
};
// 배경음악은 사회자 목소리를 덮지 않게 작게 틀어요.
const fileVol = (key) => (key.startsWith('bgm:') ? 0.35 : 0.75);
// 넣어 둔 base64를 한 번만 풀어 blob 주소로 만들어요. 없으면 옆 폴더(sounds/)에서 찾아요.
function soundUrl(file) {
  const b64 = self.SOUND_DATA?.[file];
  if (!b64) return `sounds/${file}`;
  const bin = atob(b64),
    bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return URL.createObjectURL(new Blob([bytes], { type: 'audio/wav' }));
}
const SND = {}; // 재생할 준비가 된 파일만 들어가요
Object.entries(SOUND_FILES).forEach(([key, file]) => {
  const au = new Audio();
  au.preload = 'auto';
  au.addEventListener('canplaythrough', () => (SND[key] = au), { once: true });
  au.src = soundUrl(file);
});
delete self.SOUND_DATA; // 다 풀었으니 큰 문자열은 버려요
function snd(key, fallback) {
  if (!S.sound) return;
  if (!SND[key]) return fallback?.();
  const au = SND[key].cloneNode();
  au.volume = fileVol(key);
  au.play().catch(() => {});
}
// 퀴즈 분위기(13-quiz-play.js의 MOODS) → 배경음악 파일
const MOOD_BGM = {
  normal: 'bgm:normal',
  close: 'bgm:close',
  deuce: 'bgm:close',
  matchpoint: 'bgm:close',
  blowout: 'bgm:oneside',
  streak: 'bgm:oneside',
  comeback: 'bgm:comeback',
  rally: 'bgm:comeback',
  equalize: 'bgm:seesaw',
};
let bgmNow = null;
// 같은 곡이 이어지면 처음부터 다시 틀지 않아요(분위기가 바뀌어도 파일이 같으면 그대로).
function bgm(name) {
  const file = name && SND[MOOD_BGM[name]] ? MOOD_BGM[name] : null,
    key = file || name || null;
  if ((bgmNow?.key ?? null) === key) return;
  if (bgmNow) {
    clearInterval(bgmNow.iv);
    bgmNow.audio?.pause();
  }
  bgmNow = null;
  if (file) {
    const au = SND[file].cloneNode();
    au.loop = true;
    au.volume = fileVol(file);
    au.play().catch(() => {});
    bgmNow = { key, name, audio: au };
    return;
  }
  const a = name && ac();
  if (!a) return;
  const p = BGM[name],
    v = p.vol ?? 1,
    step = 60 / p.bpm / 2,
    hit = (pat, i) => pat && pat[i % pat.length] === 'x';
  let at = a.currentTime + 0.08,
    k = 0;
  const iv = setInterval(() => {
    while (at < a.currentTime + 0.35) {
      const when = at - a.currentTime,
        bass = p.bass[k % p.bass.length],
        lead = p.lead[k % p.lead.length],
        d = p.drums || {};
      if (bass) tone(midi(bass), step * 0.9, 'triangle', 0.07 * v, when);
      if (lead) tone(midi(lead), step * 0.8, p.wave, 0.025 * v, when);
      if ((p.beat && k % 4 === 0) || hit(d.k, k)) tone(60, 0.18, 'sine', 0.22 * v, when, 40);
      if (hit(d.s, k)) noiseHit(at, 0.12, 0.09 * v, 1800);
      if (hit(d.h, k)) noiseHit(at, 0.04, 0.03 * v, 8000, 'highpass');
      at += step;
      k++;
    }
  }, 90);
  bgmNow = { key, name, iv };
}
/* ---------- 화면별 배경음악 ----------
   화면(장면)마다 곡 후보가 있고, 그 화면에 들어올 때 하나를 골라요. 초성퀴즈 경기 중에는 퀴즈 음악이 우선이에요. */
const SCENE_BGM = {
  lobby: ['lobby', 'bossa'],
  draw: ['suspense', 'pulse'],
  naming: ['naming'],
  party: ['party'],
  games: ['march', 'arcade'],
  lucky: ['casino'],
};
function sceneOf() {
  if (S.tab === 'team') return { drawing: 'draw', naming: 'naming', done: 'party' }[S.draw.status] || 'lobby';
  if (S.tab === 'games' || S.tab === 'quiz') return 'games';
  if (S.tab === 'lucky') return ui.lucky ? null : 'lucky'; // 돌리는 동안은 두구두구만
  return 'lobby';
}
let sceneNow = null;
function syncSceneBgm() {
  if (ui.quizOpen) return void (sceneNow = 'quiz'); // 퀴즈를 닫으면 다시 골라요
  const scene = S.sound && S.music ? sceneOf() : null;
  if (scene !== sceneNow) {
    sceneNow = scene;
    bgm(scene && pick(SCENE_BGM[scene]));
  }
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
