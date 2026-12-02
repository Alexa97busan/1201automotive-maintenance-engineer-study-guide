/* 정리노트 (네트워크통신·편의장치·전기전자·배출가스) : 카드 단위 풀이 */
(function () {
  const ST = () => STUDY.load();
  let data = null;
  let cards = [];
  let flat = [];
  const byId = {};
  let filter = 'all';
  let idx = 0;
  let recall = false;
  const explOpen = {};

  const PART_FILTERS = [
    ['all', '전체'], ['1', '1편'], ['2', '2편'], ['3', '3편'], ['4', '4편'], ['5', '5편'],
    ['wrong', '오답'], ['due', '복습 예정'],
  ];

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  async function ensureData() {
    if (data) return data;
    const res = await fetch('data/notes/notes.json');
    data = await res.json();
    cards = data.cards;
    cards.forEach((c) => c.questions.forEach((q) => {
      q.qid = c.id + '.' + q.sub_no;
      q.card = c;
      flat.push(q);
      byId[q.qid] = q;
    }));
    // 옛 정리노트 기록(anq-state-v1: 숫자 또는 P1-01 형식 qid)을 새 qid로 옮긴다. 한 번만 수행.
    const n = ST().notes;
    if (n.legacyPending) {
      const map = {};
      flat.forEach((q) => { if (q.qid_source != null) map[String(q.qid_source)] = q.qid; });
      const results = {};
      const srs = {};
      Object.keys(n.results || {}).forEach((k) => { results[map[k] || k] = n.results[k]; });
      Object.keys(n.srs || {}).forEach((k) => { srs[map[k] || k] = n.srs[k]; });
      n.results = results;
      n.srs = srs;
      n.legacyPending = false;
      STUDY.save();
    }
    return data;
  }

  function partKey(c) { return c.part.charAt(0); }

  function visibleCards() {
    const n = ST().notes;
    const today = STUDY.todayEpochDay();
    return cards.filter((c) => {
      if (filter === 'all') return true;
      if (filter === 'wrong') return c.questions.some((q) => n.results[q.qid] && n.results[q.qid].r === 'no');
      if (filter === 'due') return c.questions.some((q) => n.srs[q.qid] && n.srs[q.qid].due && n.srs[q.qid].due <= today);
      return partKey(c) === filter;
    });
  }

  function stats() {
    const n = ST().notes;
    const per = {};
    ['1', '2', '3', '4', '5'].forEach((p) => { per[p] = { total: 0, done: 0, ok: 0 }; });
    let total = 0, done = 0, ok = 0;
    flat.forEach((q) => {
      const p = partKey(q.card);
      per[p].total++; total++;
      const r = n.results[q.qid];
      if (r) { per[p].done++; done++; if (r.r === 'ok') { per[p].ok++; ok++; } }
    });
    return { total, done, ok, per };
  }

  function cardDone(c) {
    const n = ST().notes;
    return c.questions.every((q) => n.results[q.qid]);
  }

  function answer(qid, no) {
    const n = ST().notes;
    if (n.results[qid]) return;
    const q = byId[qid];
    const ok = q.correct_no === no;
    n.results[qid] = { r: ok ? 'ok' : 'no', c: no };
    bumpSrs(qid, ok);
    STUDY.save();
    draw();
  }

  function bumpSrs(qid, ok) {
    const n = ST().notes;
    const s = n.srs[qid] || { lv: 0, due: 0 };
    s.lv = ok ? Math.min((s.lv || 0) + 1, STUDY.SRS_IV.length - 1) : 0;
    s.due = STUDY.todayEpochDay() + STUDY.SRS_IV[s.lv];
    n.srs[qid] = s;
  }

  function resetCard(c) {
    const n = ST().notes;
    c.questions.forEach((q) => { delete n.results[q.qid]; });
    STUDY.save();
    STUDY.toast('이 카드의 풀이 기록을 지웠습니다');
    draw();
  }

  function recallGrade(qid, ok) {
    bumpSrs(qid, ok);
    STUDY.save();
    STUDY.toast(ok ? '복습 간격을 늘렸습니다' : '내일 다시 보기로 예약했습니다');
  }

  function choiceHtml(q) {
    const r = ST().notes.results[q.qid];
    const answered = !!r;
    return q.choices.map((ch) => {
      let cls = '';
      let why = '';
      if (answered) {
        if (ch.correct) cls = 'ok';
        else if (r.c === ch.no) { cls = 'no-ok'; }
        if (r.c === ch.no && !ch.correct && ch.wrong_reason) why = `<span class="why">${esc(ch.wrong_reason)}</span>`;
        if (r.c === ch.no && ch.correct) cls = 'ok';
      }
      if (answered && r.c === ch.no && !cls) cls = 'sel';
      return `<button class="choice ${cls}" data-qid="${esc(q.qid)}" data-no="${ch.no}" ${answered ? 'disabled' : ''}>
        <span class="no">${ch.no}</span><span class="txt">${esc(ch.text)}${why}</span></button>`;
    }).join('');
  }

  function recallHtml(q) {
    return `<div class="recall">
      <div class="label">주관식 연습</div>
      <textarea data-recall="${esc(q.qid)}" placeholder="정답을 떠올려 써 보세요"></textarea>
      <div class="row" style="margin-top:8px">
        <button class="btn sm" data-reveal="${esc(q.qid)}">정답 보기</button>
        <button class="btn sm" data-grade="${esc(q.qid)}" data-ok="1">맞았어요</button>
        <button class="btn sm" data-grade="${esc(q.qid)}" data-ok="0">틀렸어요</button>
      </div>
      <div class="reveal hidden" id="rv-${esc(q.qid)}"><strong>정답:</strong> ${esc(q.answer)}</div>
    </div>`;
  }

  function explainHtml(c) {
    const figs = (c.figures || []).map((f) => `<figure style="margin:0"><img src="${esc(f.src)}" alt="${esc(f.alt)}" loading="lazy" /></figure>`).join('');
    return `<div class="explain">
      ${c.explanation_html ? c.explanation_html : '<p class="muted">이 카드에는 별도 해설 문단이 없습니다. 아래 도식을 참고하세요.</p>'}
      ${figs ? `<div class="figs">${figs}</div>` : ''}
      ${c.diagram_html ? `<div class="svgbox">${c.diagram_html}</div>` : ''}
    </div>`;
  }

  function cardHtml(c, pos, total) {
    const n = ST().notes;
    const done = c.questions.filter((q) => n.results[q.qid]).length;
    const open = !!explOpen[c.id] || cardDone(c);
    const subs = c.questions.map((q, i) => `
      <div class="q-sub" style="margin-top:12px">
        <div class="q-head">
          <span class="chip ink">문항 ${i + 1}${c.questions.length > 1 ? '' : ''}</span>
          ${n.results[q.qid] ? (n.results[q.qid].r === 'ok' ? '<span class="chip gold">정답</span>' : '<span class="chip">오답</span>') : '<span class="chip">미풀이</span>'}
        </div>
        <div class="q-stem">${esc(q.stem)}</div>
        ${q.type === 'choice' ? choiceHtml(q) : ''}
        ${recall ? recallHtml(q) : ''}
        ${n.results[q.qid] ? `<div class="answer-line">정답: <span class="ans">${esc(q.answer)}</span></div>` : ''}
      </div>`).join('');
    return `
      <div class="card" data-card="${esc(c.id)}">
        <div class="card-title-row">
          <div class="row"><span class="chip gold">${esc(c.label)}</span><span class="chip">${esc(c.part)}</span></div>
          <div class="mono muted">${done}/${c.questions.length} 풀이 · ${pos + 1}/${total}</div>
        </div>
        <h3>${esc(c.topic)}</h3>
        ${subs}
        <div class="row" style="margin-top:14px">
          <button class="btn sm" data-act="prev" ${pos === 0 ? 'disabled' : ''}>◀ 이전</button>
          <button class="btn sm" data-act="next" ${pos >= total - 1 ? 'disabled' : ''}>다음 ▶</button>
          <button class="btn sm ${open ? 'on' : ''}" data-act="expl">${open ? '해설 접기' : '해설 보기'}</button>
          <button class="btn sm" data-act="reset">이 카드 다시 풀기</button>
        </div>
        ${open ? explainHtml(c) : ''}
      </div>`;
  }

  function draw() {
    const view = document.getElementById('view');
    if (!view || !data) return;
    const list = visibleCards();
    if (idx >= list.length) idx = Math.max(0, list.length - 1);
    const s = stats();
    const pct = s.total ? Math.round((s.done / s.total) * 100) : 0;
    const acc = s.done ? Math.round((s.ok / s.done) * 100) : 0;
    const body = list.length
      ? cardHtml(list[idx], idx, list.length)
      : '<div class="card"><p class="muted">이 조건에 맞는 카드가 없습니다.</p></div>';
    view.innerHTML = `
      <div class="page-title"><span class="label">정리노트 · 네트워크통신 · 편의장치 · 전기전자 · 배출가스</span>정리노트 풀이</div>
      <div class="card">
        <div class="row" style="justify-content:space-between">
          <div class="row">${PART_FILTERS.map(([k, l]) => `<button class="btn sm ${filter === k ? 'on' : ''}" data-filter="${k}">${l}</button>`).join('')}</div>
          <button class="btn sm ${recall ? 'on' : ''}" data-act="recall">주관식 연습 ${recall ? '끄기' : '켜기'}</button>
        </div>
        <div class="row" style="margin-top:12px;align-items:flex-end">
          <div style="flex:1;min-width:200px">
            <div class="mono">${s.done}/${s.total} 풀이 · 정답률 ${acc}%</div>
            <div class="bar thin"><span style="width:${pct}%"></span></div>
          </div>
          <button class="btn sm danger" data-act="resetAll">정리노트 기록 전체 지우기</button>
        </div>
      </div>
      <div class="row" style="justify-content:space-between;margin-bottom:8px">
        <button class="btn sm" data-act="first" ${idx === 0 ? 'disabled' : ''}>처음</button>
        <span class="muted">키보드: 1~4 답 선택 · ← → 카드 이동 · E 해설</span>
      </div>
      ${body}`;
  }

  function onClick(e) {
    if (location.hash.indexOf('#/notes') !== 0) return;
    const t = e.target.closest('button');
    if (!t) return;
    const view = document.getElementById('view');
    if (!view || !view.contains(t)) return;
    const list = visibleCards();
    const cur = list[idx];
    if (t.dataset.filter) { filter = t.dataset.filter; idx = 0; return draw(); }
    if (t.dataset.qid && t.classList.contains('choice')) { return answer(t.dataset.qid, Number(t.dataset.no)); }
    if (t.dataset.reveal) {
      const el = document.getElementById('rv-' + t.dataset.reveal);
      if (el) el.classList.toggle('hidden');
      return;
    }
    if (t.dataset.grade) { return recallGrade(t.dataset.grade, t.dataset.ok === '1'); }
    switch (t.dataset.act) {
      case 'prev': idx = Math.max(0, idx - 1); return draw();
      case 'next': idx = Math.min(list.length - 1, idx + 1); return draw();
      case 'first': idx = 0; return draw();
      case 'expl': if (cur) { explOpen[cur.id] = !explOpen[cur.id]; draw(); } return;
      case 'reset': if (cur) resetCard(cur); return;
      case 'recall': recall = !recall; return draw();
      case 'resetAll': {
        if (!confirm('정리노트 풀이 기록과 복습 예약을 모두 지웁니다. 계속할까요?')) return;
        const n = ST().notes;
        n.results = {}; n.srs = {};
        STUDY.save(); STUDY.toast('정리노트 기록을 지웠습니다'); draw(); return;
      }
      default: return;
    }
  }

  function onKey(e) {
    if (location.hash.indexOf('#/notes') !== 0) return;
    if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    const list = visibleCards();
    const cur = list[idx];
    if (!cur) return;
    if (/^[1-4]$/.test(e.key)) {
      const next = cur.questions.find((q) => !ST().notes.results[q.qid] && q.type === 'choice');
      if (next && Number(e.key) <= next.choices.length) answer(next.qid, Number(e.key));
    } else if (e.key === 'ArrowRight') { idx = Math.min(list.length - 1, idx + 1); draw(); }
    else if (e.key === 'ArrowLeft') { idx = Math.max(0, idx - 1); draw(); }
    else if (e.key === 'e' || e.key === 'E') { explOpen[cur.id] = !explOpen[cur.id]; draw(); }
  }

  async function render() {
    const view = document.getElementById('view');
    view.innerHTML = '<div class="card"><p class="muted">정리노트를 불러오는 중...</p></div>';
    await ensureData();
    draw();
  }

  function bindOnce() {
    if (bindOnce.done) return;
    bindOnce.done = true;
    document.addEventListener('click', onClick);
    document.addEventListener('change', (e) => {
      if (e.target.dataset && e.target.dataset.recall) {
        // 주관식 입력은 저장하지 않는다 (새로고침 시 지워짐)
      }
    });
    document.addEventListener('keydown', onKey);
  }

  window.NOTES = {
    render: async () => { bindOnce(); await render(); },
    stats: () => (data ? stats() : null),
    ensureData,
  };
})();
