/* ---------- 초성퀴즈 토너먼트 경기 화면 (워크샵 대전) ----------
   대진표의 경기 하나를 두 팀이 3판 2선승제로 겨뤄요. 한 판은 한 팀이 5문제를 맞히면 끝나요.
   기록은 g.quiz.matches[경기 키] = { teams: [a, b], sets: [판, …] } 이고
   판 = { cat, queue: [정답, …], idx, revealed, hint, winners: [{ id, qi }], phase: ready → play → done } 이에요.
   판 점수, 판 승자, 경기 승자는 저장하지 않고 winners에서 셈해요.
   경기에 나선 팀이 바뀌면(앞 경기 결과를 고친 경우) 예전 기록은 없는 것으로 봐요. */
const SET_POINTS = 5;
const SETS_TO_WIN = 2;
const curGame = () => S.games.find((x) => x.id === ui.gameId);
const letterCount = (a) => [...a].filter((c) => c.trim()).length;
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
const allSets = (g) => Object.values(g.quiz.matches).flatMap((r) => r.sets || []);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
// 보통·어려움 문제가 앞쪽에 오기 쉬운 무작위 순서 (가중치 무작위 정렬)
const weightedOrder = (items) =>
  items
    .map((it) => ({ it, k: Math.random() ** (1 / QUIZ_WEIGHT[it.level - 1]) }))
    .sort((a, b) => b.k - a.k)
    .map((x) => x.it.answer);
