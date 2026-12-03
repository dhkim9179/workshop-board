/* ---------- 초성퀴즈 토너먼트 경기 화면 (워크샵 대전) ----------
   대진표의 경기 하나를 두 팀이 3판 2선승제로 겨뤄요. 한 판은 한 팀이 5문제를 맞히면 끝나요.
   기록은 g.quiz.matches[경기 키] = { teams: [a, b], sets: [판, …] } 이고
   판 = { cat, setNo, queue: [정답, …], codes: [정답표 위치, …], idx, revealed, hints: [힌트 본 문제 번호, …],
          winners: [{ id, qi }], phase: ready → play → done } 이에요.
   진행 중인 판을 포기하면 그 판은 sets에서 빠져 dropped로 옮겨요. 판 수와 점수에는 안 들어가고,
   카테고리와 이미 낸 문제는 "이번 게임에서 나온 것"으로 남아요.
   판마다 정답표 세트 하나를 골라 그 순서대로 내고, 모자라면 다음 세트에서 이어서 내요.
   hints에는 힌트를 볼 때마다 그 문제 번호가 하나씩 쌓여요. 한 문제에 HINT_PER_WORD번까지 볼 수 있어요.
   판 점수, 판 승자, 경기 승자는 저장하지 않고 winners에서 셈해요.
   경기에 나선 팀이 바뀌면(앞 경기 결과를 고친 경우) 예전 기록은 없는 것으로 봐요. */
const SET_POINTS = 5;
const SETS_TO_WIN = 2;
const HINT_PER_WORD = 5;
const curGame = () => S.games.find((x) => x.id === ui.gameId);
const letterCount = (a) => [...a].filter((c) => c.trim() && c !== '/').length;
function findMatch(g, key) {
  const bd = bracketData(g);
  if (!bd) return null;
  if (key === 'third') return bd.third;
  const [r, i] = key.split('-').map(Number);
  return bd.rounds[r]?.[i] || null;
}
function matchLabel(g, key) {
  if (key === 'third') return '3·4위전';
  const bd = bracketData(g),
    [r, i] = key.split('-').map(Number),
    c = bd.rounds[r].length;
  return `${roundName(c)}${c > 1 ? ` ${i + 1}경기` : ''}`;
}
function matchRecord(g, m) {
  const rec = m && g.quiz?.matches[m.key];
  return rec?.sets && rec.teams[0] === m.a && rec.teams[1] === m.b ? rec : null;
}
const setScore = (rec, set) => rec.teams.map((id) => set.winners.filter((w) => w.id === id).length);
const setWinner = (rec, set) => rec.teams.find((_, i) => setScore(rec, set)[i] >= SET_POINTS) ?? null;
const setWins = (rec) =>
  rec.teams.map((id) => rec.sets.filter((s) => s.phase === 'done' && setWinner(rec, s) === id).length);
const matchWinner = (rec) => rec.teams.find((_, i) => setWins(rec)[i] >= SETS_TO_WIN) ?? null;
const curSet = (rec) => rec?.sets.at(-1);
const asked = (set) => (set.phase === 'ready' ? [] : set.queue.slice(0, set.idx + 1));
const allSets = (g) => Object.values(g.quiz.matches).flatMap((r) => [...(r.sets || []), ...(r.dropped || [])]);
// 보통·어려움 문제가 앞쪽에 오기 쉬운 무작위 순서 (가중치 무작위 정렬)
const weightedOrder = (items) =>
  items
    .map((it) => ({ it, k: Math.random() ** (1 / QUIZ_WEIGHT[it.level - 1]) }))
    .sort((a, b) => b.k - a.k)
    .map((x) => x.it.answer);
