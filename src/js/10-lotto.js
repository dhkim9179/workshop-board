/* ---------- 팀원 추첨 ---------- */
// 조장이 1조부터 돌아가며 추첨기에서 공을 하나씩 뽑아요. 공 하나가 남은 참여자 한 명이에요.
// 공 좌표는 추첨기 중심이 (0,0), 반지름이 1인 단위로 계산해요.
const SPEEDS = {
  slow: { label: '느리게', sec: 5 },
  normal: { label: '보통', sec: 3 },
  fast: { label: '빠르게', sec: 1.5 },
};
// 조원이 가장 적은 조가 다음 차례예요. 같으면 번호가 빠른 조부터.
function nextTeam() {
  let best = 0;
  S.teams.forEach((t, i) => {
    if (t.members.length < S.teams[best].members.length) best = i;
  });
  return best;
}
function lottoSync() {
  const L = (ui.lotto ||= { balls: new Map(), blow: 0, out: null, last: null, raf: 0 });
  const pool = new Set(S.draw.pool);
  for (const id of L.balls.keys()) if (!pool.has(id)) L.balls.delete(id);
  for (const id of S.draw.pool)
    if (!L.balls.has(id) && L.out?.id !== id) {
      const a = Math.random() * Math.PI * 2,
        d = Math.random() * 0.6;
      L.balls.set(id, {
        id,
        x: Math.cos(a) * d,
        y: Math.sin(a) * d,
        vx: 0,
        vy: 0,
        col: color(Math.floor(Math.random() * 10)),
      });
    }
  return L;
}
const ballR = (n) => Math.min(0.17, Math.max(0.075, Math.sqrt(0.28 / Math.max(n, 1))));
function lottoStep(L, dt) {
  const B = [...L.balls.values()],
    rb = ballR(B.length);
  for (const b of B) {
    b.vy += 3 * dt;
    if (L.blow) {
      b.vx += (Math.random() - 0.5) * 40 * dt;
      b.vy += (Math.random() - 0.5) * 40 * dt - (b.y > 0.2 ? 16 * dt : 0);
    } else {
      b.vx *= 1 - 1.5 * dt;
      b.vy *= 1 - 1.5 * dt;
    }
    const sp = Math.hypot(b.vx, b.vy);
    if (sp > 4) {
      b.vx *= 4 / sp;
      b.vy *= 4 / sp;
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
  }
  for (let i = 0; i < B.length; i++)
    for (let j = i + 1; j < B.length; j++) {
      const p = B[i],
        q = B[j],
        dx = q.x - p.x,
        dy = q.y - p.y,
        d = Math.hypot(dx, dy);
      if (d >= 2 * rb || d === 0) continue;
      const nx = dx / d,
        ny = dy / d,
        o = (2 * rb - d) / 2;
      p.x -= nx * o;
      p.y -= ny * o;
      q.x += nx * o;
      q.y += ny * o;
      const vn = (q.vx - p.vx) * nx + (q.vy - p.vy) * ny;
      if (vn < 0) {
        const k = 0.9 * vn;
        p.vx += k * nx;
        p.vy += k * ny;
        q.vx -= k * nx;
        q.vy -= k * ny;
      }
    }
  // 벽 처리는 공끼리 밀어낸 다음에 해야 공이 유리 밖으로 삐져나가지 않아요
  for (const b of B) {
    const d = Math.hypot(b.x, b.y);
    if (d <= 1 - rb) continue;
    const nx = b.x / d,
      ny = b.y / d,
      vn = b.vx * nx + b.vy * ny;
    b.x = nx * (1 - rb);
    b.y = ny * (1 - rb);
    if (vn > 0) {
      b.vx -= 1.6 * vn * nx;
      b.vy -= 1.6 * vn * ny;
    }
  }
}
function drawBall(c, x, y, r, col, text) {
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, '#fff');
  g.addColorStop(0.25, col);
  g.addColorStop(1, col);
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fillStyle = g;
  c.fill();
  c.beginPath();
  c.arc(x, y, r * 0.66, 0, Math.PI * 2);
  c.fillStyle = '#fff';
  c.fill();
  let fs = r * (text.length > 2 ? 0.5 : 0.62);
  c.font = `800 ${fs}px Pretendard,"Malgun Gothic",sans-serif`;
  while (c.measureText(text).width > r * 1.2 && fs > 8)
    c.font = `800 ${(fs -= 1)}px Pretendard,"Malgun Gothic",sans-serif`;
  c.fillStyle = '#191F28';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(text, x, y + 1);
}
function drawLotto(cv, L, now) {
  const dpr = window.devicePixelRatio || 1,
    W = cv.clientWidth,
    H = cv.clientHeight;
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
  }
  const c = cv.getContext('2d');
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, W, H);
  const R = Math.min(H * 0.38, W * 0.26),
    cx = W * 0.36,
    cy = H * 0.46,
    tx = W * 0.74,
    bigR = Math.min(H * 0.22, W * 0.13),
    rb = ballR(L.balls.size) * R;
  // 받침대
  c.fillStyle = '#D1D6DB';
  c.beginPath();
  c.moveTo(cx - R * 0.35, cy + R * 0.9);
  c.lineTo(cx + R * 0.35, cy + R * 0.9);
  c.lineTo(cx + R * 0.6, H - 14);
  c.lineTo(cx - R * 0.6, H - 14);
  c.closePath();
  c.fill();
  // 유리 추첨기
  const g = c.createRadialGradient(cx - R * 0.3, cy - R * 0.4, R * 0.1, cx, cy, R);
  g.addColorStop(0, '#FFFFFF');
  g.addColorStop(1, '#E8F0FE');
  c.beginPath();
  c.arc(cx, cy, R, 0, Math.PI * 2);
  c.fillStyle = g;
  c.fill();
  c.fillStyle = '#C9D6E8';
  c.fillRect(cx - rb * 1.3, cy - R - 26, rb * 2.6, 30);
  for (const b of L.balls.values()) drawBall(c, cx + b.x * R, cy + b.y * R, rb, b.col, initial(pName(b.id)));
  c.lineWidth = 6;
  c.strokeStyle = '#C9D6E8';
  c.beginPath();
  c.arc(cx, cy, R, 0, Math.PI * 2);
  c.stroke();
  c.beginPath();
  c.arc(cx, cy, R * 0.92, -2.4, -1.9);
  c.strokeStyle = 'rgba(255,255,255,.9)';
  c.stroke();
  // 나오는 공: 추첨기 입구로 올라간 뒤 오른쪽 받침으로 날아가며 커져요
  const O = L.out;
  if (O) {
    const p = Math.min(1, (now - O.t0) / O.dur),
      ex = cx,
      ey = cy - R - 18;
    let x, y, r;
    if (p < 0.35) {
      const k = p / 0.35;
      x = cx + O.x * R + (ex - cx - O.x * R) * k;
      y = cy + O.y * R + (ey - cy - O.y * R) * k;
      r = rb;
    } else {
      const k = (p - 0.35) / 0.65,
        e = 1 - (1 - k) ** 3,
        mx = (ex + tx) / 2,
        my = ey - R * 0.5;
      x = (1 - e) ** 2 * ex + 2 * (1 - e) * e * mx + e * e * tx;
      y = (1 - e) ** 2 * ey + 2 * (1 - e) * e * my + e * e * cy;
      r = rb + (bigR - rb) * e;
    }
    drawBall(c, x, y, r, O.col, p < 0.35 ? initial(pName(O.id)) : pName(O.id));
  } else if (L.last) {
    drawBall(c, tx, cy, bigR, L.last.col, pName(L.last.id));
    const tm = S.teams[L.last.team];
    const tn = tm ? tm.name || `${L.last.team + 1}조` : '';
    pill(c, tx, cy + bigR + 34, `${tn} 합류!`, color(L.last.team), '#fff', bigR * 2.4);
  } else {
    c.setLineDash([8, 8]);
    c.lineWidth = 3;
    c.strokeStyle = '#D1D6DB';
    c.beginPath();
    c.arc(tx, cy, bigR, 0, Math.PI * 2);
    c.stroke();
    c.setLineDash([]);
    c.fillStyle = '#8B95A1';
    c.font = '700 16px Pretendard,"Malgun Gothic",sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(S.draw.pool.length ? '뽑힌 공이 여기로 나와요' : '추첨이 끝났어요', tx, cy);
  }
}
function pill(c, x, y, text, bg, fg, maxW) {
  c.font = '700 16px Pretendard,"Malgun Gothic",sans-serif';
  let t = text;
  while (c.measureText(t).width > maxW - 24 && t.length > 1) t = t.slice(0, -1);
  if (t !== text) t = t.slice(0, -1) + '…';
  const w = c.measureText(t).width + 28,
    h = 36;
  c.beginPath();
  c.roundRect(x - w / 2, y - h / 2, w, h, 12);
  c.fillStyle = bg;
  c.fill();
  c.fillStyle = fg;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(t, x, y + 1);
}
// 조편성 화면이 떠 있는 동안 계속 돌아요. 화면이 다시 그려져도 새 캔버스를 찾아서 그려요.
function lottoLoop() {
  const L = lottoSync();
  if (L.raf) return;
  let prev = performance.now();
  const f = (t) => {
    const cv = $('#lotto');
    if (!cv || ui.lotto !== L) return void (L.raf = 0);
    lottoStep(L, Math.min(0.033, (t - prev) / 1000));
    prev = t;
    drawLotto(cv, L, t);
    L.raf = requestAnimationFrame(f);
  };
  L.raf = requestAnimationFrame(f);
}
function setDrawBtns(dis) {
  document
    .querySelectorAll('[data-a=lottoPick],[data-a=lottoAll],[data-a=resetTeams],[data-a=lspeed]')
    .forEach((b) => (b.disabled = dis));
}
async function runPick(fast) {
  if (ui.anim || S.draw.status !== 'drawing' || !S.draw.pool.length) return;
  ui.anim = true;
  setDrawBtns(true);
  const L = lottoSync(),
    ti = nextTeam(),
    mix = fast ? 0.8 : SPEEDS[S.drawSpeed || 'normal'].sec;
  L.last = null;
  try {
    L.blow = 1;
    sfxRoll(mix);
    await sleep(mix * 1000);
    L.blow = 0;
    const id = S.draw.pool[Math.floor(Math.random() * S.draw.pool.length)],
      b = L.balls.get(id) || { x: 0, y: 0, col: color(0) };
    L.balls.delete(id);
    L.out = { id, x: b.x, y: b.y, col: b.col, t0: performance.now(), dur: fast ? 600 : 1300 };
    sfxPop();
    await sleep(L.out.dur);
    L.out = null;
    L.last = { id, team: ti, col: b.col };
    S.teams[ti].members.push(id);
    ui.newIds.add(id);
    S.draw.pool = S.draw.pool.filter((x) => x !== id);
    sfxDing();
  } finally {
    ui.anim = false;
    L.blow = 0;
  }
  save();
  if (!S.draw.pool.length)
    setTimeout(() => {
      sfxFanfare();
      confetti();
    }, 350);
}
async function runAll() {
  while (S.draw.status === 'drawing' && S.draw.pool.length) {
    await runPick(true);
    if (S.draw.pool.length) await sleep(400);
  }
}
