/* 신부 누아르: 칼날 조준 커서 (마우스 기기에서만, 문제 창 iframe 제외). 따라오기 보간 0.22, 누를 수 있는 것 위에서는 45° 크림슨 마름모 */
(function () {
  const root = document.documentElement;
  if (root.classList.contains('embed') || !window.matchMedia('(pointer: fine)').matches) return;
  let el = null, x = -100, y = -100, cx = -100, cy = -100, raf = 0;
  const on = () => /\bnoir\b/.test(root.getAttribute('data-variant') || '') && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function tick() { cx += (x - cx) * 0.22; cy += (y - cy) * 0.22; el.style.transform = 'translate(' + cx.toFixed(1) + 'px,' + cy.toFixed(1) + 'px)'; raf = requestAnimationFrame(tick); }
  function sync() {
    const want = on();
    root.classList.toggle('n-reticle', want);
    if (want && !el) { el = document.createElement('div'); el.className = 'n-cursor'; el.setAttribute('aria-hidden', 'true'); el.innerHTML = '<i></i><b></b>'; document.body.appendChild(el); raf = requestAnimationFrame(tick); }
    if (!want && el) { cancelAnimationFrame(raf); el.remove(); el = null; }
  }
  addEventListener('pointermove', (e) => {
    x = e.clientX; y = e.clientY;
    if (el) el.classList.toggle('hov', !!(e.target.closest && e.target.closest('a, button, select, label, [role="button"], .dm-icon, .choice')));
  }, { passive: true });
  addEventListener('pointerdown', () => el && el.classList.add('down'));
  addEventListener('pointerup', () => el && el.classList.remove('down'));
  document.addEventListener('mouseleave', () => { x = y = -100; });
  new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ['data-variant'] });
  sync();
})();
