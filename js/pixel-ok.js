/* 보기를 눌러 채점되면 정답 보기 위로 초록 픽셀이(틀리게 고른 칸에는 빨간 픽셀이) 흩어진 자리에서 서서히 모여들며 칸을 채운다.
   모의고사(바로 채점)·단원 풀이·12월 3일 시험 모두 화면을 다시 그리므로,
   보기를 누른 직후 다시 그려진 화면에서 같은 문항의 .choice.ok 를 찾아 효과를 건다. */
(function () {
  let armed = 0, armedQ = null;
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('button.choice');
    if (!b || b.disabled) return;
    armed = Date.now();
    armedQ = b.dataset.q || null;
  }, true);

  const PAL = { ok: ['#b6f2c3', '#8be39f', '#1f8a3d', '#2fa84f', '#46c46a'], no: ['#ffc2bb', '#ff9a90', '#a8261d', '#d6453d', '#ef5f55'] };
  function play(btn, kind) {
    if (btn.dataset.pix) return;
    btn.dataset.pix = '1';
    if (reduce) return;
    const r = btn.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const cv = document.createElement('canvas');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
    cv.className = 'pix-ok-cv';
    btn.classList.add('pix-run');
    btn.appendChild(cv);
    const g = cv.getContext('2d');
    g.scale(dpr, dpr);
    // 촘촘한 3px 격자 + 크기 1~5px 섞기 + 덩어리진 밀도(빽빽한 곳·성긴 곳) + 떠다니는 잔 픽셀
    const S = 3;
    const cols = Math.ceil(r.width / S), rows = Math.ceil(r.height / S);
    const p1 = Math.random() * 6, p2 = Math.random() * 6;
    const dens = (x, y) => 0.55 + 0.45 * Math.sin(x * 0.09 + p1) * Math.cos(y * 0.23 + p2) + 0.2 * Math.sin((x + y) * 0.05 + p2);
    const SIZES = [1, 2, 2, 3, 3, 3, 4, 5];
    const cells = [];
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      if (Math.random() > Math.min(1, Math.max(0.15, dens(x, y)))) continue;
      const a = Math.random() * Math.PI * 2, d = 6 + Math.random() * 46;
      const sz = SIZES[(Math.random() * SIZES.length) | 0];
      cells.push({ x: x * S, y: y * S, sz, dx: Math.cos(a) * d, dy: Math.sin(a) * d, delay: Math.random() * 520 + (x / cols) * 260, shade: Math.random(), al: 0.55 + Math.random() * 0.45 });
    }
    const extra = Math.round(cols * rows * 0.12);
    for (let i = 0; i < extra; i++) {
      const x = Math.random() * r.width, y = Math.random() * r.height, a = Math.random() * Math.PI * 2, d = 20 + Math.random() * 60;
      cells.push({ x, y, sz: 1 + (Math.random() * 2 | 0), dx: Math.cos(a) * d, dy: Math.sin(a) * d, delay: Math.random() * 700, shade: Math.random(), al: 0.4 + Math.random() * 0.6 });
    }
    const DUR = 520, t0 = performance.now();
    const ease = (t) => 1 - Math.pow(1 - t, 3);
    function frame(now) {
      const el = now - t0;
      g.clearRect(0, 0, r.width, r.height);
      let done = true;
      for (const c of cells) {
        let t = (el - c.delay) / DUR;
        if (t < 1) done = false;
        if (t <= 0) continue;
        t = ease(Math.min(1, t));
        g.globalAlpha = t * c.al;
        const P = PAL[kind]; g.fillStyle = P[(c.shade * P.length) | 0];
        g.fillRect(Math.round(c.x + c.dx * (1 - t)), Math.round(c.y + c.dy * (1 - t)), c.sz, c.sz);
      }
      if (!done) return requestAnimationFrame(frame);
      btn.classList.remove('pix-run');
      cv.style.transition = 'opacity .35s';
      cv.style.opacity = '0';
      setTimeout(() => cv.remove(), 380);
    }
    requestAnimationFrame(frame);
  }

  const view = () => document.getElementById('view');
  const mo = new MutationObserver(() => {
    if (!armed || Date.now() - armed > 1500) return;
    const v = view(); if (!v) return;
    const q = armedQ ? `[data-q="${armedQ}"]` : '';
    const ok = v.querySelector('.choice.ok' + q);
    if (!ok) return;
    const no = v.querySelector('.choice.no-ok' + q);
    armed = 0;
    requestAnimationFrame(() => { play(ok, 'ok'); if (no) play(no, 'no'); });
  });
  function start() { const v = view(); if (v) mo.observe(v, { childList: true, subtree: true }); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