// 이번 게임에서 안 쓴 세트를 고르고, 그 세트부터 다음 세트로 이어 붙여 문제 순서를 만들어요.
// 사회자가 카테고리를 직접 고르면(chosen) 그 카테고리로 해요.
function drawSet(g, chosen) {
  const sets = allSets(g),
    seen = new Set(sets.flatMap(asked));
  const unseen = (c) => c.items.filter((it) => !seen.has(it.answer));
  const fresh = QUIZ.filter((c) => !sets.some((s) => s.cat === c.name));
  const pool = fresh.length ? fresh : QUIZ.filter((c) => unseen(c).length >= SET_POINTS * 2);
  const cat = quizCat(chosen) || pick(pool.length ? pool : QUIZ);
  const book = QUIZ_SETS.get(cat.name),
    usedNos = new Set(sets.filter((s) => s.cat === cat.name).map((s) => s.setNo));
  const nos = book.map((_, i) => i + 1).filter((n) => !usedNos.has(n));
  const setNo = pick(nos.length ? nos : book.map((_, i) => i + 1));
  const queue = [],
    codes = [];
  for (let k = 0; k < book.length && queue.length < cat.items.length; k++) {
    const no = ((setNo - 1 + k) % book.length) + 1;
    book[no - 1].forEach((it, j) => {
      if (queue.includes(it.answer)) return;
      queue.push(it.answer);
      codes.push(`${no}세트 ${j + 1}번`);
    });
  }
  return { cat: cat.name, setNo, queue, codes, idx: 0, revealed: false, hints: [], winners: [], phase: 'ready' };
}
const quizItem = (catName, answer) => quizCat(catName)?.items.find((it) => it.answer === answer);
const hintCount = (set) => (set.hints || []).filter((q) => q === set.idx).length;
const hintList = (ref) => (ref?.hints || []).slice(0, HINT_PER_WORD);
/* 판 분위기 표. 위에 있는 것이 먼저예요. 배경(.m-이름), 배경음악(BGM), 효과음(MOOD_SFX), 바뀔 때 띄우는 문구가 함께 바뀌어요.
   event가 붙은 분위기는 방금 들어간 점수 하나로 생기는 장면이라, 다음 점수가 나올 때까지만 이어지고 생길 때마다 문구를 띄워요. */
// prevLead는 이번 점수 전에 마지막으로 앞서 있던 팀이에요(동점은 건너뛰어요). 역전은 이 팀이 아닌 쪽이 앞서게 된 순간이에요.
const lead = ([a, b]) => (a === b ? -1 : a > b ? 0 : 1);
function scoreStory(rec, set) {
  const score = setScore(rec, set),
    last = set.winners.at(-1);
  if (!last) return { score, before: score, scorer: -1, streak: 0, prevLead: -1 };
  const scorer = rec.teams.indexOf(last.id),
    before = score.map((v, i) => (i === scorer ? v - 1 : v)),
    run = [0, 0];
  let streak = 0,
    prevLead = -1;
  for (let i = set.winners.length - 1; i >= 0 && set.winners[i].id === last.id; i--) streak++;
  set.winners.slice(0, -1).forEach((w) => {
    run[rec.teams.indexOf(w.id)]++;
    if (lead(run) !== -1) prevLead = lead(run);
  });
  return { score, before, scorer, streak, prevLead };
}
const MP = SET_POINTS - 1;
const MOODS = [
  { key: 'deuce', when: ({ score: [a, b] }) => a === MP && b === MP, text: () => `${MP}:${MP} 동점! 이번 문제로 끝나요`, say: ['다음 문제를 맞히는 팀이 이겨요!', '손에 땀을 쥐는 마지막 한 문제!', '여기까지 온 두 팀 모두 박수!'] },
  { key: 'matchpoint', when: ({ score: [a, b] }) => a === MP || b === MP, text: (st, n) => `🔥 ${n[lead(st.score)]} 매치 포인트!`, say: ['{lead}, 한 문제만 더 맞히면 이 판을 가져가요!', '{trail}, 여기서 막아야 해요!', '운명의 한 문제가 다가와요'] },
  { key: 'comeback', event: true, when: (st) => st.prevLead === 1 - st.scorer && lead(st.score) === st.scorer, text: (st, n) => `🔄 ${n[st.scorer]} 역전!`, say: ['{scorer}, 경기를 뒤집었어요!', '드라마 같은 역전극!', '{trail}, 이대로 무너지나요?'] },
  { key: 'equalize', event: true, when: (st) => lead(st.before) === 1 - st.scorer && lead(st.score) === -1, text: (st, n) => `🤝 ${n[st.scorer]} 따라붙었어요!`, say: ['다시 원점! {a} 대 {b}', '{scorer}, 끝내 따라잡았어요!', '승부는 지금부터예요!'] },
  { key: 'rally', event: true, when: (st) => lead(st.before) === 1 - st.scorer && st.streak >= 2, text: (st, n) => `📈 ${n[st.scorer]} 무섭게 치고 올라와요!`, say: ['{scorer}의 반격이 시작됐어요!', '슬금슬금 따라오는 {scorer}!', '{lead}, 뒤를 조심하세요!'] },
  { key: 'streak', event: true, when: (st) => st.streak >= 3 && lead(st.score) === st.scorer, text: (st, n) => `🔥 ${n[st.scorer]} ${st.streak}연속 정답!`, say: ['{scorer} {n}연속 정답! 손이 아주 뜨거워요', '누가 {scorer} 좀 말려 주세요~', '{scorer}의 질주가 멈추지 않아요'] },
  { key: 'blowout', when: ({ score: [a, b] }) => Math.abs(a - b) >= 3, text: (st, n) => `🚀 ${n[lead(st.score)]} 독주 중!`, say: ['{lead}, 이대로 굳히기 들어가나요?', '{trail}, 아직 포기하긴 일러요!', '{gap}점 차! {trail}에게 기적이 필요해요'] },
  { key: 'close', when: ({ score: [a, b] }) => a + b >= 2 && Math.abs(a - b) <= 1, text: () => '⚡ 막상막하!', say: ['⚡ 한 치 앞을 알 수 없는 접전이에요', '두 팀 다 만만치 않아요! 먼저 치고 나갈 팀은?', '{a} 대 {b}, 숨 막히는 승부!'] },
  { key: 'normal', when: () => true, text: () => '', say: ['정답을 아는 팀은 손을 들어주세요!', '자, 기선 제압할 팀은 어디일까요?', '아직은 탐색전! 침착하게 가 볼게요', '한 문제 한 문제가 소중해요'] },
];
const moodOf = (story) => MOODS.find((m) => m.when(story));
// 분위기가 바뀔 때 울리는 효과음 파일. 여기 없는 분위기는 합성음(MOOD_SFX)이에요.
const MOOD_FILE_SFX = { matchpoint: 'match_point', deuce: 'match_point', comeback: 'lead_change' };
/* 끝난 판의 결과 분위기. 득점 순서로 정해요(sound/quiz_mood.py의 classify와 같은 규칙). 결과 징글과 문구가 이걸 따라요.
   일방적: 진 팀 0~1점, 또는 2점인데 이긴 팀이 2점 차 이상 뒤진 적 없고 리드가 한 번 이하로만 바뀜
   역전승: 이긴 팀이 2점 이상 뒤졌던 적이 있거나, 상대 매치 포인트에서 뒤지다 리드 교체 한 번으로 뒤집음
   엎치락뒤치락: 리드가 2번 이상 바뀜 / 막상막하: 그 밖의 접전 */
