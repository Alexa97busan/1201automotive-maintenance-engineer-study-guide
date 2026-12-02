/* 자연 테마 라이브 배경(바람에 흔들리는 숲) 재생/멈춤.
 * 움직임은 CSS 애니메이션(styles-nature.css)이 맡고, 여기서는 html.live-paused 만 켜고 끈다. 상태는 저장된다. */
(function () {
  const root = document.documentElement;
  const KEY = 'study-live-paused';
  const btn = document.getElementById('dmLive');
  let paused = false;
  try { paused = localStorage.getItem(KEY) === '1'; } catch (e) { /* 저장 불가 */ }
  function apply() {
    root.classList.toggle('live-paused', paused || document.hidden);
    if (!btn) return;
    btn.textContent = paused ? '▶ 배경' : '❚❚ 배경';
    btn.title = paused ? '라이브 배경 다시 재생' : '라이브 배경 멈추기';
    btn.setAttribute('aria-pressed', String(paused));
  }
  if (btn) btn.addEventListener('click', () => {
    paused = !paused;
    try { localStorage.setItem(KEY, paused ? '1' : '0'); } catch (e) { /* 저장 불가 */ }
    apply();
  });
  document.addEventListener('visibilitychange', apply);  // 탭이 안 보이면 멈춤
  apply();
})();
