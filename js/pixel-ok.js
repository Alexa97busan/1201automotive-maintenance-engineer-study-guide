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


  // 채우기 패턴 20가지. 각 칸 c(u,v = 0~1 위치)에 대해 d(시작 순서 0~1)와 날아오는 거리 ox, oy(px)를 돌려준다.
  const rnd = (a, b) => a + Math.random() * (b - a);
  const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
  let lastPattern = -1, forced = null;
  const PATTERNS = [
    function sweepRight(c) { return { d: c.u, ox: -rnd(4, 14) }; },
    function sweepLeft(c) { return { d: 1 - c.u, ox: rnd(4, 14) }; },
    function centerOut(c, e) { const dx = (c.u - 0.5) * e.W, dy = (c.v - 0.5) * e.H; return { d: Math.hypot(dx, dy) / Math.hypot(e.W / 2, e.H / 2), ox: -dx * 0.08, oy: -dy * 0.3 }; },
    function edgesIn(c) { const m = Math.min(c.u, 1 - c.u) * 2; return { d: m, ox: (c.u < 0.5 ? -1 : 1) * rnd(6, 18) }; },
    function dissolve() { return { d: Math.random() }; },
    function diagDown(c) { return { d: (c.u * 0.75 + c.v * 0.25), ox: -6, oy: -6 }; },
    function diagUp(c) { return { d: ((1 - c.u) * 0.75 + (1 - c.v) * 0.25), ox: 6, oy: 6 }; },
    function rain(c, e) { const k = hash(c.col, 1); return { d: k * 0.6 + c.v * 0.4, oy: -rnd(20, 50) }; },
    function rise(c, e) { const k = hash(c.col, 2); return { d: k * 0.6 + (1 - c.v) * 0.4, oy: rnd(20, 50) }; },
    function splitOut(c) { return { d: Math.abs(c.u - 0.5) * 2, ox: (c.u < 0.5 ? 1 : -1) * rnd(4, 12) }; },
    function scatter() { const a = Math.random() * 6.283, d = rnd(15, 60); return { d: Math.random(), ox: Math.cos(a) * d, oy: Math.sin(a) * d }; },
    function spiral(c, e) { const dx = (c.u - 0.5) * e.W, dy = (c.v - 0.5) * e.H * 3; const ang = (Math.atan2(dy, dx) + Math.PI) / 6.283; const rad = Math.hypot(dx, dy) / Math.hypot(e.W / 2, e.H * 1.5); return { d: (ang * 0.5 + rad * 0.5) % 1, ox: -dy * 0.05, oy: dx * 0.02 }; },
    function checker(c) { const blk = ((Math.floor(c.col / 4) + Math.floor(c.row / 4)) % 2); return { d: blk * 0.5 + c.u * 0.5 }; },
    function combStripes(c) { const odd = Math.floor(c.col / 3) % 2; return { d: odd ? c.v : 1 - c.v, oy: odd ? -rnd(10, 24) : rnd(10, 24) }; },
    function wave(c, e) { const f = c.u + 0.12 * Math.sin(c.v * 6.283 + e.seed); return { d: Math.max(0, Math.min(1, f)), ox: -8, oy: Math.sin(c.u * 20) * 6 }; },
    function blocks(c, e) { const k = Math.floor(c.col / 6) + ':' + Math.floor(c.row / 6); if (e.blk[k] == null) e.blk[k] = Math.random(); return { d: e.blk[k], oy: -rnd(4, 10) }; },
    function ripples(c, e) { const dx = (c.u - e.px) * e.W, dy = (c.v - e.py) * e.H; const dist = Math.hypot(dx, dy) / Math.hypot(e.W, e.H); return { d: (dist * 1.6 + 0.08 * Math.sin(dist * 40)) % 1.0001, ox: -dx * 0.05, oy: -dy * 0.2 }; },
    function snake(c, e) { const band = Math.floor(c.v * 3); const along = band % 2 ? 1 - c.u : c.u; return { d: (band + along) / 3, ox: (band % 2 ? 1 : -1) * 10 }; },
    function stack(c, e) { return { d: hash(c.col, 7) * 0.5 + (1 - c.v) * 0.5, oy: -rnd(25, 55) - (1 - c.v) * 10 }; },
    function sparkle(c, e) { const lucky = hash(c.col, c.row) < 0.15; return { d: lucky ? Math.random() * 0.3 : 0.3 + Math.random() * 0.7, ox: lucky ? rnd(-30, 30) : 0, oy: lucky ? rnd(-30, 30) : 0 }; },
  ];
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
    // 3px 격자 칸을 빠짐없이 채운다. 채우는 순서·날아오는 방향은 20가지 패턴 중 하나(직전과 겹치지 않게).
    const S = 3;
    const W = r.width, H = r.height;
    const cols = Math.ceil(W / S), rows = Math.ceil(H / S);
    let pi; if (forced != null) { pi = forced; forced = null; } else do { pi = (Math.random() * PATTERNS.length) | 0; } while (PATTERNS.length > 1 && pi === lastPattern);
    lastPattern = pi;
    const pat = PATTERNS[pi];
    const env = { W, H, cols, rows, px: Math.random(), py: Math.random(), seed: Math.random() * 6.28, blk: {} };
    const cells = [];
    for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
      const c = { x: col * S, y: row * S, col, row, u: (col + 0.5) / cols, v: (row + 0.5) / rows, shade: Math.random() };
      const m = pat(c, env);
      c.d = Math.max(0, Math.min(1, m.d + (Math.random() - 0.5) * 0.06));
      c.ox = m.ox || 0; c.oy = m.oy || 0;
      cells.push(c);
    }
    const SPREAD = 620, DUR = 300, t0 = performance.now();
    const ease = (t) => 1 - Math.pow(1 - t, 3);
    const cssPal = getComputedStyle(btn).getPropertyValue(kind === 'ok' ? '--ok-pix' : '--no-pix').split(',').map((x) => x.trim()).filter(Boolean);
    const P = cssPal.length ? cssPal : PAL[kind];
    btn.dataset.pixPattern = pat.name || String(pi);
    function frame(now) {
      const el = now - t0;
      g.clearRect(0, 0, W, H);
      let done = true;
      for (const c of cells) {
        let t = (el - c.d * SPREAD) / DUR;
        if (t < 1) done = false;
        if (t <= 0) continue;
        t = ease(Math.min(1, t));
        g.globalAlpha = 0.35 + 0.65 * t;
        g.fillStyle = P[(c.shade * P.length) | 0];
        const sz = S * (0.4 + 0.6 * t);
        g.fillRect(c.x + c.ox * (1 - t), c.y + c.oy * (1 - t), sz + (t >= 1 ? 0.5 : 0), sz + (t >= 1 ? 0.5 : 0));
      }
      if (!done) return requestAnimationFrame(frame);
      setTimeout(() => {
        btn.classList.remove('pix-run');
        cv.style.transition = 'opacity .35s';
        cv.style.opacity = '0';
        setTimeout(() => cv.remove(), 380);
      }, 140);
    }
    requestAnimationFrame(frame);
  }

  window.PIXOK = { play, count: () => PATTERNS.length, force: (i) => { lastPattern = -1; forced = i; } };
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
