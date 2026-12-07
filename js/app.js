/* 라우터 · 홈 대시보드 · 원본 PDF · 백업/초기화 */
(function () {
  const ST = () => STUDY.load();
  const PDF_FILE = 'book.pdf';
  let pdfPage = 1;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function setActive(name) {
    document.querySelectorAll('#nav a').forEach((a) => {
      a.classList.toggle('active', a.dataset.nav === name);
    });
  }

  /* ---------- 홈 ---------- */
  async function home() {
    const view = document.getElementById('view');
    const st = ST();
    const notesStats = await NOTES.ensureData().then(() => NOTES.stats());
    const cbtAttempts = Object.keys(st.cbt.attempts).length;
    const cbtCorrect = Object.keys(st.cbt.attempts).filter((k) => st.cbt.attempts[k].correct).length;
    const cbtWrong = Object.keys(st.cbt.wrongIds).length;
    const bookmarks = Object.keys(st.cbt.bookmarks).length;
    const today = STUDY.todayEpochDay();
    const notesDue = Object.keys(st.notes.srs).filter((k) => st.notes.srs[k].due && st.notes.srs[k].due <= today).length;
    const notesWrong = Object.keys(st.notes.results).filter((k) => st.notes.results[k].r === 'no').length;
    const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
    const exams = [1, 2, 3, 4, 5].map((no) => {
      const h = st.cbt.examHistory[no];
      return `<a class="btn sm ${h ? 'on' : ''}" href="#/exam/${no}/result">${no}회 ${h ? h.score + '점' : '—'}</a>`;
    }).join(' ');

    view.innerHTML = `
      <div class="page-title"><span class="label">통합 학습 대시보드</span>오늘의 학습</div>
      <div class="grid">
        <div class="card">
          <div class="label">정리노트 풀이</div>
          <div class="stat-num">${notesStats.done}<small style="font-size:14px">/${notesStats.total}</small></div>
          <div class="bar thin"><span style="width:${pct(notesStats.done, notesStats.total)}%"></span></div>
          <div class="stat-sub">정답률 ${pct(notesStats.ok, notesStats.done)}% · 복습 예정 ${notesDue}</div>
          <div class="row" style="margin-top:10px"><a class="btn sm primary" href="#/notes">이어 풀기</a><a class="btn sm" href="#/notes">복습 예정</a></div>
        </div>
        <div class="card">
          <div class="label">CBT 문항 (300)</div>
          <div class="stat-num">${cbtAttempts}<small style="font-size:14px">/300</small></div>
          <div class="bar thin"><span style="width:${pct(cbtAttempts, 300)}%"></span></div>
          <div class="stat-sub">정답률 ${pct(cbtCorrect, cbtAttempts)}% · 오답노트 ${cbtWrong} · 북마크 ${bookmarks}</div>
          <div class="row" style="margin-top:10px"><a class="btn sm" href="#/practice">단원·오답 풀이</a><a class="btn sm" href="#/practice/all">전체</a></div>
        </div>
        <div class="card">
          <div class="label">오답 · 복습 현황</div>
          <div class="stat-num">${notesWrong + cbtWrong}</div>
          <div class="stat-sub">정리노트 오답 ${notesWrong} · CBT 오답 ${cbtWrong}</div>
          <div class="row" style="margin-top:10px"><a class="btn sm" href="#/notes">정리노트 오답</a></div>
        </div>
      </div>
      <div class="card">
        <div class="card-title-row"><h3>모의고사 기록</h3><a class="btn sm" href="#/exam">모의고사 보기</a></div>
        <div class="row">${exams}</div>
      </div>
      <div class="grid">
        <div class="card"><h3>바로가기</h3>
          <ul class="list">
            <li><a href="#/theory">단원별 이론 (11장 · 86절)</a></li>
            <li><a href="#/summary">직전 요약 · 핵심 숫자 · 용어집</a></li>
            <li><a href="#/pdf">원본 PDF</a></li>
          </ul>
        </div>
        <div class="card"><h3>백업 · 복원</h3>
          <p class="stat-sub">정리노트와 CBT 기록을 한 파일로 저장하거나 복원합니다.</p>
          <div class="row" style="margin-top:8px">
            <button class="btn sm" data-home="export">백업 내보내기</button>
            <label class="btn sm">백업 불러오기<input type="file" accept="application/json" data-home="import" style="display:none" /></label>
          </div>
          <div class="row" style="margin-top:10px">
            <button class="btn sm danger" data-home="reset">모든 기록 지우기</button>
          </div>
          <p class="stat-sub" style="margin-top:8px">옛 저장 키(anq-state-v1, auto_mech_cbt_v1)는 지우지 않고 그대로 둡니다.</p>
        </div>
      </div>`;

    view.onclick = (e) => {
      const t = e.target.closest('[data-home]');
      if (!t) return;
      if (t.dataset.home === 'export') STUDY.exportBackup();
      if (t.dataset.home === 'reset') {
        if (!confirm('정리노트와 CBT의 모든 풀이 기록을 지웁니다. 먼저 백업을 권장합니다. 계속할까요?')) return;
        const s = ST();
        s.notes = { results: {}, srs: {}, legacyPending: false };
        s.cbt = STUDY.normalizeCbt(null);
        STUDY.save();
        STUDY.toast('기록을 지웠습니다');
        home();
      }
    };
    view.onchange = (e) => {
      const t = e.target;
      if (t.dataset && t.dataset.home === 'import' && t.files && t.files[0]) {
        STUDY.importBackup(t.files[0], () => home());
      }
    };
  }

  /* ---------- 원본 PDF ---------- */
  // 폰·태블릿 브라우저는 iframe 안에 PDF 를 그리지 못한다(안드로이드 크롬은 '열기' 버튼만, iOS 는 첫 쪽만).
  // 그런 환경에서는 PDF.js 로 쪽마다 캔버스에 직접 그린다. 큰 파일이라 필요한 쪽만 범위 요청으로 받는다.
  const PDFJS_MODE = navigator.pdfViewerEnabled === false
    || /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const PDFJS_CDN = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/';
  let pdfDocP = null;
  function loadPdfDoc() {
    if (!pdfDocP) {
      pdfDocP = import(PDFJS_CDN + 'pdf.min.mjs').then((lib) => {
        lib.GlobalWorkerOptions.workerSrc = PDFJS_CDN + 'pdf.worker.min.mjs';
        return lib.getDocument({
          url: PDF_FILE, rangeChunkSize: 262144, disableAutoFetch: true, disableStream: true,
          cMapUrl: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/cmaps/', cMapPacked: true,
          standardFontDataUrl: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/standard_fonts/',
        }).promise;
      });
      pdfDocP.catch(() => { pdfDocP = null; });
    }
    return pdfDocP;
  }
  let jsGoto = () => {};
  async function mountPdfJs() {
    const box = document.getElementById('pdf-frame');
    let doc;
    try { doc = await loadPdfDoc(); } catch (e) {
      if (box.isConnected) box.innerHTML = `<p class="pdf-js-msg">PDF 를 열지 못했습니다. 인터넷 연결을 확인하거나 <a href="${PDF_FILE}#page=${pdfPage}" target="_blank" rel="noopener">새 창으로 열기</a>를 눌러 주세요.</p>`;
      return;
    }
    if (!box.isConnected) return;
    const first = await doc.getPage(1);
    const vp1 = first.getViewport({ scale: 1 });
    const ratio = vp1.height / vp1.width;
    const n = doc.numPages;
    pdfPage = Math.min(pdfPage, n);
    box.innerHTML = '';
    const slots = [];
    for (let i = 1; i <= n; i++) {
      const d = document.createElement('div');
      d.className = 'pdf-js-page'; d.dataset.p = i;
      d.style.aspectRatio = '1 / ' + ratio;
      box.appendChild(d); slots.push(d);
    }
    const drawn = new Map();               // 쪽 번호 → 캔버스 (화면 근처 쪽만 유지)
    const render = async (i) => {
      if (drawn.has(i)) return;
      drawn.set(i, null);
      const page = await doc.getPage(i);
      const w = slots[i - 1].clientWidth || box.clientWidth;
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      const vp = page.getViewport({ scale: (w * dpr) / page.getViewport({ scale: 1 }).width });
      const cv = document.createElement('canvas');
      cv.width = Math.floor(vp.width); cv.height = Math.floor(vp.height);
      await page.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise;
      if (!drawn.has(i)) return;
      drawn.set(i, cv);
      slots[i - 1].replaceChildren(cv);
    };
    const visible = new Set();
    const io = new IntersectionObserver((ents) => {
      ents.forEach((en) => {
        const i = Number(en.target.dataset.p);
        if (en.isIntersecting) { visible.add(i); render(i); if (i < n) render(i + 1); }
        else visible.delete(i);
      });
      // 멀리 벗어난 쪽은 지워 메모리를 아낀다
      const lo = Math.min(...visible, Infinity), hi = Math.max(...visible, -Infinity);
      drawn.forEach((cv, i) => { if (cv && (i < lo - 3 || i > hi + 3)) { drawn.delete(i); slots[i - 1].replaceChildren(); } });
    }, { root: box, rootMargin: '200% 0px' });
    // 지금 보는 쪽 번호: 화면 위쪽 1/3 지점에 걸친 쪽
    box.addEventListener('scroll', () => {
      const y = box.scrollTop + box.clientHeight / 3, step = slots[1] ? slots[1].offsetTop - slots[0].offsetTop : 1;
      const p = Math.min(n, Math.max(1, Math.floor((y - slots[0].offsetTop) / step) + 1));
      if (p === pdfPage) return;
      pdfPage = p;
      const inp = document.getElementById('pdf-page');
      if (inp && document.activeElement !== inp) inp.value = p;
    }, { passive: true });
    slots.forEach((d) => io.observe(d));
    jsGoto = (p) => {
      pdfPage = Math.min(Math.max(1, p), n);
      const inp = document.getElementById('pdf-page'); if (inp) inp.value = pdfPage;
      box.scrollTop = slots[pdfPage - 1].offsetTop;   // .pdf-js 가 position:relative 라 쪽의 offsetTop 은 상자 기준
    };
    jsGoto(pdfPage);
  }

  function pdf(page) {
    if (page) pdfPage = Math.max(1, Number(page) || 1);
    const view = document.getElementById('view');
    // PDF 는 최대한 크게: 제목·여백을 없애고 화면 높이를 다 쓰며, 페이지는 폭에 꽉 맞춘다(FitH)
    view.classList.add('pdf-mode');
    view.innerHTML = `
      <div class="card pdf-card">
        <div class="row" style="justify-content:space-between">
          <div class="row">
            <button class="btn sm" data-pdf="-1">◀</button>
            <label class="label">페이지 <input type="number" id="pdf-page" min="1" value="${pdfPage}" style="width:90px" /></label>
            <button class="btn sm" data-pdf="go">이동</button>
            <button class="btn sm" data-pdf="1">▶</button>
          </div>
          <div class="row">
            <button class="btn sm" data-pdf="full" title="PDF 만 화면 전체로 크게 보기 (Esc 로 나가기)">⛶ 전체 화면</button>
            <a class="btn sm" href="${PDF_FILE}#page=${pdfPage}" target="_blank" rel="noopener">새 창으로 열기</a>
          </div>
        </div>
        ${PDFJS_MODE
          ? '<div class="pdf-frame pdf-js" id="pdf-frame"><p class="pdf-js-msg">PDF 여는 중…</p></div>'
          : `<iframe class="pdf-frame" id="pdf-frame" title="원본 PDF" allow="fullscreen" allowfullscreen src="${PDF_FILE}#page=${pdfPage}&view=FitH"></iframe>`}
      </div>`;
    if (PDFJS_MODE) mountPdfJs();
    view.onclick = (e) => {
      const t = e.target.closest('[data-pdf]');
      if (!t) return;
      const v = t.dataset.pdf;
      if (v === 'full') {
        const f = document.getElementById('pdf-frame');
        const req = f && (f.requestFullscreen || f.webkitRequestFullscreen);
        if (req) req.call(f);
        return;
      }
      if (v === 'go') pdfPage = Math.max(1, Number(document.getElementById('pdf-page').value) || 1);
      else pdfPage = Math.max(1, pdfPage + Number(v));
      if (PDFJS_MODE) jsGoto(pdfPage); else pdf();
    };
    view.onchange = (e) => {
      if (e.target.id !== 'pdf-page') return;
      pdfPage = Math.max(1, Number(e.target.value) || 1);
      if (PDFJS_MODE) jsGoto(pdfPage); else pdf();
    };
  }

  /* ---------- 라우터 ---------- */
  async function route() {
    /* 데스크탑 모드에서는 창(iframe)이 화면을 맡으므로 본문을 그리지 않는다 */
    if (document.documentElement.classList.contains('mode-desktop')) return;
    const hash = (location.hash || '#/home').replace(/^#\/?/, '');
    const [name, a, b] = hash.split('/');
    const view = document.getElementById('view');
    view.classList.remove('pdf-mode');
    view.onclick = null;
    view.onchange = null;
    setActive(name);
    window.scrollTo(0, 0);
    try {
      switch (name) {
        case 'notes': return await NOTES.render();
        case 'exam':
          if (a && b === 'result') return await EXAM.result(a);
          if (a) return await EXAM.run(a);
          return await EXAM.list();
        case 'practice': return await EXAM.practice(a ? { chapter: a } : null);
        case 'search': return await SEARCH.render(a);
        case 'carwiki': return await CARWIKI_UI.render(a, b);
        case 'ps2': return await PS2_UI.render();
        case 'calc': return CALC.render();
        case 'ai': return await EXAM.ai(a);
        case 'theory': return a ? await THEORY.section(a) : await THEORY.chapters();
        case 'summary': return await SUMMARY.render();
        case 'pdf': return pdf(a);
        case 'desk': return DESK.render();
        case 'home':
        default:
          return await home();
      }
    } catch (err) {
      view.innerHTML = `<div class="card"><h3>문제가 생겼습니다</h3><p class="muted">${esc(err && err.message ? err.message : err)}</p></div>`;
    }
  }

  function init() {
    STUDY.load();
    if (!location.hash) location.hash = '#/home';
    window.addEventListener('hashchange', route);
    /* 데스크탑 모드를 켜거나 끌 때 본문을 다시 그린다 */
    let deskMode = document.documentElement.classList.contains('mode-desktop');
    document.addEventListener('themechange', () => {
      const on = document.documentElement.classList.contains('mode-desktop');
      if (on !== deskMode) { deskMode = on; route(); }
    });
    route();
  }

  init();
})();
