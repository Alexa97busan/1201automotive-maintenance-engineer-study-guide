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


  // 채우기 패턴 70가지. 각 칸 c(u,v = 0~1 위치)에 대해 d(시작 순서 0~1)와 날아오는 거리 ox, oy(px)를 돌려준다.
  const rnd = (a, b) => a + Math.random() * (b - a);
  const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
  let lastPattern = -1, forced = null, lastSize = -1;
  // 픽셀 크기 패턴 12가지: f = 다 모였을 때 크기(px), s0 = 처음 크기 비율
  const SIZE_MODES = [
    function fine() { return { f: 2 }; },
    function dust() { return { f: 2, s0: 0.15 }; },
    function mixed(c) { const r = hash(c.col, c.row); return { f: r < 0.6 ? 2 : r < 0.85 ? 3 : r < 0.96 ? 4 : 6 }; },
    function gradientLR(c) { return { f: 2 + Math.round((1 - c.u) * 3) }; },
    function gradientRL(c) { return { f: 2 + Math.round(c.u * 3) }; },
    function centerBig(c) { return { f: 2 + Math.round((1 - Math.min(1, Math.abs(c.u - 0.5) * 2)) * 3) }; },
    function edgeBig(c) { return { f: 2 + Math.round(Math.min(1, Math.abs(c.u - 0.5) * 2) * 3) }; },
    function blobSize(c, e) { const n = Math.sin(c.u * 9 + e.seed) * Math.cos(c.v * 6 + e.seed); return { f: n > 0.4 ? 5 : n > 0 ? 3 : 2 }; },
    function grid4(c) { return { f: (c.col % 4 === 0 && c.row % 4 === 0) ? 6 : 2 }; },
    function sparkSize(c) { return { f: hash(c.col, c.row + 9) < 0.05 ? 7 : 2, s0: 0.2 }; },
    function rowsSize(c) { return { f: 2 + (c.row % 3) }; },
    function growPop(c) { return { f: 3, s0: 0.05 }; },
  ];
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
    // ---- 추가 50가지 ----
    function sweepDown(c) { return { d: c.v * 0.7 + c.u * 0.3, oy: -rnd(6, 16) }; },
    function sweepUp(c) { return { d: (1 - c.v) * 0.7 + c.u * 0.3, oy: rnd(6, 16) }; },
    function blindsV(c) { return { d: (c.col % 10) / 10 * 0.7 + c.u * 0.3, ox: -4 }; },
    function blindsH(c) { return { d: (c.row % 4) / 4 * 0.6 + c.v * 0.4, oy: -4 }; },
    function curtainClose(c) { return { d: 1 - Math.abs(c.u - 0.5) * 2, oy: -rnd(8, 20) }; },
    function diamondOut(c) { return { d: Math.min(1, Math.abs(c.u - 0.5) + Math.abs(c.v - 0.5)) }; },
    function diamondIn(c) { return { d: 1 - Math.min(1, Math.abs(c.u - 0.5) + Math.abs(c.v - 0.5)) }; },
    function circleIn(c, e) { const dx = (c.u - 0.5) * e.W, dy = (c.v - 0.5) * e.H; return { d: 1 - Math.hypot(dx, dy) / Math.hypot(e.W / 2, e.H / 2), ox: dx * 0.06, oy: dy * 0.3 }; },
    function cornerTL(c, e) { return { d: Math.hypot(c.u * e.W, c.v * e.H) / Math.hypot(e.W, e.H), ox: -8, oy: -8 }; },
    function cornerBR(c, e) { return { d: Math.hypot((1 - c.u) * e.W, (1 - c.v) * e.H) / Math.hypot(e.W, e.H), ox: 8, oy: 8 }; },
    function twoCorners(c, e) { const a = Math.hypot(c.u * e.W, c.v * e.H), b = Math.hypot((1 - c.u) * e.W, (1 - c.v) * e.H); return { d: Math.min(a, b) / Math.hypot(e.W / 2, e.H / 2) }; },
    function fourCorners(c) { return { d: 1 - Math.max(Math.abs(c.u - 0.5), Math.abs(c.v - 0.5) * 0.3) * 2 }; },
    function crossX(c, e) { const r = e.W / e.H; const a = Math.abs((c.u - 0.5) * r - (c.v - 0.5)), b = Math.abs((c.u - 0.5) * r + (c.v - 0.5)); return { d: Math.min(a, b) / (r * 0.5) }; },
    function plusSign(c) { return { d: Math.min(Math.abs(c.u - 0.5) * 2, Math.abs(c.v - 0.5) * 2) }; },
    function ringsAlt(c, e) { const r = Math.hypot((c.u - 0.5) * e.W, (c.v - 0.5) * e.H) / 10; const k = Math.floor(r) % 2; return { d: k * 0.5 + (r % 1) * 0.1 + c.u * 0.4 }; },
    function stairs(c) { return { d: Math.floor(c.u * 8) / 8 * 0.85 + c.v * 0.15, oy: -6 }; },
    function bricks(c, e) { const br = Math.floor(c.row / 3); const bc = Math.floor((c.col + (br % 2) * 4) / 8); const k = br + ':' + bc; if (e.blk[k] == null) e.blk[k] = Math.random(); return { d: e.blk[k], oy: -rnd(6, 14) }; },
    function columnsRandom(c) { return { d: hash(c.col, 11), oy: -rnd(16, 30) }; },
    function rowsRandom(c) { return { d: hash(c.row, 13), ox: (hash(c.row, 3) < 0.5 ? -1 : 1) * rnd(20, 40) }; },
    function interlace(c) { return { d: c.row % 2 ? 1 - c.u : c.u, ox: (c.row % 2 ? 1 : -1) * 10 }; },
    function zipper(c) { return { d: c.v < 0.5 ? c.u : 1 - c.u, ox: (c.v < 0.5 ? -1 : 1) * 12 }; },
    function pulseFront(c) { return { d: Math.max(0, Math.min(1, c.u + 0.08 * Math.sin(c.u * 40))), ox: -6 }; },
    function sineColumns(c, e) { return { d: c.v * 0.3 + (0.5 + 0.5 * Math.sin(c.u * 12 + e.seed)) * 0.7, oy: -8 }; },
    function blobs(c, e) { const n = Math.sin(c.u * 7 + e.seed) * Math.cos(c.v * 5 - e.seed) + Math.sin((c.u + c.v) * 11 + e.seed * 2) * 0.5; return { d: (n + 1.5) / 3 }; },
    function lightning(c, e) { const zz = 0.5 + 0.35 * (((c.u * 10 + e.seed) % 2) < 1 ? ((c.u * 10 + e.seed) % 1) : 1 - ((c.u * 10 + e.seed) % 1)) - 0.17; return { d: Math.min(1, Math.abs(c.v - zz) * 2.2), ox: rnd(-6, 6) }; },
    function helix(c, e) { const a = 0.5 + 0.4 * Math.sin(c.u * 14 + e.seed), b = 0.5 - 0.4 * Math.sin(c.u * 14 + e.seed); return { d: Math.min(1, Math.min(Math.abs(c.v - a), Math.abs(c.v - b)) * 2.5) }; },
    function explode(c, e) { return { d: Math.random() * 0.6, ox: (e.W / 2 - c.x) * 0.9, oy: (e.H / 2 - c.y) * 0.9 }; },
    function implode(c, e) { const dx = c.x - e.W / 2, dy = c.y - e.H / 2; return { d: Math.random() * 0.6, ox: dx * 0.6, oy: dy * 1.5 }; },
    function radarCW(c, e) { const a = Math.atan2((c.v - 0.5) * e.H, (c.u - 0.5) * e.W); return { d: ((a + Math.PI) / 6.283 + e.px) % 1 }; },
    function radarCCW(c, e) { const a = Math.atan2((c.v - 0.5) * e.H, (c.u - 0.5) * e.W); return { d: 1 - ((a + Math.PI) / 6.283 + e.px) % 1 }; },
    function halves(c) { return { d: (c.u < 0.5 ? 0 : 0.5) + Math.random() * 0.5 }; },
    function thirds(c, e) { const k = Math.floor(c.u * 3); if (!e.ord) e.ord = [0, 1, 2].sort(() => Math.random() - 0.5); return { d: e.ord[k] / 3 + Math.random() / 3, oy: -6 }; },
    function frameIn(c) { return { d: 1 - Math.max(Math.abs(c.u - 0.5), Math.abs(c.v - 0.5)) * 2 }; },
    function frameOut(c) { return { d: Math.max(Math.abs(c.u - 0.5), Math.abs(c.v - 0.5)) * 2 }; },
    function typewriter(c) { const band = Math.floor(c.v * 3); return { d: (band + Math.floor(c.u * 20) / 20) / 3, oy: -5 }; },
    function diagRain(c) { return { d: hash(c.col - c.row, 5) * 0.6 + c.v * 0.4, ox: -12, oy: -12 }; },
    function confetti() { return { d: Math.random(), ox: rnd(-40, 40), oy: -rnd(20, 70) }; },
    function magnetLeft(c) { return { d: Math.random() * 0.4 + c.u * 0.6, ox: -c.x * 0.8 }; },
    function magnetRight(c, e) { return { d: Math.random() * 0.4 + (1 - c.u) * 0.6, ox: (e.W - c.x) * 0.8 }; },
    function drip(c) { return { d: c.v * 0.45 + hash(Math.floor(c.col / 2), 17) * 0.55, oy: -rnd(10, 30) }; },
    function checkerFine(c) { return { d: ((c.col + c.row) % 2) * 0.5 + Math.random() * 0.5 }; },
    function bayer(c) { const B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]; return { d: B[(c.row % 4) * 4 + (c.col % 4)] / 16 }; },
    function bayerSweep(c) { const B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]; return { d: B[(c.row % 4) * 4 + (c.col % 4)] / 32 + c.u * 0.5 }; },
    function crtScan(c) { return { d: (c.row % 2) * 0.5 + c.v * 0.5, ox: -3 }; },
    function glitch(c, e) { const band = Math.floor(c.row / 2); const k = 'g' + band; if (e.blk[k] == null) e.blk[k] = Math.random(); return { d: e.blk[k], ox: (e.blk[k] - 0.5) * 120 }; },
    function doubleWave(c, e) { const l = c.u + 0.1 * Math.sin(c.v * 9 + e.seed), r = 1 - c.u + 0.1 * Math.sin(c.v * 9 - e.seed); return { d: Math.max(0, Math.min(1, Math.min(l, r) * 2)) }; },
    function squareSpiral(c, e) { const ring = Math.max(Math.abs(c.u - 0.5), Math.abs(c.v - 0.5)) * 2; const a = (Math.atan2(c.v - 0.5, c.u - 0.5) + Math.PI) / 6.283; return { d: (1 - ring) * 0.7 + a * 0.3 }; },
    function pinwheel(c, e) { const a = (Math.atan2((c.v - 0.5) * e.H, (c.u - 0.5) * e.W) + Math.PI) / 6.283; return { d: (a * 4) % 1 }; },
    function starburst(c, e) { const a = (Math.atan2((c.v - 0.5) * e.H, (c.u - 0.5) * e.W) + Math.PI) / 6.283; const r = Math.hypot((c.u - 0.5) * 2, (c.v - 0.5) * 2) / 1.42; return { d: ((a * 8) % 1) * 0.5 + r * 0.5 }; },
    function voronoi(c, e) { if (!e.seeds) e.seeds = Array.from({ length: 6 }, () => [Math.random() * e.W, Math.random() * e.H]); let m = 1e9; for (const [sx, sy] of e.seeds) m = Math.min(m, Math.hypot(c.x - sx, c.y - sy)); return { d: m / (e.W / 4) }; },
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
    // 3px 격자 칸을 빠짐없이 채운다. 채우는 순서·날아오는 방향은 70가지 패턴 중 하나(직전과 겹치지 않게).
    const S = 2;
    const W = r.width, H = r.height;
    const cols = Math.ceil(W / S), rows = Math.ceil(H / S);
    let pi; if (forced != null) { pi = forced; forced = null; } else do { pi = (Math.random() * PATTERNS.length) | 0; } while (PATTERNS.length > 1 && pi === lastPattern);
    lastPattern = pi;
    const pat = PATTERNS[pi];
    // 픽셀 크기 패턴(채우기 패턴과 따로 무작위). 최종 크기 fs 는 항상 격자(S) 이상이라 빈틈이 없다.
    let si; do { si = (Math.random() * SIZE_MODES.length) | 0; } while (SIZE_MODES.length > 1 && si === lastSize);
    lastSize = si;
    const sizeMode = SIZE_MODES[si];
    const env = { W, H, cols, rows, px: Math.random(), py: Math.random(), seed: Math.random() * 6.28, blk: {} };
    const cells = [];
    for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
      const c = { x: col * S, y: row * S, col, row, u: (col + 0.5) / cols, v: (row + 0.5) / rows, shade: Math.random() };
      const m = pat(c, env);
      const md = Number.isFinite(m.d) ? m.d : Math.random();
      c.d = Math.max(0, Math.min(1, md + (Math.random() - 0.5) * 0.06));
      c.ox = Number.isFinite(m.ox) ? m.ox : 0; c.oy = Number.isFinite(m.oy) ? m.oy : 0;
      const sm = sizeMode(c, env);
      c.fs = Math.max(S, sm.f); c.s0 = sm.s0 == null ? 0.4 : sm.s0;
      cells.push(c);
    }
    const SPREAD = 620, DUR = 300, t0 = performance.now();
    const ease = (t) => 1 - Math.pow(1 - t, 3);
    const cssPal = getComputedStyle(btn).getPropertyValue(kind === 'ok' ? '--ok-pix' : '--no-pix').split(',').map((x) => x.trim()).filter(Boolean);
    const P = cssPal.length ? cssPal : PAL[kind];
    btn.dataset.pixPattern = (pat.name || String(pi)) + '+' + (sizeMode.name || si);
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
        const sz = c.fs * (c.s0 + (1 - c.s0) * t) + (t >= 1 ? 0.5 : 0);
        g.fillRect(c.x + c.ox * (1 - t), c.y + c.oy * (1 - t), sz, sz);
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

  window.PIXOK = { play, count: () => PATTERNS.length, sizes: () => SIZE_MODES.length, force: (i) => { lastPattern = -1; forced = i; } };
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
