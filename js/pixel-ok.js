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

  const PAL = { ok: ['#8be39f', '#1f8a3d', '#2fa84f'], no: ['#ff9a90', '#a8261d', '#d6453d'] };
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
    const S = 8;
    const cols = Math.ceil(r.width / S), rows = Math.ceil(r.height / S);
    const cells = [];
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const a = Math.random() * Math.PI * 2, d = 10 + Math.random() * 40;
      cells.push({ x: x * S, y: y * S, dx: Math.cos(a) * d, dy: Math.sin(a) * d, delay: Math.random() * 450 + (x / cols) * 250, shade: Math.random() });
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
        g.globalAlpha = t;
        const P = PAL[kind]; g.fillStyle = c.shade < 0.25 ? P[0] : c.shade < 0.5 ? P[1] : P[2];
        g.fillRect(c.x + c.dx * (1 - t), c.y + c.dy * (1 - t), S - 1 + t, S - 1 + t);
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
