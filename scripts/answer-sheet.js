/**
 * 사회자용 초성퀴즈 정답표 HTML을 만듭니다. build.js가 src/js/11-quiz-bank.js를 읽어서 호출해요.
 * 퀴즈 화면에 뜨는 "정답표 3-17"은 3번 카테고리의 17번 문제예요.
 */
function answerSheet({ catalog, cho }) {
  const esc = (s) =>
    String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const total = catalog.reduce((n, c) => n + c.items.length, 0);
  const index = catalog.map((c) => `<a href="#c${c.no}"><b>${c.no}</b> ${esc(c.name)}</a>`).join('');
  const sections = catalog
    .map(
      (c) => `<section id="c${c.no}"><h2><span class="no">${c.no}</span>${esc(c.name)} <small>${c.items.length}문제</small></h2>
<table><thead><tr><th>번호</th><th>초성</th><th>정답</th><th>힌트</th></tr></thead><tbody>
${c.items
  .map(
    (it) =>
      `<tr><td class="code">${c.no}-${it.no}</td><td class="cho">${esc(cho(it.answer))}</td><td class="ans">${esc(it.answer)}</td><td class="hint">${it.hints.map((h, i) => `${i + 1}. ${esc(h)}`).join(' · ')}</td></tr>`
  )
  .join('\n')}
</tbody></table></section>`
    )
    .join('\n');
  return `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>초성퀴즈 사회자 정답표</title>
<style>
body{margin:0;background:#f2f4f6;color:#191f28;font:15px/1.5 Pretendard,'Malgun Gothic',sans-serif}
.wrap{max-width:980px;margin:0 auto;padding:24px 16px 60px}
h1{font-size:26px;margin:0 0 4px}
.sub{color:#6b7684;margin:0 0 16px}
nav{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:20px}
nav a{background:#fff;border:1px solid #e5e8eb;border-radius:999px;padding:6px 12px;color:inherit;text-decoration:none}
nav b{color:#3182f6;margin-right:2px}
section{background:#fff;border-radius:16px;padding:18px 20px;margin-bottom:16px}
h2{font-size:20px;margin:0 0 10px;display:flex;align-items:center;gap:8px}
h2 small{font-size:13px;color:#8b95a1;font-weight:400}
.no{background:#3182f6;color:#fff;border-radius:8px;min-width:30px;text-align:center;padding:0 6px}
table{width:100%;border-collapse:collapse}
th,td{text-align:left;padding:6px 8px;border-bottom:1px solid #f2f4f6}
th{font-size:13px;color:#8b95a1;font-weight:600}
.code{font-weight:700;white-space:nowrap;width:56px}
.hint{color:#4e5968}
.cho{color:#6b7684;letter-spacing:1px}
.ans{font-weight:700}
@media print{body{background:#fff;font-size:12px}.wrap{padding:0}nav{display:none}section{padding:0;margin-bottom:14px;break-inside:avoid}th,td{padding:3px 6px;border-bottom:1px solid #ddd}}
</style></head><body><div class="wrap">
<h1>초성퀴즈 사회자 정답표</h1>
<p class="sub">카테고리 ${catalog.length}개 · 문제 ${total}개. 퀴즈 화면의 "정답표 3-17"은 3번 카테고리의 17번 문제예요. 판마다 카테고리 하나를 뽑고, 그 카테고리에서 아직 안 나온 문제가 무작위 순서로 나와요.</p>
<nav>${index}</nav>
${sections}
</div></body></html>
`;
}

if (typeof module !== 'undefined') module.exports = answerSheet;
