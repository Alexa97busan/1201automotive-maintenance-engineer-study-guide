/* 데스크탑 모드: 배경화면 + 하단 작업표시줄(시작 메뉴·바로가기·시계) + 창 제목줄.
 * 켜고 끄기: 설정의 '화면 모드' (study-theme-v1 의 mode). 학습 기록(study-unified-v1)은 건드리지 않는다.
 * 데스크탑 모드에서 홈으로 들어오면 가상 PC 화면으로 보낸다.
 */
(function () {
  const root = document.documentElement;
  const TITLES = { home: '홈', notes: '정리노트', exam: '모의고사', practice: '단원·오답', theory: '이론', summary: '요약', pdf: 'PDF', desk: '가상 PC' };

  const view = document.getElementById('view');
  const taskbar = document.getElementById('dmTaskbar');
  const startBtn = document.getElementById('dmStart');
  const menu = document.getElementById('dmMenu');
  const quick = document.getElementById('dmQuick');
  const clockEl = document.getElementById('dmClock');

  const wall = document.createElement('div');
  wall.className = 'dm-wall';
  wall.setAttribute('aria-hidden', 'true');
  document.body.prepend(wall);

  const bar = document.createElement('div');
  bar.className = 'dm-bar';
  bar.innerHTML = '<span class="dm-title"></span><a class="dm-close" href="#/desk">바탕화면</a>';
  view.parentNode.insertBefore(bar, view);
  const titleEl = bar.querySelector('.dm-title');

  function apps() { return (window.DESK && window.DESK.apps) || []; }

  function go(a) {
    if (a.external) window.open(a.href, '_blank', 'noopener,noreferrer');
    else location.hash = a.href;
  }

  function buildMenu() {
    const list = apps().map((a, i) =>
      `<button type="button" class="dm-menu-item" data-i="${i}">${a.label}${a.external ? ' ↗' : ''}</button>`).join('');
    menu.innerHTML = list + '<button type="button" class="dm-menu-item dm-menu-site" data-site="1">일반 사이트로 보기</button>';
    menu.addEventListener('click', (e) => {
      const btn = e.target.closest('button');
      if (!btn) return;
      closeMenu();
      if (btn.dataset.site) { window.THEME && window.THEME.set({ mode: 'site' }); return; }
      go(apps()[Number(btn.dataset.i)]);
    });
    quick.innerHTML = apps().map((a, i) =>
      `<button type="button" class="dm-quick-btn" data-i="${i}" title="${a.sub}">${a.label}${a.external ? ' ↗' : ''}</button>`).join('');
    quick.addEventListener('click', (e) => {
      const btn = e.target.closest('button');
      if (btn) go(apps()[Number(btn.dataset.i)]);
    });
  }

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
  tick();
  setInterval(tick, 15000);

  function currentName() {
    return (location.hash || '#/home').replace(/^#\/?/, '').split('/')[0] || 'home';
  }

  function refresh() {
    const on = root.classList.contains('mode-desktop');
    if (!on) { closeMenu(); return; }
    const name = currentName();
    if (name === 'home' || !(name in TITLES)) {
      location.hash = '#/desk';
      return;
    }
    titleEl.textContent = TITLES[name];
    root.classList.toggle('dm-on-desk', name === 'desk');
    closeMenu();
  }

  buildMenu();
  window.addEventListener('hashchange', refresh);
  document.addEventListener('themechange', refresh);
  refresh();
})();
