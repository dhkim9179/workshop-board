/* ---------- 이벤트 ---------- */
const A = {
  tab: (el) => {
    if (S.tab !== el.dataset.v) sfxSwoosh();
    S.tab = el.dataset.v;
    ui.gameId = null;
    save();
    scrollTo(0, 0);
  },
  sound: () => {
    S.sound = !S.sound;
    save();
    renderQuiz();
    if (S.sound) sfxDing();
  },
  music: () => {
    if (!S.sound) S.sound = S.music = true;
    else S.music = !S.music;
    save();
    renderQuiz();
  },
  dspeed: (el) => {
    S.drawSpeed = el.dataset.v;
    sfxClick();
    save();
  },
  present: () => {
    const on = document.body.classList.toggle('present');
    $('#presentBtn').textContent = on ? '발표 모드 끄기' : '발표 모드';
    try {
      if (on && !document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {});
      else if (!on && document.fullscreenElement) document.exitFullscreen().catch(() => {});
    } catch (e) {}
  },
  menu: () =>
    openModal(`<div class="h2" style="margin-bottom:12px">데이터 관리</div><div class="sub" style="margin:0 0 10px">입력한 내용은 이 컴퓨터에 자동 저장돼요.</div>
 <button class="menu-item" data-a="export">💾<span>백업 파일로 저장<small>JSON 파일로 내려받아요</small></span></button>
 <button class="menu-item" data-a="import">📂<span>백업 불러오기<small>저장해둔 JSON 파일을 열어요</small></span></button>
 <button class="menu-item" data-a="resetAll" style="color:var(--red)">🗑️<span>전체 초기화<small>모든 참여자·조·게임을 지워요</small></span></button>
 <button class="btn gray block" style="margin-top:14px" data-a="closeModal">닫기</button>`),
  export: () => {
    closeModal();
    exportData();
  },
  import: () => {
    closeModal();
    $('#importFile').click();
  },
  resetAll: () =>
    confirmBox(
      '전체 초기화할까요?',
      '참여자, 조편성, 게임이 모두 지워지고 되돌릴 수 없어요.',
      '초기화',
      () => {
        const { sound, music } = S;
        S = defaultState();
        Object.assign(S, { sound, music });
        ui.lotto = null;
        ui.gameId = null;
        save();
        toast('초기화했어요');
      }
    ),
  closeModal: () => closeModal(),
  bgClose: (el, e) => {
    if (e.target === el) closeModal();
  },
  confirmOk: () => {
    const cb = confirmCb;
    confirmCb = null;
    closeModal();
    cb && cb();
  },
  sample: () => addNames(SAMPLE),
  addBulk: () => {
    const v = $('#bulk').value;
    addNames(v.split(/[\n,，]+/));
  },
  delPerson: (el) => {
    const id = el.dataset.id,
      ti = teamOf(id);
    if (ti < 0) return removePerson(id) && closeModal();
    const lead = S.teams[ti].leaderId === id;
    confirmBox(
      `${pName(id)}님을 삭제할까요?`,
      `${tName(S.teams[ti].id)}에서도 빠져요.${lead ? ' 첫 번째 조원이 조장을 이어받아요.' : ''}`,
      '삭제',
      () => removePerson(id)
    );
  },
  editPerson: (el) => {
    const id = el.dataset.id;
    openModal(
      `<div class="h2">이름 고치기</div><input id="renameIn" class="field" style="margin-top:16px" value="${esc(pName(id))}" maxlength="20"><div class="row" style="margin-top:22px;flex-wrap:nowrap"><button class="btn gray" style="flex:1" data-a="delPerson" data-id="${id}">삭제</button><button class="btn" style="flex:2" data-a="renameOk" data-id="${id}">저장</button></div>`
    );
    const f = $('#renameIn');
    f.focus();
    f.select();
  },
  renameOk: (el) => renamePerson(el.dataset.id, $('#renameIn').value) && closeModal(),
  clearPeople: () =>
    confirmBox('참여자를 모두 지울까요?', `${S.participants.length}명이 삭제돼요.`, '모두 삭제', () => {
      S.participants = [];
      S.draw.leaders = [];
      save();
    }),
  cfg: (el) => {
    const k = el.dataset.k;
    S.teamCfg[k] = clampCfg(k, S.teamCfg[k] + +el.dataset.d);
    sfxClick();
    save();
  },
  fitM: () => {
    S.teamCfg.m = clampCfg('m', Math.ceil(S.participants.length / S.teamCfg.n));
    save();
  },
  slot: (el) => {
    const i = +el.dataset.i;
    const L = ensureLeaders();
    if (L[i]) {
      L[i] = null;
    }
    ui.slot = i;
    save();
  },
  pickLeader: (el) => {
    const id = el.dataset.id,
      L = ensureLeaders(),
      j = L.indexOf(id);
    if (j >= 0) {
      L[j] = null;
      ui.slot = j;
    } else {
      let s = ui.slot;
      if (L[s]) {
        s = L.indexOf(null);
        if (s < 0) return toast('모든 조장이 정해졌어요. 바꿀 칸을 먼저 눌러주세요');
      }
      L[s] = id;
      sfxClick();
      const nx = L.findIndex((v, k) => !v && k > s);
      ui.slot = nx >= 0 ? nx : Math.max(0, L.indexOf(null));
    }
    save();
  },
  randLeaders: () => {
    const L = ensureLeaders(),
      used = new Set(L.filter(Boolean));
    const pool = shuffle(S.participants.map((p) => p.id).filter((id) => !used.has(id)));
    L.forEach((v, i) => {
      if (!v && pool.length) L[i] = pool.pop();
    });
    sfxDing();
    save();
  },
  clearLeaders: () => {
    S.draw.leaders = [];
    ui.slot = 0;
    save();
  },
  startDraw: () => {
    const L = ensureLeaders();
    if (!teamCheck().ok || L.some((x) => !x)) return;
    S.teams = L.map((lid, i) => ({ id: uid(), name: '', leaderId: lid, members: [] }));
    S.draw.pool = S.participants.map((p) => p.id).filter((id) => !L.includes(id));
    S.draw.round = 0;
    S.draw.status = S.draw.pool.length ? 'drawing' : 'naming';
    S.lucky = defaultState().lucky;
    assignLuckyNums(S.participants.map((p) => p.id));
    ui.lotto = null;
    sfxFanfare();
    save();
    scrollTo(0, 0);
  },
  round: () => runRound(false),
  roundAll: () => runAll(),
  toNaming: () => {
    S.draw.status = 'naming';
    save();
    scrollTo(0, 0);
  },
  nameOne: (el) => {
    const i = +el.dataset.i;
    const used = new Set(S.teams.map((t) => t.name));
    const c = TEAM_NAMES.filter((n) => !used.has(n));
    S.teams[i].name = c[Math.floor(Math.random() * c.length)] || `${i + 1}조`;
    sfxPop();
    save();
  },
  nameAll: () => {
    const names = shuffle(TEAM_NAMES);
    S.teams.forEach((t, i) => (t.name = names[i % names.length]));
    sfxDing();
    save();
  },
  finishNaming: () => {
    S.teams.forEach((t, i) => {
      t.name = (t.name || '').trim() || `${i + 1}조`;
    });
    S.draw.status = 'done';
    sfxFanfare();
    confetti();
    save();
    scrollTo(0, 0);
  },
  resetTeams: () => {
    const tg = S.games.filter((g) => g.type === 'team').length;
    confirmBox(
      '조편성을 처음부터 다시 할까요?',
      `지금 조 구성이 사라져요. 조장 선택은 유지돼요.${tg ? ` 팀전 게임 ${tg}개의 참가 팀 정보도 맞지 않게 돼요.` : ''}`,
      '다시 하기',
      () => {
        S.teams = [];
        S.draw = { ...S.draw, status: 'setup', pool: [], round: 0 };
        ui.lotto = null;
        save();
      }
    );
  },
  lateAssign: (el) => {
    const id = el.dataset.id;
    openModal(
      `<div class="h2">${esc(pName(id))}님을 어느 조에 넣을까요?</div><div style="margin-top:16px;display:grid;gap:8px">${S.teams.map((t, i) => `<button class="menu-item" style="background:var(--g50)" data-a="lateTo" data-id="${id}" data-i="${i}"><span class="dot" style="background:${color(i)}"></span><span>${esc(t.name || `${i + 1}조`)}<small>${1 + t.members.length}명</small></span></button>`).join('')}<button class="menu-item" style="background:var(--g50)" data-a="lateTo" data-id="${id}" data-i="-1">🎲<span>랜덤으로 넣기<small>인원이 적은 조 중에서 골라요</small></span></button></div><button class="btn gray block" style="margin-top:14px" data-a="closeModal">취소</button>`
    );
  },
  lateTo: (el) => {
    let i = +el.dataset.i;
    if (i < 0) {
      const min = Math.min(...S.teams.map((t) => t.members.length));
      const c = S.teams.map((t, k) => k).filter((k) => S.teams[k].members.length === min);
      i = c[Math.floor(Math.random() * c.length)];
    }
    S.teams[i].members.push(el.dataset.id);
    assignLuckyNums([el.dataset.id]);
    ui.newIds.add(el.dataset.id);
    closeModal();
    sfxPop();
    save();
    toast(`${S.teams[i].name || `${i + 1}조`}에 배정했어요`);
  },
  luckySpin,
  luckyReset,
  luckyClose,
  newGame: () => openEditor(null),
  openGame: (el) => {
    ui.gameId = el.dataset.id;
    S.tab = gameTab(S.games.find((g) => g.id === ui.gameId).mode);
    save();
    scrollTo(0, 0);
  },
  back: () => {
    ui.gameId = null;
    render();
  },
  editGame: () => openEditor(S.games.find((g) => g.id === ui.gameId)),
  delGame: () => {
    const g = S.games.find((x) => x.id === ui.gameId);
    confirmBox(`'${g.name}' 게임을 삭제할까요?`, '대진표와 순위 기록도 함께 지워져요.', '삭제', () => {
      S.games = S.games.filter((x) => x.id !== g.id);
      ui.gameId = null;
      save();
      toast('삭제했어요');
    });
  },
  reshuffle: () => {
    const g = S.games.find((x) => x.id === ui.gameId);
    const doIt = () => {
      g.bracket = genBracket(g.entrants);
      if (g.quiz) g.quiz = newQuiz();
      sfxRoll(0.6);
      save();
      toast('대진을 새로 섞었어요');
    };
    if (Object.keys(g.bracket.winners).length || Object.keys(g.quiz?.matches || {}).length)
      confirmBox('대진을 다시 섞을까요?', '지금까지 입력한 승패 기록이 사라져요.', '다시 섞기', doIt);
    else doIt();
  },
  pick: (el) => {
    const g = S.games.find((x) => x.id === ui.gameId);
    const k = el.dataset.k,
      id = el.dataset.id,
      W = g.bracket.winners;
    const before = (autoRanks(g)[1] || [])[0];
    if (W[k] === id) delete W[k];
    else {
      W[k] = id;
      sfxPop();
    }
    const after = (autoRanks(g)[1] || [])[0];
    save();
    if (after && after !== before) {
      sfxFanfare();
      confetti();
      toast(`🏆 ${entName(g, after)} 우승!`);
    }
  },
  'd-mode': (el) => {
    ui.draft.mode = el.dataset.v;
    refreshEditor();
  },
  qOpen: (el) => qOpen(el.dataset.k),
  qClose: () => qClose(),
  qDraw: () => qDraw(),
  qPick: (el) => qDraw(el.dataset.v),
  qDrop: () => qDrop(),
  qBegin: () => qBegin(),
  qHint: () => qHint(),
  qPass: () => qPass(),
  qNext: () => qNext(),
  qCh: (el) => qCredit(+el.dataset.i),
  'd-type': (el) => {
    const d = ui.draft;
    if (d.type === el.dataset.v) return;
    d.type = el.dataset.v;
    d.entrants = allEntrants(d.type);
    refreshEditor();
  },
  'd-prizeAdd': () => {
    ui.draft.prizes.push('');
    ui.draft.links.push('');
    refreshEditor();
    const ins = document.querySelectorAll('[data-in=d-prize]');
    ins[ins.length - 1]?.focus();
  },
  'd-prizeDel': (el) => {
    ui.draft.prizes.splice(+el.dataset.i, 1);
    ui.draft.links.splice(+el.dataset.i, 1);
    refreshEditor();
  },
  'd-ent': (el) => {
    const d = ui.draft,
      id = el.dataset.id,
      i = d.entrants.indexOf(id);
    if (i >= 0) d.entrants.splice(i, 1);
    else d.entrants.push(id);
    refreshEditor();
  },
  'd-all': () => {
    const d = ui.draft,
      all = allEntrants(d.type);
    d.entrants = d.entrants.length === all.length ? [] : all;
    refreshEditor();
  },
  saveGame: () => saveGame(),
};
function clampCfg(k, v) {
  v = parseInt(v, 10);
  if (isNaN(v)) v = k === 'n' ? 4 : 5;
  return k === 'n' ? Math.min(16, Math.max(2, v)) : Math.min(50, Math.max(1, v));
}
const IN = {
  tname: (el) => {
    S.teams[+el.dataset.i].name = el.value;
    persist();
  },
  'd-name': (el) => {
    ui.draft.name = el.value;
  },
  'd-prize': (el) => {
    ui.draft.prizes[+el.dataset.i] = el.value;
  },
  'd-link': (el) => {
    ui.draft.links[+el.dataset.i] = el.value;
  },
};
const CH = {
  cfg: (el) => {
    S.teamCfg[el.dataset.k] = clampCfg(el.dataset.k, el.value);
    save();
  },
  override: (el) => {
    const g = S.games.find((x) => x.id === ui.gameId);
    g.overrides = g.overrides || {};
    if (el.value) g.overrides[el.dataset.k] = el.value;
    else delete g.overrides[el.dataset.k];
    save();
  },
  'd-third': (el) => {
    ui.draft.thirdPlace = el.checked;
  },
  tname: () => {},
};
document.addEventListener('click', (e) => {
  if (AC?.state === 'suspended') AC.resume().catch(() => {}); // 브라우저는 첫 클릭 전까지 소리를 막아요
  if (e.target.closest('a[href]')) return;
  const el = e.target.closest('[data-a]');
  if (!el || el.disabled) return;
  const f = A[el.dataset.a];
  if (f) {
    if (el.dataset.a !== 'bgClose') e.preventDefault();
    f(el, e);
  }
});
document.addEventListener('input', (e) => {
  const f = IN[e.target.dataset?.in];
  f && f(e.target);
});
document.addEventListener('change', (e) => {
  const f = CH[e.target.dataset?.in];
  f && f(e.target);
});
document.addEventListener('keydown', (e) => {
  if ($('#modal').innerHTML) {
    if (e.key === 'Escape') closeModal();
  } else if (ui.quizOpen) {
    const { rec, set } = qCtx(),
      k = e.key;
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    if (k === 'Escape') return qClose();
    if (set?.phase !== 'play') {
      if (k === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        set?.phase === 'ready' ? qBegin() : canDraw(rec, set) ? qDraw() : qClose();
      }
      return;
    }
    if (k === 'Enter' || k === 'ArrowRight') {
      e.preventDefault();
      qNext();
    } else if (e.code === 'KeyH' || k === 'ㅗ') {
      qHint();
    } else if (e.code === 'KeyP' || k === 'ㅔ') {
      qPass();
    } else if (k === '1' || k === '2') {
      qCredit(+k - 1);
    }
    return;
  }
  if (S.tab === 'lucky' && ui.luckyResult?.show && ['Enter', 'Escape', ' '].includes(e.key)) {
    e.preventDefault();
    luckyClose();
    return;
  }
  if (S.tab === 'lucky' && e.target === document.body && (e.key === 'Enter' || e.code === 'Space')) {
    e.preventDefault();
    luckySpin();
    return;
  }
  if (e.key === 'Enter' && e.target.classList && e.target.classList.contains('gcard')) {
    e.target.click();
    return;
  }
  if (e.target.id === 'renameIn' && e.key === 'Enter' && !e.isComposing) {
    e.preventDefault();
    A.renameOk($('[data-a="renameOk"]'));
    return;
  }
  if (e.target.id === 'bulk' && e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
    e.preventDefault();
    A.addBulk();
  }
});
$('#title').addEventListener('input', (e) => {
  S.title = e.target.value;
  persist();
});
$('#title').addEventListener('change', (e) => {
  S.title = e.target.value.trim() || '우리 회사 워크샵';
  save();
});
document.addEventListener('fullscreenchange', () => {
  if (!document.fullscreenElement && document.body.classList.contains('present')) {
    document.body.classList.remove('present');
    $('#presentBtn').textContent = '발표 모드';
  }
});
const ro = new ResizeObserver(() => {
  if (ui.quizOpen) renderQuiz();
});
ro.observe(document.body);
upgradeState();
persist();
render();
