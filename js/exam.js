/* CBT: 실전 모의고사(5회 x 60문항) + 단원·오답 풀이 */
(function () {
  const ST = () => STUDY.load();
  const DRAFT_KEY = 'study-unified-exam-draft';
  let questions = null;
  const FIG_PER = 40;   // 그림 카드: 문제 40개를 한 단원으로 (201장 → 40·40·40·40·마지막 41)
  const FIG_N = (n) => 'fig' + n;
  const isFigCh = (c) => /^fig\d+$/.test(String(c));
  const figUnits = (total) => Math.max(1, Math.floor(total / FIG_PER));   // 마지막 단원은 나머지를 모두 담는다(201 → 5단원: 40·40·40·40·41)
  const figRange = (n, total) => { const units = figUnits(total), a = (n - 1) * FIG_PER + 1, b = n === units ? total : n * FIG_PER; return (a === b ? a : a + '~' + b) + '번'; };
  const hashStr = (t) => { let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  let chapterTitles = {};
  let sectionPage = {};
  let hints = {}; // data/hints.json: 문항 id -> { w: {보기번호: 틀린 이유}, t: 암기 팁 }
  let timer = null;
  let practice = { chapter: 'all', mode: 'all', idx: 0 };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  async function ensureData() {
    if (questions) return questions;
    const [qs, idx, th, hs] = await Promise.all([
      fetch('data/questions.json').then((r) => r.json()),
      fetch('data/theory/theory_index.json').then((r) => r.json()),
      fetch('data/theory/theory.json').then((r) => r.json()),
      fetch('data/hints.json').then((r) => r.json()).catch(() => ({})),
    ]);
    // AI 캠퍼스 문제(Ai-1~6)도 단원·오답 풀이에 넣는다: 객관식·O/X·단답·계산형 (선긋기·서술형은 실전 모의고사에서만)
    const ai = await Promise.all([1, 2, 3, 4, 5, 6].map((n) => fetch('data/exam_ai' + n + '.json?v=20261204f').then((r) => r.json()).catch(() => null)));
    ai.forEach((ex, k) => {
      if (!ex) return;
      ex.questions.forEach((q) => {
        if (!['mc', 'ox', 'short', 'calc'].includes(q.type)) return;
        const base = { id: 'ai' + (k + 1) + '-q' + String(q.n).padStart(2, '0'), exam_no: ex.title, q_no: q.n, chapter_id: 'ai-' + (q.ch || '0'), question: q.q, explanation: q.explanation || '', ai: true };
        if (q.type === 'mc') qs.push(Object.assign(base, { choices: q.choices, answer: q.answer }));
        else if (q.type === 'ox') qs.push(Object.assign(base, { choices: ['O', 'X'], answer: q.answer === 'O' ? 1 : 2 }));
        else qs.push(Object.assign(base, { choices: [], subj: q.type, answer: q.answer, accept: q.accept || [] }));
      });
    });
    // 그림 카드(교재 그림 201장)도 '그림 카드' 단원 문항으로 넣는다: 보기 3개는 같은 장 그림 이름에서 고른다(결정적)
    const figs = await fetch('data/figcards.json').then((r) => r.json()).catch(() => []);
    (Array.isArray(figs) ? figs : []).forEach((f, i) => {
      const ch = f.sec.split('-')[0];
      const same = figs.filter((g) => g.name !== f.name && g.sec.split('-')[0] === ch), other = figs.filter((g) => g.name !== f.name);
      const distract = (same.length >= 3 ? same : other).slice().sort((a, b) => hashStr(a.name + f.img) - hashStr(b.name + f.img)).slice(0, 3).map((g) => g.name);
      const opts = [f.name].concat(distract).sort((a, b) => hashStr(a + f.img) - hashStr(b + f.img));
      qs.push({ id: 'fig:' + f.img, exam_no: '그림', q_no: i + 1, chapter_id: FIG_N(Math.min(Math.floor(i / FIG_PER), figUnits(figs.length) - 1) + 1), question: '이 그림은 무엇일까요? · ' + f.title, img: f.img, choices: opts, answer: opts.indexOf(f.name) + 1, explanation: f.cap + ' §' + f.sec, section_id: f.sec, fig: true });
    });
    for (let n = 1; n <= figUnits(figs.length); n++) chapterTitles[FIG_N(n)] = '그림 카드 ' + n + ' (' + figRange(n, figs.length) + ')';
    // 12월 4일 시험(1~4회)도 넣는다: 책 단원(ch)에 맞춰 들어가고, '12월 4일 시험 전체'로도 골라 풀 수 있다
    const MOCK = ['1204-1', '1204-2', '1204-3', '1204-4', 'ext1'];  // ext1 = 과정평가형 외부평가 모의고사
    const mk = await Promise.all(MOCK.map((id) => fetch('data/exam_' + id + '.json?v=20261204f').then((r) => r.json()).catch(() => null)));
    mk.forEach((ex, k) => {
      if (!ex) return;
      ex.questions.forEach((q) => {
        if (!['mc', 'ox', 'short', 'calc'].includes(q.type)) return;
        const base = { id: MOCK[k] + '-q' + String(q.n).padStart(2, '0'), exam_no: ex.title.replace('시험 ', ''), q_no: q.n, chapter_id: String(q.ch || '0'), question: q.q, explanation: q.explanation || '', img: q.img || '', mock: true, mockset: MOCK[k] };
        if (q.type === 'mc') qs.push(Object.assign(base, { choices: q.choices, answer: q.answer }));
        else if (q.type === 'ox') qs.push(Object.assign(base, { choices: ['O', 'X'], answer: q.answer === 'O' ? 1 : 2 }));
        else qs.push(Object.assign(base, { choices: [], subj: q.type, answer: q.answer, accept: q.accept || [] }));
      });
    });
    questions = qs;
    hints = hs || {};
    idx.chapters.forEach((c) => { chapterTitles[c.chapter_id] = c.title; });
    Object.keys(th.sections).forEach((sid) => { sectionPage[sid] = th.sections[sid].start_page; });
    return questions;
  }

  function examQs(no, ids) {
    const all = questions.filter((q) => String(q.exam_no) === String(no)).sort((a, b) => Number(a.q_no) - Number(b.q_no));
    if (!ids || !ids.length) return all;
    const set = new Set(ids);
    return all.filter((q) => set.has(q.id));
  }
  // 풀 문제 수 (10~60). 60 미만이면 그 회차에서 무작위로 골라 번호 순으로 낸다.
  const COUNT_KEY = 'study-exam-count';
  const COUNTS = [10, 20, 30, 40, 50, 60];
  function examCount() { const n = Number(localStorage.getItem(COUNT_KEY)); return COUNTS.includes(n) ? n : 60; }
  function pickIds(no, n) {
    const all = examQs(no);
    if (n >= all.length) return null;
    const a = all.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; }
    return a.slice(0, n).map((q) => q.id);
  }

  // 이론 절 링크 → 원본 PDF 해당 쪽 (절 시작 쪽 = PDF 쪽 번호)
  function theoryPdfHref(sid) {
    return `#/pdf/${sectionPage[sid] || 1}`;
  }

  // 이론 버튼: 데스크탑 모드 창 안에서는 바탕화면에 새 창으로, 그 밖에서는 새 탭으로 연다
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-theory-win]');
    if (!a) return;
    e.preventDefault();
    const href = a.getAttribute('href');
    const desk = window.parent !== window && window.parent.DESKTOP;
    if (desk) window.parent.DESKTOP.openRoute(href, a.dataset.theoryWin);
    else window.open(href, '_blank', 'noopener');
  });


  // 오답 보기가 왜 틀렸는지 + 이론 원리 암기 팁 (data/hints.json). 답을 낸 뒤 자동으로 보여 준다.
  function hintHtml(q, sel) {
    const h = hints[q.id];
    if (!h) return '';
    const ans = Number(q.answer);
    const rows = q.choices.map((c, i) => {
      const no = i + 1;
      if (no === ans) return '';
      const why = h.w && h.w[no];
      if (!why) return '';
      return `<li${sel === no ? ' class="mine"' : ''}><strong>${no}번${sel === no ? ' (내가 고른 답)' : ''}</strong> ${esc(why)}</li>`;
    }).join('');
    return (rows ? `<div class="hint-box"><div class="hint-title">왜 틀렸을까?</div><ul class="hint-list">${rows}</ul></div>` : '')
      + (h.t ? `<div class="hint-box tip"><div class="hint-title">원리·암기 팁</div><p>${esc(h.t)}</p></div>` : '');
  }

  // 구글 AI 검색에 보낼 프롬프트: 강사 역할 + 5가지 정리 항목 + 문제
  const AI_PROMPT = [
    '너는 자동차정비산업기사 합격 전문 강사야. 아래 [문제 입력]에 있는 문제를 분석해서 다음 5가지 항목으로 깔끔하게 정리해 줘.',
    '',
    '1. **깨진 기호·오타 교정**: 복사·붙여넣기 과정에서 깨진 특수기호, 단위(Ω, °C, ΔP 등), 수식이나 오탈자가 있다면 문맥에 맞게 정상적인 표기로 먼저 복원해 줘. (이상이 없으면 생략)',
    '2. **정답**: 정답 번호와 핵심 결론을 한 줄로 명확히 제시해 줘.',
    '3. **보기별 해설**: 정답 보기가 왜 맞는지, 나머지 오답 보기들은 어떤 상황에서 나타나는 현상인지(어디가 틀렸는지) 보기 1번부터 끝까지 전부 설명해 줘.',
    '4. **핵심 원리**: 이 문제를 푸는 데 필요한 자동차 공학적 작동 원리와 인과관계를 초보자도 이해하기 쉽게 풀어서 설명해 줘.',
    '5. **시험장 암기팁**: 시험 직전에 1초 만에 답을 고를 수 있는 직관적인 연상법이나 핵심 키워드 공식으로 요약해 줘.',
    '',
    '---',
    '[문제 입력]',
  ].join('\n');

  // 구글 AI 검색: 문제가 입력된 구글 AI 모드를 새 창(탭)으로 바로 연다. 일반 링크라 팝업 차단에 걸리지 않는다.
  function aiBtn(q) { return aiBtnText(q.question + '\n' + q.choices.map((c, i) => (i + 1) + '. ' + c).join('\n')); }
  function aiBtnText(body) {
    const text = AI_PROMPT + '\n' + body;
    const url = 'https://www.google.com/search?udm=50&q=' + encodeURIComponent(text);
    return `<a class="btn sm ai-btn" data-ai-win href="${esc(url)}" target="_blank" rel="noopener noreferrer" title="이 문제를 구글 AI가 쉽게 풀어 설명해 줍니다"><span class="ai-spark" aria-hidden="true">✦</span>구글 AI로 풀이 보기</a>`;
  }

  // 구글 AI 검색은 크롬의 완전히 새로운 창(팝업 창)으로 연다. 브라우저가 팝업을 막으면 일반 링크(새 탭)로 대신 열린다.
  window.EXAM_AI = aiBtnText;  // 특별 회차(exam-special.js)도 같은 버튼을 쓴다
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-ai-win]');
    if (!a) return;
    const w = Math.min(640, screen.availWidth - 40);
    const h = Math.min(860, screen.availHeight - 40);
    const win = window.open(a.href, 'googleAI', `popup=yes,width=${w},height=${h},left=${Math.max(0, screen.availWidth - w - 20)},top=20`);
    if (win) { e.preventDefault(); win.focus(); }
  });

  function pdfLink(q) {
    return q.pdf_qpage ? `#/pdf/${q.pdf_qpage}` : '#/pdf';
  }

  function stopTimer() { if (timer) { clearInterval(timer); timer = null; } }

  function readDraft() {
    try { return JSON.parse(localStorage.getItem(DRAFT_KEY)) || null; } catch (e) { return null; }
  }
  function writeDraft(d) {
    try { localStorage.setItem(DRAFT_KEY, JSON.stringify(d)); } catch (e) { /* 무시 */ }
  }
  function clearDraft() { localStorage.removeItem(DRAFT_KEY); }

  function fmt(sec) {
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    const p = (v) => String(v).padStart(2, '0');
    return (h ? h + ':' : '') + p(m) + ':' + p(s);
  }

  /* ---------- 모의고사 목록 ---------- */
  function renderExamList() {
    const cbt = ST().cbt;
    const view = document.getElementById('view');
    const cards = [1, 2, 3, 4, 5].map((no) => {
      const h = cbt.examHistory[no];
      const draft = readDraft();
      const inProgress = draft && String(draft.no) === String(no);
      const best = Object.keys(cbt.examHistory).filter((k) => String(k) === String(no)).map((k) => cbt.examHistory[k].score);
      return `<div class="card">
        <div class="card-title-row"><h3>${no}회 실전 모의고사</h3>${inProgress ? '<span class="chip gold">진행 중</span>' : ''}</div>
        <div class="stat-num">${h ? h.score + '<small style="font-size:14px">점</small>' : '—'}</div>
        <div class="stat-sub">${h ? '마지막 응시 ' + new Date(h.ts).toLocaleDateString('ko-KR') + ' · 정답 ' + h.correctCount + '/' + (h.total || 60) : '아직 응시 기록이 없습니다'}</div>
        <div class="row" style="margin-top:12px">
          <a class="btn primary sm" href="#/exam/${no}">${inProgress ? '이어 풀기 · ' + (draft.ids ? draft.ids.length : 60) + '문항' : examCount() + '문항 시작'}</a>
          ${h ? `<a class="btn sm" href="#/exam/${no}/result">결과 보기</a>` : ''}
        </div>
        ${best.length ? '' : ''}
      </div>`;
    }).join('');
    view.innerHTML = `
      <div class="page-title"><span class="label">CBT · 회차별</span>실전 모의고사</div>
      <div class="card count-pick">
        <div class="count-pick-head"><h3>몇 문제 풀까요?</h3><span class="muted">${examCount() === 60 ? '회차 전체 60문항' : '회차에서 무작위 ' + examCount() + '문항'}</span></div>
        <div class="count-seg" role="radiogroup" aria-label="풀 문제 수">
          ${COUNTS.map((n) => `<button class="count-opt ${n === examCount() ? 'on' : ''}" role="radio" aria-checked="${n === examCount()}" data-count="${n}"><b>${n}</b><small>문제</small><i>약 ${Math.round(n * 1.5)}분</i></button>`).join('')}
        </div>
      </div>
      <div class="grid" id="examGrid">${cards}</div>
      <div class="card"><p class="muted">문항을 풀면 바로 채점되지 않고, 제출 시 한꺼번에 채점됩니다. 제출 결과는 단원·오답 풀이와 오답노트에도 반영됩니다.</p></div>`;
    view.onclick = async (e) => {
      const b = e.target.closest('[data-count]');
      if (!b) return;
      localStorage.setItem(COUNT_KEY, b.dataset.count);
      await window.EXAM.list();
    };
  }

  /* ---------- 모의고사 진행 ---------- */
  // 실전 모의고사 OMR(문항 번호판)은 접어 둘 수 있다. 기본은 접힘, 상태는 저장. 경과 시간·응답 수는 접어도 보인다.
  const OMR_KEY = 'study-omr-open';
  // 바로 채점 모드: 보기를 고르는 즉시 정답·해설·오답 이유를 보여 준다. 제출은 그대로 해야 기록에 반영된다.
  const INSTANT_KEY = 'study-exam-instant';
  function instantOn() {
    try { return localStorage.getItem(INSTANT_KEY) === '1'; } catch (e) { return false; }
  }
  function omrOpen() {
    try { return localStorage.getItem(OMR_KEY) === '1'; } catch (e) { return false; }
  }

  function renderRun(no) {
    stopTimer();
    let list = examQs(no);
    let draft = readDraft();
    if (!draft || String(draft.no) !== String(no)) {
      draft = { no: Number(no), answers: {}, idx: 0, startedAt: Date.now() };
      const ids = pickIds(no, examCount());
      if (ids) draft.ids = ids;
      writeDraft(draft);
    }
    if (draft.ids) list = examQs(no, draft.ids);
    const view = document.getElementById('view');
    const q = list[draft.idx] || list[0];
    const answered = Object.keys(draft.answers).length;
    const instant = instantOn();
    const okSoFar = list.filter((item) => draft.answers[item.id] && draft.answers[item.id] === Number(item.answer)).length;
    const palette = list.map((item, i) => {
      const a = draft.answers[item.id];
      let cls = i === draft.idx ? 'on' : '';
      if (instant && a && i !== draft.idx) cls = a === Number(item.answer) ? 'omr-ok' : 'omr-no';
      return `<button class="btn sm ${cls}" data-goto="${i}" style="min-width:42px;padding:3px 6px;${a && !instant ? 'background:var(--soft)' : ''}">${i + 1}</button>`;
    }).join('');
    const bm = !!ST().cbt.bookmarks[q.id];
    const myPick = draft.answers[q.id];
    const graded = instant && !!myPick;
    const choiceHtml = q.choices.map((c, i) => {
      let cls = myPick === i + 1 ? 'sel' : '';
      if (graded) cls = i + 1 === Number(q.answer) ? 'ok' : (myPick === i + 1 ? 'no-ok' : '');
      return `<button class="choice ${cls}" data-choice="${i + 1}" ${graded ? 'disabled' : ''}><span class="no">${i + 1}</span><span class="txt">${esc(c)}</span></button>`;
    }).join('');
    const gradeHtml = graded ? `<div class="answer-line">정답: <span class="ans">${q.answer}</span> · ${myPick === Number(q.answer) ? '<span class="verdict v-ok">✓ 맞았습니다</span>' : '<span class="verdict v-no">✗ 틀렸습니다</span>'}</div>
        <div class="explain"><p>${esc(q.explanation)}</p></div>${hintHtml(q, myPick)}` : '';
    view.innerHTML = `
      <div class="page-title"><span class="label">${no}회 · ${list.length}문항 · 진행 중</span>실전 모의고사 ${no}회</div>
      <details class="card omr-panel" ${omrOpen() ? 'open' : ''}>
        <summary class="omr-sum">
          <span class="pr-sum-arrow" aria-hidden="true">▸</span>
          <span class="mono">경과 <span id="elapsed">${fmt(Math.floor((Date.now() - draft.startedAt) / 1000))}</span></span>
          <span class="mono">응답 ${answered}/${list.length}</span>
          ${instant ? `<span class="mono">맞음 ${okSoFar}</span>` : ''}
          <span class="pr-sum-hint">OMR ${omrOpen() ? '접기' : '펼치기'}</span>
        </summary>
        <div class="row" style="margin-top:10px;gap:4px">${palette}</div>
      </details>
      <div class="card">
        <div class="q-head"><span class="chip ink">${draft.idx + 1} / ${list.length}</span><span class="chip">${esc(chapterTitles[q.chapter_id] || '')}</span>
          <button class="btn sm instant-btn ${instant ? 'on' : ''}" data-instant="1" aria-pressed="${instant}" title="고르는 즉시 정답·해설을 보여 줍니다">⚡ 바로 채점 ${instant ? 'ON' : 'OFF'}</button>
          <span class="q-nav">
            <button class="btn sm" data-prev="1" ${draft.idx === 0 ? 'disabled' : ''} title="이전 문제">◀ 이전</button>
            <button class="btn sm" data-next="1" ${draft.idx >= list.length - 1 ? 'disabled' : ''} title="다음 문제">다음 ▶</button>
          </span></div>
        <div class="q-stem-row">
          <div class="q-stem">${esc(q.question)}</div>
          <button class="q-star ${bm ? 'on' : ''}" data-bookmark="${esc(q.id)}" aria-pressed="${bm ? 'true' : 'false'}" title="${bm ? '북마크 해제' : '북마크'}">${bm ? '★' : '☆'}</button>
        </div>
        ${choiceHtml}
        <div class="row" style="margin-top:10px">${aiBtn(q)}</div>
        ${gradeHtml}
        <div class="row" style="margin-top:14px">
          <span style="flex:1"></span>
          <button class="btn primary" data-submit="1">제출하고 채점</button>
        </div>
      </div>`;
    const omr = view.querySelector('.omr-panel');
    if (omr) omr.addEventListener('toggle', () => {
      try { localStorage.setItem(OMR_KEY, omr.open ? '1' : '0'); } catch (e) { /* 저장 불가 */ }
      const h = omr.querySelector('.pr-sum-hint');
      if (h) h.textContent = 'OMR ' + (omr.open ? '접기' : '펼치기');
    });
    timer = setInterval(() => {
      const el = document.getElementById('elapsed');
      if (el) el.textContent = fmt(Math.floor((Date.now() - draft.startedAt) / 1000));
      else stopTimer();
    }, 1000);

    view.onclick = (e) => {
      const t = e.target.closest('button');
      if (!t) return;
      const d = readDraft();
      if (!d) return;
      const cur = list[d.idx];
      if (t.dataset.instant) {
        try { localStorage.setItem(INSTANT_KEY, instantOn() ? '0' : '1'); } catch (er) { /* 저장 불가 */ }
        return renderRun(no);
      }
      if (t.dataset.goto) { d.idx = Number(t.dataset.goto); writeDraft(d); return renderRun(no); }
      if (t.dataset.bookmark && cur) {
        const c = ST().cbt;
        if (c.bookmarks[cur.id]) delete c.bookmarks[cur.id]; else c.bookmarks[cur.id] = true;
        STUDY.save(); return renderRun(no);
      }
      if (t.dataset.choice && instantOn() && d.answers[cur.id]) return;  // 바로 채점 모드: 한 번 고르면 바꿀 수 없음
      if (t.dataset.choice) { d.answers[cur.id] = Number(t.dataset.choice); writeDraft(d); return renderRun(no); }
      if (t.dataset.prev) { d.idx = Math.max(0, d.idx - 1); writeDraft(d); return renderRun(no); }
      if (t.dataset.next) { d.idx = Math.min(list.length - 1, d.idx + 1); writeDraft(d); return renderRun(no); }
      if (t.dataset.submit) {
        const miss = list.length - Object.keys(d.answers).length;
        const msg = miss ? `아직 ${miss}문항을 풀지 않았습니다. 그래도 제출할까요?` : '제출하고 채점할까요?';
        if (!confirm(msg)) return;
        submit(no);
      }
    };
  }

  function submit(no) {
    const d = readDraft();
    const list = examQs(no, d && d.ids);
    const cbt = ST().cbt;
    const now = Date.now();
    let correct = 0;
    const answers = {};
    list.forEach((q) => {
      const sel = d && d.answers[q.id] ? d.answers[q.id] : 0;
      const ok = sel === Number(q.answer);
      if (ok) correct++;
      answers[q.id] = sel;
      const prev = cbt.attempts[q.id] || {};
      cbt.attempts[q.id] = { selected: sel, correct: ok, ts: now, srs: STUDY.normSrs(prev.srs) };
      if (sel && !ok) cbt.wrongIds[q.id] = true;
      if (ok) delete cbt.wrongIds[q.id];
    });
    cbt.examHistory[no] = { score: Math.round((correct / list.length) * 100), correctCount: correct, total: list.length, answers, ts: now };
    if (d && d.ids) cbt.examHistory[no].ids = d.ids;
    STUDY.save();
    clearDraft();
    stopTimer();
    location.hash = `#/exam/${no}/result`;
  }

  function renderResult(no) {
    stopTimer();
    const h = ST().cbt.examHistory[no];
    const view = document.getElementById('view');
    if (!h) { view.innerHTML = `<div class="card"><p class="muted">아직 채점된 기록이 없습니다.</p><a class="btn" href="#/exam/${no}">풀러 가기</a></div>`; return; }
    const list = examQs(no, h.ids);
    const wrong = list.filter((q) => h.answers[q.id] && h.answers[q.id] !== Number(q.answer));
    const blank = list.filter((q) => !h.answers[q.id]);
    view.innerHTML = `
      <div class="page-title"><span class="label">${no}회 · ${list.length}문항 · 채점 결과</span>${no}회 결과</div>
      <div class="grid">
        <div class="card"><div class="label">점수</div><div class="stat-num">${h.score}</div></div>
        <div class="card"><div class="label">정답</div><div class="stat-num">${h.correctCount}/${list.length}</div></div>
        <div class="card"><div class="label">오답 · 미응답</div><div class="stat-num">${wrong.length} · ${blank.length}</div></div>
      </div>
      <div class="card">
        <div class="card-title-row"><h3>틀린 문항 해설</h3><a class="btn sm" href="#/exam">모의고사 목록</a></div>
        ${wrong.length ? wrong.map((q) => resultItem(q, h)).join('') : '<p class="muted">틀린 문항이 없습니다.</p>'}
      </div>
      ${blank.length ? `<div class="card"><h3>미응답 문항 번호</h3><p class="mono">${blank.map((q) => q.q_no).join(', ')}</p></div>` : ''}`;
  }

  function resultItem(q, h) {
    const sel = h.answers[q.id];
    return `<div class="block warn" style="margin:12px 0">
      <div class="block-head">${esc(q.q_no)}번 · ${esc(chapterTitles[q.chapter_id] || '')}</div>
      <div class="q-stem">${esc(q.question)}</div>
      <div>내 답: <strong>${sel}</strong> · 정답: <span class="chip gold">${q.answer}</span> ${esc(q.choices[Number(q.answer) - 1])}</div>
      <div class="explain"><p>${esc(q.explanation)}</p></div>${hintHtml(q, Number(sel))}
      <div class="row" style="margin-top:8px">
        ${q.section_id ? `<a class="btn sm" href="${theoryPdfHref(q.section_id)}" data-theory-win="이론 ${esc(q.section_id)}">이론 ${esc(q.section_id)}</a>` : ''}
        ${q.pdf_qpage ? `<a class="btn sm" href="${pdfLink(q)}">PDF 해설 p.${esc(q.pdf_qpage)}</a>` : ''}
        ${aiBtn(q)}
      </div></div>`;
  }

  /* ---------- 단원·오답 풀이 ---------- */
  const AI_CH = 'ai';
  const MOCK_CH = 'mock1204';
  const EXT_CH = 'mockext';   // 외부평가 모의고사만
  // AI 캠퍼스 문제는 책 단원에 맞춰 'ai-<장>' 으로 나눈다. 'ai' 는 AI 캠퍼스 전체.
  const isAiCh = (c) => String(c).indexOf('ai') === 0;
  const chTitle = (c) => (isFigCh(c) ? chapterTitles[c] : c === MOCK_CH ? '12월 4일 시험 전체' : c === EXT_CH ? '외부평가 모의고사' : c === AI_CH ? 'AI 캠퍼스 전체' : isAiCh(c) ? 'AI - ' + (chapterTitles[String(c).slice(3)] || '') : chapterTitles[c] || '');
  const chLabel = (c) => (isFigCh(c) ? chapterTitles[c] : c === MOCK_CH ? '12월 4일 시험 전체 (1~4회)' : c === EXT_CH ? '외부평가 모의고사 전체' : c === AI_CH ? 'AI - 전체 (AI 캠퍼스 문제)' : isAiCh(c) ? chTitle(c) : c + '장 ' + (chapterTitles[c] || ''));
  const subjNorm = (s) => String(s || '').toLowerCase().replace(/[\s()]/g, '');
  const subjOk = (q, a) => !!a && (q.accept || []).some((g) => g.every((re) => new RegExp(re).test(subjNorm(a))));
  function practiceList() {
    const cbt = ST().cbt;
    return questions.filter((q) => {
      if (practice.chapter === AI_CH) { if (!q.ai) return false; }
      else if (practice.chapter === MOCK_CH) { if (!q.mock || q.mockset === 'ext1') return false; }
      else if (practice.chapter === EXT_CH) { if (q.mockset !== 'ext1') return false; }
      else if (practice.chapter !== 'all' && String(q.chapter_id) !== practice.chapter) return false;
      if (practice.mode === 'wrong') return !!cbt.wrongIds[q.id];
      if (practice.mode === 'bookmark') return !!cbt.bookmarks[q.id];
      if (practice.mode === 'unsolved') return !cbt.attempts[q.id] || q.id === practice.keep;   // 방금 푼 문제는 채점 결과를 보도록 남겨 둔다
      return true;
    });
  }

  // 단원·오답 풀이 상단(통계·단원 선택)은 접어 둘 수 있다. 기본은 접힘, 상태는 저장.
  const PANEL_KEY = 'study-practice-panel-open';
  function practicePanelOpen() {
    try { return localStorage.getItem(PANEL_KEY) === '1'; } catch (e) { return false; }
  }

  function renderPractice() {
    stopTimer();
    const cbt = ST().cbt;
    const list = practiceList();
    if (practice.idx >= list.length) practice.idx = 0;
    const chapterOpts = ['all', MOCK_CH, EXT_CH].concat(Object.keys(chapterTitles).filter((c) => !isFigCh(c)).sort((a, b) => Number(a) - Number(b)), questions.some((q) => q.ai) ? [AI_CH].concat(Object.keys(chapterTitles).sort((a, b) => Number(a) - Number(b)).map((c) => 'ai-' + c).filter((c) => questions.some((q) => q.chapter_id === c))) : [], Array.from({ length: 10 }, (_, k) => FIG_N(k + 1)).filter((c) => questions.some((q) => q.chapter_id === c)));
    const view = document.getElementById('view');
    const solvedCnt = questions.filter((q) => cbt.attempts[q.id]).length;
    const okCnt = questions.filter((q) => cbt.attempts[q.id] && cbt.attempts[q.id].correct).length;
    const totalCnt = questions.length;
    let body = '<div class="card"><p class="muted">조건에 맞는 문항이 없습니다.</p></div>';
    if (list.length) {
      const q = list[practice.idx];
      const a = cbt.attempts[q.id];
      const answered = !!a;
      body = `
        <div class="card">
          <div class="q-head">
            <span class="chip ink">${practice.idx + 1} / ${list.length}</span>
            <span class="chip">${q.ai || q.mock ? esc(q.exam_no) + ' · ' + q.q_no + '번' : q.exam_no + '회 ' + q.q_no + '번'}</span>
            <span class="chip">${esc(chTitle(q.chapter_id))}</span>
            ${cbt.wrongIds[q.id] ? '<span class="chip">오답</span>' : ''}
            <span class="q-nav">
              <button class="btn sm" data-pprev="1" ${practice.idx === 0 ? 'disabled' : ''} title="이전 문제">◀ 이전</button>
              <button class="btn sm" data-pnext="1" ${practice.idx >= list.length - 1 ? 'disabled' : ''} title="다음 문제">다음 ▶</button>
            </span>
          </div>
          <div class="q-stem-row">
            <div class="q-stem">${esc(q.question)}${q.img ? `<img src="${esc(q.img)}" alt="${q.q_no}번 그림" style="display:block;max-width:100%;background:#fff;margin:10px 0 2px;border:1px solid currentColor" />` : ''}</div>
            <button class="q-star ${cbt.bookmarks[q.id] ? 'on' : ''}" data-bookmark="${esc(q.id)}" aria-pressed="${cbt.bookmarks[q.id] ? 'true' : 'false'}" title="${cbt.bookmarks[q.id] ? '북마크 해제' : '북마크'}">${cbt.bookmarks[q.id] ? '★' : '☆'}</button>
          </div>
          ${q.subj ? `<div class="row" style="gap:8px;margin:6px 0">
              <input class="sp-in" id="pr-subj" style="flex:1" placeholder="${q.subj === 'calc' ? '계산식과 정답' : '정답'}" value="${answered ? esc(a.selected) : ''}" ${answered ? 'disabled' : ''} />
              ${answered ? '' : '<button class="btn sm" data-subj="1">⚡ 채점하기</button>'}</div>` : ''}
          ${answered ? `<p class="pr-res" style="margin:6px 0 8px;font-weight:700;font-size:15px">${a.correct ? '<span style="color:var(--ok,#1E8E3E)">✓ 정답</span>' : '<span style="color:var(--no,#C5221F)">✗ 오답</span> · 정답 ' + (q.subj ? esc(q.answer) : q.answer + '번')}</p>` : ''}
          ${q.choices.map((c, i) => {
            let cls = '';
            if (answered) {
              if (i + 1 === Number(q.answer)) cls = 'ok';
              else if (a.selected === i + 1) cls = 'no-ok';
            }
            return `<button class="choice ${cls}" data-pick="${i + 1}" ${answered ? 'disabled' : ''}><span class="no">${i + 1}</span><span class="txt">${esc(c)}</span></button>`;
          }).join('')}
          ${answered ? `<div class="answer-line">정답: <span class="ans">${q.subj ? esc(q.answer) : (q.ai || q.mock) && q.choices.length === 2 && q.choices[0] === 'O' ? q.choices[q.answer - 1] : q.answer}</span> · ${a.correct ? '<span class="verdict v-ok">✓ 맞았습니다</span>' : '<span class="verdict v-no">✗ 틀렸습니다</span>'}</div>
            <div class="explain"><p>${esc(q.explanation)}</p></div>${hintHtml(q, a.selected)}` : ''}
          <div class="row" style="margin-top:14px">
            ${q.section_id ? `<a class="btn sm" href="${theoryPdfHref(q.section_id)}" data-theory-win="이론 ${esc(q.section_id)}">이론 ${esc(q.section_id)}</a>` : ''}
            ${q.pdf_qpage ? `<a class="btn sm" href="${pdfLink(q)}">PDF p.${esc(q.pdf_qpage)}</a>` : ''}
            ${aiBtn(q)}
          </div>
        </div>`;
    }
    view.innerHTML = `
      <div class="page-title"><span class="label">CBT 문항 ${questions.length} · 단원별 · AI 캠퍼스 · 오답 · 북마크</span>단원·오답 풀이</div>
      <details class="pr-panel" ${practicePanelOpen() ? 'open' : ''}>
        <summary class="pr-sum">
          <span class="pr-sum-arrow" aria-hidden="true">▸</span>
          <span>풀이 <b>${solvedCnt}/${totalCnt}</b></span><span>오답 <b>${Object.keys(cbt.wrongIds).length}</b></span><span>북마크 <b>${Object.keys(cbt.bookmarks).length}</b></span>
          <span class="pr-sum-filter">${practice.chapter === 'all' ? '전체 단원' : esc(chLabel(practice.chapter))} · ${({ all: '전체', wrong: '오답', bookmark: '북마크', unsolved: '미풀이' })[practice.mode] || '전체'}</span>
          <span class="pr-sum-hint">${practicePanelOpen() ? '접기' : '펼치기'}</span>
        </summary>
      <div class="grid" style="margin-bottom:14px">
        <div class="card"><div class="label">풀이</div><div class="stat-num">${solvedCnt}/${totalCnt}</div><div class="stat-sub">정답 ${okCnt}</div></div>
        <div class="card"><div class="label">오답노트</div><div class="stat-num">${Object.keys(cbt.wrongIds).length}</div></div>
        <div class="card"><div class="label">북마크</div><div class="stat-num">${Object.keys(cbt.bookmarks).length}</div></div>
      </div>
      <div class="card">
        <div class="row">
          <label class="label">단원
            <select id="pr-ch">${chapterOpts.map((c) => `<option value="${c}" ${practice.chapter === c ? 'selected' : ''}>${c === 'all' ? '전체' : esc(chLabel(c))}</option>`).join('')}</select>
          </label>
          <div class="row">${[['all', '전체'], ['wrong', '오답'], ['bookmark', '북마크'], ['unsolved', '미풀이']].map(([k, l]) => `<button class="btn sm ${practice.mode === k ? 'on' : ''}" data-pmode="${k}">${l}</button>`).join('')}</div>
        </div>
      </div>
      </details>
      ${body}`;
    const panel = view.querySelector('.pr-panel');
    if (panel) panel.addEventListener('toggle', () => {
      try { localStorage.setItem(PANEL_KEY, panel.open ? '1' : '0'); } catch (e) { /* 저장 불가 */ }
      const h = panel.querySelector('.pr-sum-hint');
      if (h) h.textContent = panel.open ? '접기' : '펼치기';
    });

    view.onchange = (e) => {
      if (e.target.id === 'pr-ch') { practice.chapter = e.target.value; practice.idx = 0; practice.keep = null; renderPractice(); }
    };
    view.onclick = (e) => {
      const t = e.target.closest('button');
      if (!t) return;
      const cur = practiceList()[practice.idx];
      if (t.dataset.pmode) { practice.mode = t.dataset.pmode; practice.idx = 0; practice.keep = null; return renderPractice(); }
      if (t.dataset.pprev) { practice.idx = Math.max(0, practice.idx - 1); practice.keep = null; return renderPractice(); }
      if (t.dataset.pnext) { practice.idx = practice.idx + 1; practice.keep = null; return renderPractice(); }
      if (t.dataset.bookmark && cur) {
        const c = ST().cbt;
        if (c.bookmarks[cur.id]) delete c.bookmarks[cur.id]; else c.bookmarks[cur.id] = true;
        STUDY.save(); return renderPractice();
      }
      if (t.dataset.subj && cur && cur.subj) {
        const inp = view.querySelector('#pr-subj'); const v = inp ? inp.value.trim() : '';
        if (!v) { if (inp) inp.focus(); return; }
        const c = ST().cbt; const ok = subjOk(cur, v); const prev = c.attempts[cur.id] || {};
        c.attempts[cur.id] = { selected: v, correct: ok, ts: Date.now(), srs: STUDY.normSrs(prev.srs) };
        if (ok) delete c.wrongIds[cur.id]; else c.wrongIds[cur.id] = true;
        STUDY.save(); practice.keep = cur.id;
        if (window.FEEDBACK) FEEDBACK.grade(ok ? 'ok' : 'no');
        return renderPractice();
      }
      if (t.dataset.pick && cur) {
        const c = ST().cbt;
        const sel = Number(t.dataset.pick);
        const ok = sel === Number(cur.answer);
        const prev = c.attempts[cur.id] || {};
        c.attempts[cur.id] = { selected: sel, correct: ok, ts: Date.now(), srs: STUDY.normSrs(prev.srs) };
        if (ok) delete c.wrongIds[cur.id]; else c.wrongIds[cur.id] = true;
        STUDY.save(); practice.keep = cur.id;
        renderPractice();
        if (window.OFX) {   // 누른 보기에 정답/오답 효과, 틀렸으면 정답 보기에도 정답 효과
          const v = document.getElementById('view');
          OFX.at(v && v.querySelector('[data-pick="' + sel + '"]'), ok);
          if (!ok) OFX.at(v && v.querySelector('[data-pick="' + Number(cur.answer) + '"]'), true);
        }
        return;
      }
    };
  }

  function bindKeys() {
    if (bindKeys.done) return;
    bindKeys.done = true;
    document.addEventListener('keydown', (e) => {
      if (location.hash.indexOf('#/practice') !== 0) return;
      if (e.key === 'Enter' && e.target.id === 'pr-subj') { const b = document.querySelector('[data-subj]'); if (b) b.click(); return; }
      if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      const cur = practiceList()[practice.idx];
      if (cur && /^[1-4]$/.test(e.key) && !ST().cbt.attempts[cur.id]) {
        const t = document.querySelector(`[data-pick="${e.key}"]`);
        if (t) t.click();
      }
      if (e.key === 'ArrowRight') { practice.idx += 1; renderPractice(); }
      if (e.key === 'ArrowLeft') { practice.idx = Math.max(0, practice.idx - 1); renderPractice(); }
    });
  }

  window.EXAM = {
    ensureData,
    chapterTitle: (c) => chapterTitles[c] || '',
    list: async () => {
      await ensureData(); stopTimer(); renderExamList();
      if (window.EXAM_SPECIAL) { const g = document.getElementById('examGrid'); const html = await EXAM_SPECIAL.cards(); if (g) g.insertAdjacentHTML('afterbegin', html); }
    },
    run: async (no) => { if (window.EXAM_SPECIAL && EXAM_SPECIAL.has(no)) { stopTimer(); return EXAM_SPECIAL.render(no); } await ensureData(); bindKeys(); renderRun(no); },
    result: async (no) => { if (window.EXAM_SPECIAL && EXAM_SPECIAL.has(no)) return EXAM_SPECIAL.render(no); await ensureData(); renderResult(no); },
    practice: async (opts) => {
      await ensureData(); bindKeys();
      if (opts && opts.chapter) { practice.chapter = String(opts.chapter); practice.mode = 'all'; practice.idx = 0; }
      renderPractice();
    },
    async ai(id) {
      await ensureData();
      const q = id ? questions.find((x) => x.id === id) : null;
      const view = document.getElementById('view');
      const base = q
        ? '자동차정비산업기사 ' + q.question + '\n' + q.choices.map((c, i) => (i + 1) + '. ' + c).join('\n') + '\n정답과 보기별 해설을 알려줘'
        : '';
      view.innerHTML = `
        <div class="chrome-win">
          <div class="chrome-tabs"><span class="chrome-tab">Google AI 모드</span><span class="chrome-dots"><i></i><i></i><i></i></span></div>
          <div class="chrome-bar"><span class="chrome-lock">🔒</span><input id="aiUrl" class="chrome-url" readonly value="google.com/search?udm=50" /></div>
          <div class="chrome-page">
            <div class="chrome-logo"><span>G</span><span>o</span><span>o</span><span>g</span><span>l</span><span>e</span> <em>AI 모드</em></div>
            ${q ? `<div class="q-stem">${esc(q.question)}</div>
            <ol class="ai-choices">${q.choices.map((c) => `<li>${esc(c)}</li>`).join('')}</ol>` : ''}
            <textarea id="aiQ" class="ai-q" rows="${q ? 6 : 3}" placeholder="무엇이든 물어보세요">${esc(base)}</textarea>
            <div class="row" style="margin-top:12px">
              <button class="btn" id="aiGo">Google AI 모드로 검색</button>
              <button class="btn sm" id="aiPlain">일반 구글 검색</button>
            </div>
            <p class="muted" style="margin-top:12px">구글은 검색 화면을 다른 사이트 창 안에 넣지 못하게 막아 두었습니다. 검색하면 실제 크롬 새 탭에서 결과가 열립니다.</p>
          </div>
        </div>`;
      const go = (ai) => {
        const t = document.getElementById('aiQ').value.trim();
        if (!t) return;
        window.open('https://www.google.com/search?' + (ai ? 'udm=50&' : '') + 'q=' + encodeURIComponent(t), '_blank', 'noopener');
      };
      document.getElementById('aiGo').onclick = () => go(true);
      document.getElementById('aiPlain').onclick = () => go(false);
    },
    chapterTitles: () => chapterTitles,
    pdfLink,
    theoryPdfHref,
    esc,
  };
})();