const SET_MOODS = { oneside: '일방적', comeback: '역전승', seesaw: '엎치락뒤치락', close: '막상막하' };
function setMood(rec, set) {
  const w = rec.teams.indexOf(setWinner(rec, set)),
    h = [0, 0],
    diffs = [];
  let facedMp = false;
  set.winners.forEach((x) => {
    h[rec.teams.indexOf(x.id)]++;
    const d = h[w] - h[1 - w];
    diffs.push(d);
    if (h[1 - w] === MP && d < 0) facedMp = true;
  });
  const loser = h[1 - w],
    minD = Math.min(...diffs),
    leaders = diffs.filter((d) => d).map(Math.sign),
    changes = leaders.filter((x, i) => i && x !== leaders[i - 1]).length;
  if (loser <= 1 || (loser === 2 && minD >= -1 && changes <= 1)) return 'oneside';
  if (minD <= -2 || (facedMp && changes <= 1)) return 'comeback';
  if (changes >= 2) return 'seesaw';
  return 'close';
}
// 사회자 멘트. 같은 문제·같은 점수에서는 늘 같은 줄이 나와요.
function casterLine(mood, st, names, set) {
  const [a, b] = st.score,
    l = lead(st.score),
    pick = mood.say[(set.idx + a + b) % mood.say.length];
  const v = { a, b, gap: Math.abs(a - b), n: st.streak, scorer: names[st.scorer], lead: names[l], trail: names[1 - l] };
  return pick.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');
}
function syncBgm(rec, set) {
  if (!ui.quizOpen) return; // 닫혀 있을 때는 화면 음악(syncSceneBgm)이 맡아요
  const on = playing(set) && S.sound && S.music;
  bgm(on ? moodOf(scoreStory(rec, set)).key : null);
}
/* 넘어가기 멘트. 연속으로 넘어간 문제 수(min 이상)에 맞는 줄을 골라요. 같은 문제에서는 늘 같은 멘트가 나와요. */
const PASS_LINES = [
  { min: 7, lines: ['🫠 {n}문제 연속 넘어가기! 오늘 출제자 누구예요?!', '🧊 {n}연속 침묵… 여기 얼음 땡 하는 곳 아니에요'] },
  { min: 5, lines: ['🥶 {n}연속 아무도 못 맞혔어요… 사회자도 당황했어요', '📢 {n}문제째 정적! 힌트를 아끼지 마세요'] },
  { min: 3, lines: ['😱 벌써 {n}문제 연속 패스! 정신 차려요!', '🙀 {n}연속 패스! 다음 문제는 꼭 맞혀봐요'] },
  { min: 1, lines: ['😭 아무도 못 맞혔어요', '🙈 이건 너무 어려웠나요?', '😅 정답은 바로 이거였어요!', '🤔 아깝다! 다음 문제 가요', '💨 바람처럼 지나갑니다~'] },
];
function passStreak(set) {
  const won = new Set(set.winners.map((w) => w.qi));
  let n = 0;
  for (let q = set.idx; q >= 0 && !won.has(q); q--) n++;
  return n;
}
function passLine(set) {
  const n = passStreak(set),
    row = PASS_LINES.find((r) => n >= r.min);
  return row.lines[(set.idx * 7 + set.cat.length) % row.lines.length].replace('{n}', n);
}
const sfxDingdong = () => {
  tone(784, 0.4, 'triangle', 0.2);
  tone(988, 0.4, 'triangle', 0.2, 0.22);
  tone(1175, 0.7, 'triangle', 0.2, 0.44);
};
const sfxWah = () => {
  [392, 370, 349, 330].forEach((f, i) =>
    tone(f, i === 3 ? 0.8 : 0.28, 'sawtooth', 0.07, i * 0.3, i === 3 ? 240 : undefined)
  );
};
const sfxDudung = () => {
  tone(110, 0.25, 'sine', 0.32);
  tone(82, 0.5, 'sine', 0.32, 0.22);
};
const sfxIntro = () =>
  [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => tone(f, 0.17, 'square', 0.06, i * 0.1));
