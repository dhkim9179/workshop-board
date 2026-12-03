/* ---------- 럭키드로우 ----------
   S.lucky = { nums: {참여자 id: 번호}, order: 돌림판 칸 순서(무작위), spins: [{ r: 참여자 id | 'double', x2? }] }
   확률은 저장하지 않고 당첨 기록에서 매번 다시 계산해요. 초기화하면 기록을 비우고 칸 순서를 다시 섞어요.
   - 처음엔 모든 번호가 같은 확률, 묻고 더블로 가는 0.1%
   - 한 번이라도 당첨된 사람은 판이 지날 때마다 확률이 절반이 돼요. 나머지는 서로 같은 확률을 나눠 가져요
   - 묻고 더블로 가가 나오면 바로 다음 판에는 그 칸이 없어요 */
const DOUBLE = 'double';
const DOUBLE_P = 0.001;
const SPIN_MS = 10000;
const CRAWL_MS = 3000;
const luckyNo = (pid) => S.lucky.nums[pid];
function assignLuckyNums(ids) {
  const nums = S.lucky.nums,
    need = ids.filter((id) => !nums[id]),
    taken = new Set(Object.values(nums));
  const max = Math.max(20, taken.size + need.length);
  const free = shuffle([...Array(max).keys()].map((i) => i + 1).filter((n) => !taken.has(n)));
  need.forEach((id) => (nums[id] = free.pop()));
  const order = S.lucky.order;
  [DOUBLE, ...Object.keys(nums)]
    .filter((k) => !order.includes(k))
    .forEach((k) => order.splice(Math.floor(Math.random() * (order.length + 1)), 0, k));
}
const luckyTag = (pid) => (luckyNo(pid) ? `<span class="lno" title="럭키드로우 번호">🍀${luckyNo(pid)}</span>` : '');
const luckyPeople = () =>
  S.teams
    .flatMap((t) => [t.leaderId, ...t.members])
    .filter((id) => luckyNo(id))
    .sort((a, b) => luckyNo(a) - luckyNo(b));
function luckyOdds() {
  const recent = S.lucky.spins,
    people = luckyPeople(),
    w = Object.fromEntries(people.map((id) => [id, 1])),
    won = new Set();
  recent.forEach((s) => {
    if (s.r !== DOUBLE) won.add(s.r);
    won.forEach((id) => id in w && (w[id] /= 2));
  });
  const doubleOn = recent.at(-1)?.r !== DOUBLE,
    pd = doubleOn ? DOUBLE_P : 0,
    sum = people.reduce((n, id) => n + w[id], 0);
  return {
    slots: S.lucky.order.filter((k) => (k === DOUBLE ? doubleOn : k in w)),
    p: { ...Object.fromEntries(people.map((id) => [id, ((1 - pd) * w[id]) / sum])), [DOUBLE]: pd },
    round: recent.length + 1,
    doubled: recent.at(-1)?.r === DOUBLE,
  };
}
function pickWeighted(slots, p) {
  let x = Math.random();
  for (const s of slots) if ((x -= p[s]) < 0) return s;
  return slots.findLast((s) => p[s] > 0);
}

