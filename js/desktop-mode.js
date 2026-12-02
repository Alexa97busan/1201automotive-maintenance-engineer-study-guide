/* 데스크탑 모드: 바탕화면 아이콘(픽셀, 드래그로 옮기며 칸에 하나씩·겹치지 않음) + 창(이동·8방향 크기 조절·최소화·닫기·좌우 붙이기) + 하단 작업표시줄.
 * 아이콘을 누르면 앱이 창 안에 열린다. 앱은 같은 사이트를 ?embed=1 로 iframe에 띄운다.
 * 창을 화면 왼쪽/오른쪽 끝으로 끌어 놓으면 좌우 절반 크기로 붙는다.
 * 설정(study-theme-v1): mode(모드). 아이콘 위치는 study-desk-layout-v1 에 저장한다.
 * 학습 기록은 같은 저장소를 공유한다 (state.js 가 다른 창의 저장을 반영).
 */
(function () {
  if (document.documentElement.classList.contains('embed')) return;
  const root = document.documentElement;
  const TASK_H = 44; // 작업표시줄 높이 (styles-desktop.css 와 맞춘다)
  const MIN_W = 320; // 창 최소 크기
  const MIN_H = 200;
  const CELL_W = 104; // 아이콘 칸 크기 (아이콘 96px 보다 크게 잡아 겹치지 않게 한다)
  const CELL_H = 120;
  const PAD = 12;
  const LAYOUT_KEY = 'study-desk-layout-v1';

  const taskbar = document.getElementById('dmTaskbar');
  const desk = document.createElement('div');
  desk.className = 'dm-desk';
  desk.innerHTML = '<div class="dm-icons" id="dmIcons"></div>';
  document.body.insertBefore(desk, taskbar);
  const iconsEl = document.getElementById('dmIcons');
  const snapEl = document.createElement('div');
  snapEl.className = 'dm-snap';
  desk.appendChild(snapEl);
  const startBtn = document.getElementById('dmStart');
  const menu = document.getElementById('dmMenu');
  const running = document.getElementById('dmQuick');
  const clockEl = document.getElementById('dmClock');

  /* 픽셀 아이콘 번호 (노트 사이트의 1비트 아이콘 세트). 새로 세트는 올드맥, 매트릭스 세트는 매트릭스 테마에서 보인다. */
  const PX = { exam: '01', practice: '07', notes: '11', theory: '10', 'https://alexa97busan.github.io/auto-network-electronics-notes/': '12', settings: '09' };

  /* 바탕화면 항목: 내부 앱(창), 외부 사이트(새 탭), 화면 설정(창) */
  function items() {
    const apps = (window.DESK && window.DESK.apps) || [];
    const list = apps.map((a) => (a.external
      ? { kind: 'ext', key: a.href, label: a.label, sub: a.sub, href: a.href }
      : { kind: 'app', key: a.href.replace(/^#\/?/, ''), label: a.label, sub: a.sub, href: a.href }));
    list.push({ kind: 'settings', key: 'settings', label: '화면 설정', sub: '모드, 테마, 색' });
    return list;
  }
  const ITEMS = items();

  function iconImg(it) {
    const n = PX[it.key];
    if (!n) return '';
    return `<img class="dm-px dm-px-new" src="assets/desk-icons/new-${n}.png" alt="" />`
      + `<img class="dm-px dm-px-matrix" src="assets/desk-icons/matrix-${n}.png" alt="" />`;
  }

  function clamp(v, lo, hi) {
    return Math.min(hi, Math.max(lo, v));
  }

  /* ---------- 바탕화면 아이콘 배치: 칸에 하나씩, 겹치지 않음 ---------- */
  const iconEls = new Map(); // key -> 아이콘 요소
  let layout = {}; // key -> [열, 행]

  function grid() {
    return {
      cols: Math.max(1, Math.floor((window.innerWidth - PAD * 2) / CELL_W)),
      rows: Math.max(1, Math.floor((window.innerHeight - TASK_H - PAD * 2) / CELL_H)),
    };
  }

  function isFree(c, r, except) {
    return !Object.keys(layout).some((k) => k !== except && layout[k][0] === c && layout[k][1] === r);
  }

  // 목표 칸(소수 가능)에서 가장 가까운 빈 칸
  function nearestFree(c, r, except) {
    const g = grid();
    const tc = clamp(Math.round(c), 0, g.cols - 1);
    const tr = clamp(Math.round(r), 0, g.rows - 1);
    let best = null;
    let bestD = Infinity;
    for (let cc = 0; cc < g.cols; cc++) {
      for (let rr = 0; rr < g.rows; rr++) {
        if (!isFree(cc, rr, except)) continue;
        const d = (cc - tc) * (cc - tc) + (rr - tr) * (rr - tr);
        if (d < bestD) { bestD = d; best = [cc, rr]; }
      }
    }
    return best || [tc, tr];
  }

  function placeIcon(key, c, r) {
    layout[key] = [c, r];
    const el = iconEls.get(key);
    el.style.left = (PAD + c * CELL_W) + 'px';
    el.style.top = (PAD + r * CELL_H) + 'px';
  }

  function loadLayout() {
    try { return JSON.parse(localStorage.getItem(LAYOUT_KEY)) || {}; } catch (e) { return {}; }
  }

  function saveLayout() {
    try { localStorage.setItem(LAYOUT_KEY, JSON.stringify(layout)); } catch (e) { /* 저장 불가 환경 */ }
  }

  // 저장된 배치를 현재 화면 크기에 맞춘다. 칸이 없거나 겹치면 가까운 빈 칸으로 옮긴다.
  function arrangeIcons() {
    const saved = loadLayout();
    const prev = layout;
    layout = {};
    ITEMS.forEach((it, i) => {
      const p = [saved[it.key], prev[it.key]].find((v) => Array.isArray(v) && v.length === 2) || [0, i];
      const [c, r] = nearestFree(p[0], p[1], null);
      placeIcon(it.key, c, r);
    });
    saveLayout();
  }

  let suppressKey = null; // 드래그 직후 생기는 클릭은 앱을 열지 않는다

  function startIconDrag(key, e) {
    const el = iconEls.get(key);
    const sx = e.clientX;
    const sy = e.clientY;
    const ox = el.offsetLeft;
    const oy = el.offsetTop;
    let moved = false;
    el.setPointerCapture(e.pointerId);
    const move = (ev) => {
      if (!moved) {
        if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 5) return;
        moved = true;
        el.classList.add('dragging');
      }
      el.style.left = clamp(ox + ev.clientX - sx, 0, window.innerWidth - el.offsetWidth) + 'px';
      el.style.top = clamp(oy + ev.clientY - sy, 0, window.innerHeight - TASK_H - el.offsetHeight) + 'px';
    };
    const up = () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      el.classList.remove('dragging');
      if (!moved) return;
      suppressKey = key;
      setTimeout(() => { if (suppressKey === key) suppressKey = null; }, 300);
      const c = (el.offsetLeft - PAD) / CELL_W;
      const r = (el.offsetTop - PAD) / CELL_H;
      const [nc, nr] = nearestFree(c, r, key);
      placeIcon(key, nc, nr);
      saveLayout();
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  }

  /* ---------- 창 관리 ---------- */
  const wins = new Map(); // key -> { el, title, min, snap, rect }
  let z = 20;
  let activeKey = null;

  function keyOf(el) {
    for (const [k, w] of wins) if (w.el === el) return k;
    return null;
  }

  function panelHTML() {
    return `
      <label class="dm-row">화면 모드<select data-k="mode"><option value="site">일반 사이트</option><option value="desktop">데스크탑 모드</option></select></label>
      <label class="dm-row">테마<select data-k="theme"><option value="mac">올드맥 흑백 픽셀</option><option value="matrix">매트릭스</option></select></label>
      <label class="dm-row">색<select data-k="palette"><option value="green">포스포르 그린</option><option value="cyan">자이언 시안</option><option value="amber">앰버 경고</option><option value="steel">리얼 월드 스틸</option><option value="construct">컨스트럭트 화이트</option></select></label>
      <label class="dm-row dm-check"><input type="checkbox" data-k="crt"> CRT 스캔라인</label>
      <label class="dm-row dm-check"><input type="checkbox" data-k="curve"> 곡률(볼록 화면)</label>
      <label class="dm-row dm-check"><input type="checkbox" data-k="rain"> 디지털 레인</label>`;
  }

  function settingsPanel() {
    const node = document.createElement('div');
    node.className = 'dm-panel';
    node.innerHTML = panelHTML();
    node.addEventListener('change', (e) => {
      const k = e.target.dataset.k;
      if (!k || !window.THEME) return;
      const v = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
      window.THEME.set({ [k]: v });
    });
    return node;
  }

  function syncPanels(s) {
    document.querySelectorAll('.dm-panel [data-k]').forEach((c) => {
      const v = s[c.dataset.k];
      if (c.type === 'checkbox') c.checked = !!v; else c.value = v;
    });
  }

  const GRIP_DIRS = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'];

  function createWin(key, title, opt) {
    const el = document.createElement('section');
    el.className = 'dm-win';
    el.setAttribute('aria-label', title);
    el.innerHTML = '<header class="dm-win-bar"><span class="dm-win-title"></span>'
      + '<span class="dm-win-ctl"><button type="button" class="dm-win-btn" data-act="min" aria-label="최소화">_</button>'
      + '<button type="button" class="dm-win-btn" data-act="close" aria-label="닫기">×</button></span></header>'
      + '<div class="dm-win-body"></div>'
      + GRIP_DIRS.map((d) => `<span class="dm-grip dm-grip-${d}" data-dir="${d}"></span>`).join('');
    el.querySelector('.dm-win-title').textContent = title;
    const body = el.querySelector('.dm-win-body');
    if (opt.src) {
      const f = document.createElement('iframe');
      f.src = opt.src;
      f.title = title;
      body.appendChild(f);
    } else {
      body.appendChild(opt.node);
    }
    const n = wins.size;
    const w = Math.max(MIN_W, Math.min(960, window.innerWidth - 80));
    const h = Math.max(MIN_H, Math.min(620, window.innerHeight - 120));
    el.style.width = w + 'px';
    el.style.height = h + 'px';
    el.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, 96 + (n % 8) * 28)) + 'px';
    el.style.top = Math.max(8, Math.min(window.innerHeight - h - 60, 24 + (n % 8) * 28)) + 'px';
    desk.appendChild(el);
    wins.set(key, { el, title, min: false, snap: null, rect: null });
    focus(key);
  }

  function focus(key) {
    const w = wins.get(key);
    if (!w) return;
    w.min = false;
    w.el.classList.remove('min');
    w.el.style.zIndex = ++z;
    activeKey = key;
    renderRunning();
  }

  function minimize(key) {
    const w = wins.get(key);
    if (!w) return;
    w.min = true;
    w.el.classList.add('min');
    if (activeKey === key) activeKey = null;
    renderRunning();
  }

  function close(key) {
    const w = wins.get(key);
    if (!w) return;
    w.el.remove();
    wins.delete(key);
    if (activeKey === key) activeKey = null;
    renderRunning();
  }

  function closeAll() {
    [...wins.keys()].forEach(close);
  }

  function open(it) {
    if (it.kind === 'ext') { window.open(it.href, '_blank', 'noopener,noreferrer'); return; }
    if (wins.has(it.key)) { focus(it.key); return; }
    if (it.kind === 'settings') { createWin(it.key, it.label, { node: settingsPanel() }); return; }
    createWin(it.key, it.label, { src: new URL('./?embed=1' + it.href, location.href).href });
  }

  // 안쪽 앱(iframe)이 바탕화면에 새 창을 열 때 쓴다. 같은 경로의 창이 있으면 그 창을 앞으로 가져온다.
  window.DESKTOP = {
    openRoute(hash, title) {
      const key = 'route:' + hash;
      const src = new URL('./?embed=1' + hash, location.href).href;
      if (wins.has(key)) {
        const w = wins.get(key);
        w.el.querySelector('iframe').src = src;
        focus(key);
        return;
      }
      createWin(key, title, { src });
    },
  };

  function renderRunning() {
    running.innerHTML = [...wins].map(([k, w]) =>
      `<button type="button" class="dm-task-btn${k === activeKey && !w.min ? ' on' : ''}" data-key="${k}">${w.title}</button>`).join('');
  }

  /* ---------- 좌우 붙이기 ---------- */
  function zoneAt(x) {
    if (x <= 6) return 'left';
    if (x >= window.innerWidth - 6) return 'right';
    return null;
  }

  function snapRect(zone) {
    const hw = Math.floor(window.innerWidth / 2);
    return {
      left: zone === 'left' ? 0 : hw,
      top: 0,
      width: zone === 'left' ? hw : window.innerWidth - hw,
      height: window.innerHeight - TASK_H,
    };
  }

  function applyRect(w, r) {
    w.el.style.left = r.left + 'px';
    w.el.style.top = r.top + 'px';
    w.el.style.width = r.width + 'px';
    w.el.style.height = r.height + 'px';
    w.snap = null;
  }

  function snapTo(w, zone) {
    if (!w.snap) w.rect = { left: w.el.offsetLeft, top: w.el.offsetTop, width: w.el.offsetWidth, height: w.el.offsetHeight };
    applyRect(w, snapRect(zone));
    w.snap = zone;
  }

  function showSnapPreview(zone) {
    if (!zone) { snapEl.classList.remove('on'); return; }
    const r = snapRect(zone);
    snapEl.style.left = r.left + 'px';
    snapEl.style.top = r.top + 'px';
    snapEl.style.width = r.width + 'px';
    snapEl.style.height = r.height + 'px';
    snapEl.classList.add('on');
  }

  /* ---------- 창 이동 / 크기 조절 ---------- */
  function startMove(w, bar, e) {
    const el = w.el;
    let sx = e.clientX;
    let sy = e.clientY;
    let ox = el.offsetLeft;
    let oy = el.offsetTop;
    let moved = false;
    bar.setPointerCapture(e.pointerId);
    const move = (ev) => {
      if (!moved) {
        if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 4) return;
        moved = true;
        if (w.snap) {
          // 붙은 창을 끌면 원래 크기로 돌아가고, 커서 아래에 다시 놓인다
          applyRect(w, { ...w.rect, left: ev.clientX - w.rect.width / 2, top: ev.clientY - 15 });
          sx = ev.clientX; sy = ev.clientY; ox = el.offsetLeft; oy = el.offsetTop;
        }
      }
      const nx = Math.min(window.innerWidth - 80, Math.max(80 - el.offsetWidth, ox + ev.clientX - sx));
      const ny = Math.min(window.innerHeight - 60, Math.max(0, oy + ev.clientY - sy));
      el.style.left = nx + 'px';
      el.style.top = ny + 'px';
      showSnapPreview(zoneAt(ev.clientX));
    };
    const up = (ev) => {
      bar.removeEventListener('pointermove', move);
      bar.removeEventListener('pointerup', up);
      bar.removeEventListener('pointercancel', up);
      showSnapPreview(null);
      if (moved && ev.type === 'pointerup') {
        const zone = zoneAt(ev.clientX);
        if (zone) snapTo(w, zone);
      }
    };
    bar.addEventListener('pointermove', move);
    bar.addEventListener('pointerup', up);
    bar.addEventListener('pointercancel', up);
  }

  // 손잡이 방향(n, s, e, w 조합)에 따라 가장자리를 움직인다. 최소 크기와 화면 밖은 넘지 않는다.
  function startResize(w, grip, e) {
    const el = w.el;
    const dir = grip.dataset.dir;
    const sx = e.clientX;
    const sy = e.clientY;
    const L = el.offsetLeft;
    const T = el.offsetTop;
    const W = el.offsetWidth;
    const H = el.offsetHeight;
    grip.setPointerCapture(e.pointerId);
    const move = (ev) => {
      const dx = ev.clientX - sx;
      const dy = ev.clientY - sy;
      let l = L;
      let t = T;
      let wd = W;
      let ht = H;
      if (dir.includes('e')) wd = clamp(W + dx, MIN_W, window.innerWidth - L);
      if (dir.includes('w')) { l = clamp(L + dx, 0, L + W - MIN_W); wd = L + W - l; }
      if (dir.includes('s')) ht = clamp(H + dy, MIN_H, window.innerHeight - TASK_H - T);
      if (dir.includes('n')) { t = clamp(T + dy, 0, T + H - MIN_H); ht = T + H - t; }
      el.style.left = l + 'px';
      el.style.top = t + 'px';
      el.style.width = wd + 'px';
      el.style.height = ht + 'px';
      w.snap = null; // 직접 크기를 바꾸면 붙이기 상태를 푼다
    };
    const up = () => {
      grip.removeEventListener('pointermove', move);
      grip.removeEventListener('pointerup', up);
      grip.removeEventListener('pointercancel', up);
    };
    grip.addEventListener('pointermove', move);
    grip.addEventListener('pointerup', up);
    grip.addEventListener('pointercancel', up);
  }

  /* ---------- 이벤트 ---------- */
  desk.addEventListener('pointerdown', (e) => {
    const icon = e.target.closest('.dm-icon');
    if (icon) { startIconDrag(icon.dataset.key, e); return; }
    const winEl = e.target.closest('.dm-win');
    if (!winEl) return;
    const key = keyOf(winEl);
    const w = wins.get(key);
    if (!w) return;
    focus(key);
    const grip = e.target.closest('.dm-grip');
    if (grip) { startResize(w, grip, e); return; }
    const bar = e.target.closest('.dm-win-bar');
    if (!bar || e.target.closest('.dm-win-btn')) return;
    startMove(w, bar, e);
  });

  desk.addEventListener('click', (e) => {
    const btn = e.target.closest('.dm-win-btn');
    if (btn) {
      const key = keyOf(btn.closest('.dm-win'));
      if (key === null) return;
      if (btn.dataset.act === 'close') close(key); else minimize(key);
      return;
    }
    const icon = e.target.closest('.dm-icon');
    if (icon) {
      if (suppressKey === icon.dataset.key) { suppressKey = null; return; }
      open(ITEMS[Number(icon.dataset.i)]);
    }
  });

  running.addEventListener('click', (e) => {
    const b = e.target.closest('.dm-task-btn');
    if (!b) return;
    const k = b.dataset.key;
    const w = wins.get(k);
    if (!w) return;
    if (w.min || k !== activeKey) focus(k); else minimize(k);
  });

  menu.addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    closeMenu();
    if (btn.dataset.site) { if (window.THEME) window.THEME.set({ mode: 'site' }); return; }
    open(ITEMS[Number(btn.dataset.i)]);
  });

  function openMenu() { menu.hidden = false; startBtn.setAttribute('aria-expanded', 'true'); }
  function closeMenu() { menu.hidden = true; startBtn.setAttribute('aria-expanded', 'false'); }
  startBtn.addEventListener('click', () => (menu.hidden ? openMenu() : closeMenu()));
  document.addEventListener('click', (e) => {
    if (!menu.hidden && !taskbar.contains(e.target)) closeMenu();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenu(); });

  function tick() {
    clockEl.textContent = new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });
  }

  /* ---------- 초기화 ---------- */
  iconsEl.innerHTML = ITEMS.map((it, i) =>
    `<button type="button" class="dm-icon" data-i="${i}" data-key="${it.key}" title="${it.sub}">`
    + `<span class="dm-ico-img">${iconImg(it)}</span>`
    + `<span class="dm-ico-label">${it.label}${it.kind === 'ext' ? ' ↗' : ''}</span></button>`).join('');
  iconsEl.querySelectorAll('.dm-icon').forEach((el, i) => iconEls.set(ITEMS[i].key, el));
  arrangeIcons();
  window.addEventListener('resize', arrangeIcons);

  menu.innerHTML = ITEMS.map((it, i) =>
    `<button type="button" class="dm-menu-item" data-i="${i}">${it.label}${it.kind === 'ext' ? ' ↗' : ''}</button>`).join('')
    + '<button type="button" class="dm-menu-item dm-menu-site" data-site="1">일반 사이트로 보기</button>';
  renderRunning();
  tick();
  setInterval(tick, 15000);

  // 모드가 꺼지면 창을 모두 닫고, 설정 창 값은 설정이 바뀔 때마다 맞춘다
  let deskOn = root.classList.contains('mode-desktop');
  document.addEventListener('themechange', (e) => {
    const on = root.classList.contains('mode-desktop');
    if (on !== deskOn) { deskOn = on; if (!on) closeAll(); }
    closeMenu();
    syncPanels(e.detail || {});
  });
})();
