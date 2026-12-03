/* ---------- 현황판 ---------- */
function vDash() {
  const P = S.participants.length,
    done = S.games.filter((g) => gameStatus(g) === 'done').length;
  const d = new Date();
  const ds = `${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()}.`;
  let h = `<div class="card"><div class="sub" style="margin:0 0 4px">${ds}</div><div class="h1 big">${esc(S.title)}</div>
 <div class="stats"><div class="stat"><div class="k">참여자</div><div class="v">${P}<small>명</small></div></div>
 <div class="stat"><div class="k">조</div><div class="v">${S.teams.length}<small>개</small></div></div>
 <div class="stat"><div class="k">게임</div><div class="v">${S.games.length}<small>개</small></div></div>
 <div class="stat"><div class="k">완료된 게임</div><div class="v">${done}<small>/ ${S.games.length}</small></div></div></div></div>`;
  if (!P) {
    h += `<div class="card empty-state"><div class="em">👋</div><div class="h2" style="color:var(--g900)">참여자부터 입력해볼까요?</div><div class="sub">이름을 넣으면 조편성과 게임을 바로 시작할 수 있어요.</div><button class="btn" style="margin-top:18px" data-a="tab" data-v="people">참여자 입력하기</button></div>`;
    return h;
  }
  h += `<div class="sec-t">조 편성</div>`;
  if (S.teams.length) {
    h += teamBoard(false);
    const un = unassignedList();
    if (un.length)
      h += `<div class="sub" style="margin:12px 4px">미배정 ${un.length}명 · ${un.map((p) => esc(p.name)).join(', ')}</div>`;
  } else
    h += `<div class="card row between"><div><div class="h2">아직 조편성 전이에요</div><div class="sub">조장을 뽑고 로또 추첨으로 조를 나눠보세요.</div></div><button class="btn" data-a="tab" data-v="team">조편성 하러 가기</button></div>`;
  h += `<div class="sec-t">게임 현황</div>`;
  if (!S.games.length)
    h += `<div class="card row between"><div><div class="h2">등록된 게임이 없어요</div><div class="sub">게임과 상품을 등록하면 여기에 결과가 표시돼요.</div></div><button class="btn" data-a="tab" data-v="games">게임 등록하기</button></div>`;
  else {
    h += `<div class="grid">${S.games
      .map((g) => {
        const rk = finalRanks(g);
        const n = Math.max(3, g.prizes.length);
        return `<div class="gcard" role="button" tabindex="0" data-a="openGame" data-id="${g.id}"><div class="row">${typeBadge(g)}${statusBadge(g)}</div><div class="gname">${esc(g.name)}</div><div class="podium">${[
          1, 2, 3,
        ]
          .filter((k) => k <= n)
          .map((k) => {
            const ids = rk[k] || [];
            return `<div class="pod"><span>${['🥇', '🥈', '🥉'][k - 1]}</span><b style="${ids.length ? '' : 'color:var(--g300);font-weight:500'}">${ids.length ? ids.map((id) => esc(entName(g, id))).join(', ') : '미정'}</b><span class="p">${g.prizes[k - 1] ? prizeHTML(g, k - 1) : ''}</span></div>`;
          })
          .join('')}</div></div>`;
      })
      .join('')}</div>`;
    const rows = [];
    S.games.forEach((g) => {
      const rk = finalRanks(g);
      g.prizes.forEach((p, i) => {
        const ids = rk[i + 1] || [];
        if (ids.length)
          rows.push(
            `<tr><td>${esc(g.name)}</td><td>${i + 1}등</td><td class="b">${ids.map((id) => esc(entName(g, id))).join(', ')}</td><td>${prizeHTML(g, i)}</td></tr>`
          );
      });
    });
    h += `<div class="sec-t">상품 수령 현황</div><div class="card">${rows.length ? `<div style="overflow-x:auto"><table class="t"><thead><tr><th>게임</th><th>등수</th><th>수상</th><th>상품</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>` : '<div class="sub" style="margin:0">아직 결정된 수상자가 없어요.</div>'}</div>`;
  }
  return h;
}
function unassignedList() {
  if (!S.teams.length) return [];
  const a = assigned(),
    pool = new Set(S.draw.pool);
  return S.participants.filter((p) => !a.has(p.id) && !pool.has(p.id));
}
