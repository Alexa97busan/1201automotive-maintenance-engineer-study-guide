/* 문제 검색: CBT 전체 문항(기출·AI 캠퍼스·12월 4일 시험) + 12월 3일 시험에서 키워드로 찾는다.
 * 띄어 쓴 낱말은 모두 들어 있어야 찾는다(AND). 띄어쓰기·대소문자는 무시. 문제·보기·정답·해설에서 찾는다.
 * 주소: #/search 또는 #/search/<검색어> */
(function () {
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const norm = (s) => String(s || '').toLowerCase().replace(/\s+/g, '');
  const PAGE = 30;
  let pool = null;
  let state = { q: '', scope: 'all', shown: PAGE, solve: false, done: {} };   // solve = 찾은 문제만 풀기 모드, done[i] = {sel, ok}
  const subjNorm = (s) => String(s || '').toLowerCase().replace(/[\s()]/g, '');
  const subjOk = (p, a) => !!a && (p.accept || []).some((g) => g.every((re) => new RegExp(re).test(subjNorm(a))));

  async function load() {
    if (pool) return pool;
    const qs = await EXAM.ensureData();
    pool = qs.map((q) => ({
      src: q.ai || q.mock ? String(q.exam_no) + ' · ' + q.q_no + '번' : q.exam_no + '회 ' + q.q_no + '번',
      ch: q.chapter_id, q: q.question, choices: q.choices || [], ans: q.subj ? String(q.answer) : q.choices && q.choices.length ? q.choices[q.answer - 1] : String(q.answer),
      ansNo: q.subj ? 0 : q.answer, ex: q.explanation || '', img: q.img || '', subj: !!q.subj, accept: q.accept || [],
    }));
    // 12월 3일 시험·12월 4일 시험의 선긋기(단원·오답 풀이에 없는 문항)도 넣는다
    const extra = await Promise.all(['1203', '1204-1', '1204-2', '1204-3', '1204-4', 'ext1'].map((id) => fetch('data/exam_' + id + '.json?v=20261204f').then((r) => r.json()).catch(() => null)));
    extra.forEach((ex) => {
      if (!ex) return;
      const all = ex.id === '1203';
      ex.questions.forEach((q) => {
        if (!all && q.type !== 'match') return;
        const src = ex.title.replace('시험 ', '') + ' · ' + q.n + '번';
        let ans = q.answer, choices = q.choices || [], ansNo = 0;
        if (q.type === 'match') { choices = (q.left || []).map((l, i) => l + ' → ' + (q.right || [])[(q.answer || [])[i] - 1]); ans = '선긋기 (보기에 짝 표시)'; }
        else if (q.type === 'mc') { ansNo = q.answer; ans = choices[q.answer - 1]; }
        pool.push({ src, ch: q.ch != null ? String(q.ch) : '', q: q.q, choices, ans: String(ans == null ? '' : ans), ansNo, ex: q.explanation || '', img: q.img || '', subj: q.type === 'short' || q.type === 'calc', accept: q.accept || [], ox: q.type === 'ox' ? q.answer : '', match: q.type === 'match' });
      });
    });
    pool.forEach((p) => {
      p.nq = norm(p.q); p.nall = norm([p.q, p.choices.join(' '), p.ans, p.ex].join(' '));
    });
    return pool;
  }

  function mark(text, words) {
    let h = esc(text);
    words.forEach((w) => {
      if (!w) return;
      // 띄어쓰기를 무시하고 찾았으므로, 글자 사이 공백을 허용하는 정규식으로 표시한다
      const re = new RegExp(Array.from(w).map((c) => esc(c).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s*'), 'gi');
      h = h.replace(re, (m) => '<mark class="sr-hit">' + m + '</mark>');
    });
    return h;
  }

  function results() {
    const words = state.q.trim().split(/\s+/).map(norm).filter(Boolean);
    if (!words.length) return { words, list: [] };
    const key = state.scope === 'q' ? 'nq' : 'nall';
    return { words, list: pool.filter((p) => words.every((w) => p[key].includes(w))) };
  }

  function chName(c) { return c === '' || c == null ? '' : (window.EXAM && EXAM.chapterTitle ? EXAM.chapterTitle(c) : ''); }

  // 풀기 모드: 찾은 문항만 하나씩 답을 골라 바로 채점 (선긋기는 뺀다)
  function renderSolve(words, list) {
    const box = document.getElementById('sr-results');
    const items = list.filter((p) => !p.match);
    state.items = items;
    const done = Object.values(state.done), ok = done.filter((d) => d.ok).length;
    const opts = (p) => (p.ox ? ['O', 'X'] : p.choices);
    box.innerHTML = `<p class="sr-count sr-score"><b>찾은 문제 풀기</b> · ${items.length}문항 · 푼 문항 ${done.length} · 맞힘 ${ok}${done.length ? ' (' + Math.round(ok / done.length * 100) + '점)' : ''}
        ${done.length ? ' <button class="btn sm" data-sr-reset="1">처음부터 다시</button>' : ''}</p>`
      + items.map((p, i) => {
        const d = state.done[i];
        const o = opts(p);
        const pickBtns = o.length && !p.subj ? `<div class="sr-picks">${o.map((c, k) => {
            const no = k + 1, right = p.ox ? c === p.ox : no === Number(p.ansNo);
            const cls = d ? (right ? ' sr-right' : Number(d.sel) === no ? ' sr-wrong' : '') : '';
            return `<button class="btn sr-pick${cls}" data-sr-pick="${i}:${no}" ${d ? 'disabled' : ''}>${p.ox ? '' : no + '. '}${esc(c)}</button>`; }).join('')}</div>`
          : `<div class="row" style="gap:8px;margin:8px 0"><input class="sr-in" data-sr-in="${i}" value="${esc(d ? d.sel : '')}" ${d ? 'disabled' : ''} placeholder="답 입력" style="flex:1;min-width:180px;padding:6px 8px" /><button class="btn sm" data-sr-check="${i}" ${d ? 'disabled' : ''}>확인</button></div>`;
        return `<div class="card sr-item${d ? (d.ok ? ' sr-ok' : ' sr-ng') : ''}">
          <div class="q-head"><span class="chip">${i + 1}/${items.length}</span><span class="chip">${esc(p.src)}</span>${chName(p.ch) ? `<span class="chip">${esc(chName(p.ch))}</span>` : ''}${d ? `<span class="chip">${d.ok ? '○ 정답' : '✕ 오답'}</span>` : ''}</div>
          <div class="q-stem" style="white-space:pre-line">${mark(p.q, words)}</div>
          ${p.img ? `<img src="${esc(p.img)}" alt="그림" style="display:block;max-width:100%;background:#fff;margin:8px 0;border:1px solid currentColor" loading="lazy" />` : ''}
          ${pickBtns}
          ${d ? `<div class="sr-ans"><p><b>정답:</b> ${p.ansNo ? p.ansNo + '번 · ' : ''}${esc(p.ox || p.ans)}</p>${p.ex ? `<p class="muted" style="white-space:pre-line">${esc(p.ex)}</p>` : ''}</div>` : ''}
        </div>`;
      }).join('');
  }

  function grade(i, sel) {
    const p = state.items[i];
    if (!p || state.done[i]) return;
    const ok = p.subj ? subjOk(p, sel) : p.ox ? (sel === 1 ? 'O' : 'X') === p.ox : Number(sel) === Number(p.ansNo);
    state.done[i] = { sel, ok };
    renderList();
  }

  function renderList() {
    const box = document.getElementById('sr-results');
    if (!box) return;
    const { words, list } = results();
    if (!words.length) { box.innerHTML = '<p class="muted">찾을 낱말을 입력하세요. 예: <b>스테이터</b>, <b>ABS 경고등</b>, <b>종단저항 120</b></p>'; return; }
    if (!list.length) { box.innerHTML = '<p class="muted">찾은 문항이 없습니다. 낱말을 줄이거나 「보기·해설까지」로 넓혀 보세요.</p>'; return; }
    const btn = document.getElementById('sr-solve');
    if (btn) btn.textContent = state.solve ? '검색 목록으로' : '찾은 문제만 풀기 (' + list.filter((p) => !p.match).length + ')';
    if (state.solve) return renderSolve(words, list);
    const shown = list.slice(0, state.shown);
    box.innerHTML = `<p class="muted sr-count">${list.length}문항 찾음${list.length > shown.length ? ` · ${shown.length}개 표시` : ''}</p>`
      + shown.map((p) => `<div class="card sr-item">
          <div class="q-head"><span class="chip">${esc(p.src)}</span>${chName(p.ch) ? `<span class="chip">${esc(chName(p.ch))}</span>` : ''}</div>
          <div class="q-stem" style="white-space:pre-line">${mark(p.q, words)}</div>
          ${p.img ? `<img src="${esc(p.img)}" alt="그림" style="display:block;max-width:100%;background:#fff;margin:8px 0;border:1px solid currentColor" loading="lazy" />` : ''}
          ${p.choices.length ? `<ol class="sr-choices">${p.choices.map((c) => `<li>${mark(c, words)}</li>`).join('')}</ol>` : ''}
          <details class="sr-ans"><summary>정답·해설 보기</summary>
            <p><b>정답:</b> ${p.ansNo ? p.ansNo + '번 · ' : ''}${mark(p.ans, words)}</p>
            ${p.ex ? `<p class="muted" style="white-space:pre-line">${mark(p.ex, words)}</p>` : ''}
            ${p.ch !== '' && p.ch != null && /^\d+$/.test(String(p.ch)) ? `<a class="btn sm" href="#/practice/${esc(p.ch)}">이 단원 문제 풀기</a>` : ''}
          </details>
        </div>`).join('')
      + (list.length > shown.length ? '<div class="row" style="justify-content:center"><button class="btn" data-sr-more="1">더 보기</button></div>' : '');
  }

  async function render(q) {
    const view = document.getElementById('view');
    if (q != null) { state.q = decodeURIComponent(q); state.shown = PAGE; }
    view.innerHTML = `
      <div class="page-title"><span class="label">기출 · AI 캠퍼스 · 12월 3·4일 시험 · 문제·보기·해설</span>문제 검색</div>
      <div class="card sr-bar">
        <div class="row" style="gap:10px;flex-wrap:wrap;align-items:center">
          <input id="sr-q" type="search" placeholder="키워드 (띄어 쓰면 모두 포함)" value="${esc(state.q)}" autocomplete="off" style="flex:1;min-width:220px;font-size:16px;padding:8px 10px" />
          <button class="btn primary" id="sr-solve" type="button">찾은 문제만 풀기</button>
          <select id="sr-scope"><option value="all" ${state.scope === 'all' ? 'selected' : ''}>보기·해설까지</option><option value="q" ${state.scope === 'q' ? 'selected' : ''}>문제 글만</option></select>
        </div>
      </div>
      <div id="sr-results"><p class="muted">문항 불러오는 중…</p></div>`;
    await load();
    renderList();
    const inp = document.getElementById('sr-q');
    inp.focus();
    let t = 0;
    inp.oninput = () => { clearTimeout(t); t = setTimeout(() => { state.q = inp.value; state.shown = PAGE; state.done = {}; renderList(); }, 150); };
    document.getElementById('sr-scope').onchange = (e) => { state.scope = e.target.value; state.shown = PAGE; state.done = {}; renderList(); };
    document.getElementById('sr-solve').onclick = () => { state.solve = !state.solve; renderList(); };
    view.onclick = (e) => {
      if (e.target.closest('[data-sr-more]')) { state.shown += PAGE; renderList(); return; }
      if (e.target.closest('[data-sr-reset]')) { state.done = {}; renderList(); return; }
      const pk = e.target.closest('[data-sr-pick]');
      if (pk) { const [i, no] = pk.dataset.srPick.split(':').map(Number); grade(i, no); return; }
      const ck = e.target.closest('[data-sr-check]');
      if (ck) { const i = Number(ck.dataset.srCheck); grade(i, (view.querySelector(`[data-sr-in="${i}"]`) || {}).value || ''); }
    };
    view.onkeydown = (e) => { const el = e.target.closest && e.target.closest('[data-sr-in]'); if (el && e.key === 'Enter') grade(Number(el.dataset.srIn), el.value); };
  }

  // 찾은 낱말 강조(모든 테마에서 읽히게: 노랑 바탕 + 검정 글자)
  const st = document.createElement('style');
  st.textContent = '.sr-picks{display:flex;flex-direction:column;gap:6px;margin:8px 0}.sr-pick{text-align:left;justify-content:flex-start;white-space:normal}.sr-pick.sr-right{outline:3px solid #1E8449}.sr-pick.sr-wrong{outline:3px solid #C0392B}.sr-item.sr-ok{box-shadow:inset 6px 0 0 #1E8449}.sr-item.sr-ng{box-shadow:inset 6px 0 0 #C0392B}.sr-hit{background:#FFE36E;color:#000;padding:0 1px;border-radius:2px}.sr-choices{margin:8px 0 6px;padding-left:22px}.sr-choices li{margin:2px 0}.sr-ans summary{cursor:pointer;font-weight:700;margin:6px 0}.sr-item{margin-bottom:12px}';
  document.head.appendChild(st);
  window.SEARCH = { render };
})();
