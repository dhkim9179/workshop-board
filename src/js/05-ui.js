/* ---------- 공통 UI ---------- */
function toast(msg) {
  const b = $('#toastBox');
  b.innerHTML = `<div class="toast">${esc(msg)}</div>`;
  clearTimeout(toast.t);
  toast.t = setTimeout(() => (b.innerHTML = ''), 2200);
}
function openModal(html) {
  $('#modal').innerHTML =
    `<div class="modal-bg" data-a="bgClose"><div class="sheet" role="dialog" aria-modal="true">${html}</div></div>`;
}
function closeModal() {
  $('#modal').innerHTML = '';
  ui.draft = null;
}
let confirmCb = null;
function confirmBox(title, body, okLabel, cb, danger = true) {
  confirmCb = cb;
  openModal(
    `<div class="h2">${esc(title)}</div><div class="sub" style="margin-top:10px">${esc(body)}</div><div class="row" style="margin-top:26px;flex-wrap:nowrap"><button class="btn gray" style="flex:1" data-a="closeModal">취소</button><button class="btn ${danger ? 'red' : ''}" style="flex:1" data-a="confirmOk">${esc(okLabel)}</button></div>`
  );
}
function confetti() {
  const cv = document.createElement('canvas');
  cv.className = 'confetti';
  document.body.appendChild(cv);
  const W = (cv.width = innerWidth),
    H = (cv.height = innerHeight),
    c = cv.getContext('2d');
  const ps = Array.from({ length: 200 }, () => ({
    x: W / 2 + (Math.random() - 0.5) * W * 0.5,
    y: H * 0.4,
    vx: (Math.random() - 0.5) * 18,
    vy: -Math.random() * 17 - 6,
    s: 6 + Math.random() * 7,
    r: Math.random() * 6,
    vr: (Math.random() - 0.5) * 0.35,
    col: COLORS[Math.floor(Math.random() * 10)],
  }));
  const t0 = performance.now();
  (function f(t) {
    const e = t - t0;
    c.clearRect(0, 0, W, H);
    for (const p of ps) {
      p.vy += 0.42;
      p.vx *= 0.99;
      p.x += p.vx;
      p.y += p.vy;
      p.r += p.vr;
      c.save();
      c.translate(p.x, p.y);
      c.rotate(p.r);
      c.globalAlpha = Math.max(0, 1 - e / 3200);
      c.fillStyle = p.col;
      c.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * 0.6);
      c.restore();
    }
    if (e < 3200) requestAnimationFrame(f);
    else cv.remove();
  })(t0);
}
