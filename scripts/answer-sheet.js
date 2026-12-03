/**
 * 사회자용 정답표 HTML을 만듭니다. build.js가 문제 은행과 세트를 읽어서 호출해요.
 * - quizSheet: 초성퀴즈. 카테고리마다 10문제짜리 세트 50개. 퀴즈 화면의 "3번 과자 · 12세트 4번"으로 찾아요.
 * - relaySheet: 4자 이어말하기. 사회자가 앞 두 글자를 외치면 참가자가 뒤 두 글자를 맞혀요.
 */
const esc = (s) =>
  String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const STYLE = `
body{margin:0;background:#f2f4f6;color:#191f28;font:15px/1.5 Pretendard,'Malgun Gothic',sans-serif}
.wrap{max-width:1080px;margin:0 auto;padding:24px 16px 60px}
h1{font-size:26px;margin:0 0 4px}
.sub{color:#6b7684;margin:0 0 16px}
nav{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:20px}
nav a{background:#fff;border:1px solid #e5e8eb;border-radius:999px;padding:6px 12px;color:inherit;text-decoration:none}
nav b{color:#3182f6;margin-right:2px}
.sets a{padding:2px 8px;font-size:13px}
section{background:#fff;border-radius:16px;padding:18px 20px;margin-bottom:16px}
h2{font-size:22px;margin:0 0 10px;display:flex;align-items:center;gap:8px}
h2 small{font-size:13px;color:#8b95a1;font-weight:400}
.no{background:#3182f6;color:#fff;border-radius:8px;min-width:30px;text-align:center;padding:0 6px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:12px}
.set{border:1px solid #e5e8eb;border-radius:12px;padding:10px 12px;break-inside:avoid}
h3{font-size:16px;margin:0 0 6px;color:#3182f6}
h3 small{color:#8b95a1;font-weight:400}
table{width:100%;border-collapse:collapse}
th,td{text-align:left;padding:4px 6px;border-bottom:1px solid #f2f4f6;vertical-align:top}
th{font-size:12px;color:#8b95a1;font-weight:600}
.k{font-weight:700;color:#8b95a1;width:22px}
.cho{color:#6b7684;letter-spacing:1px;white-space:nowrap}
.ans{font-weight:700}
.hint{color:#4e5968;font-size:12px}
.hint span{display:block}
.big{font-size:20px;font-weight:700;letter-spacing:2px}
.call{color:#3182f6}
@media print{body{background:#fff;font-size:11px}.wrap{padding:0}nav{display:none}section{padding:0;margin-bottom:10px}.grid{gap:6px}.set{padding:4px 6px}th,td{padding:2px 4px;border-bottom:1px solid #ddd}h2{break-after:avoid}}
`;
const page = (title, sub, nav, body) => `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<style>${STYLE}</style></head><body><div class="wrap">
<h1>${esc(title)}</h1>
<p class="sub">${sub}</p>
<nav>${nav}</nav>
${body}
</div></body></html>
`;
const setLinks = (prefix, n) =>
  `<nav class="sets">${Array.from({ length: n }, (_, i) => `<a href="#${prefix}s${i + 1}">${i + 1}</a>`).join('')}</nav>`;

function quizSheet({ catalog, sets, cho }) {
  const nav = catalog.map((c) => `<a href="#c${c.no}"><b>${c.no}</b> ${esc(c.name)}</a>`).join('');
  const body = catalog
    .map((c) => {
      const book = sets.get(c.name);
      const blocks = book
        .map(
          (set, si) => `<div class="set" id="c${c.no}s${si + 1}"><h3>${si + 1}세트 <small>${c.no}번 ${esc(c.name)}</small></h3>
<table><tbody>${set
            .map(
              (it, k) =>
                `<tr><td class="k">${k + 1}</td><td class="cho">${esc(cho(it.answer))}</td><td class="ans">${esc(it.answer)}</td><td class="hint">${it.hints.map((h, i) => `<span>${i + 1}. ${esc(h)}</span>`).join('')}</td></tr>`
            )
            .join('')}</tbody></table></div>`
        )
        .join('\n');
      return `<section id="c${c.no}"><h2><span class="no">${c.no}</span>${esc(c.name)} <small>문제 ${c.items.length}개 · ${book.length}세트</small></h2>
${setLinks(`c${c.no}`, book.length)}<div class="grid">${blocks}</div></section>`;
    })
    .join('\n');
  const total = catalog.reduce((n, c) => n + c.items.length, 0);
  return page(
    '초성퀴즈 사회자 정답표',
    `카테고리 ${catalog.length}개 · 문제 ${total}개 · 카테고리마다 10문제짜리 세트 ${sets.get(catalog[0].name).length}개. 퀴즈 화면의 "3번 과자 · 12세트 4번"은 3번 카테고리 12세트의 4번 문제예요. 판마다 세트 하나를 뽑아 1번부터 차례로 내고, 세트를 다 쓰면 다음 세트로 이어가요.`,
    nav,
    body
  );
}

function relaySheet({ sets }) {
  const nav = sets.map((_, i) => `<a href="#rs${i + 1}"><b>${i + 1}</b></a>`).join('');
  const blocks = sets
    .map(
      (set, si) => `<div class="set" id="rs${si + 1}"><h3>${si + 1}세트</h3>
<table><thead><tr><th></th><th>사회자</th><th>정답</th><th>전체</th></tr></thead><tbody>${set
        .map((w, k) => {
          const ch = [...w];
          return `<tr><td class="k">${k + 1}</td><td class="big call">${esc(ch.slice(0, 2).join(''))}</td><td class="big">${esc(ch.slice(2).join(''))}</td><td class="hint">${esc(w)}</td></tr>`;
        })
        .join('')}</tbody></table></div>`
    )
    .join('\n');
  const total = sets.reduce((n, s) => n + s.length, 0);
  return page(
    '4자 이어말하기 사회자 정답표',
    `단어 ${total}개 · 10개씩 ${sets.length}세트. 사회자가 파란 글자(앞 두 글자)를 외치면 참가자가 뒤 두 글자를 외쳐요.`,
    nav,
    `<section><div class="grid">${blocks}</div></section>`
  );
}

module.exports = { quizSheet, relaySheet };