const sfxSparkle = () => [1568, 2093, 2637].forEach((f, i) => tone(f, 0.14, 'sine', 0.08, i * 0.06));
function qCtx() {
  const g = curGame(),
    m = g && findMatch(g, ui.qKey),
    rec = matchRecord(g, m);
  return { g, m, rec, set: curSet(rec) };
}
function qOpen(key) {
  const g = curGame(),
    m = g && findMatch(g, key);
  if (!m || typeof m.a !== 'string' || typeof m.b !== 'string') return toast('두 팀이 정해진 경기만 할 수 있어요');
  ui.qKey = key;
  ui.quizOpen = true;
  ui.qAnim = true;
  document.body.classList.add('noscroll');
  if (!matchRecord(g, m)) sfxIntro();
  renderQuiz();
}
function qClose() {
  ui.quizOpen = false;
  ui.qSpin = false;
  bgm(null);
  $('#quiz').innerHTML = '';
  document.body.classList.remove('noscroll');
  persist();
  render();
}
const canDraw = (rec, set) => !set || (set.phase === 'done' && !matchWinner(rec));
// 진행 중인 판을 포기하고 카테고리 고르기 화면으로 돌아가요. 이미 점수가 났거나 문제를 냈으면 한 번 물어봐요.
function qDrop() {
  const { rec, set } = qCtx();
  if (!set || set.phase === 'done' || ui.qSpin) return;
  const drop = () => {
    rec.dropped = [...(rec.dropped || []), rec.sets.pop()];
    persist();
    sfxWah();
    renderQuiz();
  };
  if (set.phase === 'ready') return drop();
  const sc = setScore(rec, set);
  confirmBox(
    `${set.cat} 판을 포기할까요?`,
    `이번 판 점수(${sc[0]} : ${sc[1]})는 없던 일이 되고, 카테고리를 다시 골라 같은 판을 새로 시작해요.`,
    '포기하고 다시 고르기',
    drop
  );
}
function qDraw(chosen) {
  const { g, m, rec, set } = qCtx();
  if (!canDraw(rec, set) || ui.qSpin) return;
  const next = drawSet(g, chosen);
  if (rec) rec.sets.push(next);
  else g.quiz.matches[m.key] = { teams: [m.a, m.b], sets: [next] };
  persist();
  ui.qSpin = true;
  renderQuiz();
  const el = () => $('#qzSpin');
  let n = 0;
  const step = () => {
    if (!ui.qSpin || !el()) return;
    if (n++ < 16) {
      el().textContent = QUIZ[n % QUIZ.length].name;
      snd(n % 2 ? 'tock' : 'tick', () => tone(600 + (n % 4) * 120, 0.05, 'square', 0.05));
      setTimeout(step, 50 + n * 12);
    } else {
      ui.qSpin = false;
      snd('reveal', sfxFanfare);
      renderQuiz();
    }
  };
  step();
}
function qBegin() {
  const { set } = qCtx();
  if (set?.phase !== 'ready' || ui.qSpin) return;
  set.phase = 'play';
  ui.qAnim = true;
  persist();
  snd('round_start', sfxDudung);
  renderQuiz();
}
const playing = (set) => set?.phase === 'play';
function qCredit(slot) {
  const { rec, set } = qCtx();
  if (!playing(set) || set.revealed) return;
  const before = moodOf(scoreStory(rec, set)).key;
  set.winners.push({ id: rec.teams[slot], qi: set.idx });
  set.revealed = true;
  ui.qAnim = true;
  ui.qStamp = true;
  const after = moodOf(scoreStory(rec, set));
  ui.qMoodFlash = (after.event || after.key !== before) && after.key !== 'normal' && !setWinner(rec, set) ? after.key : null;
  persist();
  snd('correct', sfxDingdong);
  if (ui.qMoodFlash) setTimeout(() => snd(MOOD_FILE_SFX[after.key], () => sfxMood(after.key)), 1200);
  setTimeout(() => {
    snd('score_up', sfxFanfare);
    confetti();
  }, 650);
  renderQuiz();
}
function qPass() {
  const { set } = qCtx();
  if (!playing(set) || set.revealed) return;
  set.revealed = true;
  ui.qAnim = true;
  persist();
  const n = passStreak(set);
  if (n >= 3) {
    ui.qMoodFlash = 'pass';
    snd('time_up', () => sfxPassStreak(n));
  } else snd('wrong', sfxWah);
  renderQuiz();
}
function qHint() {
  const { set } = qCtx();
  if (!playing(set) || set.revealed) return;
  const item = set.queue[set.idx];
  if (hintCount(set) >= hintList(quizItem(set.cat, item)).length) return;
  set.hints = [...(set.hints || []), set.idx];
  persist();
  sfxSparkle();
  renderQuiz();
}
function qNext() {
  const { g, m, rec, set } = qCtx();
  if (!playing(set) || !set.revealed) return;
  if (setWinner(rec, set)) {
    set.phase = 'done';
    const w = matchWinner(rec);
    if (w) g.bracket.winners[m.key] = w;
    persist();
    snd(w ? 'win_fanfare' : `jingle:${setMood(rec, set)}`, sfxFanfare);
    confetti();
    renderQuiz();
    return;
  }
  if (set.idx + 1 >= set.queue.length) set.queue.push(...shuffle(set.queue.slice(0, 30)));
  set.idx++;
  set.revealed = false;
  ui.qAnim = true;
  persist();
  sfxDudung();
  renderQuiz();
}
function quizTop(g, m, rec, set, names) {
  const wins = rec ? setWins(rec) : [0, 0],
    score = set ? setScore(rec, set) : [0, 0];
  const chips = playing(set)
    ? `<span class="qz-chip">${rec.sets.length}판 · Q${set.idx + 1}</span><span class="qz-chip">${names[0]} ${score[0]} : ${score[1]} ${names[1]}</span>`
    : '';
  const drop = set && set.phase !== 'done' && !ui.qSpin ? '<button class="pbtn sm" data-a="qDrop">🔄 주제 바꾸기</button>' : '';
  return `<div class="qz-top"><span class="qz-logo">워크샵<br>대전</span><b class="qz-title">${esc(matchLabel(g, m.key))}</b>${chips}<span class="qz-chip">판 ${wins[0]} : ${wins[1]}</span><span style="flex:1"></span>${drop}<button class="qz-icon" data-a="sound" title="사운드">${S.sound ? '🔊' : '🔇'}</button><button class="pbtn sm" data-a="qClose">닫기 ✕</button></div>`;
}
function setRows(rec, names) {
  return rec.sets
    .filter((s) => s.phase === 'done')
    .map((s, i) => {
      const sc = setScore(rec, s),
        w = rec.teams.indexOf(setWinner(rec, s));
      return `<div class="qz-rrow"><span class="m">${i + 1}판</span><span class="nm">${esc(s.cat)} · 🏆 ${names[w]}</span><span class="sc">${sc[0]} : ${sc[1]}</span></div>`;
    })
    .join('');
}
function renderQuiz() {
  const box = $('#quiz');
  const { g, m, rec, set } = ui.quizOpen ? qCtx() : {};
  syncBgm(rec, set);
  if (!m) {
    box.innerHTML = '';
    return;
  }
  const names = [m.a, m.b].map((id) => esc(entName(g, id)));
  const top = quizTop(g, m, rec, set, names);
  const vs = `<div class="qz-vs"><span>${names[0]}</span><b>VS</b><span>${names[1]}</span></div>`;
  const mw = rec && matchWinner(rec);
  if (mw) {
    const wins = setWins(rec);
    box.innerHTML = `<div class="qz">${top}<div class="qz-main"><div class="qz-cat">판 ${wins[0]} : ${wins[1]}</div><div class="qz-big">🏆 ${names[rec.teams.indexOf(mw)]} 승리!</div>
  <div class="qz-rank">${setRows(rec, names)}</div>
  <div class="qz-ctrl"><button class="pbtn go" data-a="qClose">대진표로</button></div></div></div>`;
    return;
  }
  if (canDraw(rec, set)) {
    const used = new Set(allSets(g).map((s) => s.cat)),
      no = (rec?.sets.length || 0) + 1,
      last = rec && set;
    const head = last
      ? `<div class="qz-big">🏆 ${names[rec.teams.indexOf(setWinner(rec, set))]} ${no - 1}판 승리!</div><div class="qz-note">🎬 이번 판은 ${SET_MOODS[setMood(rec, set)]}!</div><div class="qz-rank">${setRows(rec, names)}</div>`
      : `${vs}<div class="qz-rule"><p>🎯 한 판은 <b>5문제</b>를 먼저 맞힌 팀이 이겨요</p><p>🏆 <b>3판 2선승제</b>로 이긴 팀이 다음 라운드로</p><p>🎲 판마다 카테고리를 <b>무작위</b>로 뽑아요. 이번 게임에서 나온 카테고리는 다시 안 나와요</p></div>`;
    box.innerHTML = `<div class="qz">${top}<div class="qz-main"><div class="qz-cat">워크샵 대전 · ${no}판</div>${head}
  <div class="qz-cats">${QUIZ.map((c, i) => `${i === Math.ceil(QUIZ.length / 2) ? '<span class="qz-br"></span>' : ''}<button class="pl ${used.has(c.name) ? 'used' : ''}" data-a="qPick" data-v="${esc(c.name)}" title="이 카테고리로 시작"><span class="key">${c.no}</span>${esc(c.name)}</button>`).join('')}</div>
  <div class="qz-note">카테고리를 누르면 그 주제로 바로 시작해요</div>
  ${last ? '' : '<div class="qz-note">👀 관전 포인트: 오답으로 터지는 드립과 티키타카, 단종된 제품과 긴 상품명의 반전!</div>'}
  <button class="pbtn lg go" data-a="qDraw">🎲 ${no}판 카테고리 뽑기<kbd>Enter</kbd></button></div></div>`;
    return;
  }
  if (set.phase === 'ready') {
    box.innerHTML = `<div class="qz">${top}<div class="qz-main"><div class="qz-cat">${rec.sets.length}판 카테고리</div>${vs}
  <div class="qz-big qz-roulette ${ui.qSpin ? 'spin' : ''}" id="qzSpin">${esc(set.cat)}</div>
  <div class="qz-note">${ui.qSpin ? '두구두구두구…' : `${quizCat(set.cat)?.no}번 카테고리 · 5문제 먼저 맞히면 승리`}</div>
  ${ui.qSpin ? '' : '<button class="pbtn lg go" data-a="qBegin">시작하기 ▶<kbd>Enter</kbd></button>'}</div></div>`;
    return;
  }
  const item = set.queue[set.idx],
    ref = quizItem(set.cat, item),
    score = setScore(rec, set),
    story = scoreStory(rec, set),
    mood = moodOf(story),
    hints = hintList(ref),
    used = hintCount(set),
    lines = item.split('/'),
    total = letterCount(item);
  const perRow = Math.max(
    ...lines.map((l) => Math.min([...l].length, Math.max(12, ...l.split(' ').map((w) => [...w].length))))
  );
  const size = Math.round(
    Math.max(44, Math.min(150, (Math.min(innerWidth, 1400) * 0.84) / (perRow * 1.2), (innerHeight * 0.16) / Math.max(1, lines.length * 0.75)))
  );
  const labels = lines.length > 1 ? set.cat.split('-') : [];
  let li = 0;
  const tiles = lines
    .map(
      (l, n) =>
        `<div class="qz-line">${labels[n] ? `<span class="qz-ll">${esc(labels[n])}</span>` : ''}${l
          .split(' ')
          .map(
            (w) =>
              `<span class="qz-word">${[...w]
                .map((ch) => {
                  const k = li++;
                  return `<span class="qz-tile ${set.revealed ? 'rev' : ''}" style="--d:${k * 45}ms">${esc(set.revealed ? ch : cho(ch))}</span>`;
                })
                .join('')}</span>`
          )
          .join('')}</div>`
    )
    .join('');
  const thisWin = set.revealed ? set.winners.find((w) => w.qi === set.idx) : null;
  const line = thisWin
    ? `🎉 <b>${esc(entName(g, thisWin.id))}</b> 정답!`
    : set.revealed
      ? esc(passLine(set))
      : casterLine(mood, story, names, set);
  const ends = !!setWinner(rec, set),
    max = hints.length;
  const ctrl = set.revealed
    ? `<button class="pbtn lg go" data-a="qNext">${ends ? '🏆 판 결과 보기' : '다음 문제 →'}<kbd>Enter</kbd></button>`
    : `<button class="pbtn" data-a="qHint" ${used >= max ? 'disabled' : ''}>💡 힌트 공개 ${used}/${max}<kbd>H</kbd></button><button class="pbtn" data-a="qPass">⏭ 넘어가기<kbd>P</kbd></button>`;
  const players = rec.teams
    .map(
      (id, i) =>
        `<button class="pl ${thisWin?.id === id ? 'ch' : ''}" data-a="qCh" data-i="${i}" ${set.revealed ? 'disabled' : ''}><span class="key">${i + 1}</span><span class="pn">${names[i]}</span><span class="sc">${score[i]}</span></button>`
    )
    .join('');
  const code = set.codes?.[set.queue.indexOf(item)];
  // 왼쪽은 사회자 멘트, 오른쪽은 지금 분위기 리액션이에요. 리액션은 분위기가 바뀌거나 사건(역전 등)이 날 때 튀어나와요.
  const pass = ui.qMoodFlash === 'pass',
    react = pass ? `😱 ${passStreak(set)}연속 패스!` : mood.text(story, names);
  const reaction = react ? `<div class="qz-react ${ui.qMoodFlash ? (pass ? 'pop now' : 'pop') : ''}">${react}</div>` : '';
  box.innerHTML = `<div class="qz m-${mood.key}">${top}${ui.qStamp ? `<div class="stamp o">딩동댕!</div>` : ''}<div class="qz-stage">
  <aside class="qz-side l"><div class="qz-prize"><span class="qz-mc">🎤 사회자</span>${line}</div></aside><div class="qz-main">
  <div class="qz-cat">${esc(set.cat)} 편 · ${total}글자</div>${code ? `<div class="qz-code">정답표 ${quizCat(set.cat)?.no}번 ${esc(set.cat)} · ${code}</div>` : ''}
  ${used ? `<ol class="qz-hints">${hints
    .slice(0, used)
    .map((h, i) => `<li class="${i === used - 1 ? 'new' : ''}"><b>${i + 1}</b>${esc(h)}</li>`)
    .join('')}</ol>` : ''}
  <div class="qz-board"><div class="qz-tiles ${ui.qAnim ? 'anim' : ''}" style="--s:${size}px">${tiles}</div></div>
  <div class="qz-ctrl">${ctrl}</div></div>
  <aside class="qz-side r">${reaction}</aside></div>
  <div class="qz-foot"><div class="qz-foot-t">맞힌 팀을 누르거나 숫자 키 1, 2를 누르면 정답 처리하고 1점을 줘요</div><div class="qz-players">${players}</div></div></div>`;
  ui.qAnim = false;
  ui.qStamp = null;
  ui.qMoodFlash = null;
}
