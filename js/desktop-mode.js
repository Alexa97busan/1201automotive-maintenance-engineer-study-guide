/* 데스크탑 모드: 바탕화면 아이콘(픽셀, 원하는 곳에 자유롭게 놓음·겹치지 않음·드래그 이동·다중 선택·새 폴더) + 창(이동·8방향 크기 조절·최소화·닫기·좌우 붙이기) + 하단 작업표시줄.
 * 아이콘을 누르면 앱이 창 안에 열린다. 앱은 같은 사이트를 ?embed=1 로 iframe에 띄운다.
 * 창을 화면 왼쪽/오른쪽 끝으로 끌어 놓으면 좌우 절반 크기로 붙는다.
 * 설정(study-theme-v1): mode(모드). 아이콘 위치는 study-desk-pos-v1, 폴더 목록은 study-desk-folders-v1 에 저장한다.
 * 학습 기록은 같은 저장소를 공유한다 (state.js 가 다른 창의 저장을 반영).
 */
(function () {
  if (document.documentElement.classList.contains('embed')) return;
  const root = document.documentElement;
  // 창 안 앱(iframe) 주소에 배포 버전을 붙인다. 브라우저가 예전 ?embed=1 페이지(최대 10분 캐시)를 재사용해 옛 화면이 뜨는 것을 막는다.
  const BUILD = (document.currentScript && new URL(document.currentScript.src).searchParams.get('v')) || String(Date.now());
  const EMBED_Q = './?embed=1&v=' + encodeURIComponent(BUILD);
  const TASK_H = 44; // 작업표시줄 높이 (styles-desktop.css 와 맞춘다)
  const MIN_W = 320; // 창 최소 크기
  const MIN_H = 200;
  const CELL_W = 104; // 예전 칸 배치를 옮기거나 기본 자리를 정할 때 쓰는 칸 크기
  const CELL_H = 120;
  const PAD = 12;
  const LAYOUT_KEY = 'study-desk-layout-v1'; // 예전 칸 배치 (처음 한 번 읽어서 옮긴다)
  const POS_KEY = 'study-desk-pos-v1';
  const FOLDER_KEY = 'study-desk-folders-v1';

  const taskbar = document.getElementById('dmTaskbar');
  const desk = document.createElement('div');
  desk.className = 'dm-desk';
  desk.innerHTML = '<div class="dm-icons" id="dmIcons"></div>';
  document.body.insertBefore(desk, taskbar);
  const iconsEl = document.getElementById('dmIcons');
  const snapEl = document.createElement('div');
  snapEl.className = 'dm-snap';
  desk.appendChild(snapEl);
  const ctx = document.createElement('div'); // 우클릭 메뉴 (화면 전체 기준이라 body 에 둔다)
  ctx.className = 'dm-ctx';
  ctx.hidden = true;
  document.body.appendChild(ctx);
  const startBtn = document.getElementById('dmStart');
  const menu = document.getElementById('dmMenu');
  const running = document.getElementById('dmQuick');
  const clockEl = document.getElementById('dmClock');

  /* 픽셀 아이콘 번호 (노트 사이트의 1비트 아이콘 세트). 새로 세트는 올드맥, 매트릭스 세트는 매트릭스 테마에서 보인다. */
  const PX = { engine3d: '22', turbo3d: '24', exam: '01', practice: '07', search: '18', carwiki: '23', calc: '20', 'https://alexa97busan.github.io/GreenAicarmechanic1020/': '19', 'https://alexa97busan.github.io/2025caraptest0901/': '21', notes: '11', theory: '10', 'https://alexa97busan.github.io/auto-network-electronics-notes/': '12', 'https://alexa97busan.github.io/dr_cockpit_web/web/hub.html': '17', 'https://www.youtube.com/@SNWN97': '25', 'https://blog.naver.com/cnd6305': '26', chrome: '27', settings: '09', themenext: '13', fontsize: '14' };
  const MEMO_KEY = 'study-desk-memos-v1';

  /* 앱·설정 항목 (시작 메뉴에도 쓴다). 폴더는 사용자가 만든 것이라 따로 저장한다. */
  function items() {
    const apps = (window.DESK && window.DESK.apps) || [];
    const list = apps.map((a) => (a.external
      ? { kind: 'ext', key: a.href, label: a.label, sub: a.sub, href: a.href }
      : { kind: 'app', key: a.href.replace(/^#\/?/, ''), label: a.label, sub: a.sub, href: a.href }));
    list.push({ kind: 'settings', key: 'settings', label: '화면 설정', sub: '모드, 테마, 색' });
    list.push({ kind: 'themenext', key: 'themenext', label: '테마 바꾸기', sub: '누를 때마다 다음 테마' });
    list.push({ kind: 'chrome', key: 'chrome', label: '크롬', sub: '가상 컴퓨터 안에서 여는 웹 브라우저' });
    list.push({ kind: 'fontsize', key: 'fontsize', label: '글자 크기', sub: '80~130%' });
    list.push({ kind: 'widget', key: 'engine3d', wg: 'engine', label: '엔진 3D', sub: '엔진 3D 위젯 열기' });
    list.push({ kind: 'widget', key: 'turbo3d', wg: 'turbo', label: '터보 3D', sub: '트윈 스크롤 · VGT · e-Turbo 시뮬레이션' });
    return list;
  }
  const ITEMS = items();

  function folders() {
    try { return JSON.parse(localStorage.getItem(FOLDER_KEY)) || []; } catch (e) { return []; }
  }

  function saveFolders(list) {
    try { localStorage.setItem(FOLDER_KEY, JSON.stringify(list)); } catch (e) { /* 저장 불가 환경 */ }
  }

  function memos() {
    try { return JSON.parse(localStorage.getItem(MEMO_KEY)) || []; } catch (e) { return []; }
  }

  function saveMemos(list) {
    try { localStorage.setItem(MEMO_KEY, JSON.stringify(list)); } catch (e) { /* 저장 불가 환경 */ }
  }

  function memoItem(m) {
    return { kind: 'memo', key: 'memo:' + m.id, label: m.name, sub: '메모장', id: m.id };
  }

  // 앱 + 메모 (폴더에 넣을 수 있는 것)
  function baseItems() {
    return ITEMS.concat(memos().map(memoItem));
  }

  function folderItem(f) {
    const n = (f.items || []).length;
    return { kind: 'folder', key: 'folder:' + f.id, label: f.name, sub: n ? `폴더 · 아이콘 ${n}개` : '폴더 · 비어 있음', id: f.id };
  }

  // 폴더 안에 들어간 아이콘 key (바탕화면에는 그리지 않는다)
  function keysInFolders() {
    const set = new Set();
    folders().forEach((f) => (f.items || []).forEach((k) => set.add(k)));
    return set;
  }

  // 바탕화면에 보이는 아이콘
  function allItems() {
    const inside = keysInFolders();
    return baseItems().filter((it) => !inside.has(it.key)).concat(folders().map(folderItem));
  }

  function itemByKey(key) {
    return baseItems().concat(folders().map(folderItem)).find((it) => it.key === key) || null;
  }

  function folderOf(key) {
    return folders().find((f) => (f.items || []).includes(key)) || null;
  }

  // 아이콘을 폴더에 넣는다. 폴더는 폴더 안에 넣지 않는다.
  function moveIntoFolder(fid, keys) {
    const list = folders();
    const dest = list.find((f) => f.id === fid);
    if (!dest) return [];
    const ok = keys.filter((k) => !k.startsWith('folder:') && baseItems().some((it) => it.key === k));
    if (!ok.length) return [];
    list.forEach((f) => { f.items = (f.items || []).filter((k) => !ok.includes(k)); });
    dest.items = (dest.items || []).concat(ok);
    saveFolders(list);
    ok.forEach((k) => {
      const el = iconEls.get(k);
      if (el) el.remove();
      iconEls.delete(k);
      delete layout[k];
      selected.delete(k);
    });
    saveLayout();
    refreshFolders();
    return ok;
  }

  // 폴더에서 꺼내 바탕화면 (x, y) 근처 빈 자리에 놓는다
  function takeOut(key, x, y) {
    const list = folders();
    list.forEach((f) => { f.items = (f.items || []).filter((k) => k !== key); });
    saveFolders(list);
    const it = itemByKey(key);
    if (it && !iconEls.has(key)) {
      iconsEl.appendChild(createIconEl(it));
      const others = Object.keys(layout).filter((k) => k !== key).map((k) => layout[k]);
      const spot = freeSpot(x - ICON_W / 2, y - ICON_H / 2, others);
      placeIcon(key, spot[0], spot[1]);
      saveLayout();
      setSelected([key]);
    }
    refreshFolders();
  }

  // 열린 폴더 창 내용과 폴더 아이콘 설명(개수)을 새로 그린다
  function refreshFolders() {
    folders().forEach((f) => {
      const key = 'folder:' + f.id;
      const el = iconEls.get(key);
      if (el) el.title = folderItem(f).sub;
      const w = wins.get(key);
      const panel = w && w.el.querySelector('[data-folder]');
      if (panel) fillFolderPanel(panel, f);
    });
  }

  function iconImg(it) {
    const n = it.kind === 'folder' ? '15' : it.kind === 'memo' ? '16' : PX[it.key];
    if (!n) return '';
    const fn = n === '23' ? '23f0' : n;   // Car Wiki: 평소엔 닫힌 책, 마우스가 다가오면 펼쳐진다(아래 책 애니메이션)
    const e = n === '22' ? 'e3' : n === '26' ? 'g2' : '';   // 엔진 아이콘 테마별 리디자인(캐시 갱신)
    return `<img class="dm-px dm-px-new" draggable="false" src="assets/desk-icons/new-${fn}.png?v=53${e}" alt="" />`
      + `<img class="dm-px dm-px-matrix" draggable="false" src="assets/desk-icons/matrix-${fn}.png?v=63${e}" alt="" />`
      + `<img class="dm-px dm-px-dear" draggable="false" src="assets/desk-icons/dear-${fn}.png?v=53${e}" alt="" />`
      + `<img class="dm-px dm-px-win" draggable="false" src="assets/desk-icons/win-${fn}.png?v=73${e}" alt="" />`
      + `<img class="dm-px dm-px-nature" draggable="false" src="assets/desk-icons/nature-${fn}.png?v=63${e}" alt="" />`
      + `<img class="dm-px dm-px-coast" draggable="false" src="assets/desk-icons/coast-${fn}.png?v=63${e}" alt="" />`
      + `<img class="dm-px dm-px-ios" draggable="false" src="assets/desk-icons/ios-${fn}.png?v=33${e}" alt="" />`
      + `<img class="dm-px dm-px-reel" draggable="false" src="assets/desk-icons/reel-${fn}.png?v=53${e}" alt="" />`
      + `<img class="dm-px dm-px-noir" draggable="false" src="assets/desk-icons/noir-${n}.svg?v=5${e}" alt="" />`
      + `<img class="dm-px dm-px-veil" draggable="false" src="assets/desk-icons/veil-${n}.svg?v=5${e}" alt="" />`;
  }

  function clamp(v, lo, hi) {
    return Math.min(hi, Math.max(lo, v));
  }

  /* ---------- 바탕화면 아이콘 배치: 원하는 곳에 자유롭게 놓는다. 아이콘끼리는 겹치지 않는다 ---------- */
  const ICON_W = 96; // styles-desktop.css 의 .dm-icon 크기와 맞춘다
  const ICON_H = 116;
  const STEP = 4; // 겹치지 않는 빈 자리를 찾을 때 훑는 간격(px)
  const iconEls = new Map(); // key -> 아이콘 요소
  const selected = new Set(); // 선택된 아이콘 key
  let justDragged = false; // 드래그 직후의 click 은 앱을 열지 않는다
  let layout = {}; // key -> [x, y] 바탕화면 좌표(px, 아이콘 왼쪽 위)

  function maxX() { return Math.max(0, window.innerWidth - ICON_W); }
  function maxY() { return Math.max(0, window.innerHeight - TASK_H - ICON_H); }

  function loadLayout() {
    try {
      const pos = JSON.parse(localStorage.getItem(POS_KEY));
      if (pos && typeof pos === 'object') return pos;
    } catch (e) { /* 깨진 값이면 아래 예전 칸 배치를 읽는다 */ }
    try {
      const cells = JSON.parse(localStorage.getItem(LAYOUT_KEY)) || {};
      const out = {};
      Object.keys(cells).forEach((k) => { out[k] = [PAD + cells[k][0] * CELL_W, PAD + cells[k][1] * CELL_H]; });
      return out;
    } catch (e) { return {}; }
  }

  function saveLayout() {
    try { localStorage.setItem(POS_KEY, JSON.stringify(layout)); } catch (e) { /* 저장 불가 환경 */ }
  }

  function placeIcon(key, x, y) {
    layout[key] = [Math.round(x), Math.round(y)];
    const el = iconEls.get(key);
    if (!el) return;
    if (isPhone()) { clearTimeout(placeIcon.t); placeIcon.t = setTimeout(phoneArrange, 0); return; }
    el.style.left = layout[key][0] + 'px';
    el.style.top = layout[key][1] + 'px';
  }

  // (x, y) 에 가장 가까운 자리. others 의 아이콘과 겹치지 않고, 화면 밖으로 나가지 않는다.
  function freeSpot(x, y, others) {
    const cx = clamp(Math.round(x), 0, maxX());
    const cy = clamp(Math.round(y), 0, maxY());
    const hit = (px, py) => others.some((o) => Math.abs(o[0] - px) < ICON_W && Math.abs(o[1] - py) < ICON_H);
    if (!hit(cx, cy)) return [cx, cy];
    let best = [cx, cy];
    let bestD = Infinity;
    for (let py = 0; py <= maxY(); py += STEP) {
      for (let px = 0; px <= maxX(); px += STEP) {
        const d = (px - cx) * (px - cx) + (py - cy) * (py - cy);
        if (d < bestD && !hit(px, py)) { bestD = d; best = [px, py]; }
      }
    }
    return best;
  }

  // 화면 크기에 맞춰 배치를 다시 맞춘다. 저장된 자리를 쓰고, 없으면 칸 순서대로 놓는다. 화면 밖이거나 겹치면 빈 자리로 옮긴다.
  function arrangeIcons() {
    if (isPhone()) { phoneArrange(); return; }
    phoneOff();
    const saved = loadLayout();
    const prev = layout;
    const rows = Math.max(1, Math.floor((window.innerHeight - TASK_H - PAD * 2) / CELL_H));
    layout = {};
    const placed = [];
    allItems().forEach((it, i) => {
      const p = [saved[it.key], prev[it.key]].find((v) => Array.isArray(v) && v.length === 2)
        || [PAD + Math.floor(i / rows) * CELL_W, PAD + (i % rows) * CELL_H];
      const s = freeSpot(p[0], p[1], placed);
      placed.push(s);
      placeIcon(it.key, s[0], s[1]);
    });
    saveLayout();
  }

  /* 맥처럼 격자 정렬: 정리하기(가까운 칸으로 맞춤) · 이름순/종류순 정렬(오른쪽 위부터 세로로) · 격자에 맞추기(드롭할 때 칸에 붙음) */
  const GRID_KEY = 'study-desk-grid-v1';
  const gridOn = () => { try { return localStorage.getItem(GRID_KEY) !== '0'; } catch (e) { return true; } };
  function gridCells() {
    const cols = Math.max(1, Math.floor((window.innerWidth - PAD * 2 + (CELL_W - ICON_W)) / CELL_W));
    const rows = Math.max(1, Math.floor((window.innerHeight - TASK_H - PAD * 2 + (CELL_H - ICON_H)) / CELL_H));
    return { cols, rows, at: (c, r) => [PAD + c * CELL_W, PAD + r * CELL_H] };
  }
  function animateMove(fn) {
    desk.classList.add('dm-arranging');
    fn(); saveLayout();
    clearTimeout(animateMove.t); animateMove.t = setTimeout(() => desk.classList.remove('dm-arranging'), 450);
  }
  // 칸 맞춤: 각 아이콘을 가장 가까운 빈 칸으로 (가까운 것부터 먼저 차지)
  function snapToCells(keys, taken) {
    const g = gridCells(), used = new Set(taken || []);
    const want = keys.map((k) => {
      const p = layout[k] || [PAD, PAD];
      const c = clamp(Math.round((p[0] - PAD) / CELL_W), 0, g.cols - 1), r = clamp(Math.round((p[1] - PAD) / CELL_H), 0, g.rows - 1);
      const q = g.at(c, r);
      return { k, p, d: Math.hypot(q[0] - p[0], q[1] - p[1]) };
    }).sort((a, b) => a.d - b.d);
    want.forEach(({ k, p }) => {
      let best = null, bd = Infinity;
      for (let c = 0; c < g.cols; c++) for (let r = 0; r < g.rows; r++) {
        if (used.has(c + ',' + r)) continue;
        const q = g.at(c, r), d = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2;
        if (d < bd) { bd = d; best = [c, r]; }
      }
      if (!best) return;
      used.add(best.join(','));
      const q = g.at(best[0], best[1]);
      placeIcon(k, q[0], q[1]);
    });
  }
  function cleanUp() { if (isPhone()) { phoneArrange(); return; } animateMove(() => snapToCells(allItems().map((it) => it.key))); }
  const KIND_RANK = { folder: 0, app: 1, memo: 3, ext: 4 };
  function sortIcons(by) {
    const list = allItems().slice().sort((a, b) => (by === 'kind' ? (KIND_RANK[a.kind] ?? 2) - (KIND_RANK[b.kind] ?? 2) : 0)
      || String(a.label).localeCompare(String(b.label), 'ko'));
    if (isPhone()) { phoneSort(list.map((it) => it.key)); return; }
    const g = gridCells();
    animateMove(() => list.forEach((it, i) => {
      const c = Math.max(0, g.cols - 1 - Math.floor(i / g.rows)), r = i % g.rows;   // 맥처럼 오른쪽 위부터 세로로
      const q = g.at(c, r);
      placeIcon(it.key, q[0], q[1]);
    }));
  }
  function toggleGrid() {
    const on = !gridOn();
    try { localStorage.setItem(GRID_KEY, on ? '1' : '0'); } catch (e) { /* 저장 불가 */ }
    if (on) cleanUp();
  }

  /* 드롭: targets 의 아이콘을 손을 놓은 자리에 놓는다. 다른 아이콘과 겹치면 가장 가까운 빈 자리로 밀린다. */
  function dropGroup(targets) {
    const keys = Object.keys(targets);
    if (gridOn()) {                                   // 격자에 맞추기: 놓은 자리에서 가장 가까운 빈 칸으로
      const g = gridCells();
      const taken = Object.keys(layout).filter((k) => !(k in targets)).map((k) => {
        const p = layout[k]; return Math.round((p[0] - PAD) / CELL_W) + ',' + Math.round((p[1] - PAD) / CELL_H);
      });
      keys.forEach((k) => { layout[k] = [targets[k][0], targets[k][1]]; });
      animateMove(() => snapToCells(keys, taken));
      return g;
    }
    const others = Object.keys(layout).filter((k) => !(k in targets)).map((k) => layout[k]);
    keys.forEach((k) => {
      const s = freeSpot(targets[k][0], targets[k][1], others);
      others.push(s);
      placeIcon(k, s[0], s[1]);
    });
    saveLayout();
  }

  // 아이콘 끌기. 선택된 아이콘이면 선택 전체가 같은 간격을 유지한 채 함께 움직인다.
  function startIconDrag(key, e) {
    const el = iconEls.get(key);
    const group = selected.has(key) ? [...selected] : [key];
    const starts = group.map((k) => ({ k, el: iconEls.get(k), x: layout[k][0], y: layout[k][1] }));
    const xs = starts.map((s) => s.x);
    const ys = starts.map((s) => s.y);
    const lo = { x: -Math.min(...xs), y: -Math.min(...ys) };
    const hi = { x: maxX() - Math.max(...xs), y: maxY() - Math.max(...ys) };
    const sx = e.clientX;
    const sy = e.clientY;
    let moved = false;
    let dx = 0;
    let dy = 0;
    let drop = null; // 놓을 폴더 { fid, el }
    el.setPointerCapture(e.pointerId);
    const move = (ev) => {
      if (!moved) {
        if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 5) return;
        moved = true;
        starts.forEach((s) => s.el.classList.add('dragging'));
      }
      const d = group.some((k) => !k.startsWith('folder:')) ? folderDropAt(ev.clientX, ev.clientY, group) : null;
      if ((d && d.el) !== (drop && drop.el)) {
        if (drop) drop.el.classList.remove('drop-target');
        if (d) d.el.classList.add('drop-target');
      }
      drop = d;
      dx = clamp(Math.round(ev.clientX - sx), lo.x, hi.x);
      dy = clamp(Math.round(ev.clientY - sy), lo.y, hi.y);
      starts.forEach((s) => {
        s.el.style.left = (s.x + dx) + 'px';
        s.el.style.top = (s.y + dy) + 'px';
      });
    };
    const up = () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      starts.forEach((s) => s.el.classList.remove('dragging'));
      if (!moved) return;
      justDragged = true;
      if (drop) {
        drop.el.classList.remove('drop-target');
        const inn = moveIntoFolder(drop.fid, group);
        starts.filter((s) => !inn.includes(s.k)).forEach((s) => placeIcon(s.k, s.x, s.y));
        saveLayout();
        return;
      }
      const targets = {};
      starts.forEach((s) => { targets[s.k] = [s.x + dx, s.y + dy]; });
      dropGroup(targets);
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  }

  // (x, y) 아래에 있는 폴더 아이콘 또는 열린 폴더 창. skip 에 든 아이콘은 건너뛴다.
  function folderDropAt(x, y, skip) {
    for (const node of document.elementsFromPoint(x, y)) {
      const ic = node.closest && node.closest('.dm-icon:not(.dm-fitem)');
      if (ic && ic.dataset.key.startsWith('folder:') && !skip.includes(ic.dataset.key)) return { fid: ic.dataset.key.slice(7), el: ic };
      const win = node.closest && node.closest('.dm-win');
      if (win) {
        const panel = win.querySelector('[data-folder]');
        return panel ? { fid: panel.dataset.folder, el: win } : null;
      }
    }
    return null;
  }

  // 폴더 창 안 아이콘 끌기: 창 밖에 놓으면 바탕화면으로 꺼내고, 다른 폴더 위면 그 폴더로 옮긴다
  function startFolderItemDrag(item, e) {
    const key = item.dataset.key;
    const from = item.closest('[data-folder]').dataset.folder;
    const sx = e.clientX;
    const sy = e.clientY;
    let ghost = null;
    let drop = null;
    item.setPointerCapture(e.pointerId);
    const move = (ev) => {
      if (!ghost) {
        if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 5) return;
        const r = item.getBoundingClientRect();
        ghost = item.cloneNode(true);
        ghost.classList.add('dm-ghost');
        ghost.style.width = r.width + 'px';
        ghost.style.height = r.height + 'px';
        document.body.appendChild(ghost);
        item.classList.add('dragging');
      }
      ghost.style.left = (ev.clientX - ICON_W / 2) + 'px';
      ghost.style.top = (ev.clientY - 36) + 'px';
      const d = folderDropAt(ev.clientX, ev.clientY, []);
      const nd = d && d.fid !== from ? d : null;
      if ((nd && nd.el) !== (drop && drop.el)) {
        if (drop) drop.el.classList.remove('drop-target');
        if (nd) nd.el.classList.add('drop-target');
      }
      drop = nd;
    };
    const up = (ev) => {
      item.removeEventListener('pointermove', move);
      item.removeEventListener('pointerup', up);
      item.removeEventListener('pointercancel', up);
      item.classList.remove('dragging');
      if (!ghost) return;
      ghost.remove();
      justDragged = true;
      if (drop) { drop.el.classList.remove('drop-target'); moveIntoFolder(drop.fid, [key]); return; }
      if (ev.type !== 'pointerup') return;
      const overWin = document.elementsFromPoint(ev.clientX, ev.clientY).some((n) => n.closest && n.closest('.dm-win'));
      if (!overWin) takeOut(key, ev.clientX, ev.clientY);
    };
    item.addEventListener('pointermove', move);
    item.addEventListener('pointerup', up);
    item.addEventListener('pointercancel', up);
  }

  function setSelected(keys) {
    selected.clear();
    keys.forEach((k) => selected.add(k));
    iconEls.forEach((el, k) => el.classList.toggle('sel', selected.has(k)));
  }

  // 빈 바탕을 끌어 사각형을 그리면, 사각형에 걸친 아이콘이 선택된다
  function startMarquee(e, additive) {
    const sx = e.clientX;
    const sy = e.clientY;
    const base = additive ? [...selected] : [];
    let box = null;
    let moved = false;
    if (!additive) setSelected([]);
    desk.setPointerCapture(e.pointerId);
    const move = (ev) => {
      if (!moved) {
        if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 4) return;
        moved = true;
        box = document.createElement('div');
        box.className = 'dm-marquee';
        desk.appendChild(box);
      }
      const x0 = Math.min(sx, ev.clientX);
      const y0 = Math.min(sy, ev.clientY);
      const x1 = Math.max(sx, ev.clientX);
      const y1 = Math.max(sy, ev.clientY);
      box.style.left = x0 + 'px';
      box.style.top = y0 + 'px';
      box.style.width = (x1 - x0) + 'px';
      box.style.height = (y1 - y0) + 'px';
      const hit = new Set(base);
      iconEls.forEach((el, k) => {
        const r = el.getBoundingClientRect();
        if (r.left < x1 && r.right > x0 && r.top < y1 && r.bottom > y0) hit.add(k);
      });
      setSelected([...hit]);
    };
    const up = () => {
      desk.removeEventListener('pointermove', move);
      desk.removeEventListener('pointerup', up);
      desk.removeEventListener('pointercancel', up);
      if (box) box.remove();
    };
    desk.addEventListener('pointermove', move);
    desk.addEventListener('pointerup', up);
    desk.addEventListener('pointercancel', up);
  }

  function createIconEl(it, inFolder) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = inFolder ? 'dm-icon dm-fitem' : 'dm-icon';
    b.dataset.key = it.key;
    b.title = it.sub || '';
    const img = document.createElement('span');
    img.className = 'dm-ico-img';
    img.innerHTML = iconImg(it);
    const label = document.createElement('span');
    label.className = 'dm-ico-label';
    label.textContent = it.label + (it.kind === 'ext' ? ' ↗' : '');
    const shn = it.kind === 'folder' ? '15' : it.kind === 'memo' ? '16' : PX[it.key];
    if (shn) {                                   // 윈95 픽셀 그림자(바닥에 고정, 아이콘만 뜬다)
      const sh = document.createElement('img');
      sh.className = 'dm-sh-win'; sh.alt = ''; sh.draggable = false;
      sh.src = `assets/desk-icons/win-sh-${shn}.png?v=3`;
      b.append(sh);
    }
    b.append(img, label);
    if (!inFolder) iconEls.set(it.key, b);
    return b;
  }

  /* ---------- 폰 홈 화면 (폭 760px 이하) ----------
   * 실제 폰처럼 4칸 격자의 여러 쪽을 옆으로 넘긴다. 아이콘을 길게 누르면 집혀서 흔들림 모드가 되고,
   * 화면 가장자리로 끌고 가면 옆 쪽으로 넘어가 놓을 수 있다. 쪽 배치는 데스크톱 배치와 따로 저장한다.
   * 처음 열 때 한 번 옆 쪽을 살짝 보여 줬다가 돌아와 옆으로 넘길 수 있다는 걸 알린다. */
  const PHONE_KEY = 'study-desk-phone-v2';   // 쪽마다 16칸 배열(빈칸은 null)
  const PHONE_KEY_OLD = 'study-desk-phone-v1';
  function isPhone() { return window.innerWidth <= 760; }
  // 독: 화면 아래 고정 칸(최대 4개). 쪽을 넘겨도 그대로 있고, 아이콘을 끌어 넣고 뺄 수 있다.
  const DOCK_KEY = 'study-desk-phone-dock-v1', DOCK_H = 112, DOCK_N = 4;
  const DOCK_DEFAULT = ['exam', 'practice', 'search', 'theory'];
  let phDock = [], dockEl = null;
  function dkNormalize(list) {
    const valid = new Set(allItems().map((it) => it.key)), seen = new Set();
    return (Array.isArray(list) ? list : []).filter((k) => k && valid.has(k) && !seen.has(k) && seen.add(k)).slice(0, DOCK_N);
  }
  function dkLoad() {
    try { const v = JSON.parse(localStorage.getItem(DOCK_KEY)); if (Array.isArray(v)) return v; } catch (e) { /* 처음 */ }
    return DOCK_DEFAULT;
  }
  function dkSave() { try { localStorage.setItem(DOCK_KEY, JSON.stringify(phDock)); } catch (e) { /* 저장 불가 */ } }
  function dkLayout(list, skip) {
    if (!dockEl) { dockEl = document.createElement('div'); dockEl.className = 'dm-dock'; desk.appendChild(dockEl); }
    const g = phGeo, n = list.length, start = (g.W - n * g.cw) / 2;
    list.forEach((k, j) => {
      if (k === skip) return;
      const el = iconEls.get(k); if (!el) return;
      if (el.parentNode !== dockEl) dockEl.appendChild(el);
      el.style.left = Math.round(start + j * g.cw + (g.cw - g.iw) / 2) + 'px'; el.style.top = '0px'; el.style.width = g.iw + 'px';
    });
  }
  let phPages = [[]], phGeo = null, phDots = null, phMarks = [], phLifted = false, phCtxAllow = false, phPeeked = false, phPeekAbort = false;
  function phGeom() {
    const W = iconsEl.clientWidth || window.innerWidth, H = iconsEl.clientHeight || (window.innerHeight - TASK_H);
    const cols = 4, rows = 4, cw = W / cols, iw = Math.min(ICON_W, cw), top = 10;
    const ch = Math.max(90, (H - top - 30) / rows), pad = Math.max(0, (ch - ICON_H) / 2);
    return { W, H, cols, rows, per: cols * rows, cw, iw, ch, top,
      at: (p, i) => [Math.round(p * W + (i % cols) * cw + (cw - iw) / 2), Math.round(top + Math.floor(i / cols) * ch + pad)] };
  }
  function phLoad() {
    try { const v = JSON.parse(localStorage.getItem(PHONE_KEY)); if (Array.isArray(v) && v.length) return v; } catch (e) { /* 처음 */ }
    try { const v = JSON.parse(localStorage.getItem(PHONE_KEY_OLD)); if (Array.isArray(v) && v.length) return v; } catch (e) { /* 예전 배치 없음 */ }
    const its = allItems();
    const first = its.filter((it) => ['app', 'folder', 'memo'].includes(it.kind)).map((it) => it.key);
    return [first, its.filter((it) => !first.includes(it.key)).map((it) => it.key)];   // 둘째 쪽: 바깥 사이트·설정
  }
  function phSave() { try { localStorage.setItem(PHONE_KEY, JSON.stringify(phPages)); } catch (e) { /* 저장 불가 */ } }
  // 빈칸 찾기: 같은 쪽에서 (from) 칸에 가장 가까운 빈칸, 없으면 다음 쪽들의 첫 빈칸(필요하면 새 쪽)
  function phFree(pages, p, from) {
    const g = phGeo, fc = from % g.cols, fr = Math.floor(from / g.cols);
    for (let q = p; ; q++) {
      while (pages.length <= q) pages.push(new Array(g.per).fill(null));
      let best = -1, bd = Infinity;
      pages[q].forEach((k, i) => {
        if (k) return;
        const d = q === p ? (i % g.cols - fc) ** 2 + (Math.floor(i / g.cols) - fr) ** 2 : i;
        if (d < bd) { bd = d; best = i; }
      });
      if (best >= 0) return [q, best];
    }
  }
  function phPad(pages) {               // 쪽마다 정확히 16칸으로 (넘치는 아이콘은 빈칸으로 옮긴다)
    const per = phGeo.per, over = [];
    const out = pages.map((pg) => { const a = (Array.isArray(pg) ? pg : []).map((k) => k || null); over.push(...a.slice(per).filter(Boolean)); a.length = per; return Array.from(a, (k) => k || null); });
    over.forEach((k) => { const [q, i] = phFree(out, 0, 0); out[q][i] = k; });
    return out;
  }
  function phNormalize(pages) {
    const docked = new Set(phDock), valid = new Set(allItems().map((it) => it.key).filter((k) => !docked.has(k))), seen = new Set();
    let out = phPad(pages.map((pg) => (Array.isArray(pg) ? pg : []).map((k) => (k && valid.has(k) && !seen.has(k) && seen.add(k) ? k : null))));
    [...valid].filter((k) => !seen.has(k)).forEach((k) => { const [q, i] = phFree(out, 0, 0); out[q][i] = k; });   // 새 아이콘은 첫 빈칸
    out = out.filter((pg) => pg.some(Boolean));
    return out.length ? out : [new Array(phGeo.per).fill(null)];
  }
  function phCount(n) {               // 넘길 수 있는 쪽 수: 쪽 표시(스냅 지점)와 점
    while (phMarks.length < n) { const m = document.createElement('div'); m.className = 'dm-page'; iconsEl.appendChild(m); phMarks.push(m); }
    while (phMarks.length > n) phMarks.pop().remove();
    phMarks.forEach((m, i) => { m.style.left = (i * phGeo.W) + 'px'; m.style.width = phGeo.W + 'px'; });
    if (!phDots) { phDots = document.createElement('div'); phDots.className = 'dm-dots'; desk.appendChild(phDots); }
    if (phDots.children.length !== n) phDots.innerHTML = '<i></i>'.repeat(n);
    phDotsOn();
  }
  function phCur() { return phGeo ? Math.round(iconsEl.scrollLeft / phGeo.W) : 0; }
  function phDotsOn() { if (phDots) [...phDots.children].forEach((d, i) => d.classList.toggle('on', i === phCur())); }
  function phLayout(pages, skip, extra, dock) {
    const g = phGeo;
    pages.forEach((pg, p) => pg.forEach((k, i) => {
      if (!k || k === skip) return;
      const el = iconEls.get(k); if (!el) return;
      if (el.parentNode !== iconsEl) iconsEl.appendChild(el);
      const q = g.at(p, i);
      el.style.left = q[0] + 'px'; el.style.top = q[1] + 'px'; el.style.width = g.iw + 'px';
    }));
    phCount(Math.max(pages.length, extra || 0));
    dkLayout(dock || phDock, skip);
  }
  /* 폰 뒤로가기: 브라우저 기록 맨 위에 빈 칸(sentinel)을 하나 깔아 두고, 뒤로가기가 그 칸을 걷어내면(popstate) 가상 컴퓨터의 뒤로가기를 한다.
   * 순서: 열린 시작 메뉴·위젯 판 닫기 → 앞의 크롬 창 안에서 뒤로 → 창 뒤로(◀, 이전에 보던 창) → 맨 앞 창 닫기. 할 게 없으면 그대로 두어 다음 뒤로가기가 사이트를 떠난다. */
  let backArmed = false;
  function armBack() { if (backArmed) return; try { history.pushState({ dmBack: 1 }, '', location.href); backArmed = true; } catch (e) { /* 막힌 환경 */ } }
  function virtualBack() {
    if (!menu.hidden) { closeMenu(); return true; }
    if (document.documentElement.classList.contains('dm-wg-sheet')) { document.getElementById('dmWidgets')?.click(); return true; }
    let ak = activeKey, w = wins.get(ak);
    if (!w || w.min) {   // 활성 창이 없으면 화면 맨 위에 보이는 창을 대상으로 한다
      ak = null; w = null; let zt = -1;
      wins.forEach((x, k) => { const zi = +x.el.style.zIndex || 0; if (!x.min && zi > zt) { zt = zi; ak = k; w = x; } });
    }
    if (w && !w.min) {
      const bx = w.el.querySelector('.dm-chrome');
      if (bx && bx._vback && bx._vback()) return true;
    }
    if (findNav(-1) >= 0) { navigate(-1); return true; }
    if (w && !w.min) { close(ak); return true; }
    return false;
  }
  window.addEventListener('popstate', (e) => {
    if (!backArmed || (e.state && e.state.dmBack) || !document.documentElement.classList.contains('dm-phone')) return;
    backArmed = false;   // 칸이 걷혔다
    if (virtualBack()) armBack();
  });
  function phoneArrange() {
    armBack();
    const page = phGeo ? phCur() : 0;
    document.documentElement.classList.add('dm-phone');
    iconsEl.style.bottom = DOCK_H + 'px';   // 폰 화면은 작업표시줄이 위에 있다 (styles-desktop.css '폰: 작업표시줄 위로')
    phGeo = phGeom();
    const firstDock = localStorage.getItem(DOCK_KEY) === null;
    phDock = dkNormalize(dkLoad()); dkSave();
    let raw = phLoad();
    if (firstDock) raw = raw.map((pg) => (Array.isArray(pg) ? pg.filter((k) => !phDock.includes(k)) : pg));   // 처음 독이 생길 때: 독으로 간 아이콘 자리를 앞으로 당겨 채운다
    phPages = phNormalize(raw);
    phSave();
    phLayout(phPages);
    iconsEl.scrollLeft = Math.min(page, phPages.length - 1) * phGeo.W;
    phDotsOn();
    phPeek();
  }
  function phoneOff() {
    if (!document.documentElement.classList.contains('dm-phone')) return;
    document.documentElement.classList.remove('dm-phone', 'dm-jiggling');
    iconsEl.style.bottom = ''; iconsEl.scrollLeft = 0;
    phMarks.forEach((m) => m.remove()); phMarks = [];
    if (phDots) { phDots.remove(); phDots = null; }
    iconEls.forEach((el) => { el.style.width = ''; if (el.parentNode !== iconsEl) iconsEl.appendChild(el); });
    if (dockEl) { dockEl.remove(); dockEl = null; }
  }
  function phoneSort(keys) {
    phPages = phNormalize([keys.filter((k) => !phDock.includes(k))]); phSave();   // 이름순·종류순: 첫 칸부터 차례로 (독은 그대로)
    desk.classList.add('dm-arranging'); phLayout(phPages);
    setTimeout(() => desk.classList.remove('dm-arranging'), 450);
  }
  iconsEl.addEventListener('scroll', () => { if (phGeo && isPhone()) phDotsOn(); }, { passive: true });
  // 컴퓨터에서 폰 화면일 때 마우스로도 쪽 넘기기: 휠(위아래·좌우) 한 번 = 한 쪽, 빈 곳을 끌면 손가락처럼 밀린다
  function phGoPage(p) {
    if (!phGeo) return;
    const n = Math.max(1, phMarks.length), q = clamp(p, 0, n - 1);
    iconsEl.style.scrollSnapType = 'none';
    iconsEl.scrollTo({ left: q * phGeo.W, behavior: 'smooth' });
    clearTimeout(phGoPage.t); phGoPage.t = setTimeout(() => { iconsEl.style.scrollSnapType = ''; phDotsOn(); }, 450);
  }
  let phWheelAcc = 0, phWheelLock = 0;
  iconsEl.addEventListener('wheel', (e) => {
    if (!phGeo || !isPhone() || phLifted) return;
    e.preventDefault();
    const now = performance.now();
    if (now < phWheelLock) return;
    phWheelAcc += Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (Math.abs(phWheelAcc) < 40) return;
    phGoPage(phCur() + (phWheelAcc > 0 ? 1 : -1));
    phWheelAcc = 0; phWheelLock = now + 420;
  }, { passive: false });
  function phMouseSwipe(e) {
    if (!phGeo) return;
    const x0 = e.clientX, left0 = iconsEl.scrollLeft, p0 = phCur(), t0 = performance.now();
    let moved = false;
    iconsEl.style.scrollSnapType = 'none';
    const mv = (ev) => {
      const dx = ev.clientX - x0;
      if (!moved && Math.abs(dx) < 4) return;
      moved = true; iconsEl.style.cursor = 'grabbing';
      iconsEl.scrollLeft = left0 - dx;
    };
    const up = (ev) => {
      window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
      iconsEl.style.cursor = '';
      if (!moved) { iconsEl.style.scrollSnapType = ''; return; }
      justDragged = true;
      const dx = ev.clientX - x0, fast = Math.abs(dx) / Math.max(1, performance.now() - t0) > 0.4;
      const step = (Math.abs(dx) > phGeo.W * 0.18 || (fast && Math.abs(dx) > 20)) ? (dx < 0 ? 1 : -1) : 0;
      phGoPage(p0 + step);
    };
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  }
  // 집은 동안은 화면이 넘어가거나 당겨지지 않게. 집은 아이콘은 body 로 옮겨지므로 iconsEl 이 아니라 문서 전체에서 막아야 한다
  // (안 막으면 손가락을 옮기는 순간 브라우저가 화면 넘기기로 가져가 pointercancel 이 나고 아이콘을 놓쳐 버렸다).
  document.addEventListener('touchmove', (e) => { if (phLifted && e.cancelable) e.preventDefault(); }, { passive: false, capture: true });
  // 폰에서 아이콘을 꾹 누를 때 브라우저의 「새 탭에서 이미지 열기」 메뉴가 뜨면 옮길 수 없다. 사람이 누른 것만 막고, 코드가 띄우는 아이콘 메뉴는 그대로 둔다.
  document.addEventListener('contextmenu', (e) => {
    if (!e.isTrusted || !document.documentElement.classList.contains('dm-phone')) return;
    if (e.target.closest && e.target.closest('.dm-icon, .dm-icons, .dm-dock')) { e.preventDefault(); e.stopPropagation(); }
  }, true);

  // 처음 열 때 한 번: 옆 쪽을 살짝 보여 주고 돌아온다
  function phPeek() {
    if (phPeeked || phPages.length < 2) return;
    phPeeked = true;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ease = (k) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
    const anim = (from, to, dur, cb) => {
      const t0 = performance.now();
      const f = (t) => {
        if (phPeekAbort) { iconsEl.style.scrollSnapType = ''; return; }
        const k = Math.min(1, (t - t0) / dur);
        iconsEl.scrollLeft = from + (to - from) * ease(k);
        if (k < 1) requestAnimationFrame(f); else if (cb) cb();
      };
      requestAnimationFrame(f);
    };
    setTimeout(() => {
      if (!isPhone() || phPeekAbort || iconsEl.scrollLeft > 2) return;
      const d = phGeo.W * 0.5;
      iconsEl.style.scrollSnapType = 'none';
      anim(0, d, 520, () => setTimeout(() => anim(d, 0, 600, () => { iconsEl.style.scrollSnapType = ''; }), 320));
    }, 1100);
  }

  // 길게 눌러 집기 → 끌기 → 놓기. 가장자리에 잠시 대면 옆 쪽으로 넘어간다. 폴더 위에 놓으면 폴더에 넣는다.
  function phoneIconDown(icon, e) {
    const key = icon.dataset.key;
    const sx = e.clientX, sy = e.clientY;
    let x = sx, y = sy, lifted = false, travel = 0, target = null, drop = null, edgeT = null, preview = phPages, previewDock = phDock;
    const r0 = icon.getBoundingClientRect();
    const offX = sx - r0.left, offY = sy - r0.top;
    const g = phGeo;
    const follow = () => {
      const box = iconsEl.getBoundingClientRect();
      icon.style.left = (x - offX) + 'px';      // 집은 동안은 화면 기준(position: fixed)으로 손가락을 따라간다
      icon.style.top = (y - offY) + 'px';
      const d = key.startsWith('folder:') ? null : folderDropAt(x, y, [key]);
      if ((d && d.el) !== (drop && drop.el)) { if (drop) drop.el.classList.remove('drop-target'); if (d) d.el.classList.add('drop-target'); }
      drop = d;
      const p = phCur();
      const dr = dockEl && dockEl.getBoundingClientRect();
      if (!drop && dr && y >= dr.top - 8) {          // 독 위: 넣을 자리를 비워 둔다. 꽉 찼으면 그 자리 아이콘과 바꾼다
        const base = phDock.filter((k) => k !== key), full = base.length >= DOCK_N, n = full ? base.length : base.length + 1;
        const idx = clamp(Math.floor((x - dr.left - (g.W - n * g.cw) / 2) / g.cw), 0, n - 1);
        if ('d:' + idx === target) return;
        target = 'd:' + idx;
        const pages = phPages.map((pg) => pg.map((k) => (k === key ? null : k)));
        const dock = base.slice();
        if (full) {
          const occ = dock[idx]; dock[idx] = key;
          const p0 = phPages.findIndex((pg) => pg.includes(key));
          if (p0 >= 0) pages[p0][phPages[p0].indexOf(key)] = occ;
          else { const [q, i] = phFree(pages, p, 0); pages[q][i] = occ; }
        } else dock.splice(idx, 0, key);
        preview = pages; previewDock = dock;
        phLayout(preview, key, phPages.length + 1, previewDock);
        return;
      }
      const col = clamp(Math.floor((x - box.left) / g.cw), 0, g.cols - 1);
      const row = clamp(Math.floor((y - box.top - g.top) / g.ch), 0, g.rows - 1);
      const t = drop ? 'f' : p + ':' + (row * g.cols + col);
      if (t === target) return;
      target = t;
      if (drop) return;
      const pages = phPages.map((pg) => pg.map((k) => (k === key ? null : k)));
      while (pages.length <= p) pages.push(new Array(g.per).fill(null));
      const cell = row * g.cols + col, occ = pages[p][cell];
      pages[p][cell] = key;
      if (occ) { const [q, i] = phFree(pages, p, cell); pages[q][i] = occ; }
      preview = pages; previewDock = phDock.filter((k) => k !== key);
      phLayout(preview, key, phPages.length + 1, previewDock);
    };
    const edge = () => {
      const dir = x < 28 ? -1 : x > window.innerWidth - 28 ? 1 : 0;
      if (!dir) { clearTimeout(edgeT); edgeT = null; return; }
      if (edgeT) return;
      edgeT = setTimeout(() => {
        edgeT = null;
        const n = phMarks.length, p = clamp(phCur() + dir, 0, n - 1);
        iconsEl.scrollTo({ left: p * g.W, behavior: 'smooth' });
        setTimeout(() => { if (lifted) { target = null; follow(); edge(); } }, 480);
      }, 520);
    };
    const lift = () => {
      lifted = true; phLifted = true;
      const r = icon.getBoundingClientRect();
      document.body.appendChild(icon);              // 쪽·독 밖으로 꺼내야 잘리지 않고 어디든 끌 수 있다
      icon.style.position = 'fixed'; icon.style.left = r.left + 'px'; icon.style.top = r.top + 'px';
      icon.classList.add('dm-lifted');
      document.documentElement.classList.add('dm-jiggling');
      desk.classList.add('dm-arranging');
      try { if (window.FEEDBACK && window.FEEDBACK.buzz) window.FEEDBACK.buzz('select'); } catch (err) { /* 진동 없음 */ }
      phCount(phPages.length + 1);   // 맨 끝에 빈 쪽 하나를 열어 둔다
    };
    const timer = setTimeout(lift, 300);
    const onScroll = () => { if (lifted) { target = null; follow(); } };
    const move = (ev) => {
      const dd = Math.hypot(ev.clientX - x, ev.clientY - y);
      x = ev.clientX; y = ev.clientY;
      if (!lifted) { if (Math.hypot(x - sx, y - sy) > 14) finish(false); return; }   // 누르는 동안의 손떨림은 봐준다
      travel += dd;
      ev.preventDefault();
      follow(); edge();
    };
    const finish = (ok) => {
      clearTimeout(timer); clearTimeout(edgeT);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
      iconsEl.removeEventListener('scroll', onScroll);
      if (!lifted) return;
      phLifted = false;
      justDragged = true;
      icon.classList.remove('dm-lifted');
      icon.style.position = '';
      iconsEl.appendChild(icon);
      document.documentElement.classList.remove('dm-jiggling');
      if (drop) drop.el.classList.remove('drop-target');
      if (ok && travel < 12) {                       // 집었다가 그대로 놓음 → 메뉴(열기·이름 바꾸기·폴더에 넣기)
        phLayout(phPages);
        phCtxAllow = true;
        icon.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: sx, clientY: sy }));
        phCtxAllow = false;
      } else if (ok && drop) {
        moveIntoFolder(drop.fid, [key]);
        phoneArrange();
      } else {
        if (ok) { phDock = dkNormalize(previewDock); phPages = phNormalize(preview); }
        phSave(); dkSave(); phLayout(phPages);
      }
      setTimeout(() => desk.classList.remove('dm-arranging'), 450);
    };
    const up = () => finish(true);
    const cancel = () => finish(lifted);
    window.addEventListener('pointermove', move, { passive: false });
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
    iconsEl.addEventListener('scroll', onScroll, { passive: true });
  }

  function renderIcons() {
    iconsEl.innerHTML = '';
    if (dockEl) dockEl.innerHTML = '';
    phMarks = [];
    iconEls.clear();
    allItems().forEach((it) => iconsEl.appendChild(createIconEl(it)));
    arrangeIcons();
    setSelected([...selected].filter((k) => iconEls.has(k)));
  }

  // 우클릭 "새 폴더": 클릭한 자리 근처의 빈 자리에 만든다
  function newFolder(x, y) {
    const list = folders();
    let name = '새 폴더';
    let n = 2;
    while (list.some((f) => f.name === name)) name = '새 폴더 ' + n++;
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    list.push({ id, name, items: [] });
    saveFolders(list);
    const it = folderItem({ id, name, items: [] });
    iconsEl.appendChild(createIconEl(it));
    const spot = freeSpot(x - ICON_W / 2, y - ICON_H / 2, Object.values(layout));
    placeIcon(it.key, spot[0], spot[1]);
    saveLayout();
    setSelected([it.key]);
  }

  // 배경 사진: 사용자가 고른 사진을 이 기기 브라우저에만 저장한다 (사이트·저장소에는 올라가지 않음). 테마마다 따로.
  const WP_KEY = 'study-desk-wallpaper-v1';
  const curTheme = () => (document.documentElement.getAttribute('data-variant') || '').split(' ').pop() || document.documentElement.getAttribute('data-theme') || 'dear';
  function wallpapers() { try { return JSON.parse(localStorage.getItem(WP_KEY) || '{}'); } catch (e) { return {}; } }
  const wpEl = document.createElement('div');
  wpEl.id = 'dm-wallpaper'; wpEl.setAttribute('aria-hidden', 'true');
  document.body.insertBefore(wpEl, document.body.firstChild ? document.body.firstChild.nextSibling : null);
  function applyWallpaper() {
    const src = wallpapers()[curTheme()];
    wpEl.style.backgroundImage = src ? 'url("' + src + '")' : '';
    document.documentElement.classList.toggle('has-wallpaper', !!src);
  }
  function setWallpaper(src) {
    const all = wallpapers();
    if (src) all[curTheme()] = src; else delete all[curTheme()];
    try { localStorage.setItem(WP_KEY, JSON.stringify(all)); } catch (e) { alert('사진이 너무 커서 저장하지 못했어요.'); return; }
    applyWallpaper();
  }
  function pickWallpaper() {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'image/*';
    inp.onchange = () => {
      const f = inp.files && inp.files[0]; if (!f) return;
      const img = new Image(), url = URL.createObjectURL(f);
      img.onload = () => {
        // 저장 공간을 아끼려고 긴 변 2560px, JPEG 로 줄여서 저장
        const k = Math.min(1, 2560 / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        let q = 0.88, data = c.toDataURL('image/jpeg', q);
        while (data.length > 3500000 && q > 0.4) { q -= 0.12; data = c.toDataURL('image/jpeg', q); }
        setWallpaper(data);
      };
      img.src = url;
    };
    inp.click();
  }
  applyWallpaper();
  new MutationObserver(applyWallpaper).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-variant'] });

  // 우클릭 "새 메모장": 바탕화면에 메모 아이콘을 만들고 바로 연다
  function newMemo(x, y) {
    const list = memos();
    let name = '새 메모';
    let n = 2;
    while (list.some((m) => m.name === name)) name = '새 메모 ' + n++;
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    list.push({ id, name, text: '' });
    saveMemos(list);
    const it = memoItem({ id, name });
    iconsEl.appendChild(createIconEl(it));
    const spot = freeSpot(x - ICON_W / 2, y - ICON_H / 2, Object.values(layout));
    placeIcon(it.key, spot[0], spot[1]);
    saveLayout();
    setSelected([it.key]);
    open(it);
  }

  function deleteMemo(id) {
    const key = 'memo:' + id;
    const m = memos().find((x) => x.id === id);
    if (m && m.text && m.text.trim() && !window.confirm(`'${m.name}' 메모를 지울까요? 적은 내용도 함께 지워집니다.`)) return;
    saveMemos(memos().filter((x) => x.id !== id));
    const list = folders();
    list.forEach((f) => { f.items = (f.items || []).filter((k) => k !== key); });
    saveFolders(list);
    if (wins.has(key)) close(key);
    const el = iconEls.get(key);
    if (el) el.remove();
    iconEls.delete(key);
    delete layout[key];
    selected.delete(key);
    saveLayout();
    refreshFolders();
  }

  // 메모장 창: 글을 적으면 0.4초 뒤 자동 저장
  /* 크롬: 가상 컴퓨터 안에서 여는 브라우저 창. 주소창·뒤로/앞으로/새로고침·즐겨찾기가 있다.
   * 사이트가 iframe 안에 뜨는 것을 막으면(구글·네이버·유튜브 등) 창이 비므로, 실제 탭으로 여는 ↗ 단추를 둔다. */
  const BING_HOME = 'https://www.bing.com/news?setlang=ko';   // Bing 첫 화면(bing.com 메인은 iframe 을 막지만 뉴스 화면은 검색창과 함께 뜬다)
  const CHROME_HOME = [
    ['Bing', BING_HOME],
    ['학습 사이트', 'https://alexa97busan.github.io/1201automotive-maintenance-engineer-study-guide/'],
    ['another COM', 'https://alexa97busan.github.io/auto-network-electronics-notes/'],
    ['CarLab', 'https://alexa97busan.github.io/2025caraptest0901/'],
    ['정비 기출 노트', 'https://alexa97busan.github.io/GreenAicarmechanic1020/'],
    ['위키백과', 'https://ko.wikipedia.org/'],
    ['OpenStreetMap', 'https://www.openstreetmap.org/export/embed.html'],
  ];
  let chromeN = 0, chromeLast = null;   // chromeLast: 마지막으로 페이지를 옮긴 크롬 창(브라우저 기록은 창들이 함께 쓰므로 뒤로가기가 맞는 창에서만 쓴다)
  function newChrome(u) { createWin('chrome-' + (++chromeN), '크롬', { node: chromePanel(u), w: 900, h: 600 }); }   // 가상 컴퓨터 안의 새 크롬 창
  function chromePanel(startUrl) {
    const box = document.createElement('div');
    box.className = 'dm-panel dm-chrome';
    box.innerHTML = '<div class="dm-chrome-bar"><button type="button" data-c="back" title="뒤로" disabled>◀</button><button type="button" data-c="fwd" title="앞으로" disabled>▶</button>'
      + '<button type="button" data-c="reload" title="새로고침">⟳</button><button type="button" data-c="home" title="첫 화면">⌂</button><button type="button" data-c="new" title="새 창 (가상 컴퓨터 안에서 열려요)">＋</button><button type="button" data-c="hist" title="인터넷 기록">🕘</button>'
      + '<input class="dm-chrome-url" type="text" spellcheck="false" autocomplete="off" placeholder="주소, 검색어, 유튜브 영상 주소" aria-label="주소창">'
      + '<select class="dm-chrome-eng" aria-label="검색 엔진"><option value="bing">Bing 검색</option><option value="google">구글 (직접)</option><option value="cse">구글 (맞춤검색)</option><option value="wiki">위키백과</option></select>'
      + '<button type="button" data-c="ext" title="실제 크롬 탭으로 열기">↗</button></div>'
      + '<div class="dm-chrome-view"><div class="dm-chrome-home"></div></div>'
      + '<p class="dm-chrome-note">첫 화면에서 검색하면 구글로 가요(로봇 확인이 뜨면 위 드롭다운에서 구글 맞춤검색이나 Bing 으로 바꿔요), 유튜브는 영상 주소를 붙여넣으면 재생돼요. ＋ 는 가상 컴퓨터 안의 새 창(주소창에서 Shift+Enter 도 같아요). 창이 비면 그 사이트가 막은 거라 ↗ 로 실제 탭에서 여세요.</p>';
    const view = box.querySelector('.dm-chrome-view'), home = box.querySelector('.dm-chrome-home'), url = box.querySelector('.dm-chrome-url');
    const LOGO = [['G', '#0033cc'], ['o', '#cc0000'], ['o', '#e8b800'], ['g', '#0033cc'], ['l', '#009900'], ['e', '#cc0000']];   // 2000년대 초반 구글 첫 화면을 흉내 낸 글자 로고
    home.innerHTML = '<form class="dm-chrome-g" autocomplete="off"><div class="dm-chrome-glogo" aria-label="Google">' + LOGO.map(([ch, c]) => `<span style="color:${c}">${ch}</span>`).join('') + '</div>'
      + '<div class="dm-chrome-gbox"><input type="text" name="q" spellcheck="false" aria-label="검색어"></div>'
      + '<div class="dm-chrome-gbtn"><button type="submit">Google 검색</button><button type="button" data-c="lucky">I\'m Feeling Lucky</button></div>'
      + '<div class="dm-chrome-glinks">' + CHROME_HOME.map(([n, u]) => `<a href="#" data-u="${u}">${n}</a>`).join(' - ') + '</div></form>';
    const googleUrl = (q) => getCx() ? 'cse:' + q : 'https://www.google.com/search?igu=1&hl=ko&q=' + encodeURIComponent(q);   // 첫 화면 검색은 항상 구글
    home.querySelector('form').addEventListener('submit', (e) => { e.preventDefault(); const q = e.target.q.value.trim(); if (q) { hist = hist.slice(0, at + 1); hist.push(googleUrl(q)); at = hist.length - 1; show(); } });
    let hist = [], at = -1, frame = null, jbase = Infinity, ignore = 0, ignoreT = 0;
    const HK = 'study-chrome-hist';   // 인터넷 기록(창들이 함께 쓰고 이 브라우저에 저장)
    const readH = () => { try { return JSON.parse(localStorage.getItem(HK) || '[]'); } catch (e) { return []; } };
    const record = (u) => { if (!u || u === 'cse:') return; const l = readH(); if (l[0] && l[0].u === u) return; l.unshift({ u, t: Date.now() }); try { localStorage.setItem(HK, JSON.stringify(l.slice(0, 200))); } catch (e) { /* 저장 불가 */ } };
    const label = (u) => { if (/^cse:/.test(u)) return '구글: ' + u.slice(4); try { return decodeURIComponent(u); } catch (e) { return u; } };
    const hp = document.createElement('div'); hp.className = 'dm-chrome-hpanel'; hp.hidden = true;
    const ui = () => { box.querySelector('[data-c="back"]').disabled = at <= 0; box.querySelector('[data-c="fwd"]').disabled = at >= hist.length - 1; url.value = /^cse:/.test(hist[at] || '') ? '구글: ' + hist[at].slice(4) : hist[at] || ''; };
    const eng = () => box.querySelector('.dm-chrome-eng').value;
    const norm = (t) => {
      t = t.trim(); if (!t) return '';
      if (/^cse:/.test(t)) return t;
      const yt = t.match(/^(?:https?:\/\/)?(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:\S*&)?v=|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/i);
      if (yt) return 'https://www.youtube.com/embed/' + yt[1] + '?rel=0';   // 유튜브는 영상 주소만 이 창 안에서 재생할 수 있다
      if (/^https?:\/\//i.test(t)) return t;
      if (/^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(t)) return 'https://' + t;
      const q = encodeURIComponent(t), e = eng();
      if (e === 'cse') return 'cse:' + t;
      return e === 'google' ? 'https://www.google.com/search?igu=1&hl=ko&q=' + q : e === 'wiki' ? 'https://ko.wikipedia.org/w/index.php?search=' + q : 'https://www.bing.com/search?setlang=ko&q=' + q;
    };
    const setup = document.createElement('div'); setup.className = 'dm-chrome-setup'; setup.hidden = true; view.appendChild(setup); view.appendChild(hp);
    const dropFrame = () => { frame?.remove(); frame = null; jbase = Infinity; };
    const hookCse = () => {   // 구글 맞춤검색 결과 링크를 누르면 실제 탭이 아니라 이 가상 창에서 연다(Shift·Ctrl·⌘ 이면 새 가상 창)
      try {
        frame.contentDocument.addEventListener('click', (ev) => {
          const a = ev.target.closest && ev.target.closest('a[href]'); if (!a || !/^https?:/i.test(a.href)) return;
          ev.preventDefault(); if (ev.shiftKey || ev.ctrlKey || ev.metaKey) newChrome(a.href); else go(a.href);
        }, true);
      } catch (e) { /* 접근 불가면 그대로 둔다 */ }
    };
    /* 페이지 안에서 링크를 눌러 옮겨 간 것도 기록한다. 이 창이 마지막으로 옮긴 창이면 뒤로·앞으로는 브라우저 자체 기록으로 처리해 이전 화면 그대로 돌아온다. */
    let lastLen = history.length;
    const onFrameLoad = () => {
      const grew = history.length > lastLen || history.length >= 45; lastLen = history.length;   // 브라우저 기록이 늘지 않았는데 불러왔으면 폰의 뒤로가기 등으로 기록을 거슬러 간 것(기록은 약 50개까지라 꽉 차면 이 판단을 하지 않는다)
      chromeLast = box;
      if (frame && frame.hasAttribute('srcdoc')) hookCse();
      if (ignore > 0 && Date.now() - ignoreT < 5000) { ignore--; return; }   // 우리가 시킨 이동(주소창·뒤로·앞으로)
      ignore = 0;
      if (!frame || !hist[at]) return;
      if (!grew && at > 0 && at > jbase) { at--; ui(); return; }
      let u = ''; try { u = frame.contentWindow.location.href; } catch (e) { u = ''; }   // 다른 사이트 안쪽 주소는 브라우저가 알려 주지 않는다
      if (!u || /^about:/.test(u)) u = '';
      hist = hist.slice(0, at + 1); hist.push(u || hist[at]); at = hist.length - 1; ui(); if (u) record(u);
    };
    const mkFrame = () => { if (frame) return false; frame = document.createElement('iframe'); frame.title = '크롬'; frame.allow = 'fullscreen'; frame.allowFullscreen = true; frame.addEventListener('load', onFrameLoad); view.appendChild(frame); jbase = at; return true; };
    const CX = 'study-chrome-cx', getCx = () => { try { return localStorage.getItem(CX) || ''; } catch (e) { return ''; } };
    const cseDoc = (cx, q) => '<!doctype html><meta charset="utf-8"><style>body{margin:0;font:14px sans-serif}</style><div class="gcse-searchresults-only" data-gname="r"></div>'
      + '<script>window.__gcse={parsetags:"explicit",callback:function(){google.search.cse.element.render({div:document.querySelector(".gcse-searchresults-only"),tag:"searchresults-only",gname:"r"});google.search.cse.element.getElement("r").execute(' + JSON.stringify(q).replace(/</g, '\\u003c') + ');}};<\/script>'
      + '<script async src="https://cse.google.com/cse.js?cx=' + encodeURIComponent(cx) + '"><\/script>';
    const showSetup = (msg) => {
      dropFrame(); home.hidden = true; setup.hidden = false;
      setup.innerHTML = '<h3>구글 맞춤검색 연결</h3><ol><li><a href="https://programmablesearchengine.google.com/controlpanel/create" target="_blank" rel="noopener noreferrer">programmablesearchengine.google.com</a> 에서 검색엔진을 만들어요.</li>'
        + '<li>「검색할 대상」은 <b>전체 웹 검색</b>(Search the entire web)으로 둬요.</li><li>만들고 나면 나오는 <b>검색엔진 ID</b>(cx, 영문·숫자·콜론 형태)를 아래에 붙여넣고 저장해요.</li></ol>'
        + '<div class="dm-chrome-setrow"><input type="text" spellcheck="false" autocomplete="off" placeholder="검색엔진 ID (예: a1b2c3d4e5f6g7h8i)" aria-label="검색엔진 ID"><button type="button" data-c="cx">저장</button></div>'
        + '<p class="dm-chrome-setmsg">' + (msg || '이 브라우저에만 저장돼요.') + '</p>';
    };
    const show = (reset) => {
      const u = hist[at];
      setup.hidden = true; hp.hidden = true;
      if (!u) { dropFrame(); home.hidden = false; ui(); return; }
      home.hidden = true;
      if (/^cse:/.test(u)) {
        const cx = getCx(); ui();
        if (!cx) { showSetup(); return; }
        mkFrame(); if (reset) jbase = at;
        ignore++; ignoreT = Date.now(); chromeLast = box; record(u);
        frame.removeAttribute('src');
        frame.srcdoc = u.length > 4 ? cseDoc(cx, u.slice(4)) : '<!doctype html><meta charset="utf-8"><p style="font:14px sans-serif;padding:20px">검색어를 입력하고 Enter 를 누르세요.</p>';
        return;
      }
      mkFrame(); if (reset) jbase = at;
      frame.removeAttribute('srcdoc');
      ignore++; ignoreT = Date.now(); chromeLast = box; record(u);
      frame.src = u; ui();
    };
    const step = (d) => {   // 뒤로(-1)·앞으로(+1)
      const to = at + d; if (to < 0 || to >= hist.length) return;
      const native = frame && chromeLast === box && at >= jbase && to >= jbase && hist[at] && hist[to];
      at = to;
      if (native) { ignore++; ignoreT = Date.now(); ui(); if (d < 0) history.back(); else history.forward(); }
      else show(true);
    };
    const showHist = () => {
      if (!hp.hidden) { hp.hidden = true; return; }
      const l = readH();
      hp.innerHTML = '<h3>인터넷 기록</h3><div class="dm-chrome-hrow"><button type="button" data-c="hclr">기록 지우기</button><button type="button" data-c="hx">닫기</button></div>'
        + (l.length ? '<ul>' + l.map((x, i) => `<li><button type="button" data-h="${i}"><small>${new Date(x.t).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</small> ${label(x.u).replace(/[&<>]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[ch])}</button></li>`).join('') + '</ul>' : '<p>아직 기록이 없어요.</p>');
      hp.hidden = false;
    };
    const go = (t) => { const u = norm(t); if (!u) return; hist = hist.slice(0, at + 1); hist.push(u); at = hist.length - 1; show(); };
    box.addEventListener('click', (e) => {
      const b = e.target.closest('button, a[data-u]'); if (!b) return; if (b.tagName === 'A') e.preventDefault();
      if (b.dataset.c === 'lucky') { const q = home.querySelector('input').value.trim(); if (q) { hist = hist.slice(0, at + 1); hist.push('https://www.google.com/search?igu=1&hl=ko&btnI=1&q=' + encodeURIComponent(q)); at = hist.length - 1; show(); } return; }
      if (b.dataset.h != null) { const x = readH()[+b.dataset.h]; if (x) { hp.hidden = true; go(x.u); } return; }
      if (b.dataset.u) { go(b.dataset.u); return; }
      const c = b.dataset.c;
      if (c === 'back') step(-1);
      else if (c === 'fwd') step(1);
      else if (c === 'hist') showHist();
      else if (c === 'hx') hp.hidden = true;
      else if (c === 'hclr') { try { localStorage.removeItem(HK); } catch (e2) { /* 저장 불가 */ } hp.hidden = true; showHist(); }
      else if (c === 'reload' && hist[at]) { if (frame && frame.hasAttribute('srcdoc') && /^cse:/.test(hist[at])) show(true); else if (frame) { ignore++; ignoreT = Date.now(); try { frame.contentWindow.location.reload(); } catch (e2) { frame.src = hist[at]; } } }
      else if (c === 'cx') { const v = setup.querySelector('input').value.trim(); if (!/^[\w:.-]{6,}$/.test(v)) { setup.querySelector('.dm-chrome-setmsg').textContent = '검색엔진 ID 형태가 아니에요. 다시 확인해 주세요.'; return; } try { localStorage.setItem(CX, v); } catch (e2) { /* 저장 불가 */ } show(); }
      else if (c === 'home') { hist = hist.slice(0, at + 1); hist.push(''); at = hist.length - 1; show(); }
      else if (c === 'new') newChrome();
      else if (c === 'ext' && hist[at]) window.open(/^cse:/.test(hist[at]) ? 'https://www.google.com/search?q=' + encodeURIComponent(hist[at].slice(4)) : hist[at], '_blank', 'noopener,noreferrer');
    });
    const ENG = 'study-chrome-eng', engSel = box.querySelector('.dm-chrome-eng');
    { let sv = ''; try { sv = localStorage.getItem(ENG) || ''; } catch (e) { /* 저장 불가 */ }
      engSel.value = [...engSel.options].some((o) => o.value === sv) ? sv : getCx() ? 'cse' : 'google'; }   // 기본은 구글(맞춤검색 ID 가 있으면 맞춤검색)
    engSel.addEventListener('change', () => { try { localStorage.setItem(ENG, engSel.value); } catch (e) { /* 저장 불가 */ } });
    box.querySelector('.dm-chrome-eng').addEventListener('change', () => { if (eng() === 'cse' && !getCx()) { hist = hist.slice(0, at + 1); hist.push('cse:'); at = hist.length - 1; show(); } });
    url.addEventListener('keydown', (e) => { if (e.key === 'Enter') { if (e.shiftKey && norm(url.value)) newChrome(url.value); else go(url.value); } e.stopPropagation(); });   // Shift+Enter: 새 창에서 열기
    box._vback = () => { if (at <= 0) return false; at--; show(true); return true; };   // 폰 뒤로가기: 이 창 안에서 한 단계 뒤로
    if (startUrl) go(startUrl); else show();   // 크롬을 열면 먼저 옛날 구글 첫 화면(검색하면 구글로 진행)
    return box;
  }

  function memoPanel(id) {
    const node = document.createElement('div');
    node.className = 'dm-panel dm-memo-panel';
    const m = memos().find((x) => x.id === id) || { text: '' };
    const ta = document.createElement('textarea');
    ta.className = 'dm-memo-text';
    ta.value = m.text || '';
    ta.spellcheck = false;
    ta.placeholder = '여기에 메모를 적으세요. 자동으로 저장됩니다.';
    const st = document.createElement('div');
    st.className = 'dm-memo-status';
    const count = () => { st.textContent = `${ta.value.length}자`; };
    count();
    let timer = 0;
    const save = () => {
      const list = memos();
      const t = list.find((x) => x.id === id);
      if (!t) return;
      t.text = ta.value;
      saveMemos(list);
      st.textContent = `${ta.value.length}자 · 저장됨`;
    };
    ta.addEventListener('input', () => { count(); clearTimeout(timer); timer = setTimeout(save, 400); });
    ta.addEventListener('blur', () => { clearTimeout(timer); save(); });
    node.append(ta, st);
    setTimeout(() => ta.focus(), 0);
    return node;
  }

  // 폴더 이름 바꾸기: 아이콘 이름 자리에 입력칸을 띄운다. Enter·바깥 클릭 = 저장, Esc = 취소
  function renameFolder(id) { renameItem('folder:' + id); }

  function renameItem(key) {
    const isMemo = key.startsWith('memo:');
    const id = key.slice(key.indexOf(':') + 1);
    const load = isMemo ? memos : folders;
    const store = isMemo ? saveMemos : saveFolders;
    const f = load().find((x) => x.id === id);
    let el = iconEls.get(key);
    if (!el) { const fi = document.querySelector(`.dm-fitem[data-key="${key}"]`); el = fi; }
    if (!el || !f) return;
    const old = document.querySelector('.dm-rename');
    if (old) old.blur();
    const label = el.querySelector('.dm-ico-label');
    const r = label.getBoundingClientRect();
    const inp = document.createElement('input');
    inp.className = 'dm-rename';
    inp.type = 'text';
    inp.maxLength = 30;
    inp.value = f.name;
    inp.setAttribute('aria-label', isMemo ? '메모 이름' : '폴더 이름');
    inp.style.left = Math.max(4, r.left + r.width / 2 - 70) + 'px';
    inp.style.top = r.top + 'px';
    document.body.appendChild(inp);
    label.style.visibility = 'hidden';
    inp.focus();
    inp.select();
    let done = false;
    const finish = (save) => {
      if (done) return;
      done = true;
      label.style.visibility = '';
      const name = inp.value.trim().replace(/\s+/g, ' ');
      inp.remove();
      if (!save || !name || name === f.name) return;
      const list = load();
      const t = list.find((x) => x.id === id);
      if (!t) return;
      t.name = name;
      store(list);
      label.textContent = name;
      refreshFolders();
      const w = wins.get(key);
      if (w) {
        w.title = name;
        w.el.setAttribute('aria-label', name);
        w.el.querySelector('.dm-win-title').textContent = name;
        renderRunning();
      }
    };
    inp.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') { e.preventDefault(); finish(true); }
      else if (e.key === 'Escape') { e.preventDefault(); finish(false); }
    });
    inp.addEventListener('blur', () => finish(true));
  }

  // 폴더를 지우면 안에 있던 아이콘은 폴더 자리 근처로 나온다
  function deleteFolder(id) {
    const f = folders().find((x) => x.id === id);
    const key = 'folder:' + id;
    const at = layout[key] || [PAD, PAD];
    const inner = (f && f.items) || [];
    saveFolders(folders().filter((x) => x.id !== id));
    if (wins.has(key)) close(key);
    const el = iconEls.get(key);
    if (el) el.remove();
    iconEls.delete(key);
    delete layout[key];
    selected.delete(key);
    saveLayout();
    inner.forEach((k) => takeOut(k, at[0] + ICON_W / 2, at[1] + ICON_H / 2));
  }

  /* ---------- 우클릭 메뉴 ---------- */
  let ctxItems = [];

  function showCtx(x, y, list) {
    ctxItems = list;
    ctx.innerHTML = list.map((it, i) => `<button type="button" class="dm-ctx-item" data-i="${i}">${it.label.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))}</button>`).join('');
    ctx.hidden = false;
    const w = ctx.offsetWidth;
    const h = ctx.offsetHeight;
    ctx.style.left = Math.max(4, Math.min(x, window.innerWidth - w - 4)) + 'px';
    ctx.style.top = Math.max(4, Math.min(y, window.innerHeight - h - 4)) + 'px';
  }

  function hideCtx() {
    ctx.hidden = true;
  }

  ctx.addEventListener('click', (e) => {
    const b = e.target.closest('.dm-ctx-item');
    if (!b) return;
    const it = ctxItems[Number(b.dataset.i)];
    hideCtx();
    if (it && it.run) it.run();
  });

  /* ---------- 창 관리 ---------- */
  const wins = new Map(); // key -> { el, title, min, snap, rect }
  let z = 20;
  let activeKey = null;

  /* 바탕화면 뒤로/앞으로: 창을 앞으로 가져온 순서를 기록한다. 크롬 기록과는 무관하다. */
  const navHist = []; // 앞으로 가져온 창 key 순서
  let navIdx = -1;
  let navigating = false;

  function pushNav(key) {
    if (navigating || navHist[navIdx] === key) return;
    navHist.splice(navIdx + 1);
    navHist.push(key);
    if (navHist.length > 50) navHist.shift();
    navIdx = navHist.length - 1;
  }

  // dir 방향(-1 뒤, 1 앞)에서 지금도 열려 있는 창의 기록 위치 (없으면 -1)
  function findNav(dir) {
    for (let i = navIdx + dir; i >= 0 && i < navHist.length; i += dir) {
      if (wins.has(navHist[i])) return i;
    }
    return -1;
  }

  function navigate(dir) {
    const i = findNav(dir);
    if (i < 0) return;
    navIdx = i;
    navigating = true;
    focus(navHist[i]);
    navigating = false;
  }

  function updateNavButtons() {
    const canBack = findNav(-1) >= 0;
    const canFwd = findNav(1) >= 0;
    document.querySelectorAll('.dm-win [data-act="back"]').forEach((b) => { b.disabled = !canBack; });
    document.querySelectorAll('.dm-win [data-act="forward"]').forEach((b) => { b.disabled = !canFwd; });
  }

  function keyOf(el) {
    for (const [k, w] of wins) if (w.el === el) return k;
    return null;
  }

  // 테마 선택 아이콘: [키, 이름, 바탕, 강조, 글자]
  const PALS = [
    ['green', '포스포르', '#000000', '#00FF41', '#D8FFE0'],
    ['cyan', '자이언', '#000000', '#00D8FF', '#D9F8FF'],
    ['amber', '앰버', '#000000', '#FFB300', '#FFF3D6'],
    ['steel', '스틸', '#05090E', '#C8DFF2', '#E6F1FB'],
    ['construct', '화이트', '#FFFFFF', '#0B0B0C', '#5A606D'],
    ['sage', '세이지', '#11160F', '#A9C47F', '#E6EFD6'],
    ['ocean', '오션', '#0D1520', '#8FB3DA', '#E3EDF8'],
    ['dusk', '더스크', '#100E1D', '#B3A8EE', '#ECE8FB'],
    ['forest', '포레스트', '#0B140D', '#86BD80', '#E0F0DC'],
    ['teal', '틸', '#0B1618', '#74C4C0', '#DFF3F1'],
    ['paper', '페이퍼', '#F3F0ED', '#34415A', '#7A8196']
  ];
  function palButtons() {
    return PALS.map((p) => `<button type="button" class="dm-pal-btn" data-pal="${p[0]}" aria-pressed="false" title="${p[1]}">`
      + `<span class="dm-pal-ico" style="background:${p[2]}"><i style="background:${p[3]}"></i><i style="background:${p[4]}"></i><i style="background:${p[4]}"></i></span>${p[1]}</button>`).join('');
  }

  // 테마 카드: [키, 이름, 설명]
  const THEMES = [
    ['dear', '디어 OS', '하늘색 · 크림 창 · 분홍 포인트'],
    ['coast', '해안가', '구름 비친 잔잔한 바다'],
    ['ios', '아이폰 iOS 6', '잔잔한 물결 · 광택 파란 바 · 3D 아이콘'],
    ['reel', '복수극 필름', '노랑·검정·핏빛 · 그라인드하우스 영화'],
    ['noir', '신부 누아르', '칠흑 망점 · 샴페인 골드 · 크림슨'],
    ['veil', '화이트 베일', '순백 스튜디오 · 은염 흑백 · 혈흔 한 점'],
    ['nature', '자연', '바람에 흔들리는 숲 · 라이브 배경'],
    ['win', '윈도 95', '청록 바탕 · 회색 입체 창'],
    ['mac', '올드맥', '흑백 1비트 도트'],
    ['matrix', '매트릭스', '검은 화면 · 형광 글자']
  ];
  function themeCards() {
    return THEMES.map((t) => `<button type="button" class="dm-th-card" data-theme-pick="${t[0]}" aria-pressed="false">`
      + `<span class="dm-th-prev p-${t[0]}"><b></b><i></i><u></u></span>`
      + `<span class="dm-th-name">${t[1]}</span><span class="dm-th-desc">${t[2]}</span></button>`).join('');
  }

  // 아이콘 카드: [키, 이름, 설명, 미리보기 세트]
  const ICONSETS = [
    ['auto', '테마에 맞춤', '테마마다 알맞은 아이콘', ''],
    ['coast', '해안가', '모래 질감 · 물빛 · 햇빛 그림자 3D', 'coast'],
    ['ios', '아이폰 iOS 6', '블렌더 3D · 둥근 광택 판', 'ios'],
    ['reel', '복수극 필름', '노랑·굵은 검정 · 경고 테이프 · 핏자국', 'reel'],
    ['noir', '신부 누아르', '칠흑 옻칠 · 골드 실선 · 크림슨 인장', 'noir'],
    ['veil', '화이트 베일', '순백 도자기 · 은빛 · 혈흔 한 점', 'veil'],
    ['nature', '자연', '나뭇결 · 잎새 햇살 · 햇빛 그림자 3D', 'nature'],
    ['win', '윈도 95', '회색 입체 · VGA 16색 32px', 'win'],
    ['dear', '디어 OS 컬러', '파스텔 스티커 · 반짝이 · 하트', 'dear'],
    ['new', '올드맥 흑백', '1비트 흑백 32px', 'new'],
    ['matrix', '매트릭스', '검은 바탕 도트', 'matrix']
  ];
  function iconCards() {
    return ICONSETS.map((s) => `<button type="button" class="dm-ic-card" data-icons-pick="${s[0]}" aria-pressed="false">`
      + `<span class="dm-ic-prev ${s[3] ? 'set-' + s[3] : 'set-auto'}">`
      + (s[3] ? ['01', '07', '12'].map((n) => `<img src="assets/desk-icons/${s[3]}-${n}.${s[3] === 'noir' || s[3] === 'veil' ? 'svg?v=3' : 'png?v=5'}" alt="" draggable="false">`).join('') : '<em>자동</em>')
      + `</span><span class="dm-th-name">${s[1]}</span><span class="dm-th-desc">${s[2]}</span></button>`).join('');
  }

  function panelHTML() {
    return `
      <div class="dm-sec">테마 <small>눌러서 바로 바꿔 보세요</small></div>
      <div class="dm-th-grid">${themeCards()}</div>
      <div data-pal-box>
        <div class="dm-sec">색 <small>매트릭스 테마 전용 · 아래 6개는 눈이 편한 색</small></div>
        <div class="dm-pal">${palButtons()}</div>
      </div>
      <div class="dm-sec">보기</div>
      <div class="dm-sec">아이콘 <small>눌러서 바로 바꿔 보세요</small></div>
      <div class="dm-ic-grid">${iconCards()}</div>
      <label class="dm-row">글자 크기<span class="dm-fs"><input type="range" data-k="fs" min="80" max="130" step="5"><output data-fs-out>100%</output></span></label>
      <div data-fx-box>
        <label class="dm-row dm-check"><input type="checkbox" data-k="crt"> CRT 스캔라인</label>
        <label class="dm-row dm-check"><input type="checkbox" data-k="curve"> 곡률(볼록 화면)</label>
        <label class="dm-row dm-check"><input type="checkbox" data-k="rain"> 디지털 레인</label>
      </div>
      <div class="dm-sec">테마 연출</div>
      <label class="dm-row dm-check"><input type="checkbox" data-k="decode"> 글자 등장 효과</label>
      <label class="dm-row dm-check"><input type="checkbox" data-k="glitch"> 가끔 화면 연출 <small>(글리치·반짝이·낙엽 등)</small></label>
      <div class="dm-sec">소리·진동 <small>버튼·보기·다음 문제·채점 피드백</small></div>
      <label class="dm-row dm-check"><input type="checkbox" data-k="sound"> 소리</label>
      <label class="dm-row">소리 크기<span class="dm-fs"><input type="range" data-k="vol" min="0" max="100" step="5" aria-label="소리 크기"><output data-vol-out>70%</output></span></label>
      <label class="dm-row dm-check"><input type="checkbox" data-k="haptic"> 진동 <small>(안드로이드는 세기 조절, 아이폰은 '톡' 한 번)</small></label>
      <label class="dm-row">진동 세기<span class="dm-fs"><input type="range" data-k="hap" min="20" max="200" step="10" aria-label="진동 세기"><output data-hap-out>보통</output></span></label>
      <div class="dm-row"><button type="button" class="btn sm" data-fb-test="next">다음 문제 느낌 해보기</button> <button type="button" class="btn sm" data-fb-test="ok">정답</button> <button type="button" class="btn sm" data-fb-test="no">오답</button></div>`;
  }

  function settingsPanel() {
    const node = document.createElement('div');
    node.className = 'dm-panel';
    node.innerHTML = panelHTML();
    const onChange = (e) => {
      const k = e.target.dataset.k;
      if (!k || !window.THEME) return;
      const v = e.target.type === 'checkbox' ? e.target.checked : (e.target.type === 'range' ? Number(e.target.value) : e.target.value);
      window.THEME.set({ [k]: v });
    };
    node.addEventListener('change', onChange);
    node.addEventListener('input', (e) => { if (e.target.type === 'range') onChange(e); });
    node.addEventListener('click', (e) => {
      const b = e.target.closest('[data-pal]');
      if (b && window.THEME) window.THEME.set({ palette: b.dataset.pal });
      const ic = e.target.closest('[data-icons-pick]');
      if (ic && window.THEME) window.THEME.set({ icons: ic.dataset.iconsPick });
      const t = e.target.closest('[data-theme-pick]');
      if (t && window.THEME) switchTheme(t.dataset.themePick);
      const fb = e.target.closest('[data-fb-test]');
      if (fb && window.FEEDBACK) { const ev = fb.dataset.fbTest; if (ev === 'next') window.FEEDBACK.ui('next'); else window.FEEDBACK.play(ev); }
    });
    return node;
  }

  /* 글자 크기 창: 작게/크게 버튼, 슬라이더, 기본값, 미리보기 (설정 키 fs, 80~130%) */
  function fontPanel() {
    const node = document.createElement('div');
    node.className = 'dm-panel dm-fs-panel';
    node.innerHTML = '<div class="dm-fs-ctl">'
      + '<button type="button" class="btn" data-fs-step="-5" aria-label="글자 작게">가<small>−</small></button>'
      + '<output data-fs-out>100%</output>'
      + '<button type="button" class="btn" data-fs-step="5" aria-label="글자 크게">가<b>+</b></button></div>'
      + '<input type="range" data-k="fs" min="80" max="130" step="5" aria-label="글자 크기">'
      + '<p class="dm-fs-sample">미리보기: 점화 플러그의 간극이 크면 실화가 생길 수 있다.</p>'
      + '<button type="button" class="btn sm" data-fs-step="reset">기본 크기 (100%)</button>';
    const set = (v) => { if (window.THEME) window.THEME.set({ fs: Math.min(130, Math.max(80, v)) }); };
    node.addEventListener('input', (e) => { if (e.target.dataset.k === 'fs') set(Number(e.target.value)); });
    node.addEventListener('click', (e) => {
      const b = e.target.closest('[data-fs-step]');
      if (!b || !window.THEME) return;
      const cur = Number(window.THEME.get().fs) || 100;
      set(b.dataset.fsStep === 'reset' ? 100 : cur + Number(b.dataset.fsStep));
    });
    return node;
  }

  function folderPanel(id) {
    const node = document.createElement('div');
    node.className = 'dm-panel dm-folder-panel';
    node.dataset.folder = id;
    const f = folders().find((x) => x.id === id);
    if (f) fillFolderPanel(node, f);
    return node;
  }

  function fillFolderPanel(node, f) {
    const its = (f.items || []).map(itemByKey).filter(Boolean);
    node.innerHTML = '';
    if (!its.length) {
      node.innerHTML = '<p class="dm-folder-empty">비어 있는 폴더입니다.<br>바탕화면 아이콘을 이 창이나 폴더 아이콘 위로 끌어다 놓으면 들어갑니다.</p>';
      return;
    }
    const grid = document.createElement('div');
    grid.className = 'dm-folder-grid';
    its.forEach((it) => grid.appendChild(createIconEl(it, true)));
    const tip = document.createElement('p');
    tip.className = 'dm-folder-tip';
    tip.textContent = '아이콘을 창 밖 바탕화면으로 끌어내면 폴더에서 꺼낼 수 있습니다.';
    node.append(grid, tip);
  }

  function syncPanels(s) {
    document.querySelectorAll('.dm-panel [data-k]').forEach((c) => {
      const v = s[c.dataset.k];
      if (c.type === 'checkbox') c.checked = !!v; else c.value = v;
    });
    document.querySelectorAll('.dm-panel [data-icons-pick]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.iconsPick === (s.icons || 'auto'))));
    document.querySelectorAll('.dm-panel [data-theme-pick]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.themePick === s.theme)));
    document.querySelectorAll('.dm-panel [data-pal-box], .dm-panel [data-fx-box]').forEach((b) => { b.style.display = s.theme === 'matrix' ? '' : 'none'; });
    document.querySelectorAll('.dm-panel [data-pal]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.pal === s.palette)));
    document.querySelectorAll('.dm-panel [data-fs-out]').forEach((o) => { o.textContent = (s.fs || 100) + '%'; });
    const vol = s.vol == null ? 70 : s.vol, hap = s.hap == null ? 100 : s.hap;
    document.querySelectorAll('.dm-panel [data-vol-out]').forEach((o) => { o.textContent = vol ? vol + '%' : '음소거'; });
    document.querySelectorAll('.dm-panel [data-hap-out]').forEach((o) => { o.textContent = (hap < 60 ? '아주 약하게' : hap < 90 ? '약하게' : hap <= 110 ? '보통' : hap < 160 ? '세게' : '아주 세게') + ' ' + hap + '%'; });
  }

  const GRIP_DIRS = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'];

  function createWin(key, title, opt) {
    const el = document.createElement('section');
    el.className = 'dm-win';
    el.setAttribute('aria-label', title);
    el.innerHTML = '<header class="dm-win-bar"><span class="dm-win-title"></span>'
      + '<span class="dm-win-ctl"><button type="button" class="dm-win-btn" data-act="back" aria-label="뒤로">◀</button>'
      + '<button type="button" class="dm-win-btn" data-act="forward" aria-label="앞으로">▶</button>'
      + '<button type="button" class="dm-win-btn" data-act="min" aria-label="최소화">_</button>'
      + '<button type="button" class="dm-win-btn" data-act="max" aria-label="최대화" title="최대화 (제목줄 더블클릭)">□</button>'
      + '<button type="button" class="dm-win-btn" data-act="close" aria-label="닫기">×</button></span></header>'
      + '<div class="dm-win-body"></div>'
      + GRIP_DIRS.map((d) => `<span class="dm-grip dm-grip-${d}" data-dir="${d}"></span>`).join('');
    el.querySelector('.dm-win-title').textContent = title;
    const body = el.querySelector('.dm-win-body');
    if (opt.src) {
      const f = document.createElement('iframe');
      f.src = opt.src;
      f.title = title;
      f.allow = 'fullscreen';  // 창 안 PDF 를 전체 화면으로 볼 수 있게
      f.allowFullscreen = true;
      body.appendChild(f);
    } else {
      body.appendChild(opt.node);
    }
    const n = wins.size;
    const w = opt.w ? Math.max(MIN_W, opt.w) : Math.max(MIN_W, Math.min(960, window.innerWidth - 80));
    const h = opt.h ? Math.max(MIN_H, opt.h) : Math.max(MIN_H, Math.min(620, window.innerHeight - 120));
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
    pushNav(key);
    w.min = false;
    w.el.classList.remove('min');
    w.el.style.zIndex = ++z;
    activeKey = key;
    renderRunning();
    updateNavButtons();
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
    updateNavButtons();
  }

  function closeAll() {
    [...wins.keys()].forEach(close);
  }

  function open(it) {
    if (it.kind === 'ext') { window.open(it.href, '_blank', 'noopener,noreferrer'); return; }
    if (it.kind === 'themenext') { nextTheme(); return; }
    if (it.kind === 'widget') { if (window.DESK_WIDGETS) window.DESK_WIDGETS.show(it.wg); return; }
    if (wins.has(it.key)) { focus(it.key); return; }
    if (it.kind === 'settings') { createWin(it.key, it.label, { node: settingsPanel() }); if (window.THEME) syncPanels(window.THEME.get()); return; }
    if (it.kind === 'memo') { createWin(it.key, it.label, { node: memoPanel(it.id), w: 460, h: 380 }); return; }
    if (it.kind === 'folder') { createWin(it.key, it.label, { node: folderPanel(it.id), w: 480, h: 340 }); return; }
    if (it.kind === 'chrome') { createWin(it.key, it.label, { node: chromePanel(), w: 900, h: 600 }); return; }
    if (it.kind === 'fontsize') { createWin(it.key, it.label, { node: fontPanel(), w: 400, h: 330 }); if (window.THEME) syncPanels(window.THEME.get()); return; }
    createWin(it.key, it.label, { src: new URL(EMBED_Q + it.href, location.href).href });
  }

  /* 테마 바로 바꾸기: 화면 설정의 테마 카드 순서대로 다음 테마로 넘긴다.
   * 새 테마 화면이 위에서 아래로 스르륵 내려오며 덮인다(View Transitions, clip-path).
   * 내려오는 경계에는 그 테마다운 띠(#theme-sweep)가 함께 내려온다. 모양·속도는 styles-desktop.css 에서 테마별로 정한다. */
  let sweeping = false;
  // 테마마다 떨어지는 입자: [개수, 크기 최소·최대(px), 퍼짐(px), 길이(ms) 최소·최대, 지연 최대(ms), 색]
  const FX = {
  };
  const GLY = 'ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄ0123456789';
  // 전환 효과 실사풍 이미지는 미리 받아 둔다 (첫 전환에서 빈 띠가 보이지 않게)
  setTimeout(() => {
    ['coast-foam', 'coast-wave2', 'drop', 'gull', 'glint', 'nature-fringe', 'leaf-0', 'leaf-1', 'leaf-2', 'leaf-3', 'dear-cloud', 'star', 'heart', 'door-l', 'door-r', 'grad-coast', 'grad-nature', 'grad-dear-px', 'grad-win', 'grad-mac']
      .forEach((n) => { const im = new Image(); im.src = 'assets/fx/' + n + (n.startsWith('door') ? '.webp' : '.png'); });
  }, 1500);
  function buildFx(theme, name, cols) {
    const fx = document.createElement('div');
    fx.id = 'theme-fx';
    fx.setAttribute('aria-hidden', 'true');
    const r = (a, b) => a + Math.random() * (b - a);
    const esc = (t) => String(t).replace(/[&<>]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[ch]);
    let html = '';
    if (theme === 'coast') html += '<div class="ts-veil"></div>';
    if (theme === 'nature') html += '<div class="ts-doors"><div class="ts-gap"></div>'
      + '<div class="ts-door l"><i class="dk"></i><i class="ed"></i><i class="fr"></i><i class="sh"></i></div>'
      + '<div class="ts-door r"><i class="dk"></i><i class="ed"></i><i class="fr"></i><i class="sh"></i></div></div>';
    if (theme === 'matrix') html += '<div class="ts-scan"></div>';
    if (theme === 'reel' || theme === 'noir' || theme === 'veil') html += '<div class="ts-grain"></div><div class="ts-axis"><i class="ts-lip a"></i><i class="ts-lip b"></i><div class="ts-slash"></div><div class="ts-katana"></div></div>';
    html += '<div class="ts-band"></div><div class="ts-name"></div>';
    if (theme === 'win' || theme === 'mac') {
      html += '<div class="ts-dlg"><div class="ts-dlg-bar"><span>' + (theme === 'win' ? '테마 적용' : '제어판') + '</span><u>×</u></div>'
        + '<div class="ts-dlg-body">' + (theme === 'win' ? '⌛ ' : '⌚ ') + '테마 바꾸는 중...<div class="ts-prog"><i></i></div></div></div>';
    }
    fx.innerHTML = html;
    fx.querySelector('.ts-name').textContent = name;
    const add = (cls, props) => {
      const e = document.createElement('i');
      e.className = cls;
      Object.keys(props).forEach((k) => (k.startsWith('--') ? e.style.setProperty(k, props[k]) : (e.style[k] = props[k])));
      fx.appendChild(e);
      return e;
    };
    if (theme === 'coast') {
      for (let i = 0; i < 4; i++) {
        add('ts-gull', { '--gy': r(6, 30).toFixed(0) + 'vh', '--gd': r(2200, 3000).toFixed(0) + 'ms', '--gdl': r(-900, 200).toFixed(0) + 'ms', '--gs': r(0.6, 1.3).toFixed(2), top: '0' });
      }
      // 안개 덩어리: 화면을 덮고 있다가 가운데부터 바깥으로 밀려나며 옅어진다
      const W = window.innerWidth, H = window.innerHeight;
      for (let i = 0; i < 16; i++) {
        const ang = (i / 16) * Math.PI * 2 + r(-0.2, 0.2);
        const rad = r(0, 0.35) * Math.max(W, H);
        add('ts-fog', {
          left: (W / 2 + Math.cos(ang) * rad).toFixed(0) + 'px', top: (H / 2 + Math.sin(ang) * rad * 0.7).toFixed(0) + 'px',
          '--fs': r(55, 90).toFixed(0) + 'vmax', '--fx': (Math.cos(ang) * r(25, 45)).toFixed(1) + 'vw', '--fy': (Math.sin(ang) * r(18, 35)).toFixed(1) + 'vh',
          animationDuration: r(2600, 3400).toFixed(0) + 'ms', animationDelay: (rad / Math.max(W, H) * 900).toFixed(0) + 'ms'
        });
      }
    }
    if (theme === 'reel' || theme === 'noir' || theme === 'veil') {
      // 칼이 지나간 대각선(화면 중심, -38°) 위에서 핏방울이 튄다
      const W = window.innerWidth, H = window.innerHeight, L = Math.hypot(W, H) / 2;
      const ca = Math.cos(38 * Math.PI / 180), sa = Math.sin(38 * Math.PI / 180);
      for (let i = 0; i < 34; i++) {
        const k = Math.random(), t = k * 2 - 1;
        const x = W / 2 + t * L * ca, y = H / 2 - t * L * sa;
        add('ts-drop', { left: x.toFixed(0) + 'px', top: y.toFixed(0) + 'px', '--s': r(4, 14).toFixed(1) + 'px',
          '--dx': r(-60, 140).toFixed(0) + 'px', '--dy': r(20, 220).toFixed(0) + 'px', animationDelay: (80 + k * 380).toFixed(0) + 'ms' });
      }
    }
    if (theme === 'dear') {
      // 여러 모양의 작은 픽셀이 화면 가장자리에서 가운데로 모여든다
      const SH = ['sq', 'ci', 'di', 'tr', 'pl', 'rg'];
      const COL = ['#F2BFCE', '#E58FA9', '#A9C4EE', '#6F94D6', '#F4D675', '#B3D9CC', '#FFF6E8', '#26305C'];
      const W = window.innerWidth, H = window.innerHeight;
      for (let i = 0; i < 110; i++) {
        const ang = Math.random() * Math.PI * 2;
        const rad = Math.pow(Math.random(), 0.7) * Math.min(W, H) * 0.42;
        const tx = W / 2 + Math.cos(ang) * rad * (W / H > 1 ? 1.4 : 1), ty = H / 2 + Math.sin(ang) * rad;
        const far = Math.max(W, H) * r(0.55, 0.85);
        add('ts-px ' + SH[i % SH.length], {
          left: tx.toFixed(0) + 'px', top: ty.toFixed(0) + 'px',
          '--sx': (Math.cos(ang) * far).toFixed(0) + 'px', '--sy': (Math.sin(ang) * far).toFixed(0) + 'px',
          '--sz': r(3, 9).toFixed(1) + 'px', '--c': COL[(Math.random() * COL.length) | 0], '--rot': r(-360, 360).toFixed(0) + 'deg',
          animationDuration: r(900, 1700).toFixed(0) + 'ms', animationDelay: r(0, 800).toFixed(0) + 'ms'
        });
      }
    }
    const c = FX[theme];
    if (c) {
      const [n, s0, s1, spread, d0, d1, delay, colors] = c;
      for (let i = 0; i < n; i++) {
        const p = document.createElement('i');
        p.className = 'ts-pt';
        const st = p.style;
        st.left = theme === 'matrix' ? (((Math.random() * window.innerWidth / 14) | 0) * 14) + 'px' : r(0, 100) + '%';  // 매트릭스는 레인 칸에 맞춤
        st.setProperty('--s', r(s0, s1).toFixed(1) + 'px');
        st.setProperty('--dx', r(-spread, spread).toFixed(0) + 'px');
        st.setProperty('--r', r(-540, 540).toFixed(0) + 'deg');
        if (colors.length) st.setProperty('--c', colors[i % colors.length]);
        st.animationDuration = r(d0, d1).toFixed(0) + 'ms';
        st.animationDelay = r(0, delay).toFixed(0) + 'ms';
        if (theme === 'nature') p.classList.add('l' + (i % 4));
        if (theme === 'matrix') {
          const len = 5 + ((Math.random() * 8) | 0);
          for (let k = 0; k < len; k++) { const b = document.createElement('b'); b.textContent = GLY[(Math.random() * GLY.length) | 0]; p.appendChild(b); }
        }
        if (theme === 'coast') {
          const t = r(0.05, 0.95);
          st.setProperty('--y0', (t * 100).toFixed(1) + 'vh');
          st.animationDelay = (t * 2400).toFixed(0) + 'ms';
        }
        fx.appendChild(p);
      }
    }
    if (theme === 'matrix' && cols) {
      // 칸마다 코드 줄기 하나: 새 화면 마스크(같은 칸·같은 시간)가 줄기 머리를 따라 드러난다
      cols.forEach((col) => {
        const t = document.createElement('i');
        t.className = 'ts-trail';
        t.style.left = col.x + 'px';
        t.style.height = col.h + 'px';
        t.style.setProperty('--d', col.d + 'ms');
        t.style.setProperty('--dl', col.dl + 'ms');
        for (let k = 0; k < col.len; k++) { const b = document.createElement('b'); b.textContent = GLY[(Math.random() * GLY.length) | 0]; t.appendChild(b); }
        fx.appendChild(t);
      });
    }
    if (theme === 'matrix') {
      // 떨어지는 동안 글자가 계속 바뀐다
      const bs = fx.querySelectorAll('.ts-trail b');
      fx._timer = setInterval(() => {
        for (let k = 0; k < 24; k++) { const b = bs[(Math.random() * bs.length) | 0]; if (b) b.textContent = GLY[(Math.random() * GLY.length) | 0]; }
      }, 80);
    }
    return fx;
  }
  function nextTheme() {
    if (!window.THEME) return;
    const order = THEMES.map((t) => t[0]);
    const cur = window.THEME.get().theme;
    switchTheme(order[(order.indexOf(cur) + 1) % order.length]);
  }
  // 아이폰 iOS 6: 잠금 화면이 덮이고 그 아래에서 테마가 바뀐다. 손잡이를 오른쪽 끝까지 밀면(또는 잠시 뒤 저절로) 잠금이 풀리며
  // 위·아래 검은 막대가 화면 밖으로 빠지고 아이콘이 안쪽으로 날아 들어온다.
  function iosUnlock(apply) {
    sweeping = true;
    const root = document.documentElement, now = new Date();
    const el = document.createElement('div');
    el.id = 'ios-lock';
    el.innerHTML = '<div class="dm-ios-status il-status">' + iosStatusHTML(now) + '</div><div class="il-top"><b class="il-time"></b><span class="il-date"></span></div>'
      + '<div class="il-bot"><div class="il-track"><span class="il-text">밀어서 잠금해제</span><i class="il-knob" role="button" aria-label="밀어서 잠금해제"></i></div><i class="il-cam" aria-hidden="true"></i></div>';
    el.querySelector('.il-time').textContent = (now.getHours() % 12 || 12) + ':' + String(now.getMinutes()).padStart(2, '0');
    el.querySelector('.il-date').textContent = now.toLocaleDateString('ko-KR', { month: 'long', day: 'numeric', weekday: 'long' });
    document.body.appendChild(el);
    requestAnimationFrame(() => el.classList.add('in'));
    setTimeout(apply, 280);                         // 잠금 화면이 다 덮인 뒤 테마를 바꾼다
    const track = el.querySelector('.il-track'), knob = el.querySelector('.il-knob'), txt = el.querySelector('.il-text');
    const max = () => track.clientWidth - knob.offsetWidth - 6;
    let pos = 0, dragging = false, startX = 0, startPos = 0, finished = false, raf = 0;
    const setPos = (v) => { pos = clamp(v, 0, max()); knob.style.transform = 'translateX(' + pos + 'px)'; txt.style.opacity = String(Math.max(0, 1 - pos / max() * 1.6)); };
    const glide = (to, ms, cb) => {
      cancelAnimationFrame(raf);
      const from = pos, t0 = performance.now();
      const f = (t) => { const k = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - k, 3); setPos(from + (to - from) * e); if (k < 1) raf = requestAnimationFrame(f); else if (cb) cb(); };
      raf = requestAnimationFrame(f);
    };
    const unlock = () => {
      if (finished) return; finished = true;
      clearTimeout(auto);
      try { if (window.FEEDBACK && window.FEEDBACK.buzz) window.FEEDBACK.buzz('select'); } catch (err) { /* 진동 없음 */ }
      el.classList.add('open');
      root.classList.add('ios-unlocking');
      setTimeout(() => { el.remove(); sweeping = false; }, 760);
      setTimeout(() => root.classList.remove('ios-unlocking'), 1100);
    };
    const auto = setTimeout(() => { if (!dragging && pos < 2) glide(max(), 650, unlock); }, 3200);   // 손대지 않으면 저절로 풀린다
    knob.addEventListener('pointerdown', (e) => {
      e.preventDefault(); clearTimeout(auto); cancelAnimationFrame(raf);
      dragging = true; startX = e.clientX; startPos = pos; knob.setPointerCapture(e.pointerId);
    });
    knob.addEventListener('pointermove', (e) => { if (dragging) setPos(startPos + e.clientX - startX); });
    const release = () => {
      if (!dragging) return; dragging = false;
      if (pos >= max() * 0.85) glide(max(), 120, unlock); else glide(0, 260);
    };
    knob.addEventListener('pointerup', release);
    knob.addEventListener('pointercancel', release);
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') glide(max(), 300, unlock); });
    knob.tabIndex = 0; setTimeout(() => knob.focus({ preventScroll: true }), 300);
  }

  // 정해진 테마로 바꾸기 (테마 바꾸기 아이콘·설정의 테마 카드 모두 이 애니메이션을 탄다)
  /* 킬빌(복수극) 테마로 바꿀 때: 칼이 화면을 대각선으로 벤다 → 위 조각이 베인 선을 따라 스르륵 미끄러져 내려간다
   * → 두 조각이 위·아래로 갈라져 떨어져 나가고, 그 뒤에 새 테마 바탕이 드러난다 → 아이콘·창이 새 테마로 살짝 떠오른다.
   * 1단계는 테마를 아직 바꾸지 않은 채(옛 화면) View Transition 을 걸어, 옛 화면 사진(old)=위 조각, 지금 화면(new, 아직 옛 테마)=아래 조각으로 쓴다.
   * 조각 사이로 보이는 바탕(::view-transition 배경)은 새 테마 바탕이다. 모양·시간은 styles-desktop.css 의 html.rc1 규칙. */
  /* ===== 킬빌 3종으로 들어갈 때의 연출 (styles-desktop.css 의 rc1 / gs1 / fb1 규칙과 짝) ===== */
  const fxLayer = (html) => { const fx = document.createElement('div'); fx.id = 'theme-fx'; fx.setAttribute('aria-hidden', 'true'); fx.innerHTML = html; return fx; };

  /* 복수극(노랑): 칼이 화면을 대각선으로 벤다 → 위 조각이 베인 선을 따라 스르륵 미끄러져 내려간다 → 두 조각이 갈라져 떨어진다.
   * 조각 뒤에는 '새 테마 데스크탑'이 실제로 보인다: 같은 사이트를 ?vtpreview=reel 로 iframe 에 미리 띄워 맨 아래 층(vt-desk)으로 깐다.
   * 위 조각 = 옛 화면 사진(old), 아래 조각 = 아직 옛 테마인 지금 화면(new). 끝나면 진짜 테마를 적용하고 iframe 을 걷어낸다. */
  function reelCut(apply) {
    const root = document.documentElement;
    const fr = document.createElement('iframe');
    fr.id = 'vt-desk'; fr.tabIndex = -1; fr.setAttribute('aria-hidden', 'true');
    fr.src = location.pathname + '?vtpreview=reel#/home';
    document.body.appendChild(fr);
    const CLS = ['rc1', 'rc-desk', 'rc2', 'rc-reel'];
    let fx = null, started = false;
    const end = () => { if (fx) fx.remove(); fr.remove(); CLS.forEach((c) => root.classList.remove(c)); sweeping = false; };
    const go = () => {
      if (started) return; started = true;
      fx = buildFx('reel', '', null);
      root.classList.add('rc1', 'rc-reel');
      const vt = document.startViewTransition(() => { root.classList.add('rc-desk'); document.body.appendChild(fx); });
      vt.finished.then(() => {
        fx.remove(); root.classList.remove('rc1');
        apply();   // iframe(새 테마 미리보기)가 화면을 덮은 채로 진짜 테마를 적용하고, 그려진 뒤 살짝 겹쳐 걷어낸다
        setTimeout(() => {
          root.classList.add('rc2');
          const vt2 = document.startViewTransition(() => { fr.remove(); root.classList.remove('rc-desk'); });
          vt2.finished.then(end, end);
        }, 300);
      }, end);
    };
    fr.addEventListener('load', () => setTimeout(go, 700));
    setTimeout(go, 3500);   // 미리보기가 늦으면 바탕만 깔고 진행
  }

  /* 신부 누아르(검정): 화면 앞에 진짜 3D 유리판(WebGL)을 깔고 리볼버 6발을 한 발씩 쏜다.
   * 유리는 보로노이 조각면으로 미리 나눠 두고(맞는 자리마다 동심원×방사 배치 → 거미줄 금), 총알이 박히면 그 조각면들이
   * 몇 도씩 기울어 빛(소프트박스 반사·프레넬·하이라이트)을 서로 다르게 받는다 → 금은 그림이 아니라 면과 면의 빛 차이·모서리 굴절로 보인다.
   * 맞을 때 유리 파편이 튀고, 마지막에 조각들이 3D로 뒤집히며(두께 모서리가 보이고 번쩍임) 중력으로 떨어진다.
   * 조각에 실린 옛 화면은 같은 조각 모양의 SVG 마스크(SMIL)로 같은 궤적을 따라 떨어진다. 진동은 FEEDBACK.shots */
  function gunShatter(apply) {
    const root = document.documentElement;
    const W = window.innerWidth, H = window.innerHeight, M = Math.min(W, H), D = Math.hypot(W, H);
    const r = (a, b) => a + Math.random() * (b - a), f0 = (v) => v.toFixed(0);
    const SHOTS = 6, GAP = 125, T0 = 650;   // 카우보이 패닝: 공이치기를 손바닥으로 쳐 타타타타 연사
    const SHATTER = T0 + (SHOTS - 1) * GAP + 720, FALL = 1600, TOT = SHATTER + FALL;
    const hits = [];
    for (let i = 0; i < SHOTS; i++) {
      let best = null, bd = -1;
      for (let k = 0; k < 24; k++) {
        const c = { x: r(.12, .8) * W, y: r(.14, .8) * H };
        const d = hits.reduce((m, h) => Math.min(m, Math.hypot(h.x - c.x, h.y - c.y)), 1e9);
        if (d > bd) { bd = d; best = c; }
      }
      best.t = T0 + i * GAP; best.n = 12 + ((Math.random() * 5) | 0); best.a0 = r(0, 6.28); hits.push(best);
    }
    if (window.FEEDBACK && window.FEEDBACK.shots) window.FEEDBACK.shots(hits.map((h) => h.t), SHATTER);

    /* ---- 1인칭 리볼버(Blender 렌더 scripts/blender_revolver.py, 1600×1000 장면 좌표) ----
     * 손잡이를 축으로 옮기고 돌려 가늠자→가늠쇠 선이 표적을 지나게 조준 → 쏘면 공이치기 내려간 그림 + 총구가 튀는 반동 */
    const RV = { crop: [1133, 477, 1600, 1000], rear: [1438.5, 500.9], front: [1170.7, 498.4], muzzle: [1164.1, 556.1], grip: [1507.7, 976.2], aim: [800, 500] };
    const gk = Math.max(Math.min(W / 1600, H / 1000), Math.min(W, H) / 1000 * .9) * 1.45, gox = W - 1600 * gk + 40 * gk, goy = H - 1000 * gk + 60 * gk;
    const toS = (q) => [gox + q[0] * gk, goy + q[1] * gk];
    const GP = toS(RV.grip), GR = toS(RV.rear), GF = toS(RV.front), GM = toS(RV.muzzle), GA = toS(RV.aim), G0 = toS(RV.crop);
    const rotP = (q, t, th) => { const c2 = Math.cos(th), s2 = Math.sin(th), x = q[0] - GP[0], y = q[1] - GP[1]; return [GP[0] + t[0] + x * c2 - y * s2, GP[1] + t[1] + x * s2 + y * c2]; };
    const aimPose = (T) => {
      const dy = T.y - GA[1], t = [(T.x - GA[0]) * .62, dy < 0 ? dy * .45 : dy * .12];
      const f = (th) => { const a = rotP(GR, t, th), b = rotP(GF, t, th); return (b[0] - a[0]) * (T.y - a[1]) - (b[1] - a[1]) * (T.x - a[0]); };
      let lo = -.7, hi = .7, flo = f(lo);
      if (flo * f(hi) > 0) { let best = 0, bv = 1e18; for (let q = -.7; q <= .7; q += .02) { const v = Math.abs(f(q)); if (v < bv) { bv = v; best = q; } } return { t, th: best }; }
      for (let k = 0; k < 30; k++) { const m = (lo + hi) / 2, fm = f(m); if (fm * flo > 0) { lo = m; flo = fm; } else hi = m; }
      return { t, th: (lo + hi) / 2 };
    };
    const poses = hits.map((h) => aimPose(h));
    const rest = { t: [0, 0], th: 0 };

    /* ---- 조각 나누기: 맞는 자리마다 동심원(링)×방사(레이) 씨앗 + 나머지는 듬성듬성 ---- */
    const seeds = [];   // [x, y, hitIndex, ring, ray]
    const RINGS = [9, 24, 46, 80, 128, 195, 280], NR = [], RAYLEN = [];
    hits.forEach((h, hi) => {
      seeds.push([h.x, h.y, hi, -1, 0]);
      const n = h.n, a0 = h.a0, sc = M / 900 + .3;   // 금 그림의 방사 금과 같은 각도로 나눠 떨어지는 조각이 금을 따라가게
      NR.push(n); RAYLEN.push(Array.from({ length: n }, () => (Math.random() < .7 ? 7 : 2 + ((Math.random() * 5) | 0))));   // 방사 금은 대부분 끝까지 길게
      RINGS.forEach((R, ri) => {
        for (let k = 0; k < n; k++) {
          const a = a0 + ((k + .5 + r(-.12, .12)) / n) * Math.PI * 2, rr = R * r(.9, 1.1) * sc;
          seeds.push([h.x + Math.cos(a) * rr, h.y + Math.sin(a) * rr, hi, ri, k]);
        }
      });
    });
    for (let k = 0; k < 16; k++) seeds.push([r(-.02, 1.02) * W, r(-.02, 1.02) * H, -1, 9, 0]);
    const hsh = (a, b) => { const x = Math.sin(Math.min(a, b) * 127.1 + Math.max(a, b) * 311.7) * 43758.5453; return x - Math.floor(x); };
    const PRING = [1, .9, .45, .3, .2, .14, .1];   // 동심원 금은 안쪽일수록 촘촘, 바깥은 군데군데
    const spreadT = (x, y) => { let nd = 1e9; hits.forEach((q) => { nd = Math.min(nd, Math.hypot(q.x - x, q.y - y)); }); return SHATTER - 90 + (nd / D) * 80; };
    /* 두 조각 사이 금이 드러나는 시각(그 전엔 한 장의 유리처럼 안 보임) */
    const revealT = (i, j, x, y) => {
      if (j < 0) return 1e9;
      const a = seeds[i], b = seeds[j];
      if (a[2] >= 0 && a[2] === b[2]) {
        const h = hits[a[2]], n = NR[a[2]];
        if (a[3] === -1 || b[3] === -1) return h.t;
        if (a[3] === b[3]) {   // 같은 링의 이웃 = 방사 금
          const id = (b[4] === (a[4] + 1) % n) ? a[4] : (a[4] === (b[4] + 1) % n) ? b[4] : -1;
          if (id >= 0 && a[3] < RAYLEN[a[2]][id]) return h.t + a[3] * 16;
        } else if (Math.abs(a[3] - b[3]) === 1) {   // 이웃 링 = 동심원 금
          const ri = Math.min(a[3], b[3]);
          if (hsh(i, j) < PRING[ri] && (ri < 2 || hsh(j + 7, i + 3) < .8)) return h.t + ri * 16 + 30;
        }
      }
      return spreadT(x, y);
    };
    const clip = (P, a, b, c, j) => {   // 점 = [x, y, 이 점에서 다음 점으로 가는 모서리의 이웃 씨앗]
      const out = [];
      for (let i = 0; i < P.length; i++) {
        const p = P[i], q = P[(i + 1) % P.length], vp = a * p[0] + b * p[1] - c, vq = a * q[0] + b * q[1] - c;
        if (vp <= 0) out.push(p);
        if ((vp < 0) !== (vq < 0) && vp !== vq) { const t = vp / (vp - vq), I = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, vp < 0 ? j : p[2]]; out.push(I); }
      }
      return out;
    };
    const cells = [];
    seeds.forEach((sd, i) => {
      const order = seeds.map((o, j) => [j, (o[0] - sd[0]) ** 2 + (o[1] - sd[1]) ** 2]).filter((o) => o[0] !== i).sort((a, b) => a[1] - b[1]);
      let P = [[-2, -2, -1], [W + 2, -2, -1], [W + 2, H + 2, -1], [-2, H + 2, -1]], maxR = 1e9;
      for (const [j, d2] of order) {
        if (d2 > 4 * maxR * maxR) break;
        const o = seeds[j], a = o[0] - sd[0], b = o[1] - sd[1];
        P = clip(P, a, b, (o[0] * o[0] + o[1] * o[1] - sd[0] * sd[0] - sd[1] * sd[1]) / 2, j);
        if (P.length < 3) break;
        maxR = Math.sqrt(P.reduce((m, p) => Math.max(m, (p[0] - sd[0]) ** 2 + (p[1] - sd[1]) ** 2), 0));
      }
      if (P.length < 3) return;
      const cx = P.reduce((s2, p) => s2 + p[0], 0) / P.length, cy = P.reduce((s2, p) => s2 + p[1], 0) / P.length;
      const hi = sd[2], ring = sd[3], h = hits[hi];
      let nd = 1e9, nh = hits[0]; hits.forEach((q) => { const d = Math.hypot(q.x - cx, q.y - cy); if (d < nd) { nd = d; nh = q; } });
      const loc = P.map((p) => [p[0] - cx, p[1] - cy]);
      const tri = loc.map((A, k) => {   // 부채꼴 삼각형마다: 중심→모서리 거리, 바깥 법선
        const B = loc[(k + 1) % loc.length], ex = B[0] - A[0], ey = B[1] - A[1], L = Math.hypot(ex, ey) || 1;
        let nx = ey / L, ny = -ex / L; const dd = A[0] * nx + A[1] * ny; if (dd < 0) { nx = -nx; ny = -ny; }
        return [Math.abs(dd), nx, ny, P[k][2]];
      });
      const out = Math.atan2(cy - nh.y, cx - nh.x), push = r(30, 140) * (1 - Math.min(1, nd / D));
      cells.push({
        P, loc, tri, cx, cy, si: i,
        crackT: hi >= 0 ? h.t + Math.max(0, ring) * 14 : SHATTER - 170 + (nd / D) * 160,
        th0: hi >= 0 ? (ring <= 0 ? r(.09, .2) : r(.025, .075) * (ring > 4 ? .6 : 1)) : r(.01, .03), ps0: r(0, 6.28),
        frost: ring === 0 ? .8 : ring === 1 ? .3 : 0, hole: ring === -1 ? 1 : 0,
        b: SHATTER + (nd / D) * 380 + r(0, 120), d: r(850, 1250),
        dx: Math.cos(out) * push + r(-30, 30), dy: Math.sin(out) * push * .5 + r(.75, 1.15) * H + 80,
        rot: r(-75, 75), spin: r(1.6, 4.2) * (Math.random() < .5 ? -1 : 1), psd: r(-2, 2),
      });
    });

    const cellOf = new Map(); cells.forEach((c, k) => cellOf.set(c.si, k));
    const par = cells.map((c, k) => k), fd = (k) => (par[k] === k ? k : (par[k] = fd(par[k])));
    cells.forEach((c, k) => {
      c.rev = c.tri.map((tr, e) => { const a2 = c.loc[e], b2 = c.loc[(e + 1) % c.loc.length]; return revealT(c.si, tr[3], c.cx + (a2[0] + b2[0]) / 2, c.cy + (a2[1] + b2[1]) / 2); });
      c.tri.forEach((tr, e) => { const o = cellOf.get(tr[3]); if (o !== undefined && c.rev[e] >= SHATTER - 100) par[fd(k)] = fd(o); });
    });
    const grp = new Map();
    cells.forEach((c, k) => {
      const g = fd(k); let G = grp.get(g);
      if (!G) { G = { flat: false, t: 1e9, th: r(.018, .06), ps: r(0, 6.28) }; grp.set(g, G); }
      if (seeds[c.si][2] < 0) G.flat = true;
      if (seeds[c.si][2] >= 0) G.t = Math.min(G.t, hits[seeds[c.si][2]].t + Math.max(0, seeds[c.si][3]) * 16);
      c.G = G;
    });
    cells.forEach((c) => { const ring = seeds[c.si][3]; if (ring <= 0) { c.G = { flat: false, t: c.crackT, th: c.th0, ps: c.ps0 }; } });

    /* SMIL keySplines ".45 0 .95 .6" 와 같은 곡선(유리 마스크와 3D 조각이 같은 궤적) */
    const bz = (x1, y1, x2, y2) => (x) => {
      let lo = 0, hi = 1, t = x;
      for (let k = 0; k < 22; k++) { t = (lo + hi) / 2; const xx = 3 * (1 - t) * (1 - t) * t * x1 + 3 * (1 - t) * t * t * x2 + t * t * t; if (xx < x) lo = t; else hi = t; }
      return 3 * (1 - t) * (1 - t) * t * y1 + 3 * (1 - t) * t * t * y2 + t * t * t;
    };
    const ease = bz(.45, 0, .95, .6);

    let mask = '';
    const ks = 'calcMode="spline" keyTimes="0;1" keySplines=".45 0 .95 .6" fill="freeze"';
    cells.forEach((c) => {
      const b = (c.b / 1000).toFixed(3), d = (c.d / 1000).toFixed(3);
      mask += '<g><animateTransform attributeName="transform" type="translate" from="0 0" to="' + f0(c.dx) + ' ' + f0(c.dy) + '" begin="' + b + 's" dur="' + d + 's" ' + ks + '/>'
        + '<polygon points="' + c.P.map((p) => f0(p[0]) + ',' + f0(p[1])).join(' ') + '" fill="#fff">'
        + '<animateTransform attributeName="transform" type="rotate" from="0 ' + f0(c.cx) + ' ' + f0(c.cy) + '" to="' + c.rot.toFixed(1) + ' ' + f0(c.cx) + ' ' + f0(c.cy) + '" begin="' + b + 's" dur="' + d + 's" ' + ks + '/>'
        + '<animate attributeName="opacity" values="1;1;0" keyTimes="0;.75;1" begin="' + b + 's" dur="' + d + 's" fill="freeze"/></polygon></g>';
    });
    // 소수점 조각 좌표는 마스크와 맞추려고 정수로 반올림해 둔다
    cells.forEach((c) => { c.cx = Math.round(c.cx); c.cy = Math.round(c.cy); c.dx = Math.round(c.dx); c.dy = Math.round(c.dy); c.rot = +c.rot.toFixed(1); });
    const svgM = '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none">' + mask + '</svg>';

    /* ---- 금 그림(참고 사진처럼): 검은 총알구멍 + 부서진 테두리 + 화면 끝까지 뻗는 방사 금 + 안쪽 거미줄 동심 금 ---- */
    const cracks = [], marks = [];
    const mkRay = (x, y, a, len) => {
      const pts = [[x, y]]; let d = 0, hd = a;
      while (d < len) {
        const s2 = r(10, 30); hd += r(-.05, .05); hd += (a - hd) * .3;
        x += Math.cos(hd) * s2; y += Math.sin(hd) * s2; d += s2; pts.push([x, y]);
        if (x < -40 || x > W + 40 || y < -40 || y > H + 40) break;
      }
      return pts;
    };
    const addCrack = (pts, t, w, dur) => {
      const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
      const len = cum[cum.length - 1]; cracks.push({ pts, cum, len, t, w, spd: len / dur, done: 0 });
    };
    const atR = (pts, h, R) => {
      for (let i = 1; i < pts.length; i++) {
        const d1 = Math.hypot(pts[i][0] - h.x, pts[i][1] - h.y);
        if (d1 >= R) { const d0 = Math.hypot(pts[i - 1][0] - h.x, pts[i - 1][1] - h.y), u = (R - d0) / ((d1 - d0) || 1); return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * u, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * u]; }
      }
      return null;
    };
    hits.forEach((h) => {
      const sc = M / 900 + .3, hr = r(7, 10) * sc, rays = [];
      for (let k = 0; k < h.n; k++) {
        const a = h.a0 + ((k + r(-.1, .1)) / h.n) * Math.PI * 2, long = Math.random() < .45;
        const pts = mkRay(h.x + Math.cos(a) * hr * .8, h.y + Math.sin(a) * hr * .8, a, long ? D * r(.35, .9) : r(60, 220) * sc);
        rays.push(pts); addCrack(pts, h.t, long ? 1.7 : 1.15, r(90, 170));
        if (pts.length > 6 && Math.random() < .45) {   // 가지 금
          const i0 = 3 + ((Math.random() * (pts.length - 5)) | 0), sg = Math.random() < .5 ? -1 : 1;
          addCrack(mkRay(pts[i0][0], pts[i0][1], a + sg * r(.25, .6), r(40, 200) * sc), h.t + 40 + i0 * 6, .8, r(70, 140));
        }
      }
      const RR = [r(15, 20), r(30, 40), r(52, 70), r(90, 125), r(150, 210)].map((v) => v * sc), PR = [.95, .85, .6, .35, .15];
      RR.forEach((R, ri) => {
        for (let k = 0; k < h.n; k++) {
          if (Math.random() > PR[ri]) continue;
          const p1 = atR(rays[k], h, R * r(.88, 1.12)), p2 = atR(rays[(k + 1) % h.n], h, R * r(.88, 1.12));
          if (!p1 || !p2) continue;
          const mx = (p1[0] + p2[0]) / 2, my = (p1[1] + p2[1]) / 2, ma = Math.atan2(my - h.y, mx - h.x), bw = R * r(-.06, .12);
          addCrack([p1, [mx + Math.cos(ma) * bw + r(-2, 2), my + Math.sin(ma) * bw + r(-2, 2)], p2], h.t + 25 + ri * 22, ri < 2 ? 1.1 : .9, r(30, 60));
        }
      });
      // 구멍 둘레: 조각마다 살짝 다른 반사(밝거나 어둡게) + 잘게 부서진 유리 + 들쭉날쭉한 검은 구멍
      const tint = [];
      for (let k = 0; k < h.n; k++) {
        const R2 = RR[1 + ((Math.random() * 2) | 0)], q = [atR(rays[k], h, hr), atR(rays[k], h, R2), atR(rays[(k + 1) % h.n], h, R2), atR(rays[(k + 1) % h.n], h, hr)];
        if (q.every(Boolean)) tint.push([q, Math.random() < .6 ? 'rgba(255,255,255,' + r(.04, .16).toFixed(3) + ')' : 'rgba(0,0,0,' + r(.06, .2).toFixed(3) + ')']);
      }
      const micro = Array.from({ length: 34 }, () => { const a = r(0, 6.28), d0 = r(hr, hr * 3.2), l = r(3, 12) * sc, b = a + r(-1.2, 1.2); return [h.x + Math.cos(a) * d0, h.y + Math.sin(a) * d0, Math.cos(b) * l, Math.sin(b) * l]; });
      const flakes = Array.from({ length: 10 }, () => { const a = r(0, 6.28), d0 = r(hr * 1.1, hr * 2.6), s2 = r(2, 5) * sc; return [h.x + Math.cos(a) * d0, h.y + Math.sin(a) * d0, s2, r(0, 6.28)]; });
      const hole = Array.from({ length: 16 }, (_, k) => { const a = (k / 16) * Math.PI * 2 + r(-.12, .12), rr = hr * r(.55, 1.15); return [h.x + Math.cos(a) * rr, h.y + Math.sin(a) * rr]; });
      marks.push({ h, hr, sc, tint, micro, flakes, hole, done: false });
    });

    /* 총 맞을 때 튀는 파편(마스크 없이 유리로만) */
    const bits = [];
    const addBits = (x, y, t, n, up) => { for (let k = 0; k < n; k++) { const a = r(0, 6.28), v = r(150, 650), s2 = r(2, 8); bits.push({ x, y, t, vx: Math.cos(a) * v, vy: Math.sin(a) * v * .7 - (up ? r(100, 380) : 0), w: r(-14, 14), s: s2, life: r(600, 1100), loc: [[-s2, -s2 * .4], [s2 * .7, -s2 * .6], [s2 * .2, s2]], th: r(0, 3), sp: r(-18, 18), ps: r(0, 6.28) }); } };
    hits.forEach((h) => addBits(h.x, h.y, h.t, 16, true));
    hits.forEach((h) => addBits(h.x, h.y, SHATTER, 12, false));

    let html = '<canvas class="gs-gl"></canvas><canvas class="gs-cr"></canvas>';
    hits.forEach((h, i) => {
      const pz = poses[i], m = rotP(GM, pz.t, pz.th), a = rotP(GR, pz.t, pz.th), b = rotP(GF, pz.t, pz.th), ang = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI;
      html += '<i class="gs-spark" style="left:' + f0(h.x) + 'px;top:' + f0(h.y) + 'px;animation-delay:' + h.t + 'ms"></i>'
        + '<i class="gs-mz" style="left:' + f0(m[0]) + 'px;top:' + f0(m[1]) + 'px;transform:rotate(' + ang.toFixed(1) + 'deg);animation-delay:' + h.t + 'ms"><b></b></i>'
        + '<i class="gs-kick" style="animation-delay:' + h.t + 'ms"></i>';
    });
    const gw = (RV.crop[2] - RV.crop[0]) * gk, gh = (RV.crop[3] - RV.crop[1]) * gk;
    html += '<div class="gs-gun" style="left:' + f0(G0[0]) + 'px;top:' + f0(G0[1]) + 'px;width:' + f0(gw) + 'px;height:' + f0(gh) + 'px;transform-origin:' + f0(GP[0] - G0[0]) + 'px ' + f0(GP[1] - G0[1]) + 'px">'
      + '<img class="c" src="assets/reel/revolver-cocked.webp?v=2" alt=""><img class="f" src="assets/reel/revolver-fired.webp?v=2" alt=""></div>';
    html += '<i class="gs-flash"></i>';
    const fx = fxLayer(html);
    fx.style.setProperty('--gs-shatter', SHATTER + 'ms');

    /* ---- WebGL 유리 ---- */
    const cv = fx.querySelector('canvas'), dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    const gl = cv.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: true });
    let draw = null;
    if (gl) {
      const sh = (type, src) => { const s2 = gl.createShader(type); gl.shaderSource(s2, src); gl.compileShader(s2); return s2; };
      const pr = gl.createProgram();
      gl.attachShader(pr, sh(gl.VERTEX_SHADER, `attribute vec2 aP;attribute vec3 aE;attribute vec2 aEN;attribute vec3 aN;attribute vec4 aM;uniform vec2 uR;
        varying vec3 vE;varying vec2 vEN;varying vec3 vN;varying vec4 vM;
        void main(){vE=aE;vEN=aEN;vN=aN;vM=aM;gl_Position=vec4(aP.x/uR.x*2.-1.,1.-aP.y/uR.y*2.,0.,1.);}`));
      gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, `precision highp float;varying vec3 vE;varying vec2 vEN;varying vec3 vN;varying vec4 vM;uniform vec3 uL;
        float hs(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
        float box(vec2 R,vec2 c,vec2 s,float f){vec2 d=abs(R-c)-s;return (1.-smoothstep(0.,f,d.x))*(1.-smoothstep(0.,f,d.y));}
        vec3 env(vec3 R){
          vec3 c=vec3(.78,.86,.95)*smoothstep(-.3,.9,R.y)*.35;
          c+=vec3(1.)*box(R.xy,vec2(-.2,.24),vec2(.11,.07),.05)*3.2;
          c+=vec3(1.,.93,.82)*box(R.xy,vec2(.3,.06),vec2(.035,.17),.03)*2.4;
          c+=vec3(.85,.92,1.)*box(R.xy,vec2(.05,-.32),vec2(.4,.02),.04)*1.3;
          return c;}
        void main(){
          vec3 n=normalize(vN);vec3 V=vec3(0.,0.,1.);vec3 R=reflect(-V,n);
          float F=.05+.95*pow(1.-clamp(n.z,0.,1.),5.);
          vec3 Hh=normalize(uL+V);float sp=pow(max(dot(n,Hh),0.),500.)*4.;
          float gv=vM.y;vec3 pc=(env(R)*F+vec3(sp)+vec3(.55,.75,.7)*.012)*gv;float A=(.012+sp*.2)*gv;
          float tl=length(n.xy);float e=vE.x*vE.y;
          float lit=.3+.7*max(0.,dot(normalize(vec2(vEN.x,-vEN.y)),normalize(uL.xy)));
          float cr=vE.z;float rw=.8+9.*max(0.,tl-.08);
          float core=(1.-smoothstep(.0,.75,e))*.95;float band=(1.-smoothstep(rw*.5,rw+1.,e))*min(1.,tl*3.);
          float ea=cr*max(core,band*.75);
          vec3 ec=mix(vec3(.5,.72,.64),vec3(1.,1.,.98),lit*.85)*(.45+.75*lit);
          pc=pc*(1.-ea)+ec*ea;A=A*(1.-ea)+ea;
          float dk=cr*smoothstep(.7,1.2,e)*(1.-smoothstep(1.2,2.6,e))*.22*(1.-band);
          pc*=1.-dk;A=A+dk*(1.-A);
          float fr=vM.z*(.5+.5*hs(floor(gl_FragCoord.xy*.7)));fr*=.8;
          pc=pc*(1.-fr)+vec3(.93,.96,1.)*fr;A=A*(1.-fr)+fr;
          float ho=vM.w*.96;pc*=1.-ho;A=A*(1.-ho)+ho;
          gl_FragColor=vec4(pc,clamp(A,0.,1.))*vM.x;}`));
      gl.linkProgram(pr);
      if (gl.getProgramParameter(pr, gl.LINK_STATUS)) {
        gl.useProgram(pr);
        const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        const ST = 14 * 4, at = (nm, sz, off) => { const l = gl.getAttribLocation(pr, nm); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, sz, gl.FLOAT, false, ST, off * 4); };
        at('aP', 2, 0); at('aE', 3, 2); at('aEN', 2, 5); at('aN', 3, 7); at('aM', 4, 10);
        gl.uniform2f(gl.getUniformLocation(pr, 'uR'), W, H);
        const L = [-.45, .55, .7], ll = Math.hypot(...L); gl.uniform3f(gl.getUniformLocation(pr, 'uL'), L[0] / ll, L[1] / ll, L[2] / ll);
        gl.viewport(0, 0, cv.width, cv.height); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        let nv = 0; cells.forEach((c) => { nv += c.loc.length * 3; }); nv += bits.length * 9;
        const A = new Float32Array(nv * 14);
        draw = (t) => {
          let o = 0;
          const put = (x, y, wc, h, vs, enx, eny, n, m) => { A[o++] = x; A[o++] = y; A[o++] = wc; A[o++] = h; A[o++] = vs; A[o++] = enx; A[o++] = eny; A[o++] = n[0]; A[o++] = n[1]; A[o++] = n[2]; A[o++] = m[0]; A[o++] = m[1]; A[o++] = m[2]; A[o++] = m[3]; };
          const piece = (loc, tri, cx, cy, ang, n, m, vis) => {
            const cs = Math.cos(ang), sn = Math.sin(ang);
            for (let k = 0; k < loc.length; k++) {
              const a2 = loc[k], b2 = loc[(k + 1) % loc.length], tr = tri[k];
              const enx = tr[1] * cs - tr[2] * sn, eny = tr[1] * sn + tr[2] * cs;
              const vs = vis ? vis(k) : 1;
              put(cx, cy, 1, tr[0], vs, enx, eny, n, m);
              put(cx + a2[0] * cs - a2[1] * sn, cy + a2[0] * sn + a2[1] * cs, 0, tr[0], vs, enx, eny, n, m);
              put(cx + b2[0] * cs - b2[1] * sn, cy + b2[0] * sn + b2[1] * cs, 0, tr[0], vs, enx, eny, n, m);
            }
          };
          const nrm = (th, ps) => { const s2 = Math.sin(th); return [s2 * Math.cos(ps), s2 * Math.sin(ps), Math.abs(Math.cos(th))]; };
          cells.forEach((c) => {
            const G = c.G, cracked = t >= c.crackT, dt = t - G.t;
            let th = (!G.flat && t >= G.t) ? G.th * (1 + .7 * Math.exp(-dt / 70) * Math.sin(dt / 9)) : 0, ps = G.ps, x = c.cx, y = c.cy, ang = 0, al = 1;
            if (t > c.b) {
              const q = Math.min(1, (t - c.b) / c.d), e = ease(q);
              x += c.dx * e; y += c.dy * e; ang = c.rot * e * Math.PI / 180; th += c.spin * e; ps += c.psd * e;
              al = q < .75 ? 1 : 1 - (q - .75) / .25;
            }
            const fall = t > c.b;
            piece(c.loc, c.tri, x, y, ang, nrm(th, ps), [al, fall ? 1 : 0, 0, 0], () => (fall ? 1 : 0));   // 깨지기 전 금은 2D 금 그림(.gs-cr)이 맡는다
          });
          bits.forEach((p) => {
            const dt = (t - p.t) / 1000, life = p.life / 1000;
            if (dt < 0 || dt > life) { piece(p.loc, [[0, 1, 0], [0, 1, 0], [0, 1, 0]], -99, -99, 0, [0, 0, 1], [0, 0, 0, 0]); return; }
            const x = p.x + p.vx * dt, y = p.y + p.vy * dt + 900 * dt * dt;
            const tri = p.loc.map((a2, k) => { const b2 = p.loc[(k + 1) % 3], ex = b2[0] - a2[0], ey = b2[1] - a2[1], l = Math.hypot(ex, ey); let nx = ey / l, ny = -ex / l; const dd = a2[0] * nx + a2[1] * ny; if (dd < 0) { nx = -nx; ny = -ny; } return [Math.abs(dd), nx, ny]; });
            piece(p.loc, tri, x, y, p.w * dt, nrm(p.th + p.sp * dt, p.ps), [1 - Math.pow(dt / life, 3), 1, 0, 0]);
          });
          gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
          gl.bufferData(gl.ARRAY_BUFFER, A, gl.DYNAMIC_DRAW);
          gl.drawArrays(gl.TRIANGLES, 0, nv);
        };
      }
    }

    /* 금 그림: 새로 뻗은 부분만 이어 그린다(번짐 → 그림자 → 흰 심) */
    const cc = fx.querySelector('.gs-cr'), cx2 = cc.getContext('2d');
    cc.width = Math.round(W * dpr); cc.height = Math.round(H * dpr); cx2.setTransform(dpr, 0, 0, dpr, 0, 0);
    cx2.lineCap = 'round'; cx2.lineJoin = 'round';
    const seg = (c, from, to) => {   // from~to 길이 구간을 한 경로로
      const P = []; let i = 1;
      while (i < c.pts.length && c.cum[i] <= from) i++;
      if (i >= c.pts.length) return P;
      const lp = (k, d) => { const u = (d - c.cum[k - 1]) / ((c.cum[k] - c.cum[k - 1]) || 1); return [c.pts[k - 1][0] + (c.pts[k][0] - c.pts[k - 1][0]) * u, c.pts[k - 1][1] + (c.pts[k][1] - c.pts[k - 1][1]) * u]; };
      P.push(lp(i, from));
      while (i < c.pts.length && c.cum[i] < to) { P.push(c.pts[i]); i++; }
      if (i < c.pts.length) P.push(lp(i, to));
      return P;
    };
    const stroke = (P, w, col, ox, oy) => { cx2.beginPath(); cx2.moveTo(P[0][0] + ox, P[0][1] + oy); for (let k = 1; k < P.length; k++) cx2.lineTo(P[k][0] + ox, P[k][1] + oy); cx2.lineWidth = w; cx2.strokeStyle = col; cx2.stroke(); };
    const poly = (q, col) => { cx2.beginPath(); cx2.moveTo(q[0][0], q[0][1]); q.slice(1).forEach((p) => cx2.lineTo(p[0], p[1])); cx2.closePath(); cx2.fillStyle = col; cx2.fill(); };
    const drawCracks = (t) => {
      marks.forEach((m) => {
        if (m.done || t < m.h.t) return; m.done = true;
        const { h, hr, sc } = m;
        m.tint.forEach(([q, col]) => poly(q, col));
        const g = cx2.createRadialGradient(h.x, h.y, hr * .5, h.x, h.y, hr * 3.4);
        g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(.45, 'rgba(235,242,255,.18)'); g.addColorStop(1, 'rgba(255,255,255,0)');
        cx2.fillStyle = g; cx2.beginPath(); cx2.arc(h.x, h.y, hr * 3.4, 0, 6.29); cx2.fill();
        m.micro.forEach((q) => { stroke([[q[0], q[1]], [q[0] + q[2], q[1] + q[3]]], .9, 'rgba(0,0,0,.35)', .6, .6); stroke([[q[0], q[1]], [q[0] + q[2], q[1] + q[3]]], .7, 'rgba(255,255,255,.85)', 0, 0); });
        m.flakes.forEach((q) => { const p = [0, 2.1, 4.2].map((o) => [q[0] + Math.cos(q[3] + o) * q[2], q[1] + Math.sin(q[3] + o) * q[2] * r(.5, 1)]); poly(p, 'rgba(255,255,255,' + r(.35, .8).toFixed(2) + ')'); });
        poly(m.hole, '#050506');
        cx2.beginPath(); m.hole.forEach((p, k) => (k ? cx2.lineTo(p[0], p[1]) : cx2.moveTo(p[0], p[1]))); cx2.closePath(); cx2.lineWidth = 1.1 * Math.min(1.4, sc); cx2.strokeStyle = 'rgba(255,255,255,.75)'; cx2.stroke();
      });
      cracks.forEach((c) => {
        if (t < c.t || c.done >= c.len) return;
        const to = Math.min(c.len, (t - c.t) * c.spd), P = seg(c, c.done, to);
        if (P.length > 1) {
          const w = c.w * Math.max(.4, 1 - ((c.done + to) / 2 / Math.max(c.len, 1)) * .7);
          stroke(P, w + 2.6, 'rgba(255,255,255,.07)', 0, 0);
          stroke(P, w + .8, 'rgba(0,0,0,.42)', .9, .9);
          stroke(P, w, 'rgba(255,255,255,.95)', 0, 0);
        }
        c.done = to;
      });
    };

    // 발마다 화면 전체(옛 화면 + 유리)가 튄다: 패닝 연사라 짧고 빠르게 연달아
    const pc = (ms) => ((ms / TOT) * 100).toFixed(2);
    let kf = '0%{transform:none}';
    hits.forEach((h) => {
      const sx = Math.random() < .5 ? 1 : -1;
      kf += pc(h.t) + '%{transform:none}' + pc(h.t + 14) + '%{transform:translate(' + sx * f0(r(9, 15)) + 'px,' + f0(r(-11, -6)) + 'px) rotate(' + (sx * r(.25, .5)).toFixed(2) + 'deg) scale(1.008)}'
        + pc(h.t + 60) + '%{transform:translate(' + (-sx * 5) + 'px,4px) rotate(' + (-sx * .15).toFixed(2) + 'deg)}' + pc(h.t + 105) + '%{transform:translate(' + sx * 2 + 'px,-1px)}';
    });
    kf += pc(hits[SHOTS - 1].t + 220) + '%{transform:none}';
    const ps = (SHATTER / TOT) * 100;
    kf += ps.toFixed(2) + '%{transform:none}' + (ps + .8).toFixed(2) + '%{transform:translate(0,10px) scale(1.01)}' + (ps + 3).toFixed(2) + '%,100%{transform:none}';
    const st = document.createElement('style'); st.id = 'gs-style';
    st.textContent = '@keyframes gsKick{' + kf + '}@keyframes gsNew{0%,' + ps.toFixed(2) + '%{transform:scale(1.05);filter:brightness(.3)}100%{transform:none;filter:none}}'
      + 'html.gs1::view-transition-group(root),html.gs1::view-transition-group(theme-fx){animation:gsKick ' + TOT + 'ms linear both}'
      + 'html.gs1::view-transition-new(root){animation:gsNew ' + TOT + 'ms cubic-bezier(.2,.7,.3,1) both}'
      + 'html.gs1::view-transition-old(root){animation:gsHold ' + TOT + 'ms linear both}';
    document.head.appendChild(st);
    root.style.setProperty('--gs-mask', 'url("data:image/svg+xml,' + encodeURIComponent(svgM) + '")');
    root.classList.add('gs1');
    let raf = 0, t0 = 0;
    const gun = fx.querySelector('.gs-gun');
    const io = (x) => (x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2), cl = (x) => Math.max(0, Math.min(1, x));
    const gunAt = (t) => {
      // 들어 올리기 → 표적마다 옮겨 조준 → 반동 → 마지막 발 뒤 내리기
      let A = rest, B = poses[0], u = cl((t - 380) / (T0 - 80 - 380));
      for (let i = 1; i < SHOTS; i++) if (t >= hits[i - 1].t + 22) { A = poses[i - 1]; B = poses[i]; u = cl((t - hits[i - 1].t - 22) / (GAP - 22 - 14)); }
      const e = io(u), tx = A.t[0] + (B.t[0] - A.t[0]) * e, ty = A.t[1] + (B.t[1] - A.t[1]) * e;
      let th = A.th + (B.th - A.th) * e, kx = 0, ky = 0, fired = false;
      hits.forEach((h) => { const d = t - h.t; if (d >= 0 && d < 320) { const k = d < 16 ? d / 16 : Math.exp(-(d - 16) / 50); th += .15 * k; kx += 12 * k; ky -= 9 * k; if (d < 62) fired = true; } });
      const up = (1 - io(cl(t / 380))) * H * .7 + io(cl((t - hits[SHOTS - 1].t - 380) / 420)) * H * .8;
      gun.style.transform = 'translate(' + (tx + kx).toFixed(1) + 'px,' + (ty + ky + up).toFixed(1) + 'px) rotate(' + th.toFixed(4) + 'rad)';
      gun.classList.toggle('fired', fired);
    };
    gunAt(0);
    const loop = (now) => { if (!t0) t0 = now; const t = now - t0; if (draw) draw(t); drawCracks(t); gunAt(t); if (t < TOT + 200) raf = requestAnimationFrame(loop); };
    if (draw) draw(0);
    const end = () => { cancelAnimationFrame(raf); fx.remove(); st.remove(); root.classList.remove('gs1'); root.style.removeProperty('--gs-mask'); sweeping = false; };
    const vt = document.startViewTransition(() => { apply(); document.body.appendChild(fx); });
    vt.ready.then(() => { raf = requestAnimationFrame(loop); }, () => {});
    vt.finished.then(end, end);
  }

  /* 화이트 베일(흰색): 섬광탄이 터져 화면이 하얗게 타 버리고 → 눈이 서서히 돌아오듯 흐릿하고 바랜 새 화면이 또렷해진다
   * (옛 화면의 잔상이 반전된 채 잠깐 떠 있다 사라지며 초점이 맞는다). */
  function flashBang(apply) {
    const root = document.documentElement;
    const fx = fxLayer('<i class="fb-white"></i><i class="fb-star"></i>');
    root.classList.add('fb1');
    const end = () => { fx.remove(); root.classList.remove('fb1'); sweeping = false; };
    const vt = document.startViewTransition(() => { apply(); document.body.appendChild(fx); });
    vt.finished.then(end, end);
  }

  function switchTheme(next) {
    if (!window.THEME || sweeping) return;
    if (next === window.THEME.get().theme) return;
    const name = (THEMES.find((t) => t[0] === next) || [])[1] || next;
    const root = document.documentElement;
    const apply = () => {
      window.THEME.set({ theme: next });
      syncPanels(window.THEME.get());
    };
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) { apply(); return; }
    if (next === 'ios') { iosUnlock(apply); return; }
    sweeping = true;
    if (document.startViewTransition) {   // 킬빌 3종은 들어가는 테마마다 다른 연출
      if (next === 'reel') { reelCut(apply); return; }
      if (next === 'noir') { gunShatter(apply); return; }
      if (next === 'veil') { flashBang(apply); return; }
    }
    let cols = null;
    if (next === 'matrix') {
      // 매트릭스: 그라데이션 없이 레인 줄기가 지나간 칸만 새 화면으로 바뀐다 (SVG 마스크의 칸별 SMIL 애니메이션)
      const W = window.innerWidth, H = window.innerHeight, CW = 14, LH = 15;
      cols = [];
      for (let x = 0; x < W; x += CW) {
        const len = 6 + ((Math.random() * 9) | 0);
        cols.push({ x, len, h: len * LH, d: Math.round(1300 + Math.random() * 900), dl: Math.round(Math.random() * 1600) });
      }
      let svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '">';
      cols.forEach((c) => {
        svg += '<rect x="' + c.x + '" y="0" width="' + CW + '" height="0"><animate attributeName="height" from="0" to="' + (H + c.h)
          + '" begin="' + c.dl + 'ms" dur="' + c.d + 'ms" fill="freeze"/></rect>';
      });
      root.style.setProperty('--ts-mx', 'url("data:image/svg+xml,' + encodeURIComponent(svg + '</svg>') + '")');
    }
    if (next === 'dear') {
      // 디어 OS: 가운데부터 미세한 점 단위로 화면이 채워진다.
      // 칸마다 '도착 시각'(가운데일수록 빠름 + 무작위)을 밝기로 그린 지도를 SVG 필터로 문턱 처리하고, 그 문턱을 SMIL 로 움직인다.
      const MW = 480, MH = Math.max(120, Math.round(MW * window.innerHeight / window.innerWidth));
      const cv = document.createElement('canvas');
      cv.width = MW; cv.height = MH;
      const g = cv.getContext('2d');
      const img = g.createImageData(MW, MH);
      for (let y = 0; y < MH; y++) {
        for (let x = 0; x < MW; x++) {
          const rr = Math.hypot((x - MW / 2) / (MW / 2), (y - MH / 2) / (MH / 2)) / Math.SQRT2;
          const arrive = 0.68 * rr + 0.32 * Math.random();
          const i = (y * MW + x) * 4;
          img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
          img.data[i + 3] = Math.round(255 * (1 - arrive * 0.97));
        }
      }
      g.putImageData(img, 0, 0);
      const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + MW + '" height="' + MH + '" viewBox="0 0 ' + MW + ' ' + MH + '" preserveAspectRatio="none">'
        + '<filter id="f" x="0" y="0" width="100%" height="100%"><feComponentTransfer><feFuncA type="linear" slope="40" intercept="-40">'
        + '<animate attributeName="intercept" from="-40" to="1" dur="2300ms" calcMode="spline" keyTimes="0;1" keySplines=".35 .1 .3 1" fill="freeze"/></feFuncA></feComponentTransfer></filter>'
        + '<image href="' + cv.toDataURL('image/png') + '" width="' + MW + '" height="' + MH + '" preserveAspectRatio="none" style="image-rendering:pixelated" filter="url(#f)"/></svg>';
      root.style.setProperty('--ts-dmask', 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")');
    }
    if (next === 'win') {
      // 윈도 95: 8px 픽셀이 화면 전체에서 무작위 순서로 하나씩 바뀐다 (문턱을 SMIL 로 옮기는 SVG 마스크)
      const CELL = 8, MW = Math.ceil(window.innerWidth / CELL), MH = Math.ceil(window.innerHeight / CELL);
      const cv = document.createElement('canvas'); cv.width = MW; cv.height = MH;
      const g = cv.getContext('2d'); const img = g.createImageData(MW, MH);
      for (let k = 0; k < MW * MH; k++) {
        img.data[k * 4] = img.data[k * 4 + 1] = img.data[k * 4 + 2] = 255;
        img.data[k * 4 + 3] = 3 + Math.round(Math.random() * 250);
      }
      g.putImageData(img, 0, 0);
      const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + MW * CELL + '" height="' + MH * CELL + '" viewBox="0 0 ' + MW + ' ' + MH + '" preserveAspectRatio="none">'
        + '<filter id="f" x="0" y="0" width="100%" height="100%"><feComponentTransfer><feFuncA type="linear" slope="60" intercept="-60">'
        + '<animate attributeName="intercept" from="-60" to="1" dur="2400ms" fill="freeze"/></feFuncA></feComponentTransfer></filter>'
        + '<image href="' + cv.toDataURL('image/png') + '" width="' + MW + '" height="' + MH + '" preserveAspectRatio="none" style="image-rendering:pixelated" filter="url(#f)"/></svg>';
      root.style.setProperty('--ts-wmask', 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")');
    }
    if (next === 'coast') {
      // 해안가: 안개가 걷히듯 가운데부터 서서히. 가운데까지 거리 + 부드러운 안개 무늬로 '드러나는 시각' 지도를 만들고,
      // 완만한 문턱(기울기 3)을 SMIL 로 옮겨 가장자리가 뿌옇게 번지며 넓어지게 한다.
      const MW = 240, MH = Math.max(80, Math.round(MW * window.innerHeight / window.innerWidth));
      const noise = (gw, gh) => {
        const a = document.createElement('canvas'); a.width = gw; a.height = gh;
        const ag = a.getContext('2d'); const d = ag.createImageData(gw, gh);
        for (let k = 0; k < gw * gh; k++) { const v = Math.random() * 255; d.data[k * 4] = d.data[k * 4 + 1] = d.data[k * 4 + 2] = v; d.data[k * 4 + 3] = 255; }
        ag.putImageData(d, 0, 0);
        const b = document.createElement('canvas'); b.width = MW; b.height = MH;
        const bg = b.getContext('2d'); bg.imageSmoothingEnabled = true; bg.imageSmoothingQuality = 'high'; bg.drawImage(a, 0, 0, MW, MH);
        return bg.getImageData(0, 0, MW, MH).data;
      };
      const n1 = noise(9, 6), n2 = noise(24, 15);
      const cv = document.createElement('canvas'); cv.width = MW; cv.height = MH;
      const g = cv.getContext('2d'); const img = g.createImageData(MW, MH);
      for (let y = 0; y < MH; y++) {
        for (let x = 0; x < MW; x++) {
          const i = (y * MW + x) * 4;
          const rr = Math.hypot((x - MW / 2) / (MW / 2), (y - MH / 2) / (MH / 2)) / Math.SQRT2;
          const fog = (n1[i] / 255) * 0.65 + (n2[i] / 255) * 0.35;
          const arrive = 0.72 * rr + 0.28 * fog;
          img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
          img.data[i + 3] = Math.round(255 * (1 - arrive * 0.95));
        }
      }
      g.putImageData(img, 0, 0);
      const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + MW + '" height="' + MH + '" viewBox="0 0 ' + MW + ' ' + MH + '" preserveAspectRatio="none">'
        + '<filter id="f" x="0" y="0" width="100%" height="100%"><feComponentTransfer><feFuncA type="linear" slope="3" intercept="-3">'
        + '<animate attributeName="intercept" from="-3" to="1" dur="3000ms" calcMode="spline" keyTimes="0;1" keySplines=".4 .05 .35 1" fill="freeze"/></feFuncA></feComponentTransfer></filter>'
        + '<image href="' + cv.toDataURL('image/png') + '" width="' + MW + '" height="' + MH + '" preserveAspectRatio="none" filter="url(#f)"/></svg>';
      root.style.setProperty('--ts-cmask', 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")');
    }
    const fx = buildFx(next, name, cols);
    root.classList.add('theme-sweeping');
    const done = () => { clearInterval(fx._timer); fx.remove(); root.classList.remove('theme-sweeping'); root.style.removeProperty('--ts-mx'); root.style.removeProperty('--ts-dmask'); root.style.removeProperty('--ts-cmask'); root.style.removeProperty('--ts-wmask'); sweeping = false; };
    if (!document.startViewTransition) {
      // 화면 전환 API가 없는 브라우저(iOS 17 이하 사파리 등): 효과 층만 덮어 띠·입자·대화상자 연출을 보여 주고 그 아래에서 테마를 바꾼다
      root.classList.add('theme-sweeping-lite');
      document.body.appendChild(fx);
      setTimeout(apply, 420);
      setTimeout(() => { root.classList.remove('theme-sweeping-lite'); done(); }, 3400);
      return;
    }
    const vt = document.startViewTransition(() => { apply(); document.body.appendChild(fx); });
    vt.finished.then(done, done);
  }

  // 안쪽 앱(iframe)이 바탕화면에 새 창을 열 때 쓴다. 같은 경로의 창이 있으면 그 창을 앞으로 가져온다.
  window.DESKTOP = {
    openRoute(hash, title) {
      const key = 'route:' + hash;
      const src = new URL(EMBED_Q + hash, location.href).href;
      if (wins.has(key)) {
        const w = wins.get(key);
        w.el.querySelector('iframe').src = src;
        focus(key);
        return;
      }
      createWin(key, title, { src });
    },
  };

  function esc(t) {
    return String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  }

  function renderRunning() {
    running.innerHTML = [...wins].map(([k, w]) =>
      `<button type="button" class="dm-task-btn${k === activeKey && !w.min ? ' on' : ''}" data-key="${k}">${esc(w.title)}</button>`).join('');
  }

  /* ---------- 좌우 붙이기 ---------- */
  function zoneAt(x) {
    if (x <= 6) return 'left';
    if (x >= window.innerWidth - 6) return 'right';
    return null;
  }

  function snapRect(zone) {
    if (zone === 'max') return { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight - TASK_H };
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
    setMaxBtn(w);
  }

  // 최대화 버튼 모양: 최대화 상태에서는 '복원(❐)' 으로 바뀐다
  function setMaxBtn(w) {
    const b = w.el.querySelector('[data-act="max"]');
    if (!b) return;
    const on = w.snap === 'max';
    b.textContent = on ? '❐' : '□';
    b.setAttribute('aria-label', on ? '이전 크기로' : '최대화');
    b.title = on ? '이전 크기로 (제목줄 더블클릭)' : '최대화 (제목줄 더블클릭)';
  }

  function toggleMax(key) {
    const w = wins.get(key);
    if (!w || w.min) return;
    if (w.snap === 'max') applyRect(w, w.rect); else snapTo(w, 'max');
    focus(key);
  }

  function snapTo(w, zone) {
    if (!w.snap) w.rect = { left: w.el.offsetLeft, top: w.el.offsetTop, width: w.el.offsetWidth, height: w.el.offsetHeight };
    applyRect(w, snapRect(zone));
    w.snap = zone;
    setMaxBtn(w);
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
      w.snap = null; setMaxBtn(w); // 직접 크기를 바꾸면 붙이기·최대화 상태를 푼다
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
  // 아이패드 사파리: 스크롤할 것이 없는 곳을 끌면 화면이 당겨져 새로고침되므로 기본 동작을 막는다
  document.addEventListener('touchmove', (e) => {
    const root = document.documentElement;
    if (!root.classList.contains('mode-desktop') || isPhone() || e.touches.length > 1 || !e.cancelable) return;
    for (let n = e.target; n instanceof Element && n !== document.body; n = n.parentElement) {
      if (n.matches('input, textarea, select')) return;
      const c = getComputedStyle(n);
      if ((/auto|scroll/.test(c.overflowY) && n.scrollHeight > n.clientHeight) || (/auto|scroll/.test(c.overflowX) && n.scrollWidth > n.clientWidth)) return;
    }
    e.preventDefault();
  }, { passive: false });
  desk.addEventListener('dragstart', (e) => e.preventDefault()); // 브라우저 기본 이미지 드래그가 포인터 드래그를 취소하지 않게
  desk.addEventListener('pointerdown', (e) => {
    justDragged = false;
    if (e.button !== 0) return;
    const fitem = e.target.closest('.dm-fitem');
    if (fitem) {
      const wk = keyOf(fitem.closest('.dm-win'));
      if (wk !== null) focus(wk);
      startFolderItemDrag(fitem, e);
      return;
    }
    const icon = e.target.closest('.dm-icon');
    if (isPhone() && !e.target.closest('.dm-win')) {
      phPeekAbort = true;
      if (icon) phoneIconDown(icon, e);
      else if (e.pointerType === 'mouse' && e.target.closest('.dm-icons')) phMouseSwipe(e);
      return;
    }
    if (icon) {
      const key = icon.dataset.key;
      if (e.ctrlKey || e.metaKey || e.shiftKey) {
        if (selected.has(key)) selected.delete(key); else selected.add(key);
        setSelected([...selected]);
        if (!selected.has(key)) return;
      } else if (!selected.has(key)) {
        setSelected([key]);
      }
      startIconDrag(key, e);
      return;
    }
    const winEl = e.target.closest('.dm-win');
    if (winEl) {
      const key = keyOf(winEl);
      const w = wins.get(key);
      if (!w) return;
      focus(key);
      const grip = e.target.closest('.dm-grip');
      if (grip) { startResize(w, grip, e); return; }
      const bar = e.target.closest('.dm-win-bar');
      if (!bar || e.target.closest('.dm-win-btn')) return;
      startMove(w, bar, e);
      return;
    }
    startMarquee(e, e.ctrlKey || e.metaKey || e.shiftKey);
  });

  // 제목줄 더블클릭: 최대화 ↔ 이전 크기
  desk.addEventListener('dblclick', (e) => {
    const bar = e.target.closest('.dm-win-bar');
    if (!bar || e.target.closest('.dm-win-btn')) return;
    const key = keyOf(bar.closest('.dm-win'));
    if (key !== null) toggleMax(key);
  });

  desk.addEventListener('click', (e) => {
    const btn = e.target.closest('.dm-win-btn');
    if (btn) {
      if (btn.dataset.act === 'back') { navigate(-1); return; }
      if (btn.dataset.act === 'forward') { navigate(1); return; }
      const key = keyOf(btn.closest('.dm-win'));
      if (key === null) return;
      if (btn.dataset.act === 'close') close(key);
      else if (btn.dataset.act === 'max') toggleMax(key);
      else minimize(key);
      return;
    }
    const icon = e.target.closest('.dm-icon');
    if (!icon) return;
    if (justDragged) { justDragged = false; return; }
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    const it = itemByKey(icon.dataset.key);
    if (it) open(it);
  });

  desk.addEventListener('contextmenu', (e) => {
    const fitem = e.target.closest('.dm-fitem');
    if (fitem) {
      e.preventDefault();
      const it = itemByKey(fitem.dataset.key);
      if (!it) return;
      showCtx(e.clientX, e.clientY, [
        { label: '열기', run: () => open(it) },
        { label: '바탕화면으로 꺼내기', run: () => takeOut(it.key, e.clientX + 140, e.clientY) },
      ].concat(it.kind === 'memo' ? [{ label: '이름 바꾸기', run: () => renameItem(it.key) }, { label: '삭제', run: () => deleteMemo(it.id) }] : []));
      return;
    }
    if (e.target.closest('.dm-win')) return;
    e.preventDefault();
    const icon = e.target.closest('.dm-icon');
    if (isPhone() && !phCtxAllow) return;   // 폰: 길게 누름은 집기. 메뉴는 집었다가 그대로 놓을 때만
    if (icon) {
      const key = icon.dataset.key;
      if (!selected.has(key)) setSelected([key]);
      const it = itemByKey(key);
      if (it && it.kind === 'folder') {
        showCtx(e.clientX, e.clientY, [
          { label: '열기', run: () => open(it) },
          { label: '이름 바꾸기', run: () => renameFolder(it.id) },
          { label: '삭제', run: () => deleteFolder(it.id) },
        ]);
      } else if (it) {
        const keys = [...selected].filter((k) => !k.startsWith('folder:'));
        const menu = [{ label: '열기', run: () => open(it) }];
        if (it.kind === 'memo') menu.push({ label: '이름 바꾸기', run: () => renameItem(it.key) }, { label: '삭제', run: () => deleteMemo(it.id) });
        const extra = menu.length;
        folders().forEach((f) => menu.push({ label: `'${f.name}'에 넣기` + (keys.length > 1 ? ` (${keys.length}개)` : ''), run: () => moveIntoFolder(f.id, keys) }));
        if (menu.length === extra) menu.push({ label: '새 폴더에 넣기', run: () => { newFolder(e.clientX + ICON_W, e.clientY); const f = folders().pop(); moveIntoFolder(f.id, keys); } });
        showCtx(e.clientX, e.clientY, menu);
      } else {
        hideCtx();
      }
      return;
    }
    setSelected([]);
    const wpList = [{ label: '배경 사진 넣기…', run: pickWallpaper }];
    if (wallpapers()[curTheme()]) wpList.push({ label: '배경 사진 빼기', run: () => setWallpaper(null) });
    showCtx(e.clientX, e.clientY, [
      { label: '새 폴더', run: () => newFolder(e.clientX, e.clientY) },
      { label: '새 메모장', run: () => newMemo(e.clientX, e.clientY) },
      { label: '정리하기 (격자 칸에 맞춤)', run: cleanUp },
      { label: '이름순으로 정렬', run: () => sortIcons('name') },
      { label: '종류순으로 정렬', run: () => sortIcons('kind') },
      { label: (gridOn() ? '✓ ' : '　') + '격자에 맞추기', run: toggleGrid },
      { label: (window.DESK_WIDGETS && window.DESK_WIDGETS.isOn() ? '✓ ' : '　') + '위젯 보이기', run: () => window.DESK_WIDGETS && window.DESK_WIDGETS.toggle() },
      { label: '위젯 사이드바 열기', run: () => window.DESK_WIDGETS && window.DESK_WIDGETS.side && window.DESK_WIDGETS.side(true) },
      { label: '위젯 자리 처음대로', run: () => window.DESK_WIDGETS && window.DESK_WIDGETS.reset() },
    ].concat(window.DESK_WIDGETS && window.DESK_WIDGETS.list ? window.DESK_WIDGETS.list().map((w) => ({ label: (w.on ? '✓ ' : '　') + '위젯: ' + w.title, run: () => window.DESK_WIDGETS.setOne(w.id, !w.on) })) : []).concat(wpList));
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
    open(ITEMS[Number(btn.dataset.i)]);
  });

  function openMenu() { menu.hidden = false; startBtn.setAttribute('aria-expanded', 'true'); }
  function closeMenu() { menu.hidden = true; startBtn.setAttribute('aria-expanded', 'false'); }
  startBtn.addEventListener('click', () => (menu.hidden ? openMenu() : closeMenu()));
  document.addEventListener('click', (e) => {
    if (!menu.hidden && !taskbar.contains(e.target)) closeMenu();
  });
  document.addEventListener('pointerdown', (e) => {
    if (!ctx.contains(e.target)) hideCtx();
  });
  document.addEventListener('keydown', (e) => {
    // F2: 선택한 폴더 하나의 이름 바꾸기
    if (e.key === 'F2' && selected.size === 1) {
      const k = [...selected][0];
      if (/^(folder|memo):/.test(k)) { e.preventDefault(); renameItem(k); }
      return;
    }
    if (e.key !== 'Escape') return;
    closeMenu();
    hideCtx();
    setSelected([]);
  });

  function tick() {
    clockEl.textContent = new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    iosChrome();
  }
  /* iOS 6 상태 막대(통신사·시각·배터리)와 빨간 알림 배지(단원·오답 = 남은 오답 수). 보이는 건 styles-desktop.css 가 아이폰 테마일 때만 */
  let iosBar = null, iosBatt = null, iosN = 0;
  if (navigator.getBattery) navigator.getBattery().then((b) => { iosBatt = b; }).catch(() => {});
  function iosStatusHTML(now) {
    const t = (now.getHours() < 12 ? '오전 ' : '오후 ') + (now.getHours() % 12 || 12) + ':' + String(now.getMinutes()).padStart(2, '0');
    const pct = iosBatt ? Math.round(iosBatt.level * 100) : 100;
    return '<span class="is-l"><i class="is-sig"><b></b><b></b><b></b><b></b><b></b></i>CBT 3G</span><span class="is-t">' + t + '</span>'
      + '<span class="is-r">' + pct + '%<i class="is-bat"><b style="width:' + pct + '%"></b></i></span>';
  }
  function iosChrome() {
    const now = new Date();
    if (!iosBar) { iosBar = document.createElement('div'); iosBar.className = 'dm-ios-status'; iosBar.setAttribute('aria-hidden', 'true'); document.body.appendChild(iosBar); }
    iosBar.innerHTML = iosStatusHTML(now);
    if (iosN++ % 5) return;
    let n = 0;
    try { n = Object.keys(window.STUDY.load().cbt.wrongIds || {}).length; } catch (e) { /* 기록 없음 */ }
    document.querySelectorAll('.dm-icon[data-key="practice"] .dm-ico-img').forEach((img) => {
      let b = img.querySelector('.dm-badge');
      if (!n) { if (b) b.remove(); return; }
      if (!b) { b = document.createElement('i'); b.className = 'dm-badge'; img.appendChild(b); }
      b.textContent = n > 99 ? '99+' : String(n);
    });
  }

  /* ---------- 초기화 ---------- */
  renderIcons();
  window.addEventListener('resize', () => { hideCtx(); arrangeIcons(); });

  menu.innerHTML = ITEMS.map((it, i) =>
    `<button type="button" class="dm-menu-item" data-i="${i}">${it.label}${it.kind === 'ext' ? ' ↗' : ''}</button>`).join('');
  renderRunning();
  tick();
  // 초까지 보이므로 매초, 초가 바뀌는 순간에 맞춰 갱신한다
  setTimeout(() => { tick(); setInterval(tick, 1000); }, 1000 - (Date.now() % 1000));

  // 모드가 꺼지면 창을 모두 닫고, 설정 창 값은 설정이 바뀔 때마다 맞춘다
  let deskOn = root.classList.contains('mode-desktop');
  document.addEventListener('themechange', (e) => {
    const on = root.classList.contains('mode-desktop');
    if (on !== deskOn) { deskOn = on; if (!on) closeAll(); }
    closeMenu();
    hideCtx();
    syncPanels(e.detail || {});
  });
})();

/* 바탕화면 아이콘: 평소엔 바닥에 붙어 있어 그림자가 없다. 마우스가 가까이 오면 떠오르며 마우스 쪽으로 기울고,
   마우스를 빛으로 삼아 그림자가 반대쪽 바닥에 생긴다. 움직임·그림자는 테마마다 다르다(THEME_FX).
   윈95는 픽셀 그림자 이미지(win-sh-NN.png), 나머지는 CSS drop-shadow를 바닥 자리에 남도록 오프셋을 되돌려 준다. */
(function () {
  const R = 170;                                   // 반응 거리(px)
  // lift: 뜨는 높이, pull: 마우스 쪽 끌림, tilt: 기울기(도), sc: 커짐, snap: 픽셀 단위(0=부드럽게), far: 그림자 거리 배수,
  // blur: 그림자 번짐(높이에 비례), col: 그림자 색(r,g,b), a: 최대 진하기, sway: 흔들림(자연), bob: 둥실(해안가)
  const FX = {
    win:    { pixel: true },
    mac:    { lift: 6, pull: 4, tilt: 0, sc: 0, snap: 2, far: 1.0, blur: 0, col: '0,0,0', a: 1 },
    matrix: { lift: 6, pull: 5, tilt: 0, sc: .04, snap: 1, far: .9, blur: .9, col: '0,255,65', a: .85, glitch: true },
    dear:   { lift: 11, pull: 6, tilt: 0, sc: .08, snap: 0, far: .7, blur: 0, col: '38,48,92', a: .35 },
    coast:  { lift: 9, pull: 4, tilt: 0, sc: .04, snap: 0, far: .8, blur: .9, col: '18,52,84', a: .38, bob: true },
    ios:    { lift: 5, pull: 0, tilt: 0, sc: 0, snap: 0, far: 0, blur: 0, col: '0,0,0', a: 0 },   // 아이폰: 마우스가 가면 살며시 뜨기만 한다(기울기·그림자·움직임 없음)
    nature: { lift: 7, pull: 4, tilt: 0, sc: .03, snap: 0, far: .9, blur: .6, col: '22,40,12', a: .42 },
    reel:   { lift: 8, pull: 7, tilt: 0, sc: .1, snap: 0, far: 1.1, blur: 0, col: '200,16,46', a: .9 },
    noir:   { lift: 9, pull: 3, tilt: 0, sc: .05, snap: 0, far: 1.2, blur: 1.4, col: '0,0,0', a: .8 },
    veil:   { lift: 7, pull: 3, tilt: 0, sc: .04, snap: 0, far: 1.0, blur: 1.2, col: '29,78,216', a: .26 },
    _:      { lift: 8, pull: 4, tilt: 0, sc: .05, snap: 0, far: .9, blur: .8, col: '0,0,0', a: .3 }
  };
  const cfg = () => {
    const d = document.documentElement.dataset, set = d.icons && d.icons !== 'auto' ? d.icons : d.theme;
    if (set === 'win') return FX.win;
    const vs = (d.variant || '').split(' '), v = ['veil', 'noir'].find((x) => vs.includes(x));   // 신부 누아르·화이트 베일은 reel 변형
    return FX[v] || FX[d.theme] || FX._;
  };
  let mx = -9999, my = -9999, raf = 0, last = new Set(), t0 = performance.now();
  const clear = (el) => { if (el.style.cssText) el.removeAttribute('style'); };
  // Car Wiki 책: 마우스가 가까워질수록 닫힌 책(f0)→펼친 책(최종) 프레임을 이어 재생. 진행도는 부드럽게 따라가 알아서 펼쳐지고 접힌다
  const BK = ['23f0', '23f1', '23f2', '23f3', '23f4', '23'], bkPre = new Set();
  // 아이콘별 고유 동작: 마우스가 다가오면(p 0→1) 아이콘 안 그림이 제 기능답게 움직인다. 시험지 펄럭·돋보기 훑기·톱니 회전 등
  const MOT = {
    '01': (p) => `translateY(${(-2 * p).toFixed(1)}px)`,                      // 시험지 펄럭
    '07': (p) => `translate(${(-2 * p).toFixed(1)}px,${(-1 * p).toFixed(1)}px)`,                                                  // 연필로 쓰듯
    '18': (p, t) => `translate(${(Math.cos(t * 5) * 5 * p).toFixed(1)}px,${(Math.sin(t * 5) * 5 * p).toFixed(1)}px)`,                // 돋보기가 훑는다
    '20': (p, t) => `scale(${(1 + .06 * p).toFixed(3)},${(1 - Math.abs(Math.sin(t * 8)) * .09 * p).toFixed(3)})`,                    // 계산기 키 누르듯 눌림
    '19': (p) => `perspective(260px) rotateY(${(-32 * p).toFixed(1)}deg)`,                                                          // 노트 쪽 넘김
    '21': (p) => `perspective(260px) rotateY(${(-32 * p).toFixed(1)}deg)`,
    '11': (p) => `perspective(260px) rotateY(${(-32 * p).toFixed(1)}deg)`,
    '10': (p) => `perspective(260px) rotateY(${(-32 * p).toFixed(1)}deg)`,
    '12': (p, t) => `translateX(${(Math.sin(t * 22) * 2 * p).toFixed(1)}px)`,                                                       // 회로 떨림
    '17': (p, t) => `translateX(${(Math.sin(t * 22) * 2 * p).toFixed(1)}px)`,
    '09': (p) => `scale(${(1 + .05 * p).toFixed(3)})`,                                                               // 설정 톱니 회전
    '13': (p) => `scale(${(1 + .05 * p).toFixed(3)})`,                                                                              // 테마 전환 한 바퀴
    '14': (p, t) => `scale(${(1 + .2 * p + Math.sin(t * 6) * .03 * p).toFixed(3)})`,                                                 // 글자 크기 커짐
    '24': (p, t) => `rotate(${(Math.sin(t * 9) * 6 * p).toFixed(1)}deg) scale(${(1 + .06 * p).toFixed(3)})`,                // 터보 흔들
    '22': (p, t) => `translate(${(Math.sin(t * 61) * 1.6 * p).toFixed(1)}px,${(Math.cos(t * 53) * 1.6 * p).toFixed(1)}px)`,        // 엔진 시동 진동
    '15': (p) => `perspective(240px) rotateX(${(-26 * p).toFixed(1)}deg)`,                                                          // 폴더 열림
    '16': (p) => `translateY(${(-2 * p).toFixed(1)}px)`,                                                           // 메모 흔들
  };
  const FR = new Map([['09', [6, 8]], ['13', [6, 8]], ['14', [6, 8]], ['17', [6, 8]], ['18', [6, 8]], ['22', [6, 8]], ['01', [8, 6]], ['07', [8, 5]], ['10', [8, 6]], ['11', [8, 5]], ['15', [8, 5]], ['16', [8, 7]], ['21', [8, 8]]]), FRS = ['dear', 'coast', 'nature', 'reel', 'win', 'new', 'matrix'], FRP = new Set();
  const motStep = (el, k) => {
    if (document.documentElement.dataset.theme === 'ios' && !(document.documentElement.dataset.icons || 'auto').match(/^(?!auto)/)) {   // 아이폰 테마: 아이콘 움직임(회전·진동 등) 없이 살며시 뜨기만
      el.querySelectorAll('img.dm-px').forEach((im) => { if (im.style.transform) im.style.transform = ''; });
      el._mo = undefined; return false;
    }
    let o = el._mo;
    if (o === undefined) {
      const im = el.querySelector('img.dm-px'); const m = im && /-(\d\d)(?:f\d)?\.(?:png|svg)/.exec(im.getAttribute('src'));
      o = el._mo = m && MOT[m[1]] ? { f: MOT[m[1]], p: 0, n: m[1], fi: -1 } : null;
    }
    if (!o) return false;
    const tgt = Math.min(1, Math.max(0, (k - 0.15) / 0.55));
    o.p += (tgt - o.p) * 0.2;
    if (Math.abs(tgt - o.p) < 0.01) o.p = tgt;
    const now = performance.now() / 1000, css = o.p > 0 ? o.f(o.p, now) : '';
    if (FR.has(o.n)) {
      const [NF, FPS] = FR.get(o.n);   // 프레임 애니메이션 세트: 가까이 있는 동안 6장을 돌려 재생(붓 두드림·돋보기 훑기·피스톤·바늘·줄칸·글자 커짐)
      const fi = k > 0.3 ? Math.floor(now * FPS) % NF : -1;
      if (!FRP.has(o.n)) { FRP.add(o.n); for (let i = 0; i < NF; i++) FRS.forEach((t) => { const im = new Image(); im.src = `assets/desk-icons/${t}-${o.n}f${i}.png`; }); }
      let moving = false;
      el.querySelectorAll('img.dm-px').forEach((im) => {
        const set = (/dm-px-(\w+)/.exec(im.className) || [])[1];
        if (FRS.includes(set)) {
          if (fi !== o.fi) im.src = im.src.replace(/-\d\d(?:f\d)?\.png/, fi < 0 ? `-${o.n}.png` : `-${o.n}f${fi}.png`);
        } else { im.style.transform = css; moving = o.p > 0; }
      });
      o.fi = fi;
      return fi >= 0 || moving;
    }

    el.style.setProperty('--m', css || 'none');
    el.querySelectorAll('img.dm-px').forEach((im) => { im.style.transform = css; im.style.transformOrigin = o.f === MOT['15'] ? '50% 100%' : o.f === MOT['19'] || o.f === MOT['11'] || o.f === MOT['10'] || o.f === MOT['21'] ? '0 50%' : ''; });
    return o.p > 0;
  };
  const bookStep = (el, k) => {
    let o = el._bk;
    if (o === undefined) { const im = el.querySelector('img[src*="-23"]'); o = el._bk = im ? { p: 0, fi: 0 } : null; }
    if (!o) return false;
    if (!bkPre.size) BK.forEach((f) => { bkPre.add(f); ['dear', 'coast', 'nature', 'reel', 'win', 'new', 'matrix', 'ios'].forEach((t) => { const im = new Image(); im.src = `assets/desk-icons/${t}-${f}.png`; }); });
    const tgt = Math.min(1, Math.max(0, (k - 0.2) / 0.5));
    o.p += (tgt - o.p) * 0.22;
    if (Math.abs(tgt - o.p) < 0.012) o.p = tgt;
    const fi = Math.round(o.p * (BK.length - 1));
    if (fi !== o.fi) {
      el.querySelectorAll('img.dm-px').forEach((im) => { im.src = im.src.replace(/-23(?:f\d)?\.png/, `-${BK[fi]}.png`); });
      o.fi = fi;
    }
    return o.p !== tgt;
  };
  function frame() {
    raf = 0;
    const c = cfg(), now = (performance.now() - t0) / 1000;
    const sn = (v) => (c.snap ? Math.round(v / c.snap) * c.snap : Math.round(v * 10) / 10);
    const cur = new Set();
    let anim = false;
    document.querySelectorAll('.dm-icon .dm-ico-img').forEach((el, idx) => {
      const r = el.getBoundingClientRect();
      if (!r.width) return;
      const dx = mx - (r.left + r.width / 2), dy = my - (r.top + r.height / 2), d = Math.hypot(dx, dy);
      const k = Math.max(0, 1 - d / R);
      if (bookStep(el, k)) anim = true;
      if (motStep(el, k)) anim = true;
      const sh = el.parentElement && el.parentElement.querySelector('.dm-sh-win');
      if (k <= 0) { clear(el); if (sh) clear(sh); return; }
      const ux = d ? dx / d : 0, uy = d ? dy / d : 0;
      if (c.pixel) {                                 // 윈95: 2px 끊김 + 픽셀 그림자 이미지
        const s2 = (v) => Math.round(v / 2) * 2, lift = s2(k * 8);
        el.style.setProperty('--wx', s2(ux * k * 6) + 'px');
        el.style.setProperty('--wy', (s2(uy * k * 6) - lift) + 'px');
        el.style.setProperty('--tilt', (ux * k * 6).toFixed(1) + 'deg');
        if (sh) {
          const far = 2 + lift * 1.1;
          sh.style.setProperty('--shx', Math.round(-ux * far + s2(ux * k * 6)) + 'px');
          sh.style.setProperty('--shy', Math.round(-uy * far + s2(uy * k * 6)) + 'px');
          sh.style.setProperty('--ss', (1 + lift * .02).toFixed(3));
          sh.style.setProperty('--so', Math.min(1, k * 1.6).toFixed(2));
          cur.add(sh);
        }
        cur.add(el); return;
      }
      let lift = k * c.lift, tilt = ux * k * c.tilt;
      if (c.bob) { lift += Math.sin(now * 3 + idx) * 2 * k; anim = true; }          // 물 위에 뜬 듯 둥실
      if (c.sway) { tilt += Math.sin(now * 4 + idx * 1.7) * 3 * k; anim = true; }   // 바람에 흔들리듯
      let tx = sn(ux * k * c.pull), ty = sn(uy * k * c.pull - lift);
      if (c.glitch && Math.random() < .12 * k) { tx += (Math.random() < .5 ? -2 : 2); anim = true; }
      el.style.setProperty('--wx', tx + 'px');
      el.style.setProperty('--wy', ty + 'px');
      el.style.setProperty('--tilt', tilt.toFixed(1) + 'deg');
      el.style.setProperty('--sc', (1 + k * c.sc).toFixed(3));
      // 그림자: 아이콘이 움직인 만큼 되돌려 바닥에 두고, 마우스 반대쪽으로 높이만큼 민다
      const far = (2 + lift) * c.far;
      el.style.setProperty('--dsx', sn(-tx - ux * far) + 'px');
      el.style.setProperty('--dsy', sn(-ty - uy * far) + 'px');
      el.style.setProperty('--dsb', (c.blur * (1 + lift)).toFixed(1) + 'px');
      el.style.setProperty('--dsc', `rgba(${c.col},${Math.min(c.a, k * 1.6 * c.a).toFixed(2)})`);
      cur.add(el);
    });
    last.forEach((el) => { if (!cur.has(el)) clear(el); });
    last = cur;
    if (anim) raf = requestAnimationFrame(frame);
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
  document.addEventListener('pointermove', (e) => { mx = e.clientX; my = e.clientY; kick(); }, { passive: true });
  document.addEventListener('pointerleave', () => { mx = my = -9999; kick(); });
  new MutationObserver(kick).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-icons', 'data-variant'] });
})();
