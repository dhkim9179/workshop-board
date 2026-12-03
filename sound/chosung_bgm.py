"""
초성퀴즈용 15초 루프 BGM 생성기
- 120 BPM, C장조, 밝고 경쾌한 게임쇼 분위기
- 필요 라이브러리: numpy  (pip install numpy)
- 출력: chosung_bgm.wav (44.1kHz, 16bit, 스테레오)

루프 처리 방식:
  15초 본편 뒤에 2초짜리 '꼬리' 버퍼를 두고 모든 소리를 렌더링한 뒤,
  꼬리에 남은 잔향(킥/심벌 감쇠, 딜레이 등)을 파일 맨 앞에 겹쳐 더합니다.
  → 파일 끝에서 처음으로 넘어갈 때 소리가 끊기거나 '틱' 하는 잡음 없이 이어집니다.
  또 마지막 반 마디는 V 화음 + 드럼 필인이라 다음 루프의 첫 박(I 화음)으로 자연스럽게 해결됩니다.
"""
import wave
import numpy as np

SR = 44100
BPM = 120
BEAT = 60.0 / BPM          # 0.5초
DUR = 15.0                 # 30박 = 7.5마디
N = int(SR * DUR)
TAIL = int(SR * 2.0)
rng = np.random.default_rng(7)


def mtof(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def t_axis(sec):
    return np.arange(int(sec * SR)) / SR


def exp_env(sec, decay, attack=0.003):
    t = t_axis(sec)
    env = np.exp(-t / decay)
    a = max(1, int(attack * SR))
    env[:a] *= np.linspace(0, 1, a)
    return env


class Bus:
    def __init__(self):
        self.L = np.zeros(N + TAIL)
        self.R = np.zeros(N + TAIL)

    def add(self, sig, beat, pan=0.0, gain=1.0):
        start = int(round(beat * BEAT * SR))
        end = min(start + len(sig), N + TAIL)
        if start >= end:
            return
        s = sig[: end - start] * gain
        ang = (pan + 1) * np.pi / 4          # equal-power pan
        self.L[start:end] += s * np.cos(ang)
        self.R[start:end] += s * np.sin(ang)


# ───────────── 악기 ─────────────
def kick():
    t = t_axis(0.35)
    f = 50 + 110 * np.exp(-t / 0.035)
    phase = 2 * np.pi * np.cumsum(f) / SR
    body = np.sin(phase) * np.exp(-t / 0.12)
    click = rng.standard_normal(len(t)) * np.exp(-t / 0.002) * 0.3
    return body + click


def hp_noise(sec, decay, order=2):
    n = rng.standard_normal(int(sec * SR))
    for _ in range(order):
        n = np.diff(n, prepend=0)
    return n / (np.max(np.abs(n)) + 1e-9) * exp_env(sec, decay, 0.0005)


def clap():
    out = np.zeros(int(0.25 * SR))
    for i, off in enumerate([0, 0.010, 0.021]):
        b = hp_noise(0.25 - off, 0.05 if i == 2 else 0.008, 1)
        s = int(off * SR)
        b = b[: len(out) - s]
        out[s:s + len(b)] += b
    tone = np.sin(2 * np.pi * 200 * t_axis(0.25)) * exp_env(0.25, 0.03) * 0.3
    return out + tone


def snare():
    t = t_axis(0.15)
    return hp_noise(0.15, 0.04, 1) * 0.8 + np.sin(2 * np.pi * 190 * t) * exp_env(0.15, 0.04) * 0.5


def hat(open_=False):
    return hp_noise(0.3 if open_ else 0.06, 0.09 if open_ else 0.015, 2)


def crash():
    return hp_noise(1.8, 0.6, 2)


def woodblock(freq):
    t = t_axis(0.08)
    return (np.sin(2 * np.pi * freq * t) + 0.4 * np.sin(2 * np.pi * freq * 2.7 * t)) * exp_env(0.08, 0.015, 0.0005)


def saw(freq, sec, harmonics=16):
    t = t_axis(sec)
    out = np.zeros_like(t)
    for k in range(1, harmonics + 1):
        if freq * k > SR / 2.2:
            break
        out += np.sin(2 * np.pi * freq * k * t) / k
    return out


def square(freq, sec, harmonics=9):
    t = t_axis(sec)
    out = np.zeros_like(t)
    for k in range(1, harmonics + 1, 2):
        if freq * k > SR / 2.2:
            break
        out += np.sin(2 * np.pi * freq * k * t) / k
    return out


def bass_note(m, sec):
    f = mtof(m)
    return (saw(f, sec, 8) * 0.6 + np.sin(2 * np.pi * f * t_axis(sec)) * 0.6) * exp_env(sec, 0.18, 0.004)


def stab(notes, sec=0.18):
    s = sum(square(mtof(m), sec, 7) for m in notes) / len(notes)
    return s * exp_env(sec, 0.07, 0.003)


def lead_note(m, sec):
    f = mtof(m)
    t = t_axis(sec)
    vib = 1 + 0.004 * np.sin(2 * np.pi * 5.5 * t) * np.clip(t / 0.15, 0, 1)
    phase = 2 * np.pi * np.cumsum(f * vib) / SR
    # 펄스파 느낌(홀수+짝수 배음 조합) - 칩튠 게임쇼 톤
    tone = np.sin(phase) + 0.45 * np.sin(2 * phase) + 0.3 * np.sin(3 * phase) + 0.12 * np.sin(5 * phase)
    env = exp_env(sec, 0.35, 0.005)
    rel = min(len(t), int(0.02 * SR))
    env[-rel:] *= np.linspace(1, 0, rel)
    return tone * env


def bell(m, sec=1.2):
    f = mtof(m)
    t = t_axis(sec)
    return (np.sin(2 * np.pi * f * t) + 0.5 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t / 0.15)) * exp_env(sec, 0.4, 0.001)