/* 처음 7초는 빠르게 돌다 서서히 느려지고, 마지막 3초는 한두 칸을 기어가듯 넘어가며 멈춰요. */
function wheelAngle(t, total, crawl) {
  const tA = (SPIN_MS - CRAWL_MS) / 1000,
    tB = CRAWL_MS / 1000,
    vEnd = (2 * crawl) / tB,
    v0 = (2 * (total - crawl)) / tA - vEnd;
  if (t <= tA) return v0 * t - ((v0 - vEnd) * t * t) / (2 * tA);
  const u = Math.min(1, (t - tA) / tB);
  return total - crawl + crawl * (1 - (1 - u) ** 2);
}
function luckySpin() {
  if (ui.lucky) return;
  const { slots, p, doubled } = luckyOdds();
  if (slots.length < 2) return toast('조편성을 먼저 끝내주세요');
  const r = pickWeighted(slots, p),
    n = slots.length,
    seg = 360 / n,
    i = slots.indexOf(r);
  const from = ((ui.luckyAngle || 0) % 360 + 360) % 360;
  const land = (360 - (i + 0.15 + Math.random() * 0.7) * seg + 360) % 360;
  const total = 360 * 8 + ((land - from + 360) % 360);
  ui.lucky = { r, slots, doubled, from, total, crawl: seg * (1.6 + Math.random() * 0.8), t0: performance.now() };
  ui.luckyResult = null;
  render();
  const stopRoll = sfxDrumroll(SPIN_MS);
  let lastSeg = -1;
  const frame = (now) => {
    const sp = ui.lucky;
    if (!sp) return;
    const t = Math.min(SPIN_MS, now - sp.t0);
    const a = sp.from + wheelAngle(t / 1000, sp.total, sp.crawl);
    ui.luckyAngle = a;
    const el = $('#wheel');
    if (el) el.style.transform = `rotate(${a}deg)`;
    const at = Math.floor(a / seg);
    if (at !== lastSeg) {
      lastSeg = at;
      tone(t > SPIN_MS - CRAWL_MS ? 300 : 900, 0.04, 'square', t > SPIN_MS - CRAWL_MS ? 0.12 : 0.04);
    }
    if (t < SPIN_MS) return requestAnimationFrame(frame);
    S.lucky.spins.push({ r: sp.r, x2: sp.doubled || undefined });
    ui.luckyResult = { r: sp.r, x2: sp.doubled, show: true };
    ui.lucky = null;
    persist();
    stopRoll();
    sfxCrash();
    if (sp.r === DOUBLE) {
      [392, 523, 659, 784, 1046].forEach((f, k) => tone(f, 0.35, 'sawtooth', 0.08, k * 0.12));
    } else {
      sfxFanfare();
    }
    confetti();
    render();
  };
  requestAnimationFrame(frame);
}
function luckyReset() {
  confirmBox('럭키드로우를 초기화할까요?', '당첨 기록이 모두 지워지고 첫 판부터 다시 시작해요.', '초기화', () => {
    S.lucky.spins = [];
    S.lucky.order = shuffle(S.lucky.order);
    ui.luckyResult = null;
    save();
    toast('초기화했어요');
  });
}
function wheelSVG(slots) {
  const n = slots.length,
    seg = 360 / n,
    R = 200;
  const pt = (deg, r) => {
    const a = ((deg - 90) * Math.PI) / 180;
    return `${(R + r * Math.cos(a)).toFixed(2)} ${(R + r * Math.sin(a)).toFixed(2)}`;
  };
  return `<svg viewBox="0 0 400 400" class="wheel" id="wheel" style="transform:rotate(${ui.luckyAngle || 0}deg)">${slots
    .map((s, i) => {
      const a0 = i * seg,
        a1 = a0 + seg,
        mid = a0 + seg / 2,
        dbl = s === DOUBLE;
      const fill = dbl ? '#ffd43b' : color(i);
      const text = (ch, r, cls = '') =>
        `<text x="200" y="${200 - r}" transform="rotate(${mid} 200 200)" text-anchor="middle" dominant-baseline="middle" class="wl ${cls}">${ch}</text>`;
      const label = dbl
        ? [...'묻고더블로가'].map((ch, k) => text(ch, R * (0.89 - k * 0.105), 'dbl')).join('')
        : text(luckyNo(s), R * 0.8);
      return `<path d="M200 200 L${pt(a0, R)} A${R} ${R} 0 0 1 ${pt(a1, R)} Z" fill="${fill}" stroke="#fff" stroke-width="2"/>${label}`;
    })
    .join('')}<circle cx="200" cy="200" r="34" fill="#fff" stroke="#191f28" stroke-width="4"/></svg>`;
}
function vLucky() {
  const people = luckyPeople();
  if (people.length < 2)
    return `<div class="card empty-state"><div class="em">🍀</div><div class="h2" style="color:var(--g900)">조편성을 먼저 해주세요</div><div class="sub">조편성을 시작하면 참여자마다 럭키드로우 번호가 무작위로 붙어요.</div><button class="btn" style="margin-top:18px" data-a="tab" data-v="team">조편성 하러 가기</button></div>`;
  const { slots, round, doubled } = luckyOdds();
  const spinning = !!ui.lucky,
    res = ui.luckyResult;
  const resultHTML = spinning
    ? `<div class="lucky-res wait">두구두구두구… ${doubled ? '이번 판은 상품 2배!' : ''}</div>`
    : res
      ? res.r === DOUBLE
        ? `<div class="lucky-res dbl">💰 묻고 더블로 가! <small>다음 판 당첨자는 상품 2배</small></div>`
        : `<div class="lucky-res win">🎉 ${luckyNo(res.r)}번 <b>${esc(pName(res.r))}</b> ${teamOf(res.r) >= 0 ? `<small>${esc(tName(S.teams[teamOf(res.r)].id))}</small>` : ''}${res.x2 ? ' <span class="badge orange">상품 2배</span>' : ''}</div>`
      : `<div class="lucky-res">${doubled ? '🔥 이번 판은 상품 2배!' : '버튼을 눌러 돌려보세요'}</div>`;
  const list = [...people, DOUBLE]
    .map((s) => {
      const wins = S.lucky.spins.filter((x) => x.r === s).length;
      return `<div class="odd ${s === DOUBLE ? 'dbl' : ''} ${slots.includes(s) ? '' : 'off'}"><span class="no">${s === DOUBLE ? '💰' : luckyNo(s)}</span><span class="nm">${s === DOUBLE ? '묻고 더블로 가' : esc(pName(s))}${wins ? ` <span class="badge green">당첨 ${wins}</span>` : ''}</span></div>`;
    })
    .join('');
  const hist = S.lucky.spins
    .map(
      (s, i) =>
        `<li><span class="badge">${i + 1}판</span> ${s.r === DOUBLE ? '💰 묻고 더블로 가' : `${luckyNo(s.r) ?? '?'}번 ${esc(pName(s.r))}`}${s.x2 ? ' <span class="badge orange">2배</span>' : ''}</li>`
    )
    .reverse()
    .join('');
  return `<div class="lucky"><div class="card lucky-main"><div class="row between"><div><div class="h1">🍀 럭키드로우</div><div class="sub">${round}번째 판 · 칸 ${slots.length}개</div></div>
 <button class="btn sm gray" data-a="luckyReset" ${spinning ? 'disabled' : ''}>초기화</button></div>
 <div class="wheel-box"><div class="pointer"></div>${wheelSVG(slots)}</div>
 ${resultHTML}
 <button class="btn lg block" data-a="luckySpin" ${spinning ? 'disabled' : ''}>${spinning ? '돌아가는 중…' : '🎡 돌리기'}</button></div>
 <div class="card lucky-side"><div class="h2">참가 번호</div><div class="odds">${list}</div>
 ${hist ? `<div class="h2" style="margin-top:22px">당첨 기록</div><ol class="lucky-hist">${hist}</ol>` : ''}</div></div>${res?.show ? celebrateHTML(res) : ''}`;
}
function celebrateHTML(res) {
  const ti = teamOf(res.r);
  const body =
    res.r === DOUBLE
      ? `<div class="cel-no dbl">💰</div><div class="cel-name">묻고 더블로 가!</div><div class="cel-sub">다음 판 당첨자는 상품 2배</div>`
      : `<div class="cel-no">${luckyNo(res.r)}</div><div class="cel-name">${esc(pName(res.r))}</div>${ti >= 0 ? `<div class="cel-sub">${esc(tName(S.teams[ti].id))}</div>` : ''}${res.x2 ? '<div class="cel-x2">상품 2배</div>' : ''}`;
  return `<div class="celebrate" data-a="luckyClose"><div class="cel-card"><div class="cel-t">🎉 축하합니다! 🎉</div>${body}<div class="cel-hint">아무 곳이나 누르면 닫혀요</div></div></div>`;
}
function luckyClose() {
  if (ui.luckyResult) ui.luckyResult.show = false;
  render();
}
