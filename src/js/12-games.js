/* ---------- 게임 ---------- */
const MODES = { bracket: '토너먼트', quiz: '초성퀴즈', manual: '직접 순위' };
const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const cho = (s) =>
  [...s]
    .map((ch) => {
      const c = ch.charCodeAt(0) - 0xac00;
      return c >= 0 && c < 11172 ? CHO[Math.floor(c / 588)] : ch;
    })
    .join('');
const typeBadge = (g) =>
  (g.type === 'team' ? '<span class="badge orange">팀전</span>' : '<span class="badge blue">개인전</span>') +
  (g.mode === 'quiz' ? '<span class="badge green">초성퀴즈</span>' : '');
function safeUrl(u) {
  u = (u || '').trim();
  if (!u) return '';
  if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
  try {
    const x = new URL(u);
    return /^https?:$/.test(x.protocol) && x.hostname.includes('.') ? x.href : '';
  } catch (e) {
    return '';
  }
}
function prizeHTML(g, i, fallback = '상품 미정') {
  const p = g.prizes[i] || '',
    u = safeUrl((g.links || [])[i]),
    t = esc(p || fallback);
  return u
    ? `<a class="plink" href="${esc(u)}" target="_blank" rel="noopener noreferrer">${t}<span class="ext" aria-hidden="true">↗</span></a>`
    : t;
}
function gameStatus(g) {
  if (g.mode === 'quiz' && g.quiz) {
    const q = g.quiz;
    if (q.finished) return 'done';
    if (q.idx > 0 || q.winners.length || q.revealed) return 'live';
  }
  const rk = finalRanks(g);
  if ((rk[1] || []).length) return 'done';
  if (g.mode === 'bracket' && g.bracket && Object.keys(g.bracket.winners).length) return 'live';

  if (Object.keys(g.overrides || {}).length) return 'live';
  return 'wait';
}
const statusBadge = (g) =>
  ({
    done: '<span class="badge green">완료</span>',
    live: '<span class="badge red">진행 중</span>',
    wait: '<span class="badge">대기</span>',
  })[gameStatus(g)];
