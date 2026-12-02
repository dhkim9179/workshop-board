/* ---------- 조편성 ---------- */
function vTeam() {
  return { setup: vTeamSetup, drawing: vDrawing, naming: vNaming, done: vTeamDone }[S.draw.status]();
}
function ensureLeaders() {
  const n = S.teamCfg.n,
    ids = new Set(S.participants.map((p) => p.id));
  let L = (S.draw.leaders || []).slice(0, n).map((id) => (ids.has(id) ? id : null));
  while (L.length < n) L.push(null);
  S.draw.leaders = L;
  if (ui.slot >= n) ui.slot = 0;
  return L;
}
function teamCheck() {
  const { n, m } = S.teamCfg,
    P = S.participants.length,
    cap = n * m;
  if (P < n) return { ok: false, cls: 'warn', msg: `조장을 뽑으려면 최소 ${n}명이 필요해요 (지금 ${P}명)` };
  if (P > cap)
    return {
      ok: false,
      cls: 'warn',
      msg: `${n}개 조 × ${m}명은 ${cap}명까지예요. 지금 ${P}명이라 ${P - cap}명이 남아요`,
    };
  if (P === cap) return { ok: true, cls: 'ok', msg: `딱 맞아요! ${n}개 조 × ${m}명 = ${P}명` };
  const b = Math.floor(P / n),
    x = P % n;
  return {
    ok: true,
    cls: 'info',
    msg: x
      ? `총 ${P}명 · ${x}개 조는 ${b + 1}명, 나머지는 ${b}명이 돼요`
      : `총 ${P}명 · 조마다 ${b}명씩이에요`,
  };
}
function vTeamSetup() {
  const { n, m } = S.teamCfg,
    L = ensureLeaders(),
    chk = teamCheck(),
    picked = L.filter(Boolean).length,
    all = picked === n;
  const leaderOf = {};
  L.forEach((id, i) => {
    if (id) leaderOf[id] = i;
  });
  return `<div class="card"><div class="h1">몇 개 조로 나눌까요?</div><div class="sub">조장을 포함한 인원이에요.</div>
 <div class="cfg"><div class="stepper"><button data-a="cfg" data-k="n" data-d="-1" aria-label="조 수 줄이기">−</button><input data-in="cfg" data-k="n" value="${n}" inputmode="numeric" aria-label="조 수"><button data-a="cfg" data-k="n" data-d="1" aria-label="조 수 늘리기">+</button></div><span class="unit">조</span><span class="times">×</span>
 <div class="stepper"><button data-a="cfg" data-k="m" data-d="-1" aria-label="인원 줄이기">−</button><input data-in="cfg" data-k="m" value="${m}" inputmode="numeric" aria-label="조별 인원"><button data-a="cfg" data-k="m" data-d="1" aria-label="인원 늘리기">+</button></div><span class="unit">명</span>
 ${S.participants.length >= n ? `<button class="btn sm sec" data-a="fitM">인원 자동 맞춤</button>` : ''}</div>
 <div class="notice ${chk.cls}">${chk.cls === 'warn' ? '⚠️' : chk.cls === 'ok' ? '✅' : 'ℹ️'} ${esc(chk.msg)}</div></div>
 <div class="card"><div class="row between"><div><div class="h2">조장을 골라주세요 <span style="color:var(--blue)">${picked}</span><span style="color:var(--g400)">/${n}</span></div><div class="sub">파란 칸을 고른 뒤 아래에서 이름을 누르세요. 다시 누르면 해제돼요.</div></div>
 <div class="row"><button class="btn sm sec" data-a="randLeaders" ${S.participants.length < n ? 'disabled' : ''}>🎲 남은 조장 랜덤</button>${picked ? '<button class="btn sm gray" data-a="clearLeaders">초기화</button>' : ''}</div></div>
 <div class="slots">${L.map((id, i) => `<button class="slot ${id ? 'filled' : ''} ${ui.slot === i && !id ? 'active' : ''}" data-a="slot" data-i="${i}"><span class="dot" style="background:${color(i)}"></span><b>${i + 1}조</b><span class="nm">${id ? esc(pName(id)) : '조장 선택'}</span>${id ? '<span class="x">✕</span>' : ''}</button>`).join('')}</div>
 <div class="label">참여자</div>
 ${
   S.participants.length
     ? `<div class="chips">${S.participants
         .map((p) => {
           const li = leaderOf[p.id];
           return `<button class="chip ${li !== undefined ? 'taken' : ''}" data-a="pickLeader" data-id="${p.id}">${li !== undefined ? `<span class="dot" style="background:${color(li)}"></span>` : ''}${esc(p.name)}${li !== undefined ? `<small>${li + 1}조 조장</small>` : ''}</button>`;
         })
         .join('')}</div>`
     : `<div class="sub">참여자를 먼저 입력해주세요. <button class="btn sm sec" data-a="tab" data-v="people">참여자 입력</button></div>`
 }</div>
 <div class="sticky-bar"><div class="in"><button class="btn lg block" data-a="startDraw" ${chk.ok && all ? '' : 'disabled'}>${!all ? `조장을 ${n - picked}명 더 골라주세요` : chk.ok ? '팀원 추첨 시작하기 🎱' : '인원 설정을 확인해주세요'}</button></div></div>`;
}
function vDrawing() {
  const n = S.teams.length,
    left = S.draw.pool.length,
    finished = !left,
    picks = S.teams.reduce((s, t) => s + t.members.length, 0),
    r = Math.floor(picks / n),
    total = Math.ceil((picks + left) / n),
    ti = finished ? -1 : nextTeam(),
    who = finished ? '' : `${esc(S.teams[ti].name || `${ti + 1}조`)} 조장 ${esc(pName(S.teams[ti].leaderId))}`;
  let h = '';
  if (finished)
    h += `<div class="done-banner"><div><div class="h1">🎉 조편성 추첨 끝!</div><div style="margin-top:6px;opacity:.9">이제 각 조의 팀 이름을 정해볼까요?</div></div><button class="btn lg" data-a="toNaming">팀명 정하기 →</button></div>`;
  h += `<div class="card"><div class="row between"><div><div class="h1">팀원 추첨</div><div class="sub">조장이 1조부터 돌아가며 추첨기에서 한 명씩 뽑아요</div></div>
 <div class="row">${
   finished
     ? ''
     : `<div class="seg mini" title="섞는 시간">${Object.entries(SPEEDS)
         .map(
           ([k, v]) =>
             `<button class="${(S.drawSpeed || 'normal') === k ? 'on' : ''}" data-a="lspeed" data-v="${k}" ${ui.anim ? 'disabled' : ''}>${v.label}</button>`
         )
         .join('')}</div>`
 }<span class="badge blue">${finished ? '추첨 완료' : `${r + 1} / ${total} 라운드`}</span><span class="badge">남은 인원 ${left}명</span></div></div>
 ${finished ? '' : `<div class="turn-now" style="--c:${color(ti)}"><span class="dot"></span>${who}님 차례예요</div>`}
 <div class="lotto-box"><canvas id="lotto"></canvas></div>
 ${finished ? '' : `<div class="row" style="justify-content:center;gap:10px;margin-top:18px"><button class="btn lg" data-a="lottoPick" ${ui.anim ? 'disabled' : ''}>🎱 ${who} 공 뽑기</button><button class="btn lg gray" data-a="lottoAll" ${ui.anim ? 'disabled' : ''}>남은 추첨 빠르게 ⏩</button></div>`}
 <div class="row" style="justify-content:center;margin-top:14px"><button class="ghost-btn" data-a="resetTeams" ${ui.anim ? 'disabled' : ''}>처음부터 다시 하기</button></div></div>
 <div class="sec-t">조 현황</div>${teamBoard(true, ti)}`;
  return h;
}
function teamBoard(showEmpty, turn = -1) {
  const m = S.teamCfg.m;
  return `<div class="grid">${S.teams
    .map((t, i) => {
      const cnt = 1 + t.members.length;
      const empties = showEmpty ? Math.max(0, m - cnt) : 0;
      return `<div class="team" style="border-top-color:${color(i)}${i === turn ? `;box-shadow:0 0 0 3px ${color(i)}` : ''}"><div class="team-h"><span class="team-name">${esc(t.name || `${i + 1}조`)}</span><span class="badge">${cnt}명</span></div>
 <div class="member"><span class="avatar" style="background:${color(i)}">${esc(initial(pName(t.leaderId)))}</span><b>${esc(pName(t.leaderId))}</b><span class="badge blue">조장</span>${luckyTag(t.leaderId)}</div>
 ${t.members.map((id) => `<div class="member ${ui.newIds.has(id) ? 'new' : ''}"><span class="avatar" style="background:${color(i)};opacity:.75">${esc(initial(pName(id)))}</span>${esc(pName(id))}${luckyTag(id)}</div>`).join('')}
 ${'<div class="empty-slot">대기 중</div>'.repeat(empties)}</div>`;
    })
    .join('')}</div>`;
}
function vNaming() {
  return `<div class="card"><div class="h1">팀 이름을 정해주세요 ✏️</div><div class="sub">비워두면 '1조'처럼 번호로 표시돼요. 🎲를 누르면 재밌는 이름을 추천해드려요.</div>
 <div class="row" style="margin-top:16px"><button class="btn sm sec" data-a="nameAll">🎲 전부 랜덤으로</button></div></div>
 <div class="grid">${S.teams
   .map(
     (
       t,
       i
     ) => `<div class="team" style="border-top-color:${color(i)}"><div class="team-h"><span class="badge" style="background:${color(i)};color:#fff">${i + 1}조</span><span class="sub" style="margin:0">조장 ${esc(pName(t.leaderId))}</span></div>
 <div class="row" style="flex-wrap:nowrap"><input class="field" data-in="tname" data-i="${i}" value="${esc(t.name)}" maxlength="20" placeholder="${i + 1}조"><button class="icon-btn" data-a="nameOne" data-i="${i}" title="랜덤 이름">🎲</button></div>
 <div class="sub">${[t.leaderId, ...t.members].map((id) => esc(pName(id))).join(' · ')}</div></div>`
   )
   .join('')}</div>
 <div class="sticky-bar"><div class="in"><button class="btn lg block" data-a="finishNaming">팀명 확정하기</button></div></div>`;
}
function vTeamDone() {
  const un = unassignedList();
  return `<div class="card row between"><div><div class="h1">${S.teams.length}개 조 편성 완료 ✅</div><div class="sub">게임 탭에서 팀전 게임을 등록할 수 있어요.</div></div>
 <div class="row"><button class="btn sm gray" data-a="toNaming">팀명 수정</button><button class="btn sm red" data-a="resetTeams">다시 편성하기</button></div></div>
 ${un.length ? `<div class="card"><div class="h2">미배정 ${un.length}명</div><div class="sub">늦게 오신 분이에요. 이름을 누르면 원하는 조에 넣을 수 있어요.</div><div class="chips" style="margin-top:14px">${un.map((p) => `<button class="chip" data-a="lateAssign" data-id="${p.id}">${esc(p.name)} ＋</button>`).join('')}</div></div>` : ''}
 ${teamBoard(false)}`;
}
