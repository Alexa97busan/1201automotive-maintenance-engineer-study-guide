/* 가상 PC 데스크톱: 배경화면 + 아이콘 + 작업표시줄
 * 아이콘 클릭: 앱 내부 문제 화면은 같은 탭에서 열고, 외부 문제 사이트는 새 탭으로 연다.
 */
(function () {
  const APPS = [
    { label: '모의고사', sub: '회차별 시험 풀기', href: '#/exam', img: 'assets/desk/exam.jpg' },
    { label: '단원·오답', sub: '단원별 문제와 틀린 문제 다시 풀기', href: '#/practice', img: 'assets/desk/practice.jpg' },
    { label: '정리노트', sub: '카드형 문제, 해설, 복습 간격', href: '#/notes', img: 'assets/desk/notes.jpg' },
    { label: '이론·PDF', sub: '단원 이론과 원본 교재 쪽', href: '#/theory', img: 'assets/desk/theory.jpg' },
    { label: '큐넷 CBT 체험', sub: '한국산업인력공단 큐넷, CBT 체험 메뉴 (외부 사이트)', href: 'https://www.q-net.or.kr', external: true, img: 'assets/desk/qnet.jpg' },
    { label: '에듀채널 CBT', sub: '무료 CBT (이 종목 지원 여부는 사이트에서 확인 필요, 외부 사이트)', href: 'https://educh.co.kr', external: true, img: 'assets/desk/edu.jpg' },
  ];

  function icon(a) {
    const ext = a.external ? ' target="_blank" rel="noopener noreferrer"' : '';
    return `<a class="desk-icon" href="${a.href}"${ext} title="${a.sub}">
      <span class="desk-ico-img"><img src="${a.img}" alt="" loading="lazy" /></span>
      <span class="desk-ico-label">${a.label}${a.external ? ' ↗' : ''}</span>
    </a>`;
  }

  let clockTimer = null;
  function tick() {
    const el = document.getElementById('desk-clock');
    if (!el) { clearInterval(clockTimer); clockTimer = null; return; }
    el.textContent = new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });
  }

  function render() {
    document.getElementById('view').innerHTML = `
      <div class="page-title"><span class="label">가상 PC · DESKTOP</span>가상 PC</div>
      <div class="desk">
        <div class="desk-wall" aria-hidden="true"></div>
        <div class="desk-grid">${APPS.map(icon).join('')}</div>
        <div class="desk-task">
          <span class="desk-start">시작</span>
          <span class="desk-sys">자동차정비산업기사</span>
          <span class="desk-clock" id="desk-clock"></span>
        </div>
      </div>
      <p class="muted" style="font-size:12px">아이콘을 누르면 열립니다. 외부 사이트는 새 탭으로 열리며, 이 사이트의 학습 기록은 그대로 유지됩니다.</p>`;
    tick();
    if (!clockTimer) clockTimer = setInterval(tick, 15000);
  }

  window.DESK = { render, apps: APPS };
})();