function allEntrants(type) {
  return type === 'team' ? S.teams.map((t) => t.id) : S.participants.map((p) => p.id);
}
function genBracket(ids) {
  const n = ids.length;
  if (n < 2) return null;
  let P = 2;
  while (P < n) P *= 2;
  const B = P - n,
    sh = shuffle(ids),
    pairs = [];
  let k = 0;
  for (let i = 0; i < B; i++) pairs.push([sh[k++], null]);
  while (k < n) {
    pairs.push([sh[k], sh[k + 1]]);
    k += 2;
  }
  return { pairs: shuffle(pairs).map((p) => (Math.random() < 0.5 ? p : [p[1], p[0]])), winners: {} };
}
function resolve(m, winners) {
  const P = (v) => v === undefined;
  if (P(m.a) || P(m.b)) {
    m.w = undefined;
  } else if (m.a && m.b) {
    const w = winners[m.key];
    m.w = w === m.a || w === m.b ? w : undefined;
  } else if (m.a) {
    m.w = m.a;
    m.bye = true;
  } else if (m.b) {
    m.w = m.b;
    m.bye = true;
  } else m.w = null;
  m.l = m.w && m.a && m.b ? (m.w === m.a ? m.b : m.a) : m.bye ? null : undefined;
  return m;
}
function bracketData(g) {
  const b = g.bracket;
  if (!b) return null;
  const rounds = [];
  let cur = b.pairs.map(([a, c]) => ({ a, b: c }));
  let r = 0;
  for (;;) {
    cur.forEach((m, i) => {
      m.key = r + '-' + i;
      resolve(m, b.winners);
    });
    rounds.push(cur);
    if (cur.length === 1) break;
    const nx = [];
    for (let i = 0; i < cur.length; i += 2) nx.push({ a: cur[i].w, b: cur[i + 1].w });
    cur = nx;
    r++;
  }
  let third = null;
  if (g.thirdPlace && rounds.length >= 2) {
    const semi = rounds[rounds.length - 2];
    third = resolve({ a: semi[0].l, b: semi[1].l, key: 'third' }, b.winners);
  }
  return { rounds, third };
}
function autoRanks(g) {
  if (g.mode === 'quiz') {
    const R = {};
    (g.quiz?.winners || []).forEach((w, i) => (R[i + 1] = [w.id]));
    return R;
  }
  if (g.mode !== 'bracket') return {};
  const bd = bracketData(g);
  if (!bd) return {};
  const fin = bd.rounds[bd.rounds.length - 1][0],
    R = {};
  const ok = (v) => typeof v === 'string';
  if (ok(fin.w)) R[1] = [fin.w];
  if (ok(fin.l)) R[2] = [fin.l];
  if (bd.rounds.length >= 2) {
    if (bd.third) {
      if (ok(bd.third.w)) R[3] = [bd.third.w];
      if (ok(bd.third.l)) R[4] = [bd.third.l];
    } else {
      const ls = bd.rounds[bd.rounds.length - 2].map((m) => m.l).filter(ok);
      if (ls.length) R[3] = ls;
    }
  }
  return R;
}
function finalRanks(g) {
  const R = autoRanks(g),
    o = g.overrides || {};
  const out = {};
  const n = Math.max(4, g.prizes.length);
  for (let k = 1; k <= n; k++) {
    out[k] = o[k] ? [o[k]] : R[k] || [];
  }
  return out;
}
function vGames() {
  const g = S.games.find((x) => x.id === ui.gameId);
  if (g) return vGameDetail(g);
  ui.gameId = null;
  return `<div class="row between" style="margin:4px 4px 18px"><div class="h1">게임</div><button class="btn" data-a="newGame">＋ 게임 추가</button></div>
 ${
   S.games.length
     ? `<div class="grid">${S.games
         .map((g) => {
           const rk = finalRanks(g);
           return `<div class="gcard" role="button" tabindex="0" data-a="openGame" data-id="${g.id}"><div class="row">${typeBadge(g)}${statusBadge(g)}</div><div class="gname">${esc(g.name)}</div><div class="sub" style="margin:0">🏆 ${(rk[1] || []).length ? esc(entName(g, rk[1][0])) : '우승자 미정'}</div><div class="sub" style="margin:0;font-size:14px">${MODES[g.mode]} · 상품 ${g.prizes.length}개 · 참가 ${g.entrants.length}${g.type === 'team' ? '팀' : '명'}${g.mode === 'quiz' && g.quiz ? ` · ${g.quiz.qs.length}문제` : ''}</div></div>`;
         })
         .join('')}</div>`
     : `<div class="card empty-state"><div class="em">🎯</div><div class="h2" style="color:var(--g900)">첫 게임을 등록해보세요</div><div class="sub">토너먼트, 초성퀴즈, 직접 순위 중에서 골라 진행할 수 있어요.</div><button class="btn" style="margin-top:18px" data-a="newGame">＋ 게임 추가</button></div>`
 }`;
}
function vGameDetail(g) {
  const R = autoRanks(g),
    o = g.overrides || {},
    unit = g.type === 'team' ? '팀' : '명';
  const opts = g.entrants.map((id) => `<option value="${id}">${esc(entName(g, id))}</option>`).join('');
  const subMsg = {
    bracket: '대진표 결과로 자동 채워져요. 필요하면 직접 지정할 수 있어요.',
    quiz: '정답을 맞힌 순서대로 자동 채워져요. 필요하면 직접 지정할 수 있어요.',
    manual: '순위를 직접 골라주세요.',
  }[g.mode];
  let h = `<button class="back" data-a="back">‹ 게임 목록</button>
 <div class="card"><div class="row between"><div><div class="row">${typeBadge(g)}${statusBadge(g)}</div><div class="h1" style="margin-top:8px">${esc(g.name)}</div><div class="sub">${MODES[g.mode]} · 참가 ${g.entrants.length}${unit}</div></div>
 <div class="row"><button class="btn sm gray" data-a="editGame">수정</button><button class="btn sm red" data-a="delGame">삭제</button></div></div></div>`;
  if (g.mode === 'quiz' && g.quiz) h += quizCard(g);
  h += `<div class="card"><div class="h2">순위 · 상품</div><div class="sub">${subMsg}</div><div style="margin-top:10px">`;
  if (!g.prizes.length) h += '<div class="sub">등록된 상품이 없어요. 수정에서 추가해주세요.</div>';
  g.prizes.forEach((p, i) => {
    const k = i + 1,
      ids = o[k] ? [o[k]] : R[k] || [];
    h += `<div class="rank"><div class="medal ${k > 3 ? 'n' : ''}">${k <= 3 ? ['🥇', '🥈', '🥉'][k - 1] : k}</div><div class="rk">${k}등</div><div class="prize">${prizeHTML(g, i)}</div><div class="who ${ids.length ? '' : 'none'}">${ids.length ? ids.map((id) => esc(entName(g, id))).join(', ') + (ids.length > 1 ? ' <span class="badge">공동</span>' : '') : '미정'}</div>
  <select class="field" data-in="override" data-k="${k}" aria-label="${k}등 직접 지정"><option value="">${g.mode === 'manual' ? '선택' : '자동'}</option>${opts}</select></div>`;
  });
  h += `</div></div>`;
  if (g.mode === 'bracket' && g.bracket) {
    const bd = bracketData(g);
    h += `<div class="card"><div class="row between"><div><div class="h2">대진표</div><div class="sub">이긴 쪽 이름을 누르면 다음 라운드로 올라가요. 다시 누르면 취소돼요.</div></div><button class="btn sm gray" data-a="reshuffle">🔀 대진 다시 섞기</button></div>
  <div class="bracket">${bd.rounds
    .map((ms) => {
      const c = ms.length;
      const t = c === 1 ? '결승' : c === 2 ? '준결승' : `${c * 2}강`;
      return `<div class="bround"><div class="bround-t">${t}</div><div class="bmatches">${ms.map((m) => matchHTML(g, m)).join('')}</div></div>`;
    })
    .join('')}</div>
  ${bd.third ? `<div class="third"><div class="bround-t" style="text-align:left">3·4위전</div>${matchHTML(g, bd.third)}</div>` : ''}</div>`;
  }
  return h;
}
function quizCard(g) {
  const q = g.quiz,
    target = quizTarget(g),
    started = q.idx > 0 || q.winners.length || q.revealed;
  const wr = Object.entries(q.wrongs)
    .filter(([, n]) => n)
    .sort((a, b) => b[1] - a[1]);
  return `<div class="card"><div class="row between"><div><div class="h2">초성퀴즈 · 간식 게임</div><div class="sub">${q.finished ? '퀴즈가 끝났어요.' : `맞힌 순서대로 상품을 가져가고 빠져요 · ${target}명(팀)이 나올 때까지 · ${started ? `${q.idx + 1}번 문제 진행 중` : '아직 시작 전'}`}</div></div>
 <div class="row"><button class="btn" data-a="qOpen">${q.finished ? '🏆 결과 화면' : started ? '▶ 이어하기' : '▶ 퀴즈 시작'}</button><button class="btn sm gray" data-a="qReset">처음부터 다시</button></div></div>
 <div class="label">획득 현황 <span style="color:var(--blue)">${q.winners.length}/${target}</span></div>
 ${q.winners.length ? `<div class="chips">${q.winners.map((w, i) => `<span class="chip">${medal(i + 1)} <b>${esc(entName(g, w.id))}</b><small>${w.qi + 1}번 문제</small></span>`).join('')}</div>` : '<div class="sub" style="margin:0">아직 정답자가 없어요</div>'}
 ${wr.length ? `<div class="label">땡 기록</div><div class="chips">${wr.map(([id, n]) => `<span class="chip">${esc(entName(g, id))} <small>땡×${n}</small></span>`).join('')}</div>` : ''}
 <details class="qlist"><summary>문제와 정답 보기 (진행자용)</summary><ol>${q.qs.map((x, i) => `<li class="${i === q.idx && !q.finished ? 'cur' : ''}"><b>${esc(cho(x.a))}</b> → ${esc(x.a)} <span class="badge">${esc(x.c)}</span></li>`).join('')}</ol></details></div>`;
}
function matchHTML(g, m) {
  const row = (v) => {
    if (v === undefined) return `<div class="mrow muted"><span class="nm">대기 중</span></div>`;
    if (v === null) return `<div class="mrow muted"><span class="nm">부전승</span></div>`;
    const can = m.a && m.b,
      cls = m.w === v ? 'win' : m.w ? 'lose' : '';
    return can
      ? `<button class="mrow ${cls}" data-a="pick" data-k="${m.key}" data-id="${v}"><span class="nm">${esc(entName(g, v))}</span>${m.w === v ? '✓' : ''}</button>`
      : `<div class="mrow ${m.w === v ? 'win' : ''}"><span class="nm">${esc(entName(g, v))}</span>${m.bye && m.w === v ? '<small>부전승</small>' : ''}</div>`;
  };
  return `<div class="match">${row(m.a)}${row(m.b)}</div>`;
}

