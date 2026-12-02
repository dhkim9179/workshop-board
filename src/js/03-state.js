// 상태(localStorage 저장/불러오기)와 이름 헬퍼
function defaultState() {
  return {
    title: '우리 회사 워크샵',
    tab: 'dash',
    participants: [],
    teamCfg: { n: 4, m: 5 },
    teams: [],
    draw: { status: 'setup', pool: [], leaders: [] },
    games: [],
    lucky: { nums: {}, order: [], spins: [] },
    sound: true,
    drawSpeed: 'normal',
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
// 예전 저장본을 지금 모양으로 맞춰요. 예전 초성퀴즈(모두가 같이 푸는 방식)는 토너먼트로 새로 시작하고,
// 럭키드로우 번호가 없던 조원에게는 번호를 붙여요.
function upgradeState() {
  delete S.persons;
  S.lucky = Object.assign(defaultState().lucky, S.lucky);
  assignLuckyNums([...assigned()]);
  S.games.forEach((g) => {
    if (!g.mode) g.mode = g.bracket ? 'bracket' : 'manual';
    g.links = g.links || [];
    if (g.mode === 'person') Object.assign(g, { mode: 'quiz', quiz: null }); // 없어진 인물퀴즈는 초성퀴즈로 새로 시작해요
    if (g.mode !== 'quiz') return void (g.quiz = null);
    if (g.quiz?.matches && g.bracket) return;
    g.bracket = g.entrants.length >= 2 ? genBracket(g.entrants) : null;
    g.quiz = newQuiz();
    g.overrides = {};
  });
}
const ui = {
  slot: 0,
  gameId: null,
  draft: null,
  anim: false,
  newIds: new Set(),
  lotto: null,
  quizOpen: false,
  qAnim: false,
  qStamp: null,
  qKey: null,
  qSpin: false,
  qLevel: null,
  lucky: null,
  luckyAngle: 0,
  luckyResult: null,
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
