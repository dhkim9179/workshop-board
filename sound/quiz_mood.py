"""
초성퀴즈 경기 흐름 → 분위기(BGM/징글) 자동 판정
5점 선승제(5:0 ~ 5:4). 최종 점수만으로는 '역전승'과 '막상막하'를 구분할 수 없으므로
득점 순서(예: "AABBBABAA")를 보고 판정합니다.

사용 예)
    python quiz_mood.py                 # 가능한 모든 경기 흐름(252가지)의 분위기 분포 표
    python quiz_mood.py BBBAAAAA        # 특정 경기 판정 → 역전승
    python quiz_mood.py 5:0             # 최종 점수만 있을 때의 기본 분위기

판정 규칙 (위에서부터 먼저 맞는 것 적용)
  1. 일방적       : 진 팀 점수 0~1점, 또는 5:2인데 승자가 2점 차 이상 뒤진 적 없고 리드가 한 번 이하로만 바뀜
  2. 역전승       : 승자가 2점 이상 뒤졌던 적이 있거나,
                    상대의 매치포인트(4점)에서 뒤지고 있다가 리드 교체 1번으로 뒤집어 이김
  3. 엎치락뒤치락 : 리드가 2번 이상 바뀜
  4. 막상막하     : 그 밖의 접전
"""
import sys
from collections import Counter
from itertools import combinations

FILES = {
    "막상막하": ("bgm/bgm_close.wav", "jingle/jingle_close.wav"),
    "역전승": ("bgm/bgm_comeback.wav", "jingle/jingle_comeback.wav"),
    "엎치락뒤치락": ("bgm/bgm_seesaw.wav", "jingle/jingle_seesaw.wav"),
    "일방적": ("bgm/bgm_oneside.wav", "jingle/jingle_oneside.wav"),
}
ORDER = ["일방적", "역전승", "엎치락뒤치락", "막상막하"]

# 최종 점수만 알 때 쓰는 기본값
BY_FINAL_SCORE = {0: "일방적", 1: "일방적", 2: "일방적", 3: "막상막하", 4: "막상막하"}


def classify(seq):
    """seq: 득점한 팀을 순서대로 적은 문자열 (예: 'ABABBAA'). 반환: (승자, '5:k', 분위기)"""
    seq = seq.upper()
    a = b = 0
    hist = []
    for ch in seq:
        if ch == "A":
            a += 1
        elif ch == "B":
            b += 1
        else:
            raise ValueError(f"A/B만 쓸 수 있습니다: {ch!r}")
        hist.append((a, b))
    if max(a, b) != 5 or a == b:
        raise ValueError("한 팀이 5점에 도달한 경기여야 합니다.")
    w = 0 if a > b else 1
    loser = min(a, b)

    diffs = [h[w] - h[1 - w] for h in hist]           # 승자 기준 점수 차
    min_d = min(diffs)
    leaders = [1 if d > 0 else -1 for d in diffs if d != 0]
    changes = sum(1 for x, y in zip(leaders, leaders[1:]) if x != y)
    faced_mp = any(h[1 - w] == 4 and d < 0 for h, d in zip(hist, diffs))

    if loser <= 1 or (loser == 2 and min_d >= -1 and changes <= 1):
        mood = "일방적"
    elif min_d <= -2 or (faced_mp and changes <= 1):
        mood = "역전승"
    elif changes >= 2:
        mood = "엎치락뒤치락"
    else:
        mood = "막상막하"
    return "AB"[w], f"5:{loser}", mood


def all_games():
    """A가 이기는 모든 득점 순서 (B 승리는 대칭이라 동일 분포)."""
    for k in range(5):
        n = 4 + k                                     # 마지막 득점은 항상 A
        for pos in combinations(range(n), k):
            s = ["A"] * n
            for p in pos:
                s[p] = "B"
            yield "".join(s) + "A"


def table():
    cnt = Counter()
    for g in all_games():
        _, score, mood = classify(g)
        cnt[(score, mood)] += 1
    print(f"{'점수':6s}" + "".join(f"{m:>10s}" for m in ORDER) + f"{'합계':>8s}")
    for k in range(5):
        sc = f"5:{k}"
        row = [cnt[(sc, m)] for m in ORDER]
        print(f"{sc:6s}" + "".join(f"{v:>12d}" for v in row) + f"{sum(row):>9d}")
    tot = [sum(cnt[(f'5:{k}', m)] for k in range(5)) for m in ORDER]
    print(f"{'합계':5s}" + "".join(f"{v:>12d}" for v in tot) + f"{sum(tot):>9d}")
    print("(A 승리 기준 126가지, B 승리까지 합치면 252가지)")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        table()
    elif ":" in sys.argv[1]:
        k = int(sys.argv[1].split(":")[1])
        mood = BY_FINAL_SCORE[k]
        print(f"{sys.argv[1]} → {mood}  (BGM: {FILES[mood][0]}, 징글: {FILES[mood][1]})")
    else:
        w, score, mood = classify(sys.argv[1])
        print(f"{w}팀 {score} 승 → {mood}  (BGM: {FILES[mood][0]}, 징글: {FILES[mood][1]})")