/* 초성퀴즈 문제 만들기 */
function parseCustomAll(t) {
  return (t || '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const [a, c] = l.split('/').map((x) => x.trim());
      return { a, c: c || '직접 입력' };
    })
    .filter((x) => x.a);
}
function parseCustom(t) {
  return parseCustomAll(t).filter((x) => qLen(x.a) >= QUIZ_MIN);
}
function quizPoolSize(d) {
  return parseCustom(d.quizCustom).length + d.quizCats.reduce((s, c) => s + (QUIZ_BANK[c] || []).length, 0);
}
function genQuestions(cats, custom, count) {
  cats = cats.filter((c) => QUIZ_BANK[c]);
  const cu = shuffle(parseCustom(custom)),
    bank = shuffle(cats.flatMap((c) => (QUIZ_BANK[c] || []).map((a) => ({ a, c }))));
  return shuffle([...cu, ...bank].slice(0, count));
}
function newQuiz(cats, custom, count) {
  return {
    cats: cats.slice(),
    custom,
    count,
    qs: genQuestions(cats, custom, count),
    idx: 0,
    revealed: false,
    hint: 0,
    finished: false,
    winners: [],
    wrongs: {},
    noWin: [],
    ch: null,
  };
}

/* 게임 편집 */
function quizEditorHTML(d) {
  const pool = quizPoolSize(d);
  return `<div class="label">문제 분야 <span class="lsub">여러 개 고를 수 있어요</span></div>
 <div class="chips">${Object.keys(QUIZ_BANK)
   .map(
     (c) =>
       `<button class="chip ${d.quizCats.includes(c) ? 'on' : ''}" data-a="d-qcat" data-v="${esc(c)}">${esc(c)} <small>${QUIZ_BANK[c].length}</small></button>`
   )
   .join('')}</div>
 <div class="label">직접 문제 넣기 <span class="lsub">한 줄에 하나 · 띄어쓰기 빼고 10글자 이상 · "정답 / 분야"로 쓰면 분야도 보여줘요</span></div>
 <textarea class="field" rows="3" data-in="d-qcustom" placeholder="우리팀화이팅&#10;김부장님 / 사내 퀴즈">${esc(d.quizCustom)}</textarea>
 <div class="row" style="gap:16px;align-items:flex-end"><div><div class="label">문제 수</div><div class="stepper"><button data-a="d-qcount" data-d="-5" aria-label="문제 수 줄이기">−</button><input data-in="d-qcountv" value="${d.quizCount}" inputmode="numeric" aria-label="문제 수"><button data-a="d-qcount" data-d="5" aria-label="문제 수 늘리기">+</button></div></div>
 </div>
 ${(() => {
   const short = parseCustomAll(d.quizCustom).length - parseCustom(d.quizCustom).length;
   return short
     ? `<div class="notice warn">⚠️ 직접 넣은 문제 중 ${short}개는 10글자가 안 돼서 빠져요</div>`
     : '';
 })()}<div class="notice ${pool ? 'info' : 'warn'}">${pool ? `모든 정답은 띄어쓰기 빼고 10글자 이상이에요 · 후보 ${pool}개 중 ${Math.min(d.quizCount, pool)}문제 출제 · 상품 수만큼 정답자가 나오면 끝나요` : '⚠️ 분야를 고르거나 10글자 이상 문제를 직접 넣어주세요'}</div>`;
}
function editorHTML() {
  const d = ui.draft,
    all = allEntrants(d.type),
    sel = new Set(d.entrants),
    unit = d.type === 'team' ? '팀' : '명',
    teamsReady = S.teams.length > 0;
  return `<div class="h2">${d.id ? '게임 수정' : '새 게임 추가'}</div>
 <div class="label">게임 이름</div><input class="field" data-in="d-name" value="${esc(d.name)}" placeholder="${d.mode === 'quiz' ? '예: 초성퀴즈 대결' : '예: 단체 줄다리기'}" maxlength="30">
 <div class="label">구분</div><div class="seg"><button class="${d.type === 'individual' ? 'on' : ''}" data-a="d-type" data-v="individual">개인전</button><button class="${d.type === 'team' ? 'on' : ''}" data-a="d-type" data-v="team">팀전</button></div>
 ${d.type === 'team' && !teamsReady ? '<div class="notice warn">⚠️ 팀전은 조편성을 먼저 해야 해요</div>' : ''}
 <div class="label">진행 방식</div><div class="seg">${Object.entries(MODES)
   .map(([k, l]) => `<button class="${d.mode === k ? 'on' : ''}" data-a="d-mode" data-v="${k}">${l}</button>`)
   .join('')}</div>
 <div class="sub" style="font-size:14px">${{ bracket: '랜덤 토너먼트 대진표를 만들어요. 결과대로 순위가 정해져요.', quiz: '간식 게임처럼 초성을 보고 먼저 맞힌 순서대로 1등부터 상품을 가져가고 빠져요. 제한 시간은 없어요.', manual: '게임이 끝나면 순위를 직접 골라요.' }[d.mode]}</div>
 ${d.mode === 'bracket' ? `<label class="toggle-row"><span>3·4위전 하기</span><input type="checkbox" class="sw" data-in="d-third" ${d.thirdPlace ? 'checked' : ''}></label>` : ''}
 ${d.mode === 'quiz' ? quizEditorHTML(d) : ''}
 <div class="label">상품 <span class="lsub">링크는 선택이에요</span></div>${d.prizes.map((p, i) => `<div class="prize-row"><span class="prk">${i + 1}등</span><div class="pin"><input class="field" data-in="d-prize" data-i="${i}" value="${esc(p)}" placeholder="상품명 (예: 무선 이어폰)" maxlength="30"><input class="field link" data-in="d-link" data-i="${i}" value="${esc(d.links[i] || '')}" placeholder="🔗 상품 링크 (선택)" inputmode="url" maxlength="500"></div><button class="icon-btn" data-a="d-prizeDel" data-i="${i}" aria-label="${i + 1}등 삭제">✕</button></div>`).join('')}
 <button class="btn sm sec" data-a="d-prizeAdd">＋ 등수 추가</button>
 <div class="label">참가 ${d.type === 'team' ? '팀' : '자'} <span style="color:var(--blue)">${sel.size}/${all.length}${unit}</span><button class="ghost-btn" style="margin-left:auto" data-a="d-all">${sel.size === all.length ? '전체 해제' : '전체 선택'}</button></div>
 <div class="chips">${all.map((id) => `<button class="chip ${sel.has(id) ? 'on' : ''}" data-a="d-ent" data-id="${id}">${esc(d.type === 'team' ? tName(id) : pName(id))}</button>`).join('') || '<span class="sub">참가할 수 있는 대상이 없어요</span>'}</div>
 <div class="row" style="margin-top:26px;flex-wrap:nowrap"><button class="btn gray" style="flex:1" data-a="closeModal">취소</button><button class="btn" style="flex:2" data-a="saveGame">저장하기</button></div>`;
}
function openEditor(g) {
  ui.draft = g
    ? {
        id: g.id,
        name: g.name,
        type: g.type,
        mode: g.mode,
        prizes: g.prizes.slice(),
        links: g.prizes.map((_, i) => (g.links || [])[i] || ''),
        thirdPlace: !!g.thirdPlace,
        entrants: g.entrants.slice(),
        quizCats: g.quiz ? g.quiz.cats.filter((c) => QUIZ_BANK[c]) : Object.keys(QUIZ_BANK),
        quizCustom: g.quiz ? g.quiz.custom : '',
        quizCount: g.quiz ? g.quiz.count : 15,
      }
    : {
        id: null,
        name: '',
        type: 'individual',
        mode: 'bracket',
        prizes: ['', '', ''],
        links: ['', '', ''],
        thirdPlace: false,
        entrants: allEntrants('individual'),
        quizCats: Object.keys(QUIZ_BANK),
        quizCustom: '',
        quizCount: 15,
      };
  openModal(editorHTML());
}
function refreshEditor() {
  const sh = document.querySelector('.sheet');
  const st = sh ? sh.scrollTop : 0;
  openModal(editorHTML());
  const s2 = document.querySelector('.sheet');
  if (s2) {
    s2.style.animation = 'none';
    s2.scrollTop = st;
  }
  document.querySelector('.modal-bg').style.animation = 'none';
}
function saveGame() {
  const d = ui.draft;
  if (!d.name.trim()) return toast('게임 이름을 입력해주세요');
  if (d.type === 'team' && !S.teams.length) return toast('팀전은 조편성을 먼저 해주세요');
  if (!d.entrants.length) return toast('참가자를 선택해주세요');
  if (d.mode === 'bracket' && d.entrants.length < 2) return toast('대진표는 2명(팀) 이상이 필요해요');
  if (d.mode === 'quiz' && !quizPoolSize(d))
    return toast('분야를 고르거나 10글자 이상 문제를 직접 넣어주세요');
  const badLink = d.links.findIndex((u) => u.trim() && !safeUrl(u));
  if (badLink >= 0) return toast(`${badLink + 1}등 상품 링크 주소를 확인해주세요`);
  let g = S.games.find((x) => x.id === d.id);
  const isNew = !g;
  if (isNew) {
    g = { id: uid(), overrides: {}, bracket: null, quiz: null };
    S.games.push(g);
  }
  const sameEnt =
    !isNew && g.type === d.type && [...g.entrants].sort().join() === [...d.entrants].sort().join();
  const modeChanged = g.mode !== d.mode;
  let msg = isNew ? '게임을 등록했어요' : '저장했어요';
  if (d.mode === 'bracket') {
    if (!g.bracket || !sameEnt || modeChanged) {
      g.bracket = genBracket(d.entrants);
      if (!isNew) msg = '대진표를 새로 만들었어요';
    }
  } else g.bracket = null;
  if (d.mode === 'quiz') {
    const q = g.quiz;
    const same =
      q &&
      !modeChanged &&
      q.cats.join() === d.quizCats.join() &&
      q.custom === d.quizCustom &&
      q.count === d.quizCount;
    if (!same) {
      g.quiz = newQuiz(d.quizCats, d.quizCustom, d.quizCount);
      if (!isNew) msg = '문제를 새로 뽑았어요';
    } else if (!sameEnt) {
      Object.assign(q, newQuiz(q.cats, q.custom, q.count));
      msg = '참가자가 바뀌어 퀴즈를 새로 시작해요';
    }
  } else g.quiz = null;
  if (!sameEnt || modeChanged) g.overrides = {};
  Object.assign(g, {
    name: d.name.trim(),
    type: d.type,
    mode: d.mode,
    prizes: d.prizes.map((p) => p.trim()),
    links: d.links.map((u) => u.trim()),
    thirdPlace: d.mode === 'bracket' && d.thirdPlace,
    entrants: d.entrants.slice(),
  });
  Object.keys(g.overrides).forEach((k) => {
    if (+k > g.prizes.length) delete g.overrides[k];
  });
  ui.gameId = g.id;
  closeModal();
  save();
  toast(msg);
}
