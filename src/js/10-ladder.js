/* ---------- 사다리 ---------- */
const SPEEDS = {
  slow: { label: '느리게', sec: 16 },
  normal: { label: '보통', sec: 11 },
  fast: { label: '빠르게', sec: 6 },
};
function makeLadder(n) {
  for (let attempt = 0; attempt < 30; attempt++) {
    const slantP = attempt < 20 ? 0.5 : 0,
      rungs = [],
      ends = Array.from({ length: n }, () => []);
    const free = (col, y) => ends[col].every((v) => Math.abs(v - y) > 0.028);
    for (let i = 0; i < n - 1; i++) {
      const gap = [],
        target = 9 + Math.floor(Math.random() * 5);
      let tries = 0;
      while (gap.length < target && tries++ < 800) {
        const a = 0.03 + Math.random() * 0.94;
        let b = a;
        if (Math.random() < slantP)
          b = Math.min(
            0.97,
            Math.max(0.03, a + (Math.random() < 0.5 ? -1 : 1) * (0.04 + Math.random() * 0.1))
          );
        const lo = Math.min(a, b) - 0.022,
          hi = Math.max(a, b) + 0.022;
        if (gap.some((r) => hi > Math.min(r.a, r.b) && lo < Math.max(r.a, r.b))) continue;
        if (!free(i, a) || !free(i + 1, b)) continue;
        gap.push({ i, a, b });
        ends[i].push(a);
        ends[i + 1].push(b);
      }
      rungs.push(...gap);
    }
    const paths = [],
      map = [];
    let bad = false;
    for (let s = 0; s < n && !bad; s++) {
      let c = s,
        y = 0,
        g = 0;
      const pts = [[c, 0]];
      while (g++ < 400) {
        let best = null,
          by = 2,
          side = 0;
        for (const r of rungs) {
          if (r.i === c && r.a > y + 1e-9 && r.a < by) {
            by = r.a;
            best = r;
            side = 0;
          } else if (r.i === c - 1 && r.b > y + 1e-9 && r.b < by) {
            by = r.b;
            best = r;
            side = 1;
          }
        }
        if (!best) break;
        if (side === 0) {
          pts.push([c, best.a]);
          c++;
          y = best.b;
        } else {
          pts.push([c, best.b]);
          c--;
          y = best.a;
        }
        pts.push([c, y]);
      }
      if (g >= 400) bad = true;
      pts.push([c, 1]);
      paths.push(pts);
      map.push(c);
    }
    if (!bad && new Set(map).size === n) return { n, rungs, paths, map };
  }
}
function rr(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}
function pill(c, x, y, text, bg, fg, maxW) {
  c.font = '700 14px Pretendard,"Malgun Gothic",sans-serif';
  let t = text;
  while (c.measureText(t).width > maxW - 20 && t.length > 1) t = t.slice(0, -1);
  if (t !== text) t = t.slice(0, -1) + '…';
  const w = Math.max(44, c.measureText(t).width + 22),
    h = 32;
  rr(c, x - w / 2, y - h / 2, w, h, 11);
  c.fillStyle = bg;
  c.fill();
  c.fillStyle = fg;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(t, x, y + 1);
}
function drawLadder() {
  const cv = $('#ladder');
  if (!cv) return null;
  const L = ui.ladder;
  const dpr = window.devicePixelRatio || 1;
  const W = cv.clientWidth,
    H = cv.clientHeight;
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
  }
  const c = cv.getContext('2d');
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, W, H);
  if (!L) return null;
  const n = L.n,
    pad = Math.min(80, W / (n * 2)),
    X = (i) => (n === 1 ? W / 2 : pad + (i * (W - 2 * pad)) / (n - 1)),
    colW = n === 1 ? W : (W - 2 * pad) / (n - 1);
  const top = 56,
    bot = H - 96,
    Y = (f) => top + f * (bot - top);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.strokeStyle = '#D1D6DB';
  c.lineWidth = 4;
  for (let i = 0; i < n; i++) {
    c.beginPath();
    c.moveTo(X(i), top);
    c.lineTo(X(i), bot);
    c.stroke();
  }
  for (const r of L.rungs) {
    c.beginPath();
    c.moveTo(X(r.i), Y(r.a));
    c.lineTo(X(r.i + 1), Y(r.b));
    c.stroke();
  }
  let passed = 0,
    arrived = 0,
    maxLen = 0;
  const heads = [],
    done = {};
  L.tops.forEach((id, s) => {
    if (!id) return;
    const pts = L.paths[s].map(([ci, f]) => [X(ci), Y(f)]),
      seg = [];
    let tot = 0;
    for (let k = 0; k < pts.length - 1; k++) {
      const d = Math.hypot(pts[k + 1][0] - pts[k][0], pts[k + 1][1] - pts[k][1]);
      seg.push(d);
      tot += d;
    }
    maxLen = Math.max(maxLen, tot);
    let rem = Math.min(L.dist, tot),
      head = pts[0];
    c.strokeStyle = L.cols[s];
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(...pts[0]);
    for (let k = 0; k < seg.length && rem > 0; k++) {
      if (rem >= seg[k]) {
        c.lineTo(...pts[k + 1]);
        head = pts[k + 1];
        rem -= seg[k];
        passed++;
      } else {
        const t = rem / seg[k];
        head = [pts[k][0] + (pts[k + 1][0] - pts[k][0]) * t, pts[k][1] + (pts[k + 1][1] - pts[k][1]) * t];
        c.lineTo(...head);
        rem = 0;
      }
    }
    if (L.dist > 0) c.stroke();
    if (L.dist >= tot) {
      arrived++;
      done[L.map[s]] = [id, L.cols[s]];
    } else if (L.dist > 0) heads.push([head, L.cols[s]]);
  });
  L.maxLen = maxLen;
  heads.forEach(([p, col]) => {
    c.beginPath();
    c.arc(p[0], p[1], 11, 0, Math.PI * 2);
    c.fillStyle = '#fff';
    c.fill();
    c.beginPath();
    c.arc(p[0], p[1], 8, 0, Math.PI * 2);
    c.fillStyle = col;
    c.fill();
  });
  const maxW = Math.max(50, colW - 6);
  for (let s = 0; s < n; s++) {
    const id = L.tops[s];
    const label = L.flick ? L.flick[s] : id ? pName(id) : '—';
    pill(c, X(s), top - 26, label, id ? L.cols[s] : '#E5E8EB', id ? '#fff' : '#8B95A1', maxW);
  }
  for (let t = 0; t < n; t++) {
    const tm = S.teams[t];
    c.beginPath();
    c.arc(X(t), bot, 5, 0, Math.PI * 2);
    c.fillStyle = color(t);
    c.fill();
    pill(c, X(t), bot + 26, tm ? tm.name || `${t + 1}조` : `${t + 1}조`, '#fff', color(t), maxW);
    if (done[t]) pill(c, X(t), bot + 66, '✓ ' + pName(done[t][0]), done[t][1], '#fff', maxW);
  }
  return { passed, arrived };
}
function flicker(dur, pool) {
  return new Promise((res) => {
    const t0 = performance.now();
    const iv = setInterval(() => {
      ui.ladder.flick = ui.ladder.tops.map((id) =>
        id ? pName(pool[Math.floor(Math.random() * pool.length)]) : '—'
      );
      drawLadder();
      if (performance.now() - t0 > dur) {
        clearInterval(iv);
        ui.ladder.flick = null;
        drawLadder();
        res();
      }
    }, 70);
  });
}
/* 모든 줄이 같은 속도로 내려가서, 짧은 길은 먼저 도착해요 */
function animate(sec) {
  return new Promise((res) => {
    const L = ui.ladder;
    L.dist = 0;
    drawLadder();
    const t0 = performance.now();
    let lp = 0,
      la = 0;
    const step = (t) => {
      const e = (t - t0) / 1000;
      L.dist = ((L.maxLen || 1500) * e) / sec;
      const r = drawLadder() || { passed: lp, arrived: la };
      if (r.passed > lp) {
        sfxTick(r.passed);
        lp = r.passed;
      }
      if (r.arrived > la) {
        for (let k = la; k < r.arrived; k++) sfxPop((k - la) * 0.06);
        la = r.arrived;
      }
      if (e < sec + 0.05) requestAnimationFrame(step);
      else res();
    };
    requestAnimationFrame(step);
  });
}
function setDrawBtns(dis) {
  document
    .querySelectorAll('[data-a=round],[data-a=roundAll],[data-a=resetTeams],[data-a=lspeed]')
    .forEach((b) => (b.disabled = dis));
}
async function runRound(fast) {
  if (ui.anim || S.draw.status !== 'drawing') return;
  const pool = S.draw.pool.slice();
  if (!pool.length) return;
  ui.anim = true;
  setDrawBtns(true);
  const n = S.teams.length,
    picks = shuffle(pool).slice(0, Math.min(n, pool.length)),
    tops = Array(n).fill(null),
    cols = shuffle([...Array(n).keys()]);
  picks.forEach((id, k) => (tops[cols[k]] = id));
  const lad = makeLadder(n);
  const pc = shuffle(COLORS.slice(0, n));
  ui.ladder = { ...lad, tops, dist: 0, flick: null, cols: tops.map((_, i) => pc[i % pc.length]) };
  document.querySelector('.ladder-empty')?.remove();
  try {
    if (!fast) {
      sfxRoll(1.1);
      await flicker(1100, pool);
    } else drawLadder();
    await animate(fast ? 2.8 : SPEEDS[S.ladderSpeed || 'normal'].sec);
    ui.ladder.dist = Infinity;
    tops.forEach((id, s) => {
      if (id) {
        S.teams[lad.map[s]].members.push(id);
        ui.newIds.add(id);
      }
    });
    S.draw.pool = S.draw.pool.filter((id) => !picks.includes(id));
    S.draw.round++;
    setTimeout(sfxDing, 150);
  } finally {
    ui.anim = false;
  }
  save();
  if (!S.draw.pool.length) {
    setTimeout(() => {
      sfxFanfare();
      confetti();
    }, 350);
  }
}
async function runAll() {
  while (S.draw.status === 'drawing' && S.draw.pool.length) {
    await runRound(true);
    if (S.draw.pool.length) await sleep(700);
  }
}
