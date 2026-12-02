/* 디지털 레인 (DESIGN.md §5.2)
 * 매 프레임 캔버스에 그리지 않고, 미리 만든 24초 흑백 반복 영상(assets/rain/rain.mp4)을 재생한다.
 * 영상은 하드웨어로 풀리므로 GPU·CPU 부담이 작다. 색은 CSS(styles-matrix.css)에서 팔레트에 맞춰 입힌다.
 * - 영상 파일은 매트릭스 테마에서 레인이 켜졌을 때만 불러온다.
 * - 작업표시줄 버튼으로 멈춤/재생(저장됨), 화면 숨김 시 정지, reduced-motion 이면 멈춘 한 장면. */
(function () {
  const video = document.getElementById('rainVideo');
  if (!video) return;
  const SRC = 'assets/rain/rain.mp4';
  const root = document.documentElement;
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const PAUSE_KEY = 'study-rain-paused';
  let paused = false;
  try { paused = localStorage.getItem(PAUSE_KEY) === '1'; } catch (e) { /* 저장 불가 */ }
  const btn = document.getElementById('dmRain');

  function wanted() { return !root.classList.contains('no-rain'); }

  function sync() {
    if (!wanted()) { video.pause(); return; }
    if (!video.getAttribute('src')) { video.src = SRC; video.load(); }
    if (paused || reduce || document.hidden) { video.pause(); return; }
    const p = video.play();
    if (p && p.catch) p.catch(() => { /* 자동 재생이 막히면 멈춘 장면으로 둔다 */ });
  }

  function syncBtn() {
    if (!btn) return;
    btn.textContent = paused ? '▶ 레인' : '❚❚ 레인';
    btn.title = paused ? '디지털 레인 다시 내리기' : '디지털 레인 멈추기';
    btn.setAttribute('aria-pressed', String(paused));
  }
  if (btn) btn.addEventListener('click', () => {
    paused = !paused;
    try { localStorage.setItem(PAUSE_KEY, paused ? '1' : '0'); } catch (e) { /* 저장 불가 */ }
    syncBtn();
    sync();
  });

  syncBtn();
  sync();
  document.addEventListener('themechange', sync);
  document.addEventListener('visibilitychange', sync);
})();
