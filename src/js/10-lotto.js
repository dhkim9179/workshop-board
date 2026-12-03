/* ---------- 로또 추첨 (조편성) ----------
   남은 추첨 대상(S.draw.pool)이 이름 공이 되어 추첨기 안에서 섞여요.
   한 라운드에 조마다 한 명씩, 1조부터 차례로 공을 하나씩 뽑아요. 뽑히는 공은 그 순간 출구에 가장 가까운 공이에요.
   공의 위치·속도는 화면 효과일 뿐이라 저장하지 않아요(ui.lotto). */
const SPEEDS = {
  slow: { label: '느리게', ms: 3400 },
  normal: { label: '보통', ms: 2300 },
  fast: { label: '빠르게', ms: 1300 },
};
const RUSH_MS = 700;
const DRUM_H = 440;
function lottoState() {
  if (!ui.lotto) ui.lotto = { balls: [], mix: false, rising: null, out: [], turn: null, raf: 0 };
  return ui.lotto;
}
function lottoGeom(cv) {
  const W = cv.clientWidth,
    R = Math.min(W / 2 - 16, DRUM_H / 2 - 34);
  return { W, H: DRUM_H, cx: W / 2, cy: DRUM_H / 2 + 14, R };
}
function ballRadius(R, n) {
  return Math.max(9, Math.min(34, (R * 0.78) / Math.sqrt(Math.max(1, n))));
}
function syncBalls(L, g) {
  const pool = new Set(S.draw.pool),
    have = new Set(L.balls.map((b) => b.id));
  L.balls = L.balls.filter((b) => pool.has(b.id) || b === L.rising?.ball);
  S.draw.pool
    .filter((id) => !have.has(id))
    .forEach((id) => {
      const a = Math.random() * Math.PI * 2,
        d = Math.random() * g.R * 0.6;
      L.balls.push({
        id,
        x: g.cx + Math.cos(a) * d,
        y: g.cy + Math.sin(a) * d,
        vx: 0,
        vy: 0,
        col: COLORS[Math.floor(Math.random() * COLORS.length)],
      });
    });
}
function stepBalls(L, g, r) {
  const free = L.balls.filter((b) => b !== L.rising?.ball),
    kick = L.mix ? 1.6 : 0.05;
  for (const b of free) {
    b.vy += 0.35;
    b.vx += (Math.random() - 0.5) * kick;
    b.vy += (Math.random() - 0.5) * kick;
    if (L.mix && b.y > g.cy + g.R * 0.35) b.vy -= Math.random() * 2.2;
    b.vx *= 0.985;
    b.vy *= 0.985;
    b.x += b.vx;
    b.y += b.vy;
    const dx = b.x - g.cx,
      dy = b.y - g.cy,
      d = Math.hypot(dx, dy),
      lim = g.R - r - 3;
    if (d > lim) {
      const nx = dx / d,
        ny = dy / d,
        dot = b.vx * nx + b.vy * ny;
      b.x = g.cx + nx * lim;
      b.y = g.cy + ny * lim;
      if (dot > 0) {
        b.vx -= 1.7 * dot * nx;
        b.vy -= 1.7 * dot * ny;
      }
    }
  }
  for (let i = 0; i < free.length; i++)
    for (let j = i + 1; j < free.length; j++) {
      const a = free[i],
        b = free[j],
        dx = b.x - a.x,
        dy = b.y - a.y,
        d = Math.hypot(dx, dy) || 0.01,
        o = 2 * r - d;
      if (o <= 0) continue;
      const nx = dx / d,
        ny = dy / d;
      a.x -= (nx * o) / 2;
      a.y -= (ny * o) / 2;
      b.x += (nx * o) / 2;
      b.y += (ny * o) / 2;
      const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rel < 0) {
        a.vx += rel * nx * 0.9;
        a.vy += rel * ny * 0.9;
        b.vx -= rel * nx * 0.9;
        b.vy -= rel * ny * 0.9;
      }
    }
  const R = L.rising;
  if (R) {
    const u = Math.min(1, (performance.now() - R.t0) / R.ms),
      e = 1 - (1 - u) ** 3;
    R.ball.x = R.x0 + (g.cx - R.x0) * e;
    R.ball.y = R.y0 + (g.cy - g.R - r * 0.2 - R.y0) * e;
  }
}
function paintBall(c, b, r, big) {
  const gr = c.createRadialGradient(b.x - r * 0.35, b.y - r * 0.4, r * 0.1, b.x, b.y, r);
  gr.addColorStop(0, '#fff');
  gr.addColorStop(0.25, b.col);
  gr.addColorStop(1, b.col);
  c.beginPath();
  c.arc(b.x, b.y, r, 0, Math.PI * 2);
  c.fillStyle = gr;
  c.fill();
  if (big) {
    c.lineWidth = 4;
    c.strokeStyle = '#fff';
    c.stroke();
  }
  if (r < 13) return;
  const nm = pName(b.id),
    label = r < 22 ? initial(nm) : nm;
  c.fillStyle = '#fff';
  c.font = `700 ${Math.round(Math.min(r * 0.62, (r * 1.7) / Math.max(2, [...label].length) * 1.15))}px Pretendard,'Malgun Gothic',sans-serif`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineWidth = 3;
  c.strokeStyle = 'rgba(0,0,0,.25)';
  c.strokeText(label, b.x, b.y + 1);
  c.fillText(label, b.x, b.y + 1);
}
function paintDrum(cv, L, g, r) {
  const dpr = devicePixelRatio || 1;
  if (cv.width !== Math.round(g.W * dpr)) cv.width = Math.round(g.W * dpr);
  if (cv.height !== Math.round(g.H * dpr)) cv.height = Math.round(g.H * dpr);
  const c = cv.getContext('2d');
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, g.W, g.H);
  c.fillStyle = '#c9d2dc';
  c.fillRect(g.cx - 26, g.cy - g.R - 30, 52, 30);
  const glass = c.createRadialGradient(g.cx - g.R * 0.3, g.cy - g.R * 0.4, g.R * 0.1, g.cx, g.cy, g.R);
  glass.addColorStop(0, 'rgba(255,255,255,.95)');
  glass.addColorStop(1, 'rgba(214,228,245,.9)');
  c.beginPath();
  c.arc(g.cx, g.cy, g.R, 0, Math.PI * 2);
  c.fillStyle = glass;
  c.fill();
  c.lineWidth = 6;
  c.strokeStyle = '#b0c4de';
  c.stroke();
  L.balls.filter((b) => b !== L.rising?.ball).forEach((b) => paintBall(c, b, r));
  if (L.rising) paintBall(c, L.rising.ball, r * 1.25, true);
  c.beginPath();
  c.ellipse(g.cx - g.R * 0.45, g.cy - g.R * 0.55, g.R * 0.22, g.R * 0.08, -0.6, 0, Math.PI * 2);
  c.fillStyle = 'rgba(255,255,255,.55)';
  c.fill();
  c.fillStyle = '#8b95a1';
  c.fillRect(g.cx - 60, g.cy + g.R - 4, 120, 26);
}
// 추첨 화면이 떠 있는 동안만 돌아요. 화면이 다시 그려져도 캔버스를 매번 새로 찾아요.
function lottoLoop() {
  const L = lottoState();
  if (L.raf) return;
  const frame = () => {
    const cv = $('#lotto');
    if (!cv) return void (L.raf = 0);
    const g = lottoGeom(cv);
    syncBalls(L, g);
    const r = ballRadius(g.R, L.balls.length);
    stepBalls(L, g, r);
    paintDrum(cv, L, g, r);
    L.raf = requestAnimationFrame(frame);
  };
  L.raf = requestAnimationFrame(frame);
}
async function drawBall(ms) {
  const L = lottoState(),
    cv = $('#lotto'),
    g = cv && lottoGeom(cv);
  L.mix = true;
  sfxRoll((ms * 0.55) / 1000);
  await sleep(ms * 0.55);
  const pool = new Set(S.draw.pool),
    top = g ? g.cy - g.R : 0;
  const ball = L.balls
    .filter((b) => pool.has(b.id))
    .reduce((best, b) => (!best || b.y - top < best.y - top ? b : best), null) || { id: pick(S.draw.pool), x: 0, y: 0 };
  L.mix = false;
  L.rising = { ball, x0: ball.x, y0: ball.y, t0: performance.now(), ms: ms * 0.3 };
  tone(660, 0.12, 'triangle', 0.1);
  await sleep(ms * 0.35);
  L.rising = null;
  L.balls = L.balls.filter((b) => b !== ball);
  return ball.id;
}
// 마지막 라운드처럼 남은 인원이 조 수보다 적으면 인원이 적은 조 중에서 무작위로 받아요.
function roundTargets(k) {
  const n = S.teams.length;
  if (k >= n) return [...Array(n).keys()];
  const byLoad = shuffle([...Array(n).keys()]).sort(
    (a, b) => S.teams[a].members.length - S.teams[b].members.length
  );
  return byLoad.slice(0, k).sort((a, b) => a - b);
}
async function runRound(fast) {
  if (ui.anim || S.draw.status !== 'drawing' || !S.draw.pool.length) return;
  const L = lottoState();
  ui.anim = true;
  L.out = [];
  render();
  const ms = fast ? RUSH_MS : SPEEDS[S.drawSpeed || 'normal'].ms;
  try {
    for (const ti of roundTargets(Math.min(S.teams.length, S.draw.pool.length))) {
      L.turn = ti;
      render();
      const id = await drawBall(ms);
      S.teams[ti].members.push(id);
      S.draw.pool = S.draw.pool.filter((x) => x !== id);
      L.out.push({ id, ti });
      ui.newIds.add(id);
      sfxPop();
      save();
      await sleep(fast ? 150 : 450);
    }
    S.draw.round++;
    setTimeout(sfxDing, 150);
  } finally {
    ui.anim = false;
    L.turn = null;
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
    await runRound(true);
    if (S.draw.pool.length) await sleep(500);
  }
}
function lottoTray() {
  const L = lottoState(),
    cells = S.teams.map((t, i) => {
      const hit = L.out.find((o) => o.ti === i),
        on = L.turn === i;
      return `<div class="lt-row ${on ? 'on' : ''}"><span class="lt-team" style="background:${color(i)}">${esc(t.name || `${i + 1}조`)}</span>${hit ? `<span class="lt-ball" style="--c:${color(i)}">${esc(pName(hit.id))}</span>` : `<span class="lt-wait">${on ? '추첨 중…' : ''}</span>`}</div>`;
    });
  return `<div class="lt-tray"><div class="lt-h">이번 라운드</div>${cells.join('')}</div>`;
}
