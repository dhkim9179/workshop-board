// 상태(localStorage 저장/불러오기)와 이름 헬퍼
function defaultState() {
  return {
    title: '우리 회사 워크샵',
    tab: 'dash',
    participants: [],
    teamCfg: { n: 4, m: 5 },
    teams: [],
    draw: { status: 'setup', pool: [], round: 0, leaders: [] },
    games: [],
    sound: true,
    ladderSpeed: 'normal',
  };
}
function load() {
  try {
    const s = localStorage.getItem(KEY);
    return s ? JSON.parse(s) : null;
  } catch (e) {
    return null;
  }
}
function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(S));
  } catch (e) {}
}
let S = Object.assign(defaultState(), load() || {});
S.draw = Object.assign(defaultState().draw, S.draw || {});
S.games.forEach((g) => {
  if (!g.mode) g.mode = g.bracket ? 'bracket' : 'manual';
  g.links = g.links || [];
  if (g.quiz === undefined) g.quiz = null;
  if (g.quiz && !g.quiz.winners)
    Object.assign(g.quiz, {
      idx: 0,
      revealed: false,
      hint: 0,
      finished: false,
      winners: [],
      wrongs: {},
      noWin: [],
      ch: null,
    });
});
function upgradeQuizzes() {
  S.games.forEach((g) => {
    const q = g.quiz;
    if (!q) return;
    const cu = new Set(parseCustom(q.custom).map((x) => x.a));
    if (
      q.qs.some((x) => qLen(x.a) < QUIZ_MIN || (!cu.has(x.a) && !(QUIZ_BANK[x.c] || []).includes(x.a))) &&
      !q.winners.length &&
      q.idx === 0 &&
      !q.revealed
    ) {
      let cats = q.cats.filter((c) => QUIZ_BANK[c]);
      if (!cats.length && !parseCustom(q.custom).length) cats = Object.keys(QUIZ_BANK);
      Object.assign(q, newQuiz(cats, q.custom, q.count));
    }
  });
}
const ui = {
  slot: 0,
  gameId: null,
  draft: null,
  anim: false,
  newIds: new Set(),
  ladder: null,
  quizOpen: false,
  qAnim: false,
  qStamp: null,
  qIntro: false,
};
function save() {
  persist();
  render();
}

/* ---------- 이름 헬퍼 ---------- */
const pName = (id) => S.participants.find((p) => p.id === id)?.name ?? '(삭제됨)';
const tIdx = (id) => S.teams.findIndex((t) => t.id === id);
const tName = (id) => {
  const i = tIdx(id);
  return i < 0 ? '(삭제된 조)' : S.teams[i].name || `${i + 1}조`;
};
const entName = (g, id) => (g.type === 'team' ? tName(id) : pName(id));
const initial = (n) => (n || '?').trim().slice(-2);
function teamOf(pid) {
  return S.teams.findIndex((t) => t.leaderId === pid || t.members.includes(pid));
}
const assigned = () => new Set(S.teams.flatMap((t) => [t.leaderId, ...t.members]));
