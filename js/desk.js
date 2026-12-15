/* 가상 PC 데스크톱: 배경화면 + 아이콘 + 작업표시줄
 * 아이콘 클릭: 앱 내부 문제 화면은 같은 탭에서 열고, 외부 문제 사이트는 새 탭으로 연다.
 */
(function () {
  const APPS = [
    { label: '모의고사', sub: '회차별 시험 풀기', href: '#/exam', img: 'assets/desk/exam.jpg' },
    { label: '단원·오답', sub: '단원별 문제와 틀린 문제 다시 풀기', href: '#/practice', img: 'assets/desk/practice.jpg' },
    { label: '문제 검색', sub: '키워드로 모든 문제·보기·해설 찾기', href: '#/search', img: 'assets/desk-icons/dear-18.png' },
    { label: 'Car Wiki', sub: '엔진으로 찾는 자동차 백과 · 엔진 3D 위젯과 연동', href: '#/carwiki', img: 'assets/desk-icons/dear-23.png?v=2' },
    { label: '계산기', sub: '공식 계산·단위 환산용 계산기', href: '#/calc', img: 'assets/desk-icons/dear-20.png' },
    { label: '정리노트', sub: '카드형 문제, 해설, 복습 간격', href: '#/notes', img: 'assets/desk/notes.jpg' },
    { label: '이론·PDF', sub: '단원 이론과 원본 교재 쪽', href: '#/theory', img: 'assets/desk/theory.jpg' },
    { label: 'another COM', sub: 'auto-network-electronics-notes (외부 사이트)', href: 'https://alexa97busan.github.io/auto-network-electronics-notes/', external: true, img: 'assets/desk/edu.jpg' },
    { label: '주관식 풀기', sub: '나눠준 주관식 문제들 풀기 (외부 사이트)', href: 'https://alexa97busan.github.io/dr_cockpit_web/web/hub.html', external: true, img: 'assets/desk-icons/dear-17.png' },
    { label: '정비 기출 노트', sub: 'GreenAicarmechanic1020 (외부 사이트)', href: 'https://alexa97busan.github.io/GreenAicarmechanic1020/', external: true, img: 'assets/desk-icons/dear-19.png' },
    { label: 'CarLab', sub: '자동차산업기사 · 자동차진단평가사 2급 (외부 사이트)', href: 'https://alexa97busan.github.io/2025caraptest0901/', external: true, img: 'assets/desk-icons/dear-21.png' },
    { label: '유튜브', sub: '정승원 유튜브 채널 @SNWN97 (외부 사이트)', href: 'https://www.youtube.com/@SNWN97', external: true, img: 'assets/desk-icons/dear-25.png' },
    { label: '블로그', sub: '네이버 블로그 cnd6305 (외부 사이트)', href: 'https://blog.naver.com/cnd6305', external: true, img: 'assets/desk-icons/dear-26.png?v=2' },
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
