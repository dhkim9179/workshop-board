/* ---------- 참여자 ---------- */
function vPeople() {
  const n = S.participants.length,
    locked = S.draw.status !== 'setup';
  const a = assigned(),
    pool = new Set(S.draw.pool);
  return `<div class="card"><div class="h1">워크샵에 함께하는<br>분들을 입력해주세요</div>
 <div class="sub">한 줄에 한 명씩, 또는 쉼표(,)로 구분해 한 번에 붙여넣을 수 있어요. <b>Ctrl+Enter</b>로 바로 추가돼요.</div>
 <div class="label">이름</div><textarea id="bulk" class="field" rows="4" placeholder="홍길동&#10;김철수, 이영희"></textarea>
 <div class="row" style="margin-top:12px;justify-content:flex-end"><button class="btn gray" data-a="sample">예시 20명 넣기</button><button class="btn" data-a="addBulk">추가하기</button></div></div>
 <div class="card"><div class="row between"><div><div class="h2">참여자 <span style="color:var(--blue)">${n}</span>명</div>${locked ? '<div class="sub">조편성이 시작돼서 조에 들어간 분은 삭제할 수 없어요. 새로 추가한 분은 현황판에서 조에 넣을 수 있어요.</div>' : ''}</div>${n && !locked ? '<button class="btn sm gray" data-a="clearPeople">전체 삭제</button>' : ''}</div>
 ${
   n
     ? `<div class="chips" style="margin-top:18px">${S.participants
         .map((p) => {
           const fixed = locked && (a.has(p.id) || pool.has(p.id));
           const ti = teamOf(p.id);
           return `<span class="chip">${ti >= 0 ? `<span class="dot" style="background:${color(ti)}"></span>` : ''}${esc(p.name)}${fixed ? '' : `<button class="x" data-a="delPerson" data-id="${p.id}" aria-label="${esc(p.name)} 삭제">✕</button>`}</span>`;
         })
         .join('')}</div>`
     : '<div class="empty-state"><div class="em">📝</div>아직 입력된 참여자가 없어요</div>'
 }</div>`;
}
function addNames(list) {
  const ex = new Set(S.participants.map((p) => p.name));
  let add = 0,
    dup = 0;
  for (const raw of list) {
    const nm = raw.trim().slice(0, 20);
    if (!nm) continue;
    if (ex.has(nm)) {
      dup++;
      continue;
    }
    ex.add(nm);
    S.participants.push({ id: uid(), name: nm });
    add++;
  }
  if (S.draw.status === 'drawing') {
    /* 추첨 중 추가된 사람은 남은 추첨 대상에 포함 */ const a = assigned(),
      pool = new Set(S.draw.pool);
    S.participants.forEach((p) => {
      if (!a.has(p.id) && !pool.has(p.id)) S.draw.pool.push(p.id);
    });
  }
  save();
  toast(
    add
      ? `${add}명을 추가했어요${dup ? ` · 중복 ${dup}명 제외` : ''}`
      : dup
        ? '이미 있는 이름이에요'
        : '이름을 입력해주세요'
  );
}
