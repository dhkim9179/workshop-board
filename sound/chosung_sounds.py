"""
초성퀴즈 사운드 키트 생성기
  - 경기 분위기별 루프 BGM 4종 (막상막하 / 역전승 / 엎치락뒤치락 / 일방적)
  - 분위기별 결과 발표 징글 4종
  - 게임 효과음 12종
필요 라이브러리: numpy   (python -m pip install numpy)
실행: python chosung_sounds.py   →  sounds/bgm, sounds/jingle, sounds/sfx 폴더에 WAV 생성

루프 BGM은 '꼬리 접기' 방식으로 만들어 끝→처음이 끊김 없이 이어집니다.
(본편 뒤 여분 구간에 남은 잔향을 파일 맨 앞에 겹쳐 더함)
"""
import os
import wave
from collections import defaultdict

import numpy as np

SR = 44100
rng = np.random.default_rng(2026)
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "sounds")


# ═════════════════════ 기본 합성 도구 ═════════════════════
def mtof(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def ns(sec):
    return max(1, int(sec * SR))


def tt(sec):
    return np.arange(ns(sec)) / SR


def env(sec, decay=0.3, attack=0.003, release=0.01, sustain=0.0):
    t = tt(sec)
    e = sustain + (1 - sustain) * np.exp(-t / decay)
    a = min(len(t), ns(attack))
    e[:a] *= np.linspace(0, 1, a)
    r = min(len(t), ns(release))
    e[-r:] *= np.linspace(1, 0, r)
    return e


def osc(freq, sec, kind="saw", nh=16, vib=0.0, vib_rate=5.5, detune=0.0):
    """대역 제한 가산 합성 오실레이터. freq는 숫자 또는 (글라이드용) 배열."""
    if np.isscalar(freq):
        f = np.full(ns(sec), float(freq))
    else:
        f = np.asarray(freq, float)
    n = len(f)
    if vib:
        t = np.arange(n) / SR
        f = f * (1 + vib * np.sin(2 * np.pi * vib_rate * t) * np.clip(t / 0.15, 0, 1))
    f = f * (1 + detune)
    ph = 2 * np.pi * np.cumsum(f) / SR
    if kind == "sine":
        return np.sin(ph)
    out = np.zeros(n)
    fmax = f.max()
    for k in range(1, nh + 1):
        if fmax * k > SR / 2.3:
            break
        if kind == "saw":
            a = 1 / k
        elif kind == "square":
            a = 1 / k if k % 2 else 0
        elif kind == "tri":
            a = ((-1) ** ((k - 1) // 2)) / k ** 2 if k % 2 else 0
        else:  # pulse 25%
            a = np.sin(np.pi * k * 0.25) / k
        if a:
            out += a * np.sin(k * ph)
    return out


def lowpass(x, cutoff):
    c = np.broadcast_to(np.asarray(cutoff, float), x.shape)
    a = (1 - np.exp(-2 * np.pi * c / SR)).tolist()
    y = np.empty_like(x)
    s = 0.0
    for i, (xi, ai) in enumerate(zip(x.tolist(), a)):
        s += ai * (xi - s)
        y[i] = s
    return y


# ═════════════════════ 타악기 ═════════════════════
def hp_noise(sec, decay, order=2):
    x = rng.standard_normal(ns(sec))
    for _ in range(order):
        x = np.diff(x, prepend=0)
    return x / (np.abs(x).max() + 1e-9) * env(sec, decay, 0.0005, 0.005)


def kick(sec=0.4, low=50, punch=110, decay=0.12):
    t = tt(sec)
    f = low + punch * np.exp(-t / 0.035)
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / decay)
    return body + rng.standard_normal(len(t)) * np.exp(-t / 0.002) * 0.3


def snare(sec=0.18):
    return hp_noise(sec, 0.045, 1) * 0.8 + osc(190, sec, "sine") * env(sec, 0.04) * 0.5


def clap(sec=0.25):
    out = np.zeros(ns(sec))
    for i, off in enumerate([0, 0.010, 0.021]):
        b = hp_noise(sec - off, 0.05 if i == 2 else 0.008, 1)
        s = int(off * SR)
        b = b[: len(out) - s]
        out[s:s + len(b)] += b
    return out


def hat(open_=False):
    return hp_noise(0.3 if open_ else 0.06, 0.09 if open_ else 0.015, 2)


def shaker():
    x = hp_noise(0.08, 0.03, 2)
    a = ns(0.015)
    x[:a] *= np.linspace(0, 1, a)
    return x


def crash(sec=2.0):
    return hp_noise(sec, 0.6, 2)


def tom(m, sec=0.35):
    t = tt(sec)
    f = mtof(m) * (1 + 0.5 * np.exp(-t / 0.03))
    return osc(f, sec, "sine") * env(sec, 0.12) + hp_noise(sec, 0.01, 1) * 0.2


def timpani(m, sec=1.4):
    t = tt(sec)
    f = mtof(m) * (1 + 0.04 * np.exp(-t / 0.05))
    body = osc(f, sec, "sine") + 0.35 * osc(f * 1.5, sec, "sine") + 0.2 * osc(f * 1.98, sec, "sine")
    return body * env(sec, 0.45, 0.004, 0.05) + hp_noise(sec, 0.015, 1) * 0.25


def wood(freq, sec=0.08):
    return (osc(freq, sec, "sine") + 0.4 * osc(freq * 2.7, sec, "sine")) * env(sec, 0.015, 0.0005)


def riser(sec, f0=300, f1=9000):
    n = ns(sec)
    x = rng.standard_normal(n)
    cut = f0 * (f1 / f0) ** (np.arange(n) / n)
    y = lowpass(lowpass(x, cut), cut)
    return y / (np.abs(y).max() + 1e-9) * (np.arange(n) / n) ** 2


def whoosh(sec, f0=200, f1=6000):
    n = ns(sec)
    x = rng.standard_normal(n)
    cut = f0 * (f1 / f0) ** (np.arange(n) / n)
    y = lowpass(lowpass(x, cut), cut)
    return y / (np.abs(y).max() + 1e-9) * np.sin(np.pi * np.arange(n) / n) ** 1.5


# ═════════════════════ 선율 악기 ═════════════════════
def pluck(m, sec, kind="saw", decay=0.12, nh=10):
    return osc(mtof(m), sec, kind, nh) * env(sec, decay, 0.002, 0.01)


def bass(m, sec, decay=0.2, kind="saw"):
    f = mtof(m)
    return (osc(f, sec, kind, 8) * 0.6 + osc(f, sec, "sine") * 0.7) * env(sec, decay, 0.004, 0.015)


def tuba(m, sec):
    f = mtof(m)
    return (osc(f, sec, "tri") * 0.9 + osc(f, sec, "saw", 5) * 0.25) * env(sec, 0.5, 0.03, 0.05, 0.4)


def lead(m, sec, kind="pulse", decay=0.4, vib=0.004, nh=12):
    return osc(mtof(m), sec, kind, nh, vib) * env(sec, decay, 0.005, 0.03, 0.35)


def whistle(m, sec):
    f = mtof(m)
    return (osc(f, sec, "sine", vib=0.008) + 0.12 * osc(f, sec, "saw", 3, vib=0.008)) * env(sec, 0.6, 0.02, 0.04, 0.6)


def brass(notes, sec, bright=1.0):
    t = tt(sec)
    b = np.clip(t / 0.06, 0, 1) * (0.55 + 0.45 * np.exp(-t / 0.15)) * bright
    out = np.zeros(len(t))
    for m in notes:
        f = mtof(m)
        for dt in (-0.003, 0.003):
            out += osc(f, sec, "saw", 3, detune=dt) * (1 - b) + osc(f, sec, "saw", 14, detune=dt) * b
    return out / len(notes) * env(sec, 0.6, 0.02, 0.06, 0.6)


def pad(notes, sec):
    out = np.zeros(ns(sec))
    for m in notes:
        for dt in (-0.004, 0.0, 0.004):
            out += osc(mtof(m), sec, "saw", 6, detune=dt)
    return out / len(notes) * env(sec, 10, 0.25, 0.3, 0.85)


def stab(notes, sec=0.18, kind="square", decay=0.07):
    return sum(osc(mtof(m), sec, kind, 7) for m in notes) / len(notes) * env(sec, decay, 0.003)


def bell(m, sec=1.2):
    f = mtof(m)
    t = tt(sec)
    return (osc(f, sec, "sine") + 0.5 * osc(f * 2.76, sec, "sine") * np.exp(-t / 0.15)) * env(sec, 0.4, 0.001)


def marimba(m, sec=0.5):
    f = mtof(m)
    t = tt(sec)
    return (osc(f, sec, "sine") + 0.3 * osc(f * 4, sec, "sine") * np.exp(-t / 0.03)) * env(sec, 0.15, 0.001)


def trombone(m, sec, wobble=False):
    f = mtof(m)
    t = tt(sec)
    if wobble:
        f = f * (1 + 0.025 * np.sin(2 * np.pi * 5 * t) * np.clip(t / 0.2, 0, 1))
    x = osc(f, sec, "saw", 14)
    wah = 500 + 1800 * (0.5 + 0.5 * np.sin(2 * np.pi * (5 if wobble else 2) * t - np.pi / 2))
    return lowpass(x, wah) * env(sec, 2, 0.04, 0.08, 0.7)


# ═════════════════════ 트랙(믹싱/루프) ═════════════════════
class Track:
    def __init__(self, bpm=60, beats=0, tail=2.5):
        self.beat = 60.0 / bpm
        self.n = int(round(beats * self.beat * SR))
        self.size = self.n + int(tail * SR)
        self.bus = defaultdict(lambda: np.zeros((2, self.size)))

    def add(self, bus, sig, beat, pan=0.0, gain=1.0):
        st = int(round(beat * self.beat * SR))
        if st >= self.size:
            return
        s = sig[: self.size - st] * gain
        ang = (pan + 1) * np.pi / 4
        b = self.bus[bus]
        b[0, st:st + len(s)] += s * np.cos(ang)
        b[1, st:st + len(s)] += s * np.sin(ang)

    def roll(self, bus, start, beats, sub=4, g0=0.2, g1=0.6, pan=0.0):
        k = int(beats * sub)
        for i in range(k):
            self.add(bus, snare(), start + i / sub, pan, g0 + (g1 - g0) * i / max(1, k - 1))

    def delay(self, bus, beats=0.75, fb=0.35, taps=6, mix=0.3):
        d = int(beats * self.beat * SR)
        b = self.bus[bus]
        mono = b.mean(axis=0)
        for k in range(1, taps + 1):
            sh = np.zeros_like(mono)
            sh[k * d:] = mono[:-k * d]
            b[(k - 1) % 2] += sh * mix * fb ** (k - 1)

    def render(self, loop=True, peak_db=-1.0, drive=1.15):
        x = sum(self.bus.values())
        if loop:
            tail = self.size - self.n
            x[:, :tail] += x[:, self.n:self.n + tail]
            x = x[:, :self.n].copy()
            x -= x.mean(axis=1, keepdims=True)
        else:
            a = np.abs(x).max(axis=0)
            last = np.nonzero(a > a.max() * 1e-3)[0][-1]
            x = x[:, :min(x.shape[1], last + ns(0.05))].copy()
            f = ns(0.02)
            x[:, -f:] *= np.linspace(1, 0, f)
        x = np.tanh(x / np.abs(x).max() * drive)
        return x * (10 ** (peak_db / 20) / np.abs(x).max())


def save(name, x):
    path = os.path.join(OUT, name)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    pcm = (np.clip(x, -1, 1).T * 32767).astype(np.int16)
    with wave.open(path, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())
    print(f"  {name:34s} {x.shape[1] / SR:5.2f}s")


# ═════════════════════ BGM 4종 ═════════════════════
def bgm_close():
    """막상막하: A단조 132BPM. 16분음표 베이스 펄스 + 시계 틱 + 긴장감 아르페지오."""
    tr = Track(132, 32)
    CH = {"Am": (45, [57, 60, 64]), "F": (41, [57, 60, 65]),
          "Dm": (38, [57, 62, 65]), "E": (40, [56, 59, 64])}
    for bar, name in enumerate(["Am", "Am", "F", "F", "Dm", "Dm", "E", "E"]):
        root, voi = CH[name]
        b0 = bar * 4
        tr.add("pad", pad(voi, 4 * tr.beat + 0.3), b0, 0, 0.16)
        for i in range(16):
            tr.add("bass", bass(root, 0.22 * tr.beat, 0.06), b0 + i * 0.25, 0, 0.5 if i % 4 == 0 else 0.3)
        arp = [v + 12 for v in voi]
        for i, p in enumerate([0, 2, 1, 2, 0, 2, 1, 2]):
            tr.add("lead", pluck(arp[p], 0.4 * tr.beat, "square", 0.08), b0 + i * 0.5, 0.25 if i % 2 else -0.25, 0.22)
        for bt in range(4):
            b = b0 + bt
            last_beats = b >= 30
            if not last_beats:
                tr.add("drums", kick(), b, 0, 0.9)
                if bt % 2:
                    tr.add("drums", snare(), b, 0.05, 0.45)
            for s in range(4):
                tr.add("drums", hat(), b + s * 0.25, 0.3, 0.17 if s == 0 else 0.1)
            tr.add("fx", wood(1500 if bt % 2 == 0 else 1100), b, -0.5, 0.13)
    for i in range(16):  # 7~8마디: 높은 E 페달로 긴장 고조
        tr.add("lead", pluck(88, 0.3 * tr.beat, "sine", 0.1), 24 + i * 0.5, 0.5, 0.1)
    for i, m in enumerate([50, 50, 47, 47, 45, 45, 43, 43]):  # 마지막 2박 탐 필인
        tr.add("drums", tom(m), 30 + i * 0.25, -0.3 + 0.08 * i, 0.5)
    tr.add("fx", riser(2 * tr.beat), 30, 0, 0.22)
    tr.add("drums", crash(), 0, -0.2, 0.25)
    tr.delay("lead", 0.75, 0.3, 4, 0.2)
    return tr.render(True, -3)


def bgm_comeback():
    """역전승: 140BPM. 1~4마디 단조 추격(빌드업) → 5~8마디 장조 대반격(풀 편성)."""
    tr = Track(140, 32)
    CH = {"Am": (45, [57, 60, 64]), "F": (41, [57, 60, 65]),
          "C": (48, [60, 64, 67]), "G": (43, [59, 62, 67])}
    # ── 빌드업 ──
    for bar, name in enumerate(["Am", "F", "C", "G"]):
        root, voi = CH[name]
        b0 = bar * 4
        tr.add("pad", pad(voi, 4 * tr.beat + 0.3), b0, 0, 0.14)
        for i in range(8):
            tr.add("bass", bass(root, 0.4 * tr.beat, 0.1), b0 + i * 0.5, 0, 0.4)
            tr.add("lead", pluck(root + 24, 0.3 * tr.beat, "pulse", 0.06), b0 + i * 0.5, 0.3, 0.12 + 0.02 * bar)
        if bar < 3:
            tr.add("drums", kick(), b0, 0, 0.85)
            tr.add("drums", kick(), b0 + 2.5, 0, 0.6)
            tr.add("drums", snare(), b0 + 2, 0.05, 0.45)
            for i in range(8):
                tr.add("drums", hat(), b0 + i * 0.5, 0.3, 0.1)
    tr.roll("drums", 12, 4, 4, 0.12, 0.6, -0.1)
    tr.add("fx", riser(4 * tr.beat), 12, 0, 0.3)
    for i, m in enumerate([43, 45, 47, 48]):
        tr.add("drums", tom(m + 7), 12 + i, 0.2, 0.35)
    # ── 대반격 ──
    tr.add("drums", crash(), 16, -0.2, 0.35)
    tr.add("drums", crash(), 0, 0.2, 0.08)
    for bar, name in enumerate(["C", "G", "Am", "F"]):
        root, voi = CH[name]
        b0 = 16 + bar * 4
        tr.add("pad", pad([v + 12 for v in voi], 4 * tr.beat + 0.3), b0, 0, 0.12)
        for i in range(8):
            tr.add("bass", bass(root + (12 if i % 2 else 0), 0.45 * tr.beat, 0.15), b0 + i * 0.5, 0, 0.55)
        tr.add("brass", brass(voi, 0.9 * tr.beat), b0, -0.25, 0.35)
        tr.add("brass", brass(voi, 0.45 * tr.beat), b0 + 2.5, 0.25, 0.3)
        for bt in range(4):
            tr.add("drums", kick(), b0 + bt, 0, 0.95)
            if bt % 2:
                tr.add("drums", clap(), b0 + bt, 0.05, 0.5)
            for s in range(4):
                o = s == 2 and bt % 2 == 1
                tr.add("drums", hat(o), b0 + bt + s * 0.25, 0.35, 0.2 if o else (0.16 if s == 0 else 0.08))
    mel = [(0, .5, 67), (.5, .5, 72), (1, .5, 76), (1.5, 2.5, 79),
           (4, .5, 77), (4.5, .5, 76), (5, .5, 74), (5.5, 1.5, 71), (7, 1, 74),
           (8, .5, 72), (8.5, .5, 76), (9, .5, 81), (9.5, 1.5, 79), (11, 1, 76),
           (12, .5, 77), (12.5, .5, 79), (13, .5, 81), (13.5, .5, 84), (14, 2, 81)]
    for b, d, m in mel:
        tr.add("lead", lead(m + 12, d * tr.beat * 0.95, "saw", 0.5, 0.005), 16 + b, 0, 0.26)
    for b, m in [(16, 96), (24, 93)]:
        tr.add("fx", bell(m), b, 0.5, 0.15)
    tr.delay("lead", 0.75, 0.35, 5, 0.25)
    return tr.render(True, -3)


def bgm_seesaw():
    """엎치락뒤치락: 128BPM. 왼쪽/오른쪽 두 리드가 마디마다 주고받는 콜&리스폰스, 좌우 시소 우드블록."""
    tr = Track(128, 32)
    CH = {"C": (48, [60, 64, 67]), "Ab": (44, [60, 63, 68]),
          "Bb": (46, [62, 65, 70]), "G": (43, [59, 62, 67])}
    for bar, name in enumerate(["C", "Ab", "C", "Bb", "C", "Ab", "Bb", "G"]):
        root, voi = CH[name]
        b0 = bar * 4
        tr.add("pad", pad(voi, 4 * tr.beat + 0.3), b0, 0, 0.1)
        t0, t1, t2 = sorted((v % 12) + 72 for v in voi)
        if bar % 2 == 0:   # 왼쪽 팀: 올라가는 프레이즈
            ph, pan, kind = [(0, t0), (.5, t1), (1, t2), (1.5, t0 + 12), (3, t2), (3.5, t1)], -0.65, "square"
        else:              # 오른쪽 팀: 내려오는 대답
            ph, pan, kind = [(0, t0 + 12), (.5, t2), (1, t1), (1.5, t0), (3, t1), (3.5, t2)], 0.65, "saw"
        for i, (b, m) in enumerate(ph):
            dur = 1.4 if i == 3 else 0.45
            tr.add("lead", lead(m, dur * tr.beat, kind, 0.25, 0.003, 10), b0 + b, pan, 0.24)
        for b, d, o in [(0, .7, 0), (.75, .25, 12), (1.5, .45, 0), (2, .45, 0), (2.5, .45, 12), (3.5, .45, 7)]:
            tr.add("bass", bass(root + o, d * tr.beat, 0.15), b0 + b, 0, 0.55)
        last = bar == 7
        for b in ([0, 1.5, 2] if not last else [0, 1.5]):
            tr.add("drums", kick(), b0 + b, 0, 0.9)
        for b in [1, 3] if not last else [1]:
            tr.add("drums", snare(), b0 + b, 0, 0.35)
            tr.add("drums", clap(), b0 + b, 0, 0.35)
        for bt in range(4):
            tr.add("drums", hat(), b0 + bt + 0.5, 0.25, 0.16)
            side = -1 if (b0 + bt) % 2 == 0 else 1
            tr.add("fx", wood(1000 if side < 0 else 1350), b0 + bt, 0.75 * side, 0.15)
    for i, m in enumerate([55, 52, 50, 47]):
        tr.add("drums", tom(m), 31 + i * 0.25, -0.6 + 0.4 * i, 0.5)
    tr.add("drums", crash(), 0, 0, 0.22)
    tr.delay("lead", 0.5, 0.3, 4, 0.18)
    return tr.render(True, -3)


def bgm_oneside():
    """일방적: F장조 112BPM. 여유만만 움파(튜바) + 휘파람 멜로디 + 마지막 슬라이드 휘슬."""
    tr = Track(112, 32)
    CH = {"F": (41, [57, 60, 65]), "C": (36, [55, 60, 64]), "Bb": (46, [58, 62, 65])}
    plan = [(0, 4, "F"), (4, 4, "C"), (8, 4, "F"), (12, 4, "Bb"),
            (16, 4, "F"), (20, 4, "C"), (24, 2, "Bb"), (26, 2, "C"), (28, 4, "F")]
    for st, ln, name in plan:
        root, voi = CH[name]
        for bt in range(ln):
            b = st + bt
            if bt % 2 == 0:
                tr.add("bass", tuba(root + (0 if bt == 0 else 7) - (12 if bt and root > 40 else 0), 0.8 * tr.beat), b, 0, 0.6)
                tr.add("drums", kick(0.3, 55, 60, 0.08), b, 0, 0.5)
            else:
                tr.add("keys", stab([v + 12 for v in voi], 0.25, "tri", 0.1), b, 0.2, 0.4)
                tr.add("drums", wood(1800, 0.05), b, 0.3, 0.12)
            for s in range(2):
                tr.add("drums", shaker(), b + s * 0.5, -0.4, 0.12 if s else 0.07)
    mel = [(0, 1, 77), (1, 1, 81), (2, 1.5, 84), (3.5, .5, 81),
           (4, 1, 79), (5, 1, 76), (6, 2, 72),
           (8, .5, 77), (8.5, .5, 79), (9, 1, 81), (10, 1, 77), (11, 1, 72),
           (12, 1, 74), (13, 1, 77), (14, 2, 82),
           (16, 1, 84), (17, 1, 81), (18, 1, 77), (19, 1, 81),
           (20, 1.5, 79), (21.5, .5, 76), (22, 2, 72),
           (24, 1, 82), (25, 1, 81), (26, 1, 79), (27, 1, 76),
           (28, 2, 77), (30, 1, 72)]
    for b, d, m in mel:
        tr.add("lead", whistle(m, d * tr.beat * 0.92), b, -0.1, 0.3)
    sec = tr.beat  # 마지막 박 슬라이드 휘슬 (뾰로롱↑)
    f = 500 * (4 ** (tt(sec) / sec))
    tr.add("fx", osc(f, sec, "sine", vib=0.01) * env(sec, 2, 0.02, 0.05, 0.8), 31, 0.4, 0.18)
    tr.delay("lead", 1.0, 0.25, 3, 0.15)
    return tr.render(True, -3)


# ═════════════════════ 결과 징글 4종 ═════════════════════
def jingle_close():
    """막상막하 결과: 팀파니 롤 + 단조 긴장 → 장조로 '쾅' 해결."""
    tr = Track(60, 0, 5)
    for i in range(20):
        tr.add("drums", timpani(45, 0.3), i * 0.06, 0, 0.15 + 0.02 * i)
    tr.add("pad", pad([57, 60, 64, 69], 1.3), 0, 0, 0.35)
    tr.add("fx", riser(1.2), 0, 0, 0.25)
    tr.add("brass", brass([57, 61, 64, 69], 2.2), 1.25, 0, 0.8)
    tr.add("drums", kick(0.6), 1.25, 0, 1.0)
    tr.add("drums", timpani(33, 2.5), 1.25, 0, 0.8)
    tr.add("drums", crash(2.5), 1.25, 0, 0.5)
    tr.add("fx", bell(93), 1.25, 0.4, 0.3)
    return tr.render(False)


def jingle_comeback():
    """역전승 결과: 상승 스윕 → 금관 Bb-C-D 전조 상승 팡파레."""
    tr = Track(60, 0, 5)
    tr.add("fx", riser(0.7), 0, 0, 0.4)
    for t, voi, d in [(0.7, [58, 62, 65], 0.22), (0.95, [60, 64, 67], 0.22), (1.2, [62, 66, 69, 74], 2.0)]:
        tr.add("brass", brass(voi, d), t, 0, 0.8)
        tr.add("drums", kick(), t, 0, 0.9)
    tr.add("drums", crash(2.5), 1.2, 0, 0.55)
    tr.add("drums", timpani(38, 2.0), 1.2, 0, 0.7)
    for i, m in enumerate([86, 90, 93, 98]):
        tr.add("fx", bell(m, 0.8), 1.25 + i * 0.07, 0.5 - 0.3 * i, 0.22)
    return tr.render(False)


def jingle_seesaw():
    """엎치락뒤치락 결과: 좌우로 점점 빨라지는 핑퐁 → 마지막 한 방."""
    tr = Track(60, 0, 5)
    t, gap = 0.0, 0.22
    for i in range(11):
        side = -1 if i % 2 == 0 else 1
        tr.add("fx", marimba(72 + (i % 2) * 7 + i, 0.3), t, 0.85 * side, 0.4)
        t += gap
        gap *= 0.86
    tr.add("fx", whoosh(0.35), t - 0.3, 0, 0.3)
    tr.add("brass", brass([60, 64, 67, 72], 1.8), t, 0, 0.75)
    tr.add("drums", kick(), t, 0, 0.9)
    tr.add("drums", crash(2.2), t, 0, 0.45)
    tr.add("lead", lead(84, 1.2, "square", 0.6), t, -0.5, 0.18)
    tr.add("lead", lead(88, 1.2, "saw", 0.6), t, 0.5, 0.18)
    return tr.render(False)


def jingle_oneside():
    """일방적 결과: 여유로운 '빠-밤!' + 튜바 + 슬라이드 휘슬."""
    tr = Track(60, 0, 4)
    sec = 0.5
    f = 450 * (4 ** (tt(sec) / sec))
    tr.add("fx", osc(f, sec, "sine", vib=0.01) * env(sec, 2, 0.02, 0.05, 0.8), 0, 0.3, 0.35)
    tr.add("keys", stab([65, 69, 72, 77], 0.15, "saw", 0.08), 0.55, 0, 0.6)
    tr.add("bass", tuba(41, 0.15), 0.55, 0, 0.7)
    tr.add("keys", brass([65, 69, 72, 77], 1.4), 0.8, 0, 0.7)
    tr.add("bass", tuba(29, 1.3), 0.8, 0, 0.8)
    tr.add("drums", kick(), 0.8, 0, 0.8)
    tr.add("drums", crash(1.6), 0.8, 0, 0.3)
    tr.add("fx", whistle(89, 0.6), 0.85, -0.3, 0.25)
    return tr.render(False)


# ═════════════════════ 효과음 ═════════════════════
def sfx_correct():
    tr = Track(60, 0, 2)
    for i, m in enumerate([84, 88, 91]):
        tr.add("fx", bell(m, 0.8) + marimba(m, 0.8) * 0.6, i * 0.11, -0.3 + 0.3 * i, 0.5)
    for m in [84, 88, 91, 96]:
        tr.add("fx", bell(m, 1.2), 0.33, 0, 0.3)
    for i, m in enumerate([103, 108]):
        tr.add("fx", bell(m, 0.5), 0.38 + i * 0.05, 0.5, 0.12)
    return tr.render(False)


def sfx_wrong():
    tr = Track(60, 0, 1.5)
    sec = 0.6
    z = (osc(110, sec, "square", 25) + osc(116, sec, "square", 25)) * env(sec, 5, 0.005, 0.05, 0.9)
    tr.add("fx", z, 0, 0, 0.6)
    tr.add("fx", kick(0.4, 40, 40, 0.2), 0, 0, 0.5)
    return tr.render(False)


def sfx_tick():
    tr = Track(60, 0, 0.3)
    tr.add("fx", wood(2000), 0)
    return tr.render(False, -6)


def sfx_tock():
    tr = Track(60, 0, 0.3)
    tr.add("fx", wood(1500), 0)
    return tr.render(False, -6)


def sfx_countdown():
    tr = Track(60, 0, 4.5)
    for i in range(3):
        tr.add("fx", (osc(880, 0.15, "sine") + 0.3 * osc(880, 0.15, "square", 5)) * env(0.15, 1, 0.003, 0.02, 0.8), i)
    tr.add("fx", (osc(1760, 0.6, "sine") + 0.3 * osc(1760, 0.6, "square", 5)) * env(0.6, 0.5, 0.003, 0.08, 0.5), 3)
    return tr.render(False)


def sfx_time_up():
    tr = Track(60, 0, 2.5)
    for i in range(10):
        f = 1046 if i % 2 == 0 else 784
        tr.add("fx", osc(f, 0.11, "square", 9) * env(0.11, 1, 0.002, 0.01, 0.9), i * 0.12, 0, 0.5)
    tr.add("fx", bell(72, 1.2), 1.2, 0, 0.5)
    tr.add("fx", kick(), 1.2, 0, 0.4)
    return tr.render(False)


def sfx_score_up():
    tr = Track(60, 0, 1)
    tr.add("fx", osc(988, 0.07, "square", 9) * env(0.07, 1, 0.002, 0.005, 1), 0, 0, 0.5)
    tr.add("fx", osc(1319, 0.4, "square", 9) * env(0.4, 0.12, 0.002, 0.02), 0.07, 0, 0.5)
    return tr.render(False)


def sfx_round_start():
    tr = Track(60, 0, 2.5)
    tr.add("fx", whoosh(0.6), 0, 0, 0.6)
    tr.add("brass", brass([60, 64, 67, 72], 0.8), 0.55, 0, 0.7)
    tr.add("drums", kick(), 0.55, 0, 0.9)
    tr.add("drums", crash(1.5), 0.55, 0, 0.4)
    return tr.render(False)


def sfx_reveal():
    tr = Track(60, 0, 3.5)
    tr.roll("drums", 0, 1.6, 20, 0.08, 0.5)
    tr.add("drums", kick(), 1.6, 0, 0.9)
    tr.add("drums", crash(2), 1.6, 0, 0.5)
    for m in [84, 88, 91, 96]:
        tr.add("fx", bell(m, 1.4), 1.6, 0, 0.25)
    return tr.render(False)


def sfx_match_point():
    tr = Track(60, 0, 3.5)
    for i, t in enumerate([0, 0.35, 0.7]):
        tr.add("drums", timpani(33, 0.8), t, 0, 0.5 + 0.2 * i)
    tr.add("fx", riser(1.0), 0, 0, 0.3)
    tr.add("brass", brass([57, 60, 63, 66], 1.8, 0.8), 1.0, 0, 0.7)
    tr.add("drums", timpani(33, 2.0), 1.0, 0, 0.9)
    tr.add("drums", crash(2), 1.0, 0, 0.3)
    return tr.render(False)


def sfx_lead_change():
    tr = Track(60, 0, 2.5)
    tr.add("fx", riser(0.5, 400, 10000), 0, 0, 0.5)
    tr.add("brass", brass([58, 62, 65], 0.16), 0.5, -0.2, 0.7)
    tr.add("brass", brass([60, 64, 67, 72], 0.9), 0.72, 0.2, 0.8)
    tr.add("drums", kick(), 0.5, 0, 0.7)
    tr.add("drums", kick(), 0.72, 0, 0.9)
    tr.add("drums", crash(1.6), 0.72, 0, 0.45)
    return tr.render(False)


def sfx_win_fanfare():
    tr = Track(60, 0, 4)
    for t, m, d in [(0, 67, .11), (.12, 72, .11), (.24, 76, .11), (.36, 79, .5),
                    (.9, 77, .11), (1.02, 81, .11)]:
        tr.add("brass", brass([m, m - 12], d), t, 0, 0.6)
    tr.add("brass", brass([72, 76, 79, 84], 1.8), 1.14, 0, 0.8)
    for t in [0, .36, 1.14]:
        tr.add("drums", kick(), t, 0, 0.8)
    tr.roll("drums", 0.4, 0.7, 16, 0.08, 0.35)
    tr.add("drums", crash(2.2), 1.14, 0, 0.5)
    tr.add("drums", timpani(36, 2), 1.14, 0, 0.6)
    for i, m in enumerate([96, 100, 103, 108]):
        tr.add("fx", bell(m, 0.8), 1.2 + i * 0.06, 0.4, 0.15)
    return tr.render(False)


def sfx_lose():
    tr = Track(60, 0, 3.5)
    for i, m in enumerate([51, 50, 49]):
        tr.add("fx", trombone(m, 0.42), i * 0.45, 0, 0.6)
    tr.add("fx", trombone(48, 1.4, wobble=True), 1.35, 0, 0.6)
    return tr.render(False)


if __name__ == "__main__":
    print("BGM (루프)")
    save("bgm/bgm_close.wav", bgm_close())
    save("bgm/bgm_comeback.wav", bgm_comeback())
    save("bgm/bgm_seesaw.wav", bgm_seesaw())
    save("bgm/bgm_oneside.wav", bgm_oneside())
    print("결과 징글")
    save("jingle/jingle_close.wav", jingle_close())
    save("jingle/jingle_comeback.wav", jingle_comeback())
    save("jingle/jingle_seesaw.wav", jingle_seesaw())
    save("jingle/jingle_oneside.wav", jingle_oneside())
    print("효과음")
    for name, fn in [("correct", sfx_correct), ("wrong", sfx_wrong), ("tick", sfx_tick),
                     ("tock", sfx_tock), ("countdown", sfx_countdown), ("time_up", sfx_time_up),
                     ("score_up", sfx_score_up), ("round_start", sfx_round_start),
                     ("reveal", sfx_reveal), ("match_point", sfx_match_point),
                     ("lead_change", sfx_lead_change), ("win_fanfare", sfx_win_fanfare),
                     ("lose", sfx_lose)]:
        save(f"sfx/{name}.wav", fn())
    print(f"완료 → {OUT}")
