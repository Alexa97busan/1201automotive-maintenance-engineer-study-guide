/* 신부 누아르·화이트 베일: 칼날 조준 커서 (마우스 기기에서만). 따라오기 보간 0.22, 누를 수 있는 것 위에서는 45° 마름모.
 * 커서는 바탕화면(부모 창)에 하나만 그린다. 문제 창(같은 사이트 iframe) 안에서는 자기 커서를 숨기고
 * 마우스 위치를 부모로 넘겨, 창을 드나들어도 커서가 둘로 보이거나 창 가장자리에 멈춰 있지 않게 한다.
 * 다른 사이트 iframe(외부 링크 창) 위에서는 위치를 받을 수 없으므로 조준 커서를 감추고 기본 커서를 쓴다. */
(function () {
  const root = document.documentElement;
  if (!window.matchMedia('(pointer: fine)').matches) return;
  const isNoir = () => /\bnoir\b/.test(root.getAttribute('data-variant') || '') && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const HOV = 'a, button, select, label, summary, [role="button"], .dm-icon, .choice, .count-opt, .chip[data-k]';

  /* ---- 문제 창 안(iframe): 부모 커서로 위치만 넘긴다 ---- */
  if (root.classList.contains('embed')) {
    let host = null;
    try { host = window.frameElement && window.parent.NOIR_CURSOR; } catch (e) { host = null; }
    if (!host) return;
    const sync = () => root.classList.toggle('n-reticle', isNoir() && host.active());
    const send = (e, kind) => {
      sync();
      if (!root.classList.contains('n-reticle')) return;
      const r = window.frameElement.getBoundingClientRect();
      const sx = r.width / (root.clientWidth || r.width) || 1; // 창 확대·축소 대비
      host[kind](r.left + e.clientX * sx, r.top + e.clientY * sx, !!(e.target.closest && e.target.closest(HOV)));
    };
    addEventListener('pointermove', (e) => send(e, 'move'), { passive: true });
    addEventListener('pointerdown', (e) => send(e, 'down'));
    addEventListener('pointerup', (e) => send(e, 'up'));
    new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ['data-variant'] });
    sync();
    return;
  }

  /* ---- 바탕화면(부모): 커서를 그린다 ---- */
  let el = null, x = -100, y = -100, cx = -100, cy = -100, raf = 0, snap = true;
  function tick() {
    if (snap) { cx = x; cy = y; snap = false; } else { cx += (x - cx) * 0.22; cy += (y - cy) * 0.22; }
    el.style.transform = 'translate(' + cx.toFixed(1) + 'px,' + cy.toFixed(1) + 'px)';
    raf = requestAnimationFrame(tick);
  }
  function sync() {
    const want = isNoir();
    root.classList.toggle('n-reticle', want);
    if (want && !el) { el = document.createElement('div'); el.className = 'n-cursor'; el.setAttribute('aria-hidden', 'true'); el.innerHTML = '<i></i><b></b>'; document.body.appendChild(el); snap = true; raf = requestAnimationFrame(tick); }
    if (!want && el) { cancelAnimationFrame(raf); el.remove(); el = null; }
  }
  const show = (v) => { if (el) { if (v && el.classList.contains('off')) snap = true; el.classList.toggle('off', !v); } };
  function move(px, py, hov) { x = px; y = py; show(true); if (el) el.classList.toggle('hov', hov); }
  window.NOIR_CURSOR = {
    active: () => !!el,
    move,
    down: (px, py, hov) => { move(px, py, hov); if (el) el.classList.add('down'); },
    up: (px, py, hov) => { move(px, py, hov); if (el) el.classList.remove('down'); }
  };
  addEventListener('pointermove', (e) => {
    if (e.target.tagName === 'IFRAME') { show(false); return; } // 창 안으로 들어가는 순간: 안쪽이 이어받는다(외부 사이트면 숨김 유지)
    move(e.clientX, e.clientY, !!(e.target.closest && e.target.closest(HOV)));
  }, { passive: true });
  addEventListener('pointerdown', () => el && el.classList.add('down'));
  addEventListener('pointerup', () => el && el.classList.remove('down'));
  document.addEventListener('pointerleave', () => show(false));
  addEventListener('blur', () => { if (!document.activeElement || document.activeElement.tagName !== 'IFRAME') show(false); });
  new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ['data-variant'] });
  sync();
})();
