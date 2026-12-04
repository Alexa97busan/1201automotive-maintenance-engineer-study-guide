/* 문제 검색: CBT 전체 문항(기출·AI 캠퍼스·12월 4일 시험) + 12월 3일 시험에서 키워드로 찾는다.
 * 띄어 쓴 낱말은 모두 들어 있어야 찾는다(AND). 띄어쓰기·대소문자는 무시. 문제·보기·정답·해설에서 찾는다.
 * 주소: #/search 또는 #/search/<검색어> */
(function () {
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const norm = (s) => String(s || '').toLowerCase().replace(/\s+/g, '');
  const PAGE = 30;
  let pool = null;
  let state = { q: '', scope: 'all', shown: PAGE };

  async function load() {
    if (pool) return pool;
    const qs = await EXAM.ensureData();
    pool = qs.map((q) => ({
      src: q.ai || q.mock ? String(q.exam_no) + ' · ' + q.q_no + '번' : q.exam_no + '회 ' + q.q_no + '번',
      ch: q.chapter_id, q: q.question, choices: q.choices || [], ans: q.subj ? String(q.answer) : q.choices && q.choices.length ? q.choices[q.answer - 1] : String(q.answer),
      ansNo: q.subj ? 0 : q.answer, ex: q.explanation || '', img: q.img || '',
    }));
    // 12월 3일 시험·12월 4일 시험의 선긋기(단원·오답 풀이에 없는 문항)도 넣는다
    const extra = await Promise.all(['1203', '1204-1', '1204-2', '1204-3', '1204-4'].map((id) => fetch('data/exam_' + id + '.json?v=20261204c').then((r) => r.json()).catch(() => null)));
    extra.forEach((ex) => {
      if (!ex) return;
      const all = ex.id === '1203';
      ex.questions.forEach((q) => {
        if (!all && q.type !== 'match') return;
        const src = ex.title.replace('시험 ', '') + ' · ' + q.n + '번';
        let ans = q.answer, choices = q.choices || [], ansNo = 0;
        if (q.type === 'match') { choices = (q.left || []).map((l, i) => l + ' → ' + (q.right || [])[(q.answer || [])[i] - 1]); ans = '선긋기 (보기에 짝 표시)'; }
        else if (q.type === 'mc') { ansNo = q.answer; ans = choices[q.answer - 1]; }
        pool.push({ src, ch: q.ch != null ? String(q.ch) : '', q: q.q, choices, ans: String(ans == null ? '' : ans), ansNo, ex: q.explanation || '', img: q.img || '' });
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

  function renderList() {
    const box = document.getElementById('sr-results');
    if (!box) return;
    const { words, list } = results();
    if (!words.length) { box.innerHTML = '<p class="muted">찾을 낱말을 입력하세요. 예: <b>스테이터</b>, <b>ABS 경고등</b>, <b>종단저항 120</b></p>'; return; }
    if (!list.length) { box.innerHTML = '<p class="muted">찾은 문항이 없습니다. 낱말을 줄이거나 「보기·해설까지」로 넓혀 보세요.</p>'; return; }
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
          <select id="sr-scope"><option value="all" ${state.scope === 'all' ? 'selected' : ''}>보기·해설까지</option><option value="q" ${state.scope === 'q' ? 'selected' : ''}>문제 글만</option></select>
        </div>
      </div>
      <div id="sr-results"><p class="muted">문항 불러오는 중…</p></div>`;
    await load();
    renderList();
    const inp = document.getElementById('sr-q');
    inp.focus();
    let t = 0;
    inp.oninput = () => { clearTimeout(t); t = setTimeout(() => { state.q = inp.value; state.shown = PAGE; renderList(); }, 150); };
    document.getElementById('sr-scope').onchange = (e) => { state.scope = e.target.value; state.shown = PAGE; renderList(); };
    view.onclick = (e) => { if (e.target.closest('[data-sr-more]')) { state.shown += PAGE; renderList(); } };
  }

  // 찾은 낱말 강조(모든 테마에서 읽히게: 노랑 바탕 + 검정 글자)
  const st = document.createElement('style');
  st.textContent = '.sr-hit{background:#FFE36E;color:#000;padding:0 1px;border-radius:2px}.sr-choices{margin:8px 0 6px;padding-left:22px}.sr-choices li{margin:2px 0}.sr-ans summary{cursor:pointer;font-weight:700;margin:6px 0}.sr-item{margin-bottom:12px}';
  document.head.appendChild(st);
  window.SEARCH = { render };
})();
