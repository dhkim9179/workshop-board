/* ---------- 초성퀴즈 진행 화면 (간식 게임 방식) ---------- */
const curGame = () => S.games.find((x) => x.id === ui.gameId);
const quizTarget = (g) => Math.min(g.entrants.length, g.prizes.length || g.entrants.length);
const wonSet = (g) => new Set(g.quiz.winners.map((w) => w.id));
const activeIds = (g) => {
  const w = wonSet(g);
  return g.entrants.filter((id) => !w.has(id));
};
const medal = (k) => (k <= 3 ? ['🥇', '🥈', '🥉'][k - 1] : `${k}등`);
const sfxSelect = () => {
  tone(880, 0.1, 'square', 0.08);
  tone(1320, 0.16, 'square', 0.08, 0.09);
};
const sfxDingdong = () => {
  tone(784, 0.4, 'triangle', 0.2);
  tone(988, 0.4, 'triangle', 0.2, 0.22);
  tone(1175, 0.7, 'triangle', 0.2, 0.44);
};
const sfxDdaeng = () => {
  tone(150, 0.65, 'square', 0.13);
  tone(156, 0.65, 'sawtooth', 0.08);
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
function qOpen() {
  const g = curGame();
  if (!g || !g.quiz) return;
  const q = g.quiz;
  ui.quizOpen = true;
  ui.qAnim = true;
  ui.qIntro = !q.finished && q.idx === 0 && !q.winners.length && !q.revealed;
  document.body.classList.add('noscroll');
  if (ui.qIntro) sfxIntro();
  renderQuiz();
}
function qClose() {
  const q = curGame()?.quiz;
  if (q) q.ch = null;
  ui.quizOpen = false;
  $('#quiz').innerHTML = '';
  document.body.classList.remove('noscroll');
  persist();
  render();
}
function qBegin() {
  ui.qIntro = false;
  ui.qAnim = true;
  sfxDudung();
  renderQuiz();
}
function qChallenge(id) {
  const g = curGame(),
    q = g.quiz;
  if (ui.qIntro || q.revealed || q.finished || wonSet(g).has(id)) return;
  q.ch = q.ch === id ? null : id;
  if (q.ch) sfxSelect();
  renderQuiz();
}
function qCorrect() {
  const g = curGame(),
    q = g.quiz;
  if (!q.ch) return;
  q.winners.push({ id: q.ch, qi: q.idx });
  q.ch = null;
  q.revealed = true;
  ui.qAnim = true;
  ui.qStamp = 'o';
  persist();
  sfxDingdong();
  setTimeout(() => {
    sfxFanfare();
    confetti();
  }, 650);
  renderQuiz();
}
function qWrong() {
  const q = curGame().quiz;
  if (!q.ch) return;
  q.wrongs[q.ch] = (q.wrongs[q.ch] || 0) + 1;
  q.ch = null;
  ui.qStamp = 'x';
  persist();
  sfxDdaeng();
  renderQuiz();
}
function qPass() {
  const q = curGame().quiz;
  if (q.revealed || q.finished) return;
  q.ch = null;
  q.revealed = true;
  q.noWin.push(q.idx);
  ui.qAnim = true;
  persist();
  sfxWah();
  renderQuiz();
}
function qHint() {
  const q = curGame().quiz;
  if (q.revealed || q.finished) return;
  const L = [...q.qs[q.idx].a].filter((c) => c.trim()).length;
  if (q.hint >= L - 1) return toast('더 줄 수 있는 힌트가 없어요');
  q.hint++;
  persist();
  sfxSparkle();
  renderQuiz();
}
function qNext() {
  const g = curGame(),
    q = g.quiz;
  if (!q.revealed || q.finished) return;
  if (q.winners.length >= quizTarget(g) || !activeIds(g).length || q.idx + 1 >= q.qs.length) {
    q.finished = true;
    persist();
    sfxFanfare();
    confetti();
    renderQuiz();
    return;
  }
  q.idx++;
  q.revealed = false;
  q.hint = 0;
  q.ch = null;
  ui.qAnim = true;
  persist();
  sfxDudung();
  renderQuiz();
}
function qUndo() {
  const g = curGame(),
    q = g.quiz;
  const last = q.winners[q.winners.length - 1];
  if (!last) return;
  q.winners.pop();
  q.finished = false;
  q.idx = last.qi;
  q.revealed = false;
  q.ch = null;
  q.noWin = q.noWin.filter((i) => i !== last.qi);
  ui.qAnim = true;
  persist();
  toast(`${entName(g, last.id)}의 정답을 취소했어요`);
  renderQuiz();
}
function qMore() {
  const g = curGame(),
    q = g.quiz;
  const used = new Set(q.qs.map((x) => x.a));
  const extra = genQuestions(q.cats, q.custom, 9999)
    .filter((x) => !used.has(x.a))
    .slice(0, 10);
  if (!extra.length) return toast('더 낼 문제가 없어요. 게임 수정에서 분야를 추가해주세요');
  q.qs.push(...extra);
  q.count = q.qs.length;
  q.finished = false;
  q.idx++;
  q.revealed = false;
  q.hint = 0;
  ui.qAnim = true;
  persist();
  sfxDudung();
  toast(`문제 ${extra.length}개를 더 뽑았어요`);
  renderQuiz();
}
function renderQuiz() {
  const g = curGame(),
    box = $('#quiz');
  if (!ui.quizOpen || !g || !g.quiz) {
    box.innerHTML = '';
    return;
  }
  const q = g.quiz,
    target = quizTarget(g),
    won = q.winners.length,
    unit = g.type === 'team' ? '팀' : '사람';
  const top = `<div class="qz-top"><span class="qz-logo">간식<br>게임</span><b class="qz-title">${esc(g.name)}</b>${!ui.qIntro && !q.finished ? `<span class="qz-chip">Q${q.idx + 1}</span><span class="qz-chip">남은 상품 ${target - won}개</span>` : ''}<span style="flex:1"></span><button class="qz-icon" data-a="sound" title="사운드">${S.sound ? '🔊' : '🔇'}</button><button class="pbtn sm" data-a="qClose">닫기 ✕</button></div>`;
  if (ui.qIntro) {
    box.innerHTML = `<div class="qz">${top}<div class="qz-main"><div class="qz-cat">오늘의 간식 게임</div><div class="qz-big">초성퀴즈</div>
  <div class="qz-rule"><p>🙋 초성을 보고 정답을 아는 ${unit}은 <b>손 들고 외치기!</b></p><p>⭕ 맞히면 <b>${target > 1 ? `1등부터 ${target}등까지` : '1등'}</b> 순서대로 상품 획득</p><p>🍭 상품을 받은 ${unit}은 다음 문제부터 <b>빠져요</b></p><p>❌ 틀려도 다시 도전할 수 있어요</p></div>
  <button class="pbtn lg go" data-a="qBegin">시작하기 ▶<kbd>Enter</kbd></button></div></div>`;
    return;
  }
  if (q.finished) {
    const rows = q.winners
      .map(
        (w, i) =>
          `<div class="qz-rrow"><span class="m">${medal(i + 1)}</span><span class="nm">${esc(entName(g, w.id))}</span><span class="pz">${g.prizes[i] !== undefined ? prizeHTML(g, i) : ''}</span></div>`
      )
      .join('');
    const out = quizTarget(g) > won && activeIds(g).length;
    box.innerHTML = `<div class="qz">${top}<div class="qz-main"><div class="qz-cat">간식 획득 명단</div><div class="qz-big">${won ? `🏆 ${esc(entName(g, q.winners[0].id))}` : '아무도 못 맞혔어요'}</div>
  <div class="qz-rank">${rows || ''}</div>${out ? `<div class="qz-note">문제가 다 떨어져서 상품 ${target - won}개가 남았어요</div>` : ''}
  <div class="qz-ctrl">${won ? '<button class="pbtn" data-a="qUndo">↩ 마지막 정답 취소</button>' : ''}${out ? '<button class="pbtn blue" data-a="qMore">＋ 문제 10개 더</button>' : ''}<button class="pbtn go" data-a="qClose">완료</button></div></div></div>`;
    return;
  }
  const item = q.qs[q.idx],
    words = item.a.split(' '),
    total = [...item.a].filter((c) => c.trim()).length,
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
            const show = q.revealed || k < q.hint;
            return `<span class="qz-tile ${q.revealed ? 'rev' : show ? 'hint' : ''}" style="--d:${k * 45}ms">${esc(show ? ch : cho(ch))}</span>`;
          })
          .join('')}</span>`
    )
    .join('');
  const thisWin = q.revealed ? q.winners.find((w) => w.qi === q.idx) : null,
    rankNow = won + (thisWin ? 0 : 1);
  const prizeLine = thisWin
    ? `🎉 <b>${esc(entName(g, thisWin.id))}</b> ${medal(won)} 획득!${g.prizes[won - 1] ? ` · ${prizeHTML(g, won - 1)}` : ''}`
    : q.revealed
      ? '😭 아무도 못 맞혔어요'
      : `이번 상품 ${medal(rankNow)}${g.prizes[rankNow - 1] ? ` · ${prizeHTML(g, rankNow - 1)}` : ''}`;
  const status = q.ch
    ? `<span class="qz-ch">🙋 ${esc(entName(g, q.ch))} 도전!</span>`
    : q.revealed
      ? ''
      : `<span class="qz-wait">정답을 아는 ${unit}은 손을 들어주세요!</span>`;
  let ctrl;
  if (q.ch)
    ctrl = `<button class="pbtn lg o" data-a="qCorrect">⭕ 정답<kbd>O</kbd></button><button class="pbtn lg x" data-a="qWrong">❌ 땡<kbd>X</kbd></button><button class="pbtn" data-a="qCancel">취소</button>`;
  else if (!q.revealed)
    ctrl = `<button class="pbtn" data-a="qHint">💡 한 글자 공개<kbd>H</kbd></button><button class="pbtn" data-a="qPass">🙅 아무도 몰라요<kbd>P</kbd></button>`;
  else {
    const last = won >= target || !activeIds(g).length || q.idx + 1 >= q.qs.length;
    ctrl = `${thisWin ? '<button class="pbtn" data-a="qUndo">↩ 정답 취소</button>' : ''}<button class="pbtn lg go" data-a="qNext">${last ? '🏆 결과 보기' : '다음 문제 →'}<kbd>Enter</kbd></button>`;
  }
  const ws = wonSet(g);
  const players = g.entrants
    .map((id, i) => {
      const wi = q.winners.findIndex((w) => w.id === id),
        wr = q.wrongs[id] || 0;
      return wi >= 0
        ? `<div class="pl won"><span class="pm">${medal(wi + 1)}</span><span class="pn">${esc(entName(g, id))}</span></div>`
        : `<button class="pl ${q.ch === id ? 'ch' : ''}" data-a="qCh" data-id="${id}" ${q.revealed ? 'disabled' : ''}>${i < 10 ? `<span class="key">${(i + 1) % 10}</span>` : ''}<span class="pn">${esc(entName(g, id))}</span>${wr ? `<span class="pw">땡×${wr}</span>` : ''}</button>`;
    })
    .join('');
  box.innerHTML = `<div class="qz">${top}<div class="qz-main">
  <div class="qz-cat">${esc(item.c)} 편 · ${total}글자</div>
  <div class="qz-prize">${prizeLine}</div>
  <div class="qz-board"><div class="qz-tiles ${ui.qAnim ? 'anim' : ''}" style="--s:${size}px">${tiles}</div>${ui.qStamp ? `<div class="stamp ${ui.qStamp}">${ui.qStamp === 'o' ? '딩동댕!' : '땡!'}</div>` : ''}</div>
  <div class="qz-status">${status}</div>
  <div class="qz-ctrl">${ctrl}</div></div>
  <div class="qz-foot"><div class="qz-foot-t">손 든 ${unit}을 누르거나 숫자 키 1~0을 누르면 도전! · 남은 도전자 ${g.entrants.length - ws.size}${g.type === 'team' ? '팀' : '명'}</div><div class="qz-players">${players}</div></div></div>`;
  ui.qAnim = false;
  ui.qStamp = null;
}
