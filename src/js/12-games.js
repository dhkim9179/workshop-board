/* ---------- 게임 ---------- */
const MODES = { bracket: '토너먼트', quiz: '초성퀴즈', manual: '직접 순위' };
// 초성퀴즈 게임은 초성퀴즈 탭에, 나머지는 게임 탭에 보여요.
const gameTab = (mode) => (mode === 'quiz' ? 'quiz' : 'games');
const TAB_COPY = {
  games: {
    title: '게임',
    add: '＋ 게임 추가',
    empty: '첫 게임을 등록해보세요',
    emptySub: '토너먼트나 직접 순위로 진행할 수 있어요.',
    back: '‹ 게임 목록',
  },
  quiz: {
    title: '초성퀴즈',
    add: '＋ 초성퀴즈 만들기',
    empty: '초성퀴즈 대결을 만들어보세요',
    emptySub: '팀끼리 토너먼트로 붙어요. 경기는 3판 2선승제, 한 판은 5문제를 먼저 맞힌 팀이 이겨요.',
    back: '‹ 초성퀴즈 목록',
  },
};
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
const usesBracket = (mode) => mode === 'bracket' || mode === 'quiz';
const roundName = (c) => (c === 1 ? '결승' : c === 2 ? '준결승' : `${c * 2}강`);
function gameStatus(g) {
  const rk = finalRanks(g);
  if ((rk[1] || []).length) return 'done';
  if (g.bracket && Object.keys(g.bracket.winners).length) return 'live';
  if (g.quiz && Object.keys(g.quiz.matches).length) return 'live';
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
  if (!usesBracket(g.mode)) return {};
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
  const g = S.games.find((x) => x.id === ui.gameId && gameTab(x.mode) === S.tab);
  if (g) return vGameDetail(g);
  ui.gameId = null;
  const copy = TAB_COPY[S.tab],
    list = S.games.filter((x) => gameTab(x.mode) === S.tab);
  return `<div class="row between" style="margin:4px 4px 18px"><div class="h1">${copy.title}</div><button class="btn" data-a="newGame">${copy.add}</button></div>
 ${
   list.length
     ? `<div class="grid">${list
         .map((g) => {
           const rk = finalRanks(g);
           return `<div class="gcard" role="button" tabindex="0" data-a="openGame" data-id="${g.id}"><div class="row">${typeBadge(g)}${statusBadge(g)}</div><div class="gname">${esc(g.name)}</div><div class="sub" style="margin:0">🏆 ${(rk[1] || []).length ? esc(entName(g, rk[1][0])) : '우승자 미정'}</div><div class="sub" style="margin:0;font-size:14px">${MODES[g.mode]} · 상품 ${g.prizes.length}개 · 참가 ${g.entrants.length}${g.type === 'team' ? '팀' : '명'}</div></div>`;
         })
         .join('')}</div>`
     : `<div class="card empty-state"><div class="em">${S.tab === 'quiz' ? '🔤' : '🎯'}</div><div class="h2" style="color:var(--g900)">${copy.empty}</div><div class="sub">${copy.emptySub}</div><button class="btn" style="margin-top:18px" data-a="newGame">${copy.add}</button></div>`
 }`;
}
function vGameDetail(g) {
  const R = autoRanks(g),
    o = g.overrides || {},
    unit = g.type === 'team' ? '팀' : '명';
  const opts = g.entrants.map((id) => `<option value="${id}">${esc(entName(g, id))}</option>`).join('');
  const subMsg = {
    bracket: '대진표 결과로 자동 채워져요. 필요하면 직접 지정할 수 있어요.',
    quiz: '대진표 결과로 자동 채워져요. 필요하면 직접 지정할 수 있어요.',
    manual: '순위를 직접 골라주세요.',
  }[g.mode];
  let h = `<button class="back" data-a="back">${TAB_COPY[gameTab(g.mode)].back}</button>
 <div class="card"><div class="row between"><div><div class="row">${typeBadge(g)}${statusBadge(g)}</div><div class="h1" style="margin-top:8px">${esc(g.name)}</div><div class="sub">${MODES[g.mode]} · 참가 ${g.entrants.length}${unit}</div></div>
 <div class="row"><button class="btn sm gray" data-a="editGame">수정</button><button class="btn sm red" data-a="delGame">삭제</button></div></div></div>`;
  h += `<div class="card"><div class="h2">순위 · 상품</div><div class="sub">${subMsg}</div><div style="margin-top:10px">`;
  if (!g.prizes.length) h += '<div class="sub">등록된 상품이 없어요. 수정에서 추가해주세요.</div>';
  g.prizes.forEach((p, i) => {
    const k = i + 1,
      ids = o[k] ? [o[k]] : R[k] || [];
    h += `<div class="rank"><div class="medal ${k > 3 ? 'n' : ''}">${k <= 3 ? ['🥇', '🥈', '🥉'][k - 1] : k}</div><div class="rk">${k}등</div><div class="prize">${prizeHTML(g, i)}</div><div class="who ${ids.length ? '' : 'none'}">${ids.length ? ids.map((id) => esc(entName(g, id))).join(', ') + (ids.length > 1 ? ' <span class="badge">공동</span>' : '') : '미정'}</div>
  <select class="field" data-in="override" data-k="${k}" aria-label="${k}등 직접 지정"><option value="">${g.mode === 'manual' ? '선택' : '자동'}</option>${opts}</select></div>`;
  });
  h += `</div></div>`;
  if (usesBracket(g.mode) && g.bracket) {
    const bd = bracketData(g);
    const hint =
      g.mode === 'quiz'
        ? '경기의 ▶ 퀴즈 대결을 눌러 진행해요. 이긴 팀은 자동으로 올라가요. 이름을 눌러 직접 정할 수도 있어요.'
        : '이긴 쪽 이름을 누르면 다음 라운드로 올라가요. 다시 누르면 취소돼요.';
    h += `<div class="card"><div class="row between"><div><div class="h2">대진표</div><div class="sub">${hint}</div></div><button class="btn sm gray" data-a="reshuffle">🔀 대진 다시 섞기</button></div>
  <div class="bracket">${bd.rounds
    .map(
      (ms) =>
        `<div class="bround"><div class="bround-t">${roundName(ms.length)}</div><div class="bmatches">${ms.map((m) => matchHTML(g, m)).join('')}</div></div>`
    )
    .join('')}</div>
  ${bd.third ? `<div class="third"><div class="bround-t" style="text-align:left">3·4위전</div>${matchHTML(g, bd.third)}</div>` : ''}</div>`;
    if (g.mode === 'quiz') h += quizLogCard(g, bd);
  }
  return h;
}
function quizLogCard(g, bd) {
  const ms = [...bd.rounds.flat(), bd.third].filter((m) => matchRecord(g, m));
  const left = QUIZ.filter((c) => !allSets(g).some((s) => s.cat === c.name));
  const code = (s, a) => {
    const c = s.codes?.[s.queue.indexOf(a)];
    return c ? `<span class="muted">${c}</span> ` : '';
  };
  return `<div class="card"><div class="h2">초성퀴즈 기록</div><div class="sub">남은 카테고리 ${left.length ? left.map((c) => `${c.no}. ${esc(c.name)}`).join(', ') : '없음 (이제부터는 안 나온 문제로 다시 나와요)'}</div>
 ${ms
   .map((m) => {
     const r = matchRecord(g, m),
       w = setWins(r);
     const sets = r.sets
       .map((s, si) => {
         const sc = setScore(r, s);
         return `<li><b>${si + 1}판 · ${quizCat(s.cat)?.no ?? ''}. ${esc(s.cat)}${s.setNo ? ` ${s.setNo}세트` : ''} · ${sc[0]} : ${sc[1]}</b><ol>${asked(s)
           .map((a, i) => `<li class="${i === s.idx && s.phase === 'play' ? 'cur' : ''}">${code(s, a)}<b>${esc(cho(a))}</b> → ${esc(a)}</li>`)
           .join('')}</ol></li>`;
       })
       .join('');
     return `<details class="qlist"><summary><b>${esc(matchLabel(g, m.key))}</b> ${esc(entName(g, m.a))} ${w[0]} : ${w[1]} ${esc(entName(g, m.b))}${matchWinner(r) ? '' : ' <span class="badge red">진행 중</span>'}</summary><ul class="qsets">${sets}</ul></details>`;
   })
   .join('')}</div>`;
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
  let quiz = '';
  if (g.mode === 'quiz' && typeof m.a === 'string' && typeof m.b === 'string') {
    const r = matchRecord(g, m),
      w = r && setWins(r),
      over = r && matchWinner(r);
    const label = !r ? '▶ 퀴즈 대결' : over ? `판 ${w[0]} : ${w[1]}` : `▶ 이어하기 · 판 ${w[0]} : ${w[1]}`;
    quiz = `<button class="btn sm ${over ? 'gray' : ''} mquiz" data-a="qOpen" data-k="${m.key}">${esc(label)}</button>`;
  }
  return `<div class="match">${row(m.a)}${row(m.b)}${quiz}</div>`;
}
const newQuiz = () => ({ matches: {} });

