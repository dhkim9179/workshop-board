/* ---------- 정답표 세트 ----------
   카테고리마다 10문제짜리 세트 50개를 정해진 순서로 만들어요. 같은 문제 은행이면 언제 빌드해도 같은 세트가 나와서
   사회자 정답표(dist/사회자-정답표.html)와 퀴즈 화면의 "12세트 4번"이 늘 맞아요.
   문제 수가 500개보다 적으면 문제가 여러 세트에 다시 나오고, 보통·어려움 문제가 쉬움보다 자주 나와요(QUIZ_WEIGHT).
   한 세트 안에서는 같은 문제가 두 번 나오지 않아요. */
const SET_COUNT = 50;
const SET_SIZE = 10;
function seededRandom(key) {
  let h = 2166136261;
  for (const ch of key) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// 덜 나온 문제부터 고르되, 가중치가 큰 문제는 그만큼 자주 다시 골라요.
function makeSets(items, key, weight = () => 1) {
  const rnd = seededRandom(key),
    used = new Map(items.map((it) => [it, 0]));
  return Array.from({ length: SET_COUNT }, () => {
    const set = items
      .map((it) => ({ it, k: (used.get(it) + rnd()) / weight(it) }))
      .sort((a, b) => a.k - b.k)
      .slice(0, SET_SIZE)
      .map((x) => x.it);
    set.forEach((it) => used.set(it, used.get(it) + 1));
    return set;
  });
}
const QUIZ_SETS = new Map(
  QUIZ.map((c) => [c.name, makeSets(c.items, c.name, (it) => QUIZ_WEIGHT[it.level - 1])])
);
