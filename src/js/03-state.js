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
    lucky: { nums: {}, order: [], spins: [] },
    sound: true,
    music: true,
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
// 럭키드로우 번호가 없던 조원에게는 번호를 붙여요. 상품 탭이 있던 버전의 저장본(S.prizes, 등수마다 상품 id)은
// 등수마다 상품명·링크를 적는 모양으로 되돌려요.
function upgradeState() {
  S.lucky = Object.assign(defaultState().lucky, S.lucky);
  assignLuckyNums([...assigned()]);
  const reg = S.prizes || [];
  delete S.prizes;
  delete S.lucky.prize;
  S.lucky.spins.forEach((s) => delete s.prize);
  S.games.forEach((g) => {
    if (!g.mode) g.mode = g.bracket ? 'bracket' : 'manual';
    if (!g.links) {
      const ps = g.prizes.map((x) => reg.find((p) => p.id === x));
      g.links = ps.map((p) => p?.link || '');
      g.prizes = g.prizes.map((x, i) => (ps[i] ? ps[i].name : x));
    }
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
  qMoodFlash: null,
  qKey: null,
  qSpin: false,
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