function drawSet(g) {
  const sets = allSets(g),
    seen = new Set(sets.flatMap(asked));
  const unseen = (c) => c.items.filter((it) => !seen.has(it.answer));
  const fresh = QUIZ.filter((c) => !sets.some((s) => s.cat === c.name));
  const pool = fresh.length ? fresh : QUIZ.filter((c) => unseen(c).length >= SET_POINTS * 2);
  const cat = pick(pool.length ? pool : QUIZ);
  const queue = [...weightedOrder(unseen(cat)), ...shuffle(cat.items.filter((it) => seen.has(it.answer))).map((it) => it.answer)];
  return { cat: cat.name, queue, idx: 0, revealed: false, hint: false, winners: [], phase: 'ready' };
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
  $('#quiz').innerHTML = '';
  document.body.classList.remove('noscroll');
  persist();
  render();
}
const canDraw = (rec, set) => !rec || (set.phase === 'done' && !matchWinner(rec));
function qDraw() {
  const { g, m, rec, set } = qCtx();
  if (!canDraw(rec, set) || ui.qSpin) return;
  const next = drawSet(g);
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
      tone(600 + (n % 4) * 120, 0.05, 'square', 0.05);
      setTimeout(step, 50 + n * 12);
    } else {
      ui.qSpin = false;
      sfxFanfare();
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
  sfxDudung();
  renderQuiz();
}
const playing = (set) => set?.phase === 'play';
function qCredit(slot) {
  const { rec, set } = qCtx();
  if (!playing(set) || set.revealed) return;
  set.winners.push({ id: rec.teams[slot], qi: set.idx });
  set.revealed = true;
  ui.qAnim = true;
  ui.qStamp = true;
  persist();
  sfxDingdong();
  setTimeout(() => {
    sfxFanfare();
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
  sfxWah();
  renderQuiz();
}
function qHint() {
  const { set } = qCtx();
  if (!playing(set) || set.revealed || set.hint) return;
  set.hint = true;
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
    sfxFanfare();
    confetti();
    renderQuiz();
    return;
  }
  if (set.idx + 1 >= set.queue.length) set.queue.push(...shuffle(set.queue.slice(0, 30)));
  set.idx++;
  set.revealed = false;
  set.hint = false;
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
  return `<div class="qz-top"><span class="qz-logo">워크샵<br>대전</span><b class="qz-title">${esc(matchLabel(g, m.key))}</b>${chips}<span class="qz-chip">판 ${wins[0]} : ${wins[1]}</span><span style="flex:1"></span><button class="qz-icon" data-a="sound" title="사운드">${S.sound ? '🔊' : '🔇'}</button><button class="pbtn sm" data-a="qClose">닫기 ✕</button></div>`;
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
      ? `<div class="qz-big">🏆 ${names[rec.teams.indexOf(setWinner(rec, set))]} ${no - 1}판 승리!</div><div class="qz-rank">${setRows(rec, names)}</div>`
      : `${vs}<div class="qz-rule"><p>🎯 한 판은 <b>5문제</b>를 먼저 맞힌 팀이 이겨요</p><p>🏆 <b>3판 2선승제</b>로 이긴 팀이 다음 라운드로</p><p>🎲 판마다 카테고리를 <b>무작위</b>로 뽑아요. 이번 게임에서 나온 카테고리는 다시 안 나와요</p></div>`;
    box.innerHTML = `<div class="qz">${top}<div class="qz-main"><div class="qz-cat">워크샵 대전 · ${no}판</div>${head}
  <div class="qz-cats">${QUIZ.map((c) => `<span class="pl ${used.has(c.name) ? 'used' : ''}"><span class="key">${c.no}</span>${esc(c.name)}</span>`).join('')}</div>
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
    ref = QUIZ_REF.get(item),
    score = setScore(rec, set),
    words = item.split(' '),
    total = letterCount(item),
    longest = Math.max(...words.map((w) => [...w].length));
  const perRow = Math.min(total + words.length - 1, Math.max(longest, 12));
  const size = Math.round(
    Math.max(44, Math.min(150, (Math.min(innerWidth, 1400) * 0.84) / (perRow * 1.2), innerHeight * 0.16))
  );
  let li = 0;
  const tiles = words
    .map(
      (w) =>
        `<span class="qz-word">${[...w]
          .map((ch) => {
            const k = li++;
            return `<span class="qz-tile ${set.revealed ? 'rev' : ''}" style="--d:${k * 45}ms">${esc(set.revealed ? ch : cho(ch))}</span>`;
          })
          .join('')}</span>`
    )
    .join('');
  const thisWin = set.revealed ? set.winners.find((w) => w.qi === set.idx) : null;
  const line = thisWin
    ? `🎉 <b>${esc(entName(g, thisWin.id))}</b> 정답!`
    : set.revealed
      ? '😭 아무도 못 맞혔어요'
      : '정답을 아는 팀은 손을 들어주세요!';
  const ends = !!setWinner(rec, set);
  const ctrl = set.revealed
    ? `<button class="pbtn lg go" data-a="qNext">${ends ? '🏆 판 결과 보기' : '다음 문제 →'}<kbd>Enter</kbd></button>`
    : `<button class="pbtn" data-a="qHint" ${set.hint || !ref?.hint ? 'disabled' : ''}>💡 힌트 공개<kbd>H</kbd></button><button class="pbtn" data-a="qPass">⏭ 넘어가기<kbd>P</kbd></button>`;
  const players = rec.teams
    .map(
      (id, i) =>
        `<button class="pl ${thisWin?.id === id ? 'ch' : ''}" data-a="qCh" data-i="${i}" ${set.revealed ? 'disabled' : ''}><span class="key">${i + 1}</span><span class="pn">${names[i]}</span><span class="sc">${score[i]}</span></button>`
    )
    .join('');
  box.innerHTML = `<div class="qz">${top}${ui.qStamp ? `<div class="stamp o">딩동댕!</div>` : ''}<div class="qz-main">
  <div class="qz-cat">${esc(set.cat)} 편 · ${total}글자</div>${ref ? `<div class="qz-code">정답표 ${ref.cat.no}-${ref.no}</div>` : ''}
  <div class="qz-prize">${line}</div>
  ${set.hint && ref?.hint ? `<div class="qz-hint">💡 ${esc(ref.hint)}</div>` : ''}
  <div class="qz-board"><div class="qz-tiles ${ui.qAnim ? 'anim' : ''}" style="--s:${size}px">${tiles}</div></div>
  <div class="qz-ctrl">${ctrl}</div></div>
  <div class="qz-foot"><div class="qz-foot-t">맞힌 팀을 누르거나 숫자 키 1, 2를 누르면 정답 처리하고 1점을 줘요</div><div class="qz-players">${players}</div></div></div>`;
  ui.qAnim = false;
  ui.qStamp = null;
}