/* 게임 편집 */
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
 ${
   d.mode === 'quiz'
     ? ''
     : `<div class="label">진행 방식</div><div class="seg">${Object.entries(MODES)
         .filter(([k]) => k !== 'quiz')
         .map(([k, l]) => `<button class="${d.mode === k ? 'on' : ''}" data-a="d-mode" data-v="${k}">${l}</button>`)
         .join('')}</div>`
 }
 <div class="sub" style="font-size:14px">${{ bracket: '랜덤 토너먼트 대진표를 만들어요. 결과대로 순위가 정해져요.', quiz: `팀끼리 토너먼트로 붙어요. 경기는 3판 2선승제이고, 한 판은 5문제를 먼저 맞힌 팀이 이겨요. 판마다 카테고리(${Object.keys(QUIZ_BANK).join(', ')})를 무작위로 뽑고, 한 게임에서 나온 카테고리는 다시 안 나와요.`, manual: '게임이 끝나면 순위를 직접 골라요.' }[d.mode]}</div>
 ${usesBracket(d.mode) ? `<label class="toggle-row"><span>3·4위전 하기</span><input type="checkbox" class="sw" data-in="d-third" ${d.thirdPlace ? 'checked' : ''}></label>` : ''}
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
      }
    : {
        id: null,
        name: '',
        type: 'team',
        mode: S.tab === 'quiz' ? 'quiz' : 'bracket',
        prizes: ['', '', ''],
        links: ['', '', ''],
        thirdPlace: false,
        entrants: allEntrants('team'),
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
  if (usesBracket(d.mode) && d.entrants.length < 2) return toast('대진표는 2명(팀) 이상이 필요해요');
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
  if (usesBracket(d.mode)) {
    if (!g.bracket || !sameEnt || modeChanged) {
      g.bracket = genBracket(d.entrants);
      g.quiz = null;
      if (!isNew) msg = '대진표를 새로 만들었어요';
    }
  } else g.bracket = null;
  g.quiz = d.mode === 'quiz' ? g.quiz || newQuiz() : null;
  if (!sameEnt || modeChanged) g.overrides = {};
  Object.assign(g, {
    name: d.name.trim(),
    type: d.type,
    mode: d.mode,
    prizes: d.prizes.map((p) => p.trim()),
    links: d.links.map((u) => u.trim()),
    thirdPlace: usesBracket(d.mode) && d.thirdPlace,
    entrants: d.entrants.slice(),
  });
  Object.keys(g.overrides).forEach((k) => {
    if (+k > g.prizes.length) delete g.overrides[k];
  });
  ui.gameId = g.id;
  S.tab = gameTab(g.mode);
  closeModal();
  save();
  toast(msg);
}