# ───────────── 곡 구성 ─────────────
# (시작 박, 길이(박), 화음 근음 MIDI, 화음 구성음)
C, G, A, F = 48, 43, 45, 41
CH = {
    "I": (C, [60, 64, 67]),
    "V": (G, [59, 62, 67]),
    "vi": (A, [57, 60, 64]),
    "IV": (F, [57, 60, 65]),
}
progression = [("I", 4), ("V", 4), ("vi", 4), ("IV", 4),
               ("I", 4), ("V", 4), ("IV", 4), ("V", 2)]   # 합계 30박

melody = [
    # 1마디 I
    (0, .5, 79), (.5, .5, 76), (1, .5, 79), (1.5, .5, 84), (2, .5, 81), (2.5, .5, 79), (3, 1, 76),
    # 2마디 V
    (4, .5, 79), (4.5, .5, 74), (5, .5, 79), (5.5, .5, 83), (6, 1, 86), (7, 1, 83),
    # 3마디 vi
    (8, .5, 81), (8.5, .5, 76), (9, .5, 81), (9.5, .5, 84), (10, .5, 83), (10.5, .5, 81), (11, 1, 76),
    # 4마디 IV
    (12, .5, 77), (12.5, .5, 81), (13, .5, 84), (13.5, .5, 81), (14, 1, 79), (15, .5, 76), (15.5, .5, 74),
]
melody += [(b + 16, d, m) for b, d, m in melody[:13]]          # 5~6마디 = 1~2마디 반복
melody += [  # 7마디 IV - 클라이맥스
    (24, .5, 77), (24.5, .5, 81), (25, .5, 84), (25.5, .5, 89), (26, 1, 88), (27, 1, 84),
]
melody += [(28 + i * .25, .25, m) for i, m in enumerate([79, 81, 83, 84, 86, 84, 83, 81])]  # 반마디 상승 런 → 루프 첫음 G5로 해결

