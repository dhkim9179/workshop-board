/* ---------- 초성퀴즈 토너먼트 경기 화면 (워크샵 대전) ----------
   대진표의 경기 하나를 두 팀이 초성퀴즈로 겨뤄요. 기록은 g.quiz.matches[경기 키]에 있고
   phase가 ready(카테고리 뽑음) → play → done 으로 넘어가요. 기록이 없으면 카테고리 뽑기 화면이에요.
   경기에 나선 팀이 바뀌면(앞 경기 결과를 고친 경우) 예전 기록은 없는 것으로 봐요. */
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
  return rec && rec.teams[0] === m.a && rec.teams[1] === m.b ? rec : null;
}
const matchScore = (rec) => rec.teams.map((id) => rec.winners.filter((w) => w.id === id).length);
function usedSets(g, exceptKey) {
  return Object.entries(g.quiz.matches)
    .filter(([k]) => k !== exceptKey)
    .map(([, r]) => r);
}
function drawCategory(g, key) {
  const used = usedSets(g, key),
    cats = Object.keys(QUIZ_BANK);
  const setsLeft = (c) =>
    QUIZ_BANK[c].map((_, i) => i).filter((i) => !used.some((r) => r.cat === c && r.set === i));
  const fresh = cats.filter((c) => !used.some((r) => r.cat === c));
  const pool = fresh.length ? fresh : cats.filter((c) => setsLeft(c).length);
  const cat = pick(pool.length ? pool : cats),
    left = setsLeft(cat);
  return { cat, set: left.length ? pick(left) : Math.floor(Math.random() * QUIZ_BANK[cat].length) };
}
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const sfxSelect = () => {
  tone(880, 0.1, 'square', 0.08);
  tone(1320, 0.16, 'square', 0.08, 0.09);
};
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
    m = g && findMatch(g, ui.qKey);
  return { g, m, rec: matchRecord(g, m) };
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
function qDraw() {
  const { g, m, rec } = qCtx();
  if (rec || ui.qSpin) return;
  const { cat, set } = drawCategory(g, m.key);
  g.quiz.matches[m.key] = {
    teams: [m.a, m.b],
    cat,
    set,
    qs: shuffle(QUIZ_BANK[cat][set]),
    phase: 'ready',
    idx: 0,
    revealed: false,
    shown: [],
    winners: [],
  };
  persist();
  ui.qSpin = true;
  renderQuiz();
  const cats = Object.keys(QUIZ_BANK),
    el = () => $('#qzSpin');
  let n = 0;
  const step = () => {
    if (!ui.qSpin || !el()) return;
    if (n++ < 16) {
      el().textContent = cats[n % cats.length];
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
  const { rec } = qCtx();
  if (!rec || rec.phase !== 'ready' || ui.qSpin) return;
  rec.phase = 'play';
  ui.qAnim = true;
  persist();
  sfxDudung();
  renderQuiz();
}
const playing = (rec) => rec && rec.phase === 'play';
function qCredit(slot) {
  const { rec } = qCtx();
  if (!playing(rec) || rec.revealed) return;
  rec.winners.push({ id: rec.teams[slot], qi: rec.idx });
  rec.revealed = true;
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
  const { rec } = qCtx();
  if (!playing(rec) || rec.revealed) return;
  rec.revealed = true;
  ui.qAnim = true;
  persist();
  sfxWah();
  renderQuiz();
}
function qHint() {
  const { rec } = qCtx();
  if (!playing(rec) || rec.revealed) return;
  const L = letterCount(rec.qs[rec.idx]);
  const hidden = [...Array(L).keys()].filter((k) => !rec.shown.includes(k));
  if (rec.shown.length >= Math.floor(L / 2) || !hidden.length)
    return toast('글자 수의 절반까지만 공개할 수 있어요');
  rec.shown.push(pick(hidden));
  persist();
  sfxSparkle();
  renderQuiz();
}
function overtimeQuestion(g, rec) {
  const seen = new Set(Object.values(g.quiz.matches).flatMap((r) => r.qs));
  const sameCat = QUIZ_BANK[rec.cat].flat().filter((a) => !seen.has(a));
  const any = Object.values(QUIZ_BANK)
    .flat(2)
    .filter((a) => !seen.has(a));
  return pick(sameCat.length ? sameCat : any.length ? any : QUIZ_BANK[rec.cat].flat());
}
function qNext() {
  const { g, m, rec } = qCtx();
  if (!playing(rec) || !rec.revealed) return;
  if (rec.idx + 1 >= rec.qs.length) {
    const [s0, s1] = matchScore(rec);
    if (s0 === s1) {
      rec.qs.push(overtimeQuestion(g, rec));
      toast('동점! 연장전 한 문제 더');
    } else {
      rec.phase = 'done';
      g.bracket.winners[m.key] = rec.teams[s0 > s1 ? 0 : 1];
      persist();
      sfxFanfare();
      confetti();
      renderQuiz();
      return;
    }
  }
  rec.idx++;
  rec.revealed = false;
  rec.shown = [];
  ui.qAnim = true;
  persist();
  sfxDudung();
  renderQuiz();
}
function qUndo() {
  const { g, rec } = qCtx();
  if (!playing(rec) || !rec.revealed) return;
  const w = rec.winners.find((x) => x.qi === rec.idx);
  rec.winners = rec.winners.filter((x) => x.qi !== rec.idx);
  rec.revealed = false;
  ui.qAnim = true;
  persist();
  toast(w ? `${entName(g, w.id)}의 정답을 취소했어요` : '다시 문제로 돌아왔어요');
  renderQuiz();
}
function qBackToLast() {
  const { g, m, rec } = qCtx();
  if (!rec || rec.phase !== 'done') return;
  rec.phase = 'play';
  delete g.bracket.winners[m.key];
  persist();
  renderQuiz();
}
function renderQuiz() {
  const box = $('#quiz');
  const { g, m, rec } = ui.quizOpen ? qCtx() : {};
  if (!m) {
    box.innerHTML = '';
    return;
  }
  const names = [m.a, m.b].map((id) => esc(entName(g, id))),
    score = rec ? matchScore(rec) : [0, 0];
  const top = `<div class="qz-top"><span class="qz-logo">워크샵<br>대전</span><b class="qz-title">${esc(matchLabel(g, m.key))}</b>${playing(rec) ? `<span class="qz-chip">Q${rec.idx + 1}${rec.idx < 10 ? ' / 10' : ' 연장'}</span><span class="qz-chip">${names[0]} ${score[0]} : ${score[1]} ${names[1]}</span>` : ''}<span style="flex:1"></span><button class="qz-icon" data-a="sound" title="사운드">${S.sound ? '🔊' : '🔇'}</button><button class="pbtn sm" data-a="qClose">닫기 ✕</button></div>`;
  const vs = `<div class="qz-vs"><span>${names[0]}</span><b>VS</b><span>${names[1]}</span></div>`;
  if (!rec) {
    const used = new Set(usedSets(g, m.key).map((r) => r.cat));
    box.innerHTML = `<div class="qz">${top}<div class="qz-main"><div class="qz-cat">워크샵 대전 · 초성퀴즈 토너먼트</div>${vs}
  <div class="qz-rule"><p>🎲 카테고리는 <b>무작위</b>로 떠요. 이번 게임에서 나온 카테고리는 다시 안 나와요</p><p>📚 <b>10문제</b>를 풀고 더 많이 맞힌 팀이 다음 라운드로</p><p>⚔️ 동점이면 <b>연장전</b> 한 문제씩</p></div>
  <div class="qz-cats">${Object.keys(QUIZ_BANK)
    .map((c) => `<span class="pl ${used.has(c) ? 'used' : ''}">${esc(c)}</span>`)
    .join('')}</div>
  <div class="qz-note">👀 관전 포인트: 오답으로 터지는 드립과 티키타카, 단종된 제품과 긴 상품명의 반전!</div>
  <button class="pbtn lg go" data-a="qDraw">🎲 카테고리 뽑기<kbd>Enter</kbd></button></div></div>`;
    return;
  }
  if (rec.phase === 'ready') {
    box.innerHTML = `<div class="qz">${top}<div class="qz-main"><div class="qz-cat">이번 경기 카테고리</div>${vs}
  <div class="qz-big qz-roulette ${ui.qSpin ? 'spin' : ''}" id="qzSpin">${esc(rec.cat)}</div>
  <div class="qz-note">${ui.qSpin ? '두구두구두구…' : `${rec.set + 1}세트 · 10문제`}</div>
  ${ui.qSpin ? '' : '<button class="pbtn lg go" data-a="qBegin">시작하기 ▶<kbd>Enter</kbd></button>'}</div></div>`;
    return;
  }
  if (rec.phase === 'done') {
    const w = score[0] > score[1] ? 0 : 1;
    box.innerHTML = `<div class="qz">${top}<div class="qz-main"><div class="qz-cat">${esc(rec.cat)} · ${rec.qs.length}문제${rec.qs.length > 10 ? ' (연장 포함)' : ''}</div><div class="qz-big">🏆 ${names[w]} 승리!</div>
  <div class="qz-rank"><div class="qz-rrow"><span class="nm">${names[0]}</span><span class="sc">${score[0]}</span></div><div class="qz-rrow"><span class="nm">${names[1]}</span><span class="sc">${score[1]}</span></div></div>
  <div class="qz-ctrl"><button class="pbtn" data-a="qBackToLast">↩ 마지막 문제로</button><button class="pbtn go" data-a="qClose">대진표로</button></div></div></div>`;
    return;
  }
  const item = rec.qs[rec.idx],
    words = item.split(' '),
    total = letterCount(item),
    maxHint = Math.floor(total / 2),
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
            const show = rec.revealed || rec.shown.includes(k);
            return `<span class="qz-tile ${rec.revealed ? 'rev' : show ? 'hint' : ''}" style="--d:${k * 45}ms">${esc(show ? ch : cho(ch))}</span>`;
          })
          .join('')}</span>`
    )
    .join('');
  const thisWin = rec.revealed ? rec.winners.find((w) => w.qi === rec.idx) : null;
  const line = thisWin
    ? `🎉 <b>${esc(entName(g, thisWin.id))}</b> 정답!`
    : rec.revealed
      ? '😭 아무도 못 맞혔어요'
      : '정답을 아는 팀은 손을 들어주세요!';
  const last = rec.idx + 1 >= rec.qs.length,
    tied = score[0] === score[1];
  const ctrl = rec.revealed
    ? `<button class="pbtn" data-a="qUndo">↩ 되돌리기</button><button class="pbtn lg go" data-a="qNext">${!last ? '다음 문제 →' : tied ? '⚔️ 동점! 연장전' : '🏆 결과 보기'}<kbd>Enter</kbd></button>`
    : `<button class="pbtn" data-a="qHint" ${rec.shown.length >= maxHint ? 'disabled' : ''}>💡 한 글자 공개 ${rec.shown.length}/${maxHint}<kbd>H</kbd></button><button class="pbtn" data-a="qPass">🙅 아무도 몰라요<kbd>P</kbd></button>`;
  const players = rec.teams
    .map(
      (id, i) =>
        `<button class="pl ${thisWin?.id === id ? 'ch' : ''}" data-a="qCh" data-i="${i}" ${rec.revealed ? 'disabled' : ''}><span class="key">${i + 1}</span><span class="pn">${names[i]}</span><span class="sc">${score[i]}</span></button>`
    )
    .join('');
  box.innerHTML = `<div class="qz">${top}<div class="qz-main">
  <div class="qz-cat">${esc(rec.cat)} 편 · ${total}글자</div>
  <div class="qz-prize">${line}</div>
  <div class="qz-board"><div class="qz-tiles ${ui.qAnim ? 'anim' : ''}" style="--s:${size}px">${tiles}</div>${ui.qStamp ? `<div class="stamp o">딩동댕!</div>` : ''}</div>
  <div class="qz-ctrl">${ctrl}</div></div>
  <div class="qz-foot"><div class="qz-foot-t">맞힌 팀을 누르거나 숫자 키 1, 2를 누르면 정답 처리하고 1점을 줘요</div><div class="qz-players">${players}</div></div></div>`;
  ui.qAnim = false;
  ui.qStamp = null;
}
