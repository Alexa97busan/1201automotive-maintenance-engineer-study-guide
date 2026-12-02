/* 데스크탑 모드: 배경화면 + 바탕화면 아이콘 + 창(드래그·최소화·닫기) + 하단 작업표시줄.
 * 아이콘을 누르면 앱이 창 안에 열린다. 앱은 같은 사이트를 ?embed=1 로 iframe에 띄운다.
 * 설정(study-theme-v1): mode(모드), wall(배경화면). 학습 기록은 같은 저장소를 공유한다 (state.js 가 다른 창의 저장을 반영).
 */
(function () {
  if (document.documentElement.classList.contains('embed')) return;
  const root = document.documentElement;

  const wall = document.createElement('div');
  wall.className = 'dm-wall';
  wall.setAttribute('aria-hidden', 'true');
  document.body.prepend(wall);

  const taskbar = document.getElementById('dmTaskbar');
  const desk = document.createElement('div');
  desk.className = 'dm-desk';
  desk.innerHTML = '<div class="dm-icons" id="dmIcons"></div>';
  document.body.insertBefore(desk, taskbar);
  const iconsEl = document.getElementById('dmIcons');
  const startBtn = document.getElementById('dmStart');
  const menu = document.getElementById('dmMenu');
  const running = document.getElementById('dmQuick');
  const clockEl = document.getElementById('dmClock');

  /* 바탕화면 항목: 내부 앱(창), 외부 사이트(새 탭), 화면 설정(창) */
  function items() {
    const apps = (window.DESK && window.DESK.apps) || [];
    const list = apps.map((a) => (a.external
      ? { kind: 'ext', key: a.href, label: a.label, sub: a.sub, img: a.img, href: a.href }
      : { kind: 'app', key: a.href.replace(/^#\/?/, ''), label: a.label, sub: a.sub, img: a.img, href: a.href }));
    list.push({ kind: 'settings', key: 'settings', label: '화면 설정', sub: '모드, 배경화면, 테마', img: null });
    return list;
  }
  const ITEMS = items();

  /* ---------- 창 관리 ---------- */
  const wins = new Map(); // key -> { el, title, min }
  let z = 20;
  let activeKey = null;

  function keyOf(el) {
    for (const [k, w] of wins) if (w.el === el) return k;
    return null;
  }

  function panelHTML() {
    return `
      <label class="dm-row">화면 모드<select data-k="mode"><option value="site">일반 사이트</option><option value="desktop">데스크탑 모드</option></select></label>
      <label class="dm-row">배경화면<select data-k="wall"><option value="rain">매트릭스 비</option><option value="black">검정 화면</option><option value="city">매트릭스 도시</option></select></label>
      <label class="dm-row">테마<select data-k="theme"><option value="mac">올드맥 흑백 픽셀</option><option value="matrix">매트릭스</option></select></label>
      <label class="dm-row">색<select data-k="palette"><option value="green">포스포르 그린</option><option value="cyan">자이언 시안</option><option value="amber">앰버 경고</option><option value="steel">리얼 월드 스틸</option><option value="construct">컨스트럭트 화이트</option></select></label>
      <label class="dm-row dm-check"><input type="checkbox" data-k="crt"> CRT 스캔라인</label>
      <label class="dm-row dm-check"><input type="checkbox" data-k="curve"> 곡률(볼록 화면)</label>
      <label class="dm-row dm-check"><input type="checkbox" data-k="rain"> 디지털 레인 (일반 사이트에서만)</label>`;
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

  function createWin(key, title, opt) {
    const el = document.createElement('section');
    el.className = 'dm-win';
    el.setAttribute('aria-label', title);
    el.innerHTML = '<header class="dm-win-bar"><span class="dm-win-title"></span>'
      + '<span class="dm-win-ctl"><button type="button" class="dm-win-btn" data-act="min" aria-label="최소화">_</button>'
      + '<button type="button" class="dm-win-btn" data-act="close" aria-label="닫기">×</button></span></header>'
      + '<div class="dm-win-body"></div>';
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
    const w = Math.max(320, Math.min(960, window.innerWidth - 80));
    const h = Math.max(200, Math.min(620, window.innerHeight - 120));
    el.style.width = w + 'px';
    el.style.height = h + 'px';
    el.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, 96 + (n % 8) * 28)) + 'px';
    el.style.top = Math.max(8, Math.min(window.innerHeight - h - 60, 24 + (n % 8) * 28)) + 'px';
    desk.appendChild(el);
    wins.set(key, { el, title, min: false });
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

  function renderRunning() {
    running.innerHTML = [...wins].map(([k, w]) =>
      `<button type="button" class="dm-task-btn${k === activeKey && !w.min ? ' on' : ''}" data-key="${k}">${w.title}</button>`).join('');
  }

  /* ---------- 이벤트 ---------- */
  // 창 이동: 제목줄을 끌면 움직인다. 창을 누르면 앞으로 나온다.
  desk.addEventListener('pointerdown', (e) => {
    const winEl = e.target.closest('.dm-win');
    if (!winEl) return;
    focus(keyOf(winEl));
    const bar = e.target.closest('.dm-win-bar');
    if (!bar || e.target.closest('.dm-win-btn')) return;
    const sx = e.clientX;
    const sy = e.clientY;
    const ox = winEl.offsetLeft;
    const oy = winEl.offsetTop;
    bar.setPointerCapture(e.pointerId);
    const move = (ev) => {
      const nx = Math.min(window.innerWidth - 80, Math.max(80 - winEl.offsetWidth, ox + ev.clientX - sx));
      const ny = Math.min(window.innerHeight - 60, Math.max(0, oy + ev.clientY - sy));
      winEl.style.left = nx + 'px';
      winEl.style.top = ny + 'px';
    };
    const up = () => {
      bar.removeEventListener('pointermove', move);
      bar.removeEventListener('pointerup', up);
      bar.removeEventListener('pointercancel', up);
    };
    bar.addEventListener('pointermove', move);
    bar.addEventListener('pointerup', up);
    bar.addEventListener('pointercancel', up);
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
    if (icon) open(ITEMS[Number(icon.dataset.i)]);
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
    `<button type="button" class="dm-icon" data-i="${i}" title="${it.sub}">`
    + `<span class="dm-ico-img">${it.img ? `<img src="${it.img}" alt="" />` : '<span class="dm-ico-glyph">⚙</span>'}</span>`
    + `<span class="dm-ico-label">${it.label}${it.kind === 'ext' ? ' ↗' : ''}</span></button>`).join('');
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