drums, bass, chords, lead, fx = Bus(), Bus(), Bus(), Bus(), Bus()
K, CL, SN, HC, HO, CR = kick(), clap(), snare(), hat(), hat(True), crash()
TOTAL_BEATS = 30

for b in range(TOTAL_BEATS):
    fill = b >= 28
    # 킥: 4-on-the-floor (필인 구간은 첫 박만)
    if not fill or b == 28:
        drums.add(K, b, 0, 0.95)
    # 클랩: 2, 4박
    if b % 2 == 1 and not fill:
        drums.add(CL, b, 0.05, 0.55)
    # 하이햇: 8분 닫힘 + 엇박 열림 살짝
    for s in range(4):
        pos = b + s * 0.25
        if s == 2:
            drums.add(HO if b % 4 == 3 else HC, pos, 0.35, 0.22 if b % 4 == 3 else 0.3)
        elif not fill:
            drums.add(HC, pos, 0.35, 0.18 if s == 0 else 0.1)
    # 퀴즈 타이머 느낌의 틱-톡 우드블록
    fx.add(woodblock(1200 if b % 2 == 0 else 900), b, -0.45, 0.16)

# 마지막 2박 스네어 필인 (16분음표 크레센도)
for i in range(8):
    drums.add(SN, 28 + i * 0.25, -0.1 + 0.03 * i, 0.25 + 0.06 * i)

# 크래시: 루프 시작(=필인 직후)과 5마디 시작
drums.add(CR, 0, -0.2, 0.28)
drums.add(CR, 16, 0.2, 0.2)

pos = 0
for name, length in progression:
    root, voicing = CH[name]
    for e in range(int(length * 2)):           # 8분음표 옥타브 바운스 베이스
        bt = pos + e * 0.5
        bass.add(bass_note(root + (12 if e % 2 else 0), 0.45 * BEAT), bt, 0, 0.55)
    for e in range(length):                     # 엇박 코드 스탭
        chords.add(stab([n + 12 for n in voicing]), pos + e + 0.5, -0.3 if e % 2 else 0.3, 0.32)
    pos += length

for b, d, m in melody:
    lead.add(lead_note(m, d * BEAT * 0.95), b, 0.0, 0.33)

# 반짝이는 벨: 프레이즈 시작마다
for b, m in [(0, 96), (8, 93), (16, 96), (24, 89)]:
    fx.add(bell(m), b, 0.5, 0.18)


def pingpong(bus, delay_beats=0.75, fb=0.38, taps=6, mix=0.35):
    d = int(delay_beats * BEAT * SR)
    srcL, srcR = bus.L.copy(), bus.R.copy()
    mono = (srcL + srcR) * 0.5
    for k in range(1, taps + 1):
        g = mix * fb ** (k - 1)
        shifted = np.zeros_like(mono)
        shifted[k * d:] = mono[:-k * d]
        if k % 2:
            bus.L += shifted * g
        else:
            bus.R += shifted * g


pingpong(lead)

L = drums.L + bass.L + chords.L + lead.L + fx.L
R = drums.R + bass.R + chords.R + lead.R + fx.R

# ── 루프 접기: 꼬리 잔향을 앞부분에 겹쳐 더함 ──
L[:TAIL] += L[N:N + TAIL]
R[:TAIL] += R[N:N + TAIL]
L, R = L[:N], R[:N]

# DC 제거 + 소프트 클리핑 + 노멀라이즈(-1 dBFS)
L -= L.mean()
R -= R.mean()
peak = max(np.abs(L).max(), np.abs(R).max())
L, R = np.tanh(L / peak * 1.2), np.tanh(R / peak * 1.2)
peak = max(np.abs(L).max(), np.abs(R).max())
gain = 10 ** (-1 / 20) / peak
stereo = np.stack([L * gain, R * gain], axis=1)

pcm = (stereo * 32767).astype(np.int16)
with wave.open("chosung_bgm.wav", "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes(pcm.tobytes())

print(f"chosung_bgm.wav 생성 완료: {N / SR:.2f}초, {SR}Hz, 스테레오 16bit")
