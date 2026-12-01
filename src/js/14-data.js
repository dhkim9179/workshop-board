/* ---------- 데이터 ---------- */
function exportData() {
  const blob = new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `워크샵현황판_${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast('백업 파일을 저장했어요');
}
$('#importFile').addEventListener('change', (e) => {
  const f = e.target.files[0];
  if (!f) return;
  const r = new FileReader();
  r.onload = () => {
    try {
      const d = JSON.parse(r.result);
      if (!Array.isArray(d.participants)) throw 0;
      S = Object.assign(defaultState(), d);
      S.draw = Object.assign(defaultState().draw, d.draw || {});
      S.games.forEach((g) => {
        if (!g.mode) g.mode = g.bracket ? 'bracket' : 'manual';
        g.links = g.links || [];
        if (g.quiz === undefined) g.quiz = null;
        if (g.quiz && !g.quiz.winners)
          Object.assign(g.quiz, {
            idx: 0,
            revealed: false,
            hint: 0,
            finished: false,
            winners: [],
            wrongs: {},
            noWin: [],
            ch: null,
          });
      });
      ui.ladder = null;
      ui.gameId = null;
      upgradeQuizzes();
      save();
      toast('불러왔어요');
    } catch (err) {
      toast('올바른 백업 파일이 아니에요');
    }
  };
  r.readAsText(f);
  e.target.value = '';
});
