/* ---------- 렌더 ---------- */
const gameCount = (tab) => {
  const n = S.games.filter((g) => gameTab(g.mode) === tab).length;
  return n ? `<span class="cnt">${n}</span>` : '';
};
function render() {
  const ti = $('#title');
  if (document.activeElement !== ti) ti.value = S.title;
  $('#soundBtn').textContent = S.sound ? '🔊' : '🔇';
  $('#musicBtn').classList.toggle('off', !(S.sound && S.music));
  const st = S.draw.status;
  const stLabel = {
    setup: '',
    drawing: '<span class="cnt">추첨 중</span>',
    naming: '<span class="cnt">팀명</span>',
    done: '<span class="cnt g">완료</span>',
  }[st];
  const tabs = [
    ['dash', '현황판', ''],
    ['people', '참여자', S.participants.length ? `<span class="cnt">${S.participants.length}</span>` : ''],
    ['team', '조편성', stLabel],
    ['games', '게임', gameCount('games')],
    ['quiz', '초성퀴즈', gameCount('quiz')],
    ['lucky', '럭키드로우', ''],
  ];
  $('#tabs').innerHTML = tabs
    .map(
      ([k, l, c]) =>
        `<button class="tab ${S.tab === k ? 'on' : ''}" data-a="tab" data-v="${k}">${l}${c}</button>`
    )
    .join('');
  $('#main').innerHTML = { dash: vDash, people: vPeople, team: vTeam, games: vGames, quiz: vGames, lucky: vLucky }[S.tab]();
  if (S.tab === 'team' && st === 'drawing') lottoLoop();
  ui.newIds.clear();
  syncSceneBgm();
}
