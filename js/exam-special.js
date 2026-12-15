/* 특별 회차 모의고사 (예: 12월 3일 과정평가형 시험)
   형식이 섞여 있다: 선다형(mc) · O/X(ox) · 선긋기(match) · 단답/계산(short, calc) · 서술(essay).
   한 화면에 모든 문항을 보여 주고, 제출하면 한꺼번에 채점한다.
   주관식은 정답 패턴으로 자동 채점하고, 결과 화면에서 "맞음/틀림"을 직접 고칠 수 있다(서술형은 직접 판정).
   기록 키: study-exam-special-v1 = { draft: {id: answers}, history: {id: {answers, marks, ts}} } */
(function () {
  const KEY = 'study-exam-special-v1';
  const LIST = [{ id: 'ext1', file: 'data/exam_ext1.json' }].concat([1, 2, 3, 4].map((n) => ({ id: '1204-' + n, file: 'data/exam_1204-' + n + '.json' })).concat([{ id: '1203', file: 'data/exam_1203.json' }, { id: 'ai1', file: 'data/exam_ai1.json' }, { id: 'ai2', file: 'data/exam_ai2.json' }, { id: 'ai3', file: 'data/exam_ai3.json' }, { id: 'ai4', file: 'data/exam_ai4.json' }, { id: 'ai5', file: 'data/exam_ai5.json' }, { id: 'ai6', file: 'data/exam_ai6.json' }]));
  const cache = {};
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const NUM = ['①', '②', '③', '④', '⑤'];
  // 바로 채점 모드: 기존 회차와 같은 설정 키를 쓴다. 채점된 문항은 답을 바꿀 수 없다.
  const INSTANT_KEY = 'study-exam-instant';
  const instantOn = () => { try { return localStorage.getItem(INSTANT_KEY) === '1'; } catch (e) { return false; } };

  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || { draft: {}, history: {} }; } catch (e) { return { draft: {}, history: {} }; } }
  function save(s) { localStorage.setItem(KEY, JSON.stringify(s)); }
  async function get(id) {
    if (!cache[id]) { const m = LIST.find((x) => x.id === String(id)); cache[id] = await fetch(m.file + '?v=20261215a').then((r) => r.json()); }
    return cache[id];
  }
  const norm = (s) => String(s || '').toLowerCase().replace(/[\s()]/g, '');

  // 자동 채점: true / false / null(서술형 = 직접 판정)
  function auto(q, a) {
    if (q.type === 'essay') return null;
    if (a == null || a === '' || (Array.isArray(a) && !a.some(Boolean))) return false;
    if (q.type === 'mc') return Number(a) === Number(q.answer);
    if (q.type === 'ox') return a === q.answer;
    if (q.type === 'match') return q.answer.every((v, i) => Number(a[i]) === v);
    const t = norm(a);
    return (q.accept || []).some((group) => group.every((re) => new RegExp(re).test(t)));
  }
  function verdict(q, h) {
    const m = h.marks && h.marks[q.n];
    if (m === 'o') return true;
    if (m === 'x') return false;
    return auto(q, h.answers[q.n]);
  }
  // 문항이 많은 회차(pick)는 풀 때마다 무작위로 골라 낸다. 개수는 실전 모의고사 목록의 「몇 문제 풀까요?」 설정을 따른다.
  function pickCount() { const n = Number(localStorage.getItem('study-exam-count')); return [10, 20, 30, 40, 50, 60].includes(n) ? n : 60; }
  function qsOf(ex, sel) {
    if (!sel) return ex.questions;
    const set = new Set(sel);
    const by = new Map(ex.questions.map((q) => [q.n, q]));
    return sel.filter((n) => by.has(n)).map((n, i) => Object.assign({}, by.get(n), { _i: i + 1 }));
  }
  function score(ex, h) {
    const qs = qsOf(ex, h.sel);
    const ok = qs.filter((q) => verdict(q, h) === true).length;
    return { ok, total: qs.length, pct: Math.round((ok / qs.length) * 100) };
  }

  function answerText(q, a) {
    if (a == null || a === '') return '(무응답)';
    if (q.type === 'mc') return NUM[a - 1] + ' ' + q.choices[a - 1];
    if (q.type === 'match') return q.left.map((l, i) => NUM[i] + '→' + (a[i] ? String.fromCharCode(64 + Number(a[i])) : '?')).join('  ');
    return a;
  }
  function correctText(q) {
    if (q.type === 'mc') return NUM[q.answer - 1] + ' ' + q.choices[q.answer - 1];
    if (q.type === 'match') return q.left.map((l, i) => NUM[i] + ' ' + l + ' → ' + String.fromCharCode(64 + q.answer[i]) + ' ' + q.right[q.answer[i] - 1]).join('<br>');
    return esc(q.answer);
  }

  function qBody(q, a, graded) {
    const dis = graded ? 'disabled' : '';
    if (q.type === 'mc') {
      return q.choices.map((c, i) => {
        let cls = Number(a) === i + 1 ? 'sel' : '';
        if (graded) cls = i + 1 === q.answer ? 'ok' : (Number(a) === i + 1 ? 'no-ok' : '');
        return `<button class="choice ${cls}" data-q="${q.n}" data-v="${i + 1}" ${dis}><span class="no">${i + 1}</span><span class="txt">${esc(c)}</span></button>`;
      }).join('');
    }
    if (q.type === 'ox') {
      return `<div class="row" style="gap:8px">${['O', 'X'].map((v) => {
        let cls = a === v ? 'sel' : '';
        if (graded) cls = v === q.answer ? 'ok' : (a === v ? 'no-ok' : '');
        return `<button class="choice ${cls}" style="flex:1;justify-content:center" data-q="${q.n}" data-v="${v}" ${dis}><span class="txt" style="font-size:1.4em">${v}</span></button>`;
      }).join('')}</div>`;
    }
    if (q.type === 'match') {
      const opts = q.right.map((r, j) => `<li><strong>${String.fromCharCode(65 + j)}</strong>. ${esc(r)}</li>`).join('');
      const rows = q.left.map((l, i) => {
        const cur = a ? a[i] : '';
        const sel = `<select class="sp-in" style="width:auto" data-q="${q.n}" data-i="${i}" ${dis}><option value="">선택</option>${q.right.map((r, j) => `<option value="${j + 1}" ${Number(cur) === j + 1 ? 'selected' : ''}>${String.fromCharCode(65 + j)}</option>`).join('')}</select>`;
        return `<div class="row" style="gap:10px;margin:6px 0"><span style="min-width:12em">${NUM[i]} ${esc(l)}</span> → ${sel}</div>`;
      }).join('');
      return `<ul style="margin:6px 0 10px;padding-left:18px">${opts}</ul>${rows}`;
    }
    const tag = q.type === 'essay' || q.type === 'calc' ? 'textarea' : 'input';
    const ph = q.type === 'calc' ? '계산식과 정답' : q.type === 'essay' ? '답안을 서술하세요' : '정답';
    return tag === 'input'
      ? `<input class="sp-in" data-q="${q.n}" value="${esc(a || '')}" placeholder="${ph}" ${dis} />`
      : `<textarea class="sp-in" rows="${q.type === 'essay' ? 4 : 2}" data-q="${q.n}" placeholder="${ph}" ${dis}>${esc(a || '')}</textarea>`;
  }

  // 구글 AI 검색에 넣을 문제 글: 형식마다 보기를 붙인다
  function aiText(q) {
    if (q.type === 'mc') return q.q + '\n' + q.choices.map((c, i) => (i + 1) + '. ' + c).join('\n');
    if (q.type === 'ox') return '[O/X 진위형] ' + q.q + '\n1. O\n2. X';
    if (q.type === 'match') return '[선긋기형] ' + q.q + '\n왼쪽: ' + q.left.map((l, i) => (i + 1) + ') ' + l).join('  ') + '\n오른쪽: ' + q.right.map((r, j) => String.fromCharCode(65 + j) + ') ' + r).join('  ');
    return '[' + (q.type === 'calc' ? '계산형 (계산식과 정답)' : q.type === 'essay' ? '서술형' : '단답형') + ' — 보기 없음, 답을 직접 써야 함] ' + q.q;
  }
  function card(q, a, h, checkBtn) {
    const graded = !!h;
    let gradeHtml = '';
    if (graded) {
      const v = verdict(q, h);
      const subj = !['mc', 'ox', 'match'].includes(q.type);
      gradeHtml = `<div class="answer-line">${v === null ? '직접 판정해 주세요' : v ? '<span class="verdict v-ok">맞았습니다</span>' : '<span class="verdict v-no">틀렸습니다</span>'}${subj ? ` · 내 답: ${esc(answerText(q, a))}` : ''}</div>
        <div class="answer-line">정답: <span class="ans">${correctText(q)}</span></div>
        <div class="explain"><p style="white-space:pre-line">${esc(q.explanation)}</p></div>
        ${subj ? `<div class="row" style="margin-top:8px;gap:6px"><span class="muted">채점 고치기</span>
          <button class="btn sm ${h.marks && h.marks[q.n] === 'o' ? 'on' : ''}" data-mark="o" data-q="${q.n}">맞음</button>
          <button class="btn sm ${h.marks && h.marks[q.n] === 'x' ? 'on' : ''}" data-mark="x" data-q="${q.n}">틀림</button></div>` : ''}`;
    }
    return `<div class="card" id="sp-q${q.n}">
      <div class="q-head"><span class="chip ink">${String(q._i || q.n).padStart(2, '0')}</span>${q.tag ? `<span class="chip">${esc(q.tag)}</span>` : ''}</div>
      <div class="q-stem">${esc(q.q)}</div>
      ${q.img ? `<img src="${q.img}" alt="${q.n}번 그림" style="max-width:100%;background:#fff;margin:6px 0 10px;border:1px solid currentColor" />` : ''}
      ${qBody(q, a, graded)}
      ${window.EXAM_AI ? `<div class="row" style="margin-top:10px">${window.EXAM_AI(aiText(q))}</div>` : ''}
      ${checkBtn ? `<div class="row" style="margin-top:8px"><button class="btn sm" data-check="${q.n}">⚡ 채점하기</button></div>` : ''}
      ${gradeHtml}
    </div>`;
  }

  async function render(id) {
    const ex = await get(id);
    const st = load();
    const h = st.history[id];
    const view = document.getElementById('view');
    if (h) {
      const sc = score(ex, h);
      const hq = qsOf(ex, h.sel);
      const pending = hq.filter((q) => verdict(q, h) === null).length;
      view.innerHTML = `
        <div class="page-title"><span class="label">${esc(ex.subtitle)} · 채점 결과</span>${ex.noPrefix ? '' : '실전 모의고사 '}${esc(ex.title)}</div>
        <div class="card"><div class="stat-num">${sc.pct}<small style="font-size:14px">점</small></div>
          <div class="stat-sub">정답 ${sc.ok}/${sc.total}${pending ? ` · 직접 판정 남음 ${pending}` : ''} · ${new Date(h.ts).toLocaleString('ko-KR')}</div>
          <div class="row" style="margin-top:12px"><a class="btn sm" href="#/exam">모의고사 목록</a><span style="flex:1"></span><button class="btn sm" data-retry="1">다시 풀기</button></div></div>
        ${hq.map((q) => card(q, h.answers[q.n], h)).join('')}`;
    } else {
      st.sel = st.sel || {};
      if (ex.pick && !st.sel[id]) {
        const all = ex.questions.map((q) => q.n);
        for (let i = all.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [all[i], all[j]] = [all[j], all[i]]; }
        st.sel[id] = all.slice(0, Math.min(pickCount(), all.length)); save(st);  // 고른 문항도, 나오는 순서도 무작위
      }
      const qs = qsOf(ex, st.sel[id]);
      const ans = st.draft[id] || {};
      const instant = instantOn();
      const chk = (st.dchk && st.dchk[id]) || {};
      const live = { answers: ans, marks: (st.dmarks && st.dmarks[id]) || {} };
      const ok = qs.filter((q) => chk[q.n] && verdict(q, live) === true).length;
      const done = qs.filter((q) => { const a = ans[q.n]; return a != null && a !== '' && !(Array.isArray(a) && !a.some(Boolean)); }).length;
      view.innerHTML = `
        <div class="row" style="margin-bottom:8px"><a class="btn sm" href="#/exam" title="진행 상황은 자동 저장됩니다">← 회차 선택으로 돌아가기</a></div>
        <div class="page-title"><span class="label">${esc(ex.subtitle)}</span>${ex.noPrefix ? '' : '실전 모의고사 '}${esc(ex.title)}</div>
        <div class="card"><div class="row"><span class="mono">응답 <span id="spDone">${done}</span>/${qs.length}</span>${instant ? `<span class="mono" style="margin-left:10px">맞음 ${ok}</span>` : ''}<span style="flex:1"></span>
          <button class="btn sm instant-btn ${instant ? 'on' : ''}" data-instant="1" aria-pressed="${instant}" title="고르거나 채점하기를 누르면 바로 정답·해설을 보여 줍니다">⚡ 바로 채점 ${instant ? 'ON' : 'OFF'}</button>
          <a class="btn sm" href="#/exam">목록</a></div>
          <p class="muted" style="margin-top:8px">${instant ? '바로 채점 ON: 객관식은 고르는 즉시, 선긋기는 셋 다 고르면, 주관식은 「채점하기」를 누르면 정답·해설이 나옵니다. 채점된 문항은 답을 바꿀 수 없습니다. ' : ''}입력한 답은 자동 저장됩니다. 제출하면 객관식·단답·계산형은 자동 채점되고, 서술형은 결과 화면에서 직접 판정합니다.</p></div>
        ${ex.pick ? `<p class="muted" style="margin:0 0 10px">${qs.length < ex.questions.length ? `전체 ${ex.questions.length}문항 중 무작위 ${qs.length}문항` : `전체 ${qs.length}문항 · 순서 무작위`} · 문항 수는 실전 모의고사 목록의 「몇 문제 풀까요?」에서 바꿉니다 (다음 응시부터 적용)</p>` : ''}
        ${qs.map((q) => chk[q.n] ? card(q, ans[q.n], live) : card(q, ans[q.n], null, instant && !['mc', 'ox', 'match'].includes(q.type))).join('')}
        <div class="card"><div class="row"><span style="flex:1"></span><button class="btn primary" data-submit="1">제출하고 채점</button></div></div>`;
    }
    const setAns = (n, v) => { const s = load(); (s.draft[id] = s.draft[id] || {})[n] = v; save(s); };
    const rerender = () => { const y = window.scrollY; render(id).then(() => window.scrollTo(0, y)); };
    const check = (n) => { const s = load(); s.dchk = s.dchk || {}; (s.dchk[id] = s.dchk[id] || {})[n] = 1; save(s); rerender(); };
    view.oninput = (e) => {
      const t = e.target;
      if (!t.matches || !t.matches('input.sp-in, textarea.sp-in')) return;
      setAns(t.dataset.q, t.value);
    };
    view.onchange = (e) => {
      const t = e.target;
      if (!t.matches || !t.matches('select.sp-in')) return;
      const s = load(); const d = (s.draft[id] = s.draft[id] || {});
      const arr = Array.isArray(d[t.dataset.q]) ? d[t.dataset.q] : [];
      arr[Number(t.dataset.i)] = t.value ? Number(t.value) : null;
      d[t.dataset.q] = arr; save(s);
      const q = ex.questions.find((x) => String(x.n) === t.dataset.q);
      if (instantOn() && q.left.every((l, i) => arr[i])) check(q.n);
    };
    view.onclick = (e) => {
      const t = e.target.closest('button');
      if (!t) return;
      if (t.dataset.submit) {
        const s = load(); const ans = s.draft[id] || {};
        const sel = s.sel && s.sel[id];
        const miss = qsOf(ex, sel).filter((q) => ans[q.n] == null || ans[q.n] === '').length;
        if (miss && !confirm(`안 푼 문항이 ${miss}개 있습니다. 제출할까요?`)) return;
        s.history[id] = { answers: ans, marks: (s.dmarks && s.dmarks[id]) || {}, ts: Date.now(), sel: sel || null };
        if (s.sel) delete s.sel[id];
        delete s.draft[id]; if (s.dchk) delete s.dchk[id]; if (s.dmarks) delete s.dmarks[id]; save(s); window.scrollTo(0, 0); return render(id);
      }
      if (t.dataset.retry) {
        if (!confirm('채점 기록을 지우고 다시 풀까요?')) return;
        const s = load(); delete s.history[id]; delete s.draft[id]; if (s.sel) delete s.sel[id]; if (s.dchk) delete s.dchk[id]; if (s.dmarks) delete s.dmarks[id]; save(s); window.scrollTo(0, 0); return render(id);
      }
      if (t.dataset.instant) {
        localStorage.setItem(INSTANT_KEY, instantOn() ? '0' : '1'); return rerender();
      }
      if (t.dataset.check) return check(Number(t.dataset.check));
      if (t.dataset.mark && !load().history[id]) {
        const s = load(); s.dmarks = s.dmarks || {}; const m = (s.dmarks[id] = s.dmarks[id] || {});
        m[t.dataset.q] = m[t.dataset.q] === t.dataset.mark ? undefined : t.dataset.mark;
        save(s); return rerender();
      }
      if (t.dataset.mark) {
        const s = load(); const hh = s.history[id];
        hh.marks = hh.marks || {};
        hh.marks[t.dataset.q] = hh.marks[t.dataset.q] === t.dataset.mark ? undefined : t.dataset.mark;
        save(s); const y = window.scrollY; render(id).then(() => window.scrollTo(0, y)); return;
      }
      if (t.dataset.q && t.dataset.v && !t.disabled) {
        const q = ex.questions.find((x) => String(x.n) === t.dataset.q);
        setAns(q.n, q.type === 'mc' ? Number(t.dataset.v) : t.dataset.v);
        if (instantOn()) return check(q.n);
        t.parentElement.querySelectorAll('button[data-q]').forEach((b) => b.classList.toggle('sel', b === t));
        const s = load(); const ans = s.draft[id] || {};
        const el = document.getElementById('spDone');
        if (el) el.textContent = qsOf(ex, s.sel && s.sel[id]).filter((x) => ans[x.n] != null && ans[x.n] !== '').length;
      }
    };
  }

  // 모의고사 목록에 넣을 카드
  async function cards() {
    const st = load();
    const out = [];
    for (const m of LIST) {
      const ex = await get(m.id);
      const h = st.history[m.id];
      const sc = h ? score(ex, h) : null;
      const inProgress = !h && st.draft[m.id];
      out.push(`<div class="card">
        <div class="card-title-row"><h3>${ex.noPrefix ? '' : '실전 모의고사 '}${esc(ex.title)}</h3>${inProgress ? '<span class="chip gold">진행 중</span>' : h ? '' : '<span class="chip">NEW</span>'}</div>
        <div class="stat-num">${sc ? sc.pct + '<small style="font-size:14px">점</small>' : '—'}</div>
        <div class="stat-sub">${sc ? '응시 ' + new Date(h.ts).toLocaleDateString('ko-KR') + ' · 정답 ' + sc.ok + '/' + sc.total : esc(ex.subtitle)}</div>
        <div class="row" style="margin-top:12px"><a class="btn primary sm" href="#/exam/${m.id}">${h ? '결과 보기' : inProgress ? '이어 풀기' : '시작'}</a></div>
      </div>`);
    }
    return out.join('');
  }

  window.EXAM_SPECIAL = { has: (id) => LIST.some((x) => x.id === String(id)), render, cards };
})();
