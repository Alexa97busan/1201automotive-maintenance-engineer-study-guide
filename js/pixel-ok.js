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

  /* ---------- 픽셀 말고 다른 채우기 방법 15가지 ----------
     P = 테마 색 5단계 [밝음, 중간밝음, 기본, 어두움, 중간]. 모든 방법은 끝에 칸 전체를 기본색으로 덮고 finish() 한다. */
  let lastMethod = null, forcedMethod = null, forcedMx = false, forcedThemed = null;
  const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const easeIO = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  function hexRgb(h) { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map((x) => x + x).join(''); const n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function makeNoise() {
    const sd = Math.random() * 1000;
    const h2 = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7 + sd) * 43758.5453; return v - Math.floor(v); };
    const vn = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi; const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
      return (h2(xi, yi) * (1 - u) + h2(xi + 1, yi) * u) * (1 - v) + (h2(xi, yi + 1) * (1 - u) + h2(xi + 1, yi + 1) * u) * v; };
    return (x, y) => vn(x, y) * 0.55 + vn(x * 2.1, y * 2.1) * 0.3 + vn(x * 4.3, y * 4.3) * 0.15;
  }
  // 공통 애니메이션: draw(t 0~1) 후 마지막 0.18 동안 기본색으로 덮는다
  function animate(g, W, H, P, dur, draw, finish) {
    const t0 = performance.now();
    (function f(now) {
      const t = Math.max(0, Math.min(1, (now - t0) / dur));  // rAF 시각은 t0 보다 앞설 수 있다
      g.globalAlpha = 1; g.clearRect(0, 0, W, H);
      draw(Math.min(1, t / 0.82), g);
      const k = smooth(0.82, 1, t);
      if (k > 0) { g.globalAlpha = k; g.fillStyle = P[2]; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
      if (t < 1) requestAnimationFrame(f); else finish();
    })(t0);
  }
  // 물 스밈 계열: 낮은 해상도 마스크를 매 프레임 칠해서 부드럽게 늘려 그린다
  function seep(fieldFn, opts) {
    return (g, W, H, P, finish) => {
      const R = 2, cw = Math.ceil(W / R), ch = Math.ceil(H / R);
      const off = document.createElement('canvas'); off.width = cw; off.height = ch;
      const og = off.getContext('2d'); const img = og.createImageData(cw, ch);
      const noise = makeNoise(); const F = new Float32Array(cw * ch); let mx = 0;
      for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { const v = fieldFn(x * R, y * R, W, H, noise); F[y * cw + x] = v; if (v > mx) mx = v; }
      const c0 = hexRgb(P[0]), c2 = hexRgb(P[2]), c3 = hexRgb(P[3]);
      const soft = opts.soft || 0.06;
      animate(g, W, H, P, opts.dur || 1000, (t) => {
        const front = easeIO(t) * (1 + soft * 2) * mx;
        for (let i = 0; i < F.length; i++) {
          const d = (front - F[i]) / mx;
          let a = smooth(-soft, soft, d);
          let col = c2;
          if (opts.rim) { const rim = Math.exp(-Math.pow(d / (soft * 1.4), 2)); col = [c2[0] + (c3[0] - c2[0]) * rim, c2[1] + (c3[1] - c2[1]) * rim, c2[2] + (c3[2] - c2[2]) * rim]; a = Math.min(1, a + rim * 0.25 * (d > -soft ? 1 : 0)); }
          if (opts.pigment) { const n = noise((i % cw) * 0.15, ((i / cw) | 0) * 0.15); col = [col[0] + (c0[0] - col[0]) * n * 0.45, col[1] + (c0[1] - col[1]) * n * 0.45, col[2] + (c0[2] - col[2]) * n * 0.45]; }
          img.data[i * 4] = col[0]; img.data[i * 4 + 1] = col[1]; img.data[i * 4 + 2] = col[2]; img.data[i * 4 + 3] = a * 255;
        }
        og.putImageData(img, 0, 0);
        g.imageSmoothingEnabled = true; g.drawImage(off, 0, 0, W, H);
      }, finish);
    };
  }
  // 붓·펜 계열: 경로를 따라 굵은 선 + 잔털 선을 조금씩 그린다
  function strokes(pathFn, opts) {
    return (g, W, H, P, finish) => {
      const pts = pathFn(W, H); const lw = opts.width(W, H);
      const bristles = Array.from({ length: opts.bristles || 7 }, () => ({ o: (Math.random() - 0.5) * lw, w: 0.6 + Math.random() * 1.6, c: P[(Math.random() * P.length) | 0], a: 0.35 + Math.random() * 0.5 }));
      const seg = []; let L = 0; for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(l); L += l; }
      animate(g, W, H, P, opts.dur || 1050, (t) => {
        let left = L * easeIO(t);
        const drawn = [pts[0]];
        for (let i = 1; i < pts.length && left > 0; i++) {
          const f = Math.min(1, left / seg[i - 1]);
          drawn.push([pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f]);
          left -= seg[i - 1];
        }
        g.lineCap = 'round'; g.lineJoin = 'round';
        g.globalAlpha = opts.alpha || 0.92; g.strokeStyle = P[2]; g.lineWidth = lw;
        g.beginPath(); drawn.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke();
        for (const b of bristles) {
          g.globalAlpha = b.a; g.strokeStyle = b.c; g.lineWidth = b.w;
          g.beginPath(); drawn.forEach((p, i) => { const x = p[0], y = p[1] + b.o * 0.5; i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke();
        }
        g.globalAlpha = 1;
      }, finish);
    };
  }
  const zig = (n, W, H, pad) => { const a = []; for (let i = 0; i <= n; i++) a.push([i % 2 ? W + pad : -pad, (i / n) * H]); return a; };
  const METHODS = {
    // 그라데이션 4
    gradSweep(g, W, H, P, finish) {
      const ang = [0, Math.PI, Math.PI / 2, -Math.PI / 2, Math.PI / 6, -Math.PI / 6][(Math.random() * 6) | 0];
      const cx = W / 2, cy = H / 2, half = Math.abs(Math.cos(ang)) * W / 2 + Math.abs(Math.sin(ang)) * H / 2;
      const x0 = cx - Math.cos(ang) * half, y0 = cy - Math.sin(ang) * half, x1 = cx + Math.cos(ang) * half, y1 = cy + Math.sin(ang) * half;
      animate(g, W, H, P, 950, (t) => {
        const p = easeIO(t) * 1.5 - 0.25, soft = 0.25;
        const gr = g.createLinearGradient(x0, y0, x1, y1);
        const st = (o, c) => gr.addColorStop(Math.max(0, Math.min(1, o)), c);
        st(0, P[2]); st(p - soft, P[4] || P[2]); st(p, P[0] + '99'); st(p + 0.001, P[0] + '00'); st(1, P[0] + '00');
        g.fillStyle = gr; g.fillRect(0, 0, W, H);
      }, finish);
    },
    gradRadial(g, W, H, P, finish) {
      const px = Math.random() * W, py = Math.random() * H, R = Math.hypot(Math.max(px, W - px), Math.max(py, H - py));
      animate(g, W, H, P, 950, (t) => {
        const r = Math.max(1, easeIO(t) * R * 1.3);
        const gr = g.createRadialGradient(px, py, 0, px, py, r);
        gr.addColorStop(0, P[2]); gr.addColorStop(0.65, P[4] || P[2]); gr.addColorStop(0.9, P[0] + '88'); gr.addColorStop(1, P[0] + '00');
        g.fillStyle = gr; g.fillRect(0, 0, W, H);
      }, finish);
    },
    gradBloom(g, W, H, P, finish) {
      animate(g, W, H, P, 900, (t) => {
        const gr = g.createLinearGradient(0, 0, W, H);
        const sh = t * 0.8;
        gr.addColorStop(0, P[0]); gr.addColorStop(Math.min(1, 0.2 + sh * 0.5), P[4] || P[2]); gr.addColorStop(Math.min(1, 0.5 + sh * 0.5), P[2]); gr.addColorStop(1, P[3]);
        g.globalAlpha = easeIO(t); g.fillStyle = gr; g.fillRect(0, 0, W, H); g.globalAlpha = 1;
      }, finish);
    },
    gradAurora(g, W, H, P, finish) {
      const bands = Array.from({ length: 6 }, (_, i) => ({ c: P[i % P.length], ph: Math.random() * 6.28, sp: 0.6 + Math.random() }));
      animate(g, W, H, P, 1050, (t) => {
        bands.forEach((b, i) => {
          const x = (Math.sin(b.ph + t * 4 * b.sp) * 0.5 + 0.5) * W, w = W * (0.15 + t * 0.9);
          const gr = g.createLinearGradient(x - w, 0, x + w, 0);
          gr.addColorStop(0, b.c + '00'); gr.addColorStop(0.5, b.c); gr.addColorStop(1, b.c + '00');
          g.globalAlpha = 0.25 + t * 0.6; g.fillStyle = gr; g.fillRect(0, 0, W, H);
        });
        g.globalAlpha = 1;
      }, finish);
    },
    // 물 스밈 5
    seepDrop: (() => { let sx, sy; return seep((x, y, W, H, n) => { if (sx == null || x === 0 && y === 0) { sx = Math.random() * W; sy = Math.random() * H; } return Math.hypot(x - sx, (y - sy) * 1.2) + n(x * 0.04, y * 0.04) * W * 0.35; }, { soft: 0.07 }); })(),
    seepMulti: (() => { let seeds; return seep((x, y, W, H, n) => { if (!seeds || x === 0 && y === 0) seeds = Array.from({ length: 4 }, () => [Math.random() * W, Math.random() * H]); let m = 1e9; for (const [a, b] of seeds) m = Math.min(m, Math.hypot(x - a, y - b)); return m + n(x * 0.05, y * 0.05) * W * 0.2; }, { soft: 0.08 }); })(),
    seepCapillary: seep((x, y, W, H, n) => (H - y) * 4 + n(x * 0.03, y * 0.1) * W * 0.6 + x * 0.05, { soft: 0.05, dur: 1100 }),
    watercolor: (() => { let sx, sy; return seep((x, y, W, H, n) => { if (sx == null || x === 0 && y === 0) { sx = Math.random() * W; sy = H / 2; } return Math.hypot(x - sx, (y - sy) * 1.5) + n(x * 0.06, y * 0.06) * W * 0.3; }, { soft: 0.05, rim: true, pigment: true, dur: 1150 }); })(),
    inkBleed: (() => { let sx; return seep((x, y, W, H, n) => { if (sx == null || x === 0 && y === 0) sx = Math.random() * W; return Math.abs(x - sx) * 0.8 + Math.abs(y - H / 2) * 2 + (n(x * 0.15, y * 0.15) - 0.5) * W * 0.25 + n(x * 0.02, 0) * W * 0.3; }, { soft: 0.035, rim: true, dur: 1050 }); })(),
    // 그림 그리기 6
    brushZigzag: strokes((W, H) => zig(4, W, H, 6), { width: (W, H) => H / 2.4, bristles: 9 }),
    brushFence: strokes((W, H) => { const a = []; const n = Math.max(6, Math.round(W / 28)); for (let i = 0; i <= n; i++) { const x = (i / n) * W; a.push([x, i % 2 ? H + 6 : -6]); } return a; }, { width: (W) => W / 6, bristles: 8, dur: 1100 }),
    crayon: strokes((W, H) => { const a = []; const n = Math.max(14, Math.round(W / 12)); for (let i = 0; i <= n; i++) a.push([(i / n) * W + (Math.random() - 0.5) * 6, i % 2 ? H + 2 : -2]); return a; }, { width: () => 9, bristles: 12, alpha: 0.75, dur: 1150 }),
    marker: strokes((W, H) => [[-8, H * 0.3], [W + 8, H * 0.28], [W + 8, H * 0.72], [-8, H * 0.7]], { width: (W, H) => H * 0.62, bristles: 4, alpha: 0.8, dur: 1000 }),
    hatch: strokes((W, H) => { const a = []; const n = Math.max(10, Math.round(W / 10)); for (let i = 0; i <= n; i++) { const x = (i / n) * (W + H); a.push(i % 2 ? [x - H, H + 2] : [x, -2]); } return a; }, { width: () => 5, bristles: 5, alpha: 0.85, dur: 1050 }),
    sprayPaint(g, W, H, P, finish) {
      const path = zig(3, W, H, 0); const dots = [];
      animate(g, W, H, P, 1100, (t) => {
        const k = t * (path.length - 1), i = Math.min(path.length - 2, Math.floor(k)), f = k - i;
        const nx = path[i][0] + (path[i + 1][0] - path[i][0]) * f, ny = path[i][1] + (path[i + 1][1] - path[i][1]) * f;
        for (let j = 0; j < 160; j++) { const a = Math.random() * 6.283, r = Math.pow(Math.random(), 0.6) * H * 0.75; dots.push([nx + Math.cos(a) * r, ny + Math.sin(a) * r, P[(Math.random() * P.length) | 0], 0.6 + Math.random() * 1.6]); }
        for (const d of dots) { g.fillStyle = d[2]; g.globalAlpha = 0.7; g.fillRect(d[0], d[1], d[3], d[3]); }
        g.globalAlpha = 1;
      }, finish);
    },
  };

  const MXG = 'ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ0123456789';
  const mxg = () => MXG[(Math.random() * MXG.length) | 0];
  // 매트릭스 정답: 칸 안에 글자 비가 내리며 아래부터 쌓여 칸을 채운다
  METHODS.mxRain = function (g, W, H, P, finish) {
    const fs = 10, cols = Math.ceil(W / (fs * 0.62)), rows = Math.ceil(H / fs) + 1;
    const colw = W / cols;
    const C = Array.from({ length: cols }, () => ({ sp: 0.8 + Math.random() * 0.9, d: Math.random() * 0.35, ch: Array.from({ length: rows }, mxg) }));
    animate(g, W, H, P, 1150, (t) => {
      g.font = `${fs}px monospace`; g.textBaseline = 'top';
      // 차오르는 바탕
      const lv = H * (1 - easeIO(Math.max(0, (t - 0.25) / 0.75)));
      g.globalAlpha = 0.55; g.fillStyle = P[3]; g.fillRect(0, lv, W, H - lv); g.globalAlpha = 1;
      C.forEach((c, i) => {
        const head = ((t - c.d) * c.sp * 1.6) * rows;
        if (head <= 0) return;
        if (Math.random() < 0.15) c.ch[(Math.random() * rows) | 0] = mxg();
        for (let r = 0; r < rows; r++) {
          const dist = head - r;
          if (dist < 0) continue;
          g.fillStyle = dist < 1 ? P[0] : P[(r + i) % 2 ? 2 : 4] || P[2];
          g.globalAlpha = dist < 1 ? 1 : Math.max(0.35, 1 - dist * 0.05);
          g.fillText(c.ch[r], i * colw, r * fs - 1);
        }
      });
      g.globalAlpha = 1;
    }, finish);
  };
  // 매트릭스 오답: 칸이 가로로 찢기며 어긋나고, 붉은 잡음 글자가 번쩍이다 채워진다
  METHODS.mxGlitch = function (g, W, H, P, finish) {
    animate(g, W, H, P, 900, (t) => {
      const n = 6 + ((Math.random() * 6) | 0);
      for (let i = 0; i < n; i++) {
        const y = Math.random() * H, h = 1 + Math.random() * H * 0.25, off = (Math.random() - 0.5) * W * 0.3 * (1 - t);
        g.globalAlpha = 0.35 + t * 0.6;
        g.fillStyle = P[(Math.random() * P.length) | 0];
        g.fillRect(off, y, W * (0.2 + t * 0.9), h);
      }
      g.globalAlpha = 0.5 * (1 - t); g.fillStyle = '#00ffff'; g.fillRect((Math.random() - 0.5) * 8, Math.random() * H, W, 1.5);
      g.globalAlpha = 0.9; g.fillStyle = P[0]; g.font = '10px monospace'; g.textBaseline = 'top';
      for (let i = 0; i < 18; i++) g.fillText(mxg(), Math.random() * W, Math.random() * H);
      const fill = easeIO(Math.max(0, (t - 0.35) / 0.65));
      g.globalAlpha = fill; g.fillStyle = P[2]; g.fillRect(0, 0, W, H); g.globalAlpha = 1;
    }, finish);
  };

  /* ---------- 테마 전용 채우기 (테마마다 정답·오답 한 쌍, 70% 확률) ---------- */
  function star(g, x, y, r, rot) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = rot + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); g.fill(); }
  function leaf(g, x, y, s, rot) { g.save(); g.translate(x, y); g.rotate(rot); g.beginPath(); g.moveTo(0, -s); g.quadraticCurveTo(s * 0.8, 0, 0, s); g.quadraticCurveTo(-s * 0.8, 0, 0, -s); g.fill(); g.restore(); }
  // 디어 OS 정답: 파스텔 별이 톡톡 튀어나와 칸을 메운다
  METHODS.dearStars = function (g, W, H, P, finish) {
    const n = Math.round(W * H / 90), S = Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H, r: 4 + Math.random() * 9, d: Math.random() * 0.7, c: P[(Math.random() * P.length) | 0], rot: Math.random() * 6.28 }));
    animate(g, W, H, P, 1000, (t) => {
      for (const s of S) { const k = (t - s.d) / 0.3; if (k <= 0) continue; const e = Math.min(1, k); const pop = e < 1 ? e * (1.25 - 0.25 * e) : 1; g.fillStyle = s.c; star(g, s.x, s.y, s.r * pop * 1.6, s.rot + e); }
    }, finish);
  };
  // 디어 OS 오답: 십자수(X) 땀이 한 칸씩 놓인다
  METHODS.dearStitch = function (g, W, H, P, finish) {
    const c = 7, cols = Math.ceil(W / c), rows = Math.ceil(H / c), cells = [];
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) cells.push({ x: x * c, y: y * c, d: (x / cols) * 0.5 + Math.random() * 0.4, col: P[(x + y) % 2 ? 2 : 3] });
    animate(g, W, H, P, 1000, (t) => {
      g.lineWidth = 2; g.lineCap = 'round';
      for (const k of cells) { const e = Math.min(1, (t - k.d) / 0.15); if (e <= 0) continue; g.strokeStyle = k.col;
        g.beginPath(); g.moveTo(k.x + 1, k.y + 1); g.lineTo(k.x + 1 + (c - 2) * e, k.y + 1 + (c - 2) * e);
        if (e > 0.5) { const e2 = (e - 0.5) * 2; g.moveTo(k.x + c - 1, k.y + 1); g.lineTo(k.x + c - 1 - (c - 2) * e2, k.y + 1 + (c - 2) * e2); } g.stroke(); }
    }, finish);
  };
  // 올드맥 정답: 1비트 디더링이 점점 짙어진다
  METHODS.macDither = function (g, W, H, P, finish) {
    const B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], c = 2;
    animate(g, W, H, P, 900, (t) => {
      const th = t * 17; g.fillStyle = P[2];
      for (let y = 0; y < H; y += c) for (let x = 0; x < W; x += c) { if (B[((y / c) % 4) * 4 + ((x / c) % 4)] < th) g.fillRect(x, y, c, c); }
    }, finish);
  };
  // 올드맥 오답: 사선 빗금이 한 번, 반대 사선이 한 번 지나간다
  METHODS.macHatch = function (g, W, H, P, finish) {
    animate(g, W, H, P, 900, (t) => {
      g.fillStyle = P[2]; g.strokeStyle = P[3]; g.lineWidth = 3;
      const a = Math.min(1, t * 1.8), b = Math.max(0, t * 1.8 - 0.8);
      g.beginPath(); for (let x = -H; x < (W + H) * a; x += 7) { g.moveTo(x, H); g.lineTo(x + H, 0); } g.stroke();
      g.beginPath(); for (let x = W + H; x > W + H - (W + 2 * H) * b; x -= 7) { g.moveTo(x, H); g.lineTo(x - H, 0); } g.stroke();
    }, finish);
  };
  // 윈도 95 정답: 진행 표시줄 칸이 하나씩 찬다
  METHODS.winProgress = function (g, W, H, P, finish) {
    const bw = 10, gap = 2, n = Math.ceil(W / (bw + gap));
    animate(g, W, H, P, 950, (t) => {
      const k = Math.floor(easeIO(t) * (n + 1));
      for (let i = 0; i < k; i++) { g.fillStyle = P[i % 5 === 4 ? 3 : 2]; g.fillRect(i * (bw + gap), 2, bw, H - 4); }
    }, finish);
  };
  // 윈도 95 오답: 멈춘 창을 끌 때처럼 상자 잔상이 대각선으로 쌓인다
  METHODS.winTrail = function (g, W, H, P, finish) {
    const n = 14;
    animate(g, W, H, P, 950, (t) => {
      const k = Math.floor(t * n);
      for (let i = 0; i <= k; i++) { const x = (i / n) * W * 0.7 - 10, y = ((i % 4) / 4) * H * 0.3 - 4, w = W * 0.4, h = H + 8;
        g.fillStyle = P[2]; g.fillRect(x, y, w, h); g.fillStyle = '#FFFFFF'; g.fillRect(x, y, w, 2); g.fillRect(x, y, 2, h); g.fillStyle = '#000000'; g.fillRect(x + w - 2, y, 2, h); g.fillRect(x, y + h - 2, w, 2); }
    }, finish);
  };
  // 자연 정답: 아래에서 덩굴이 자라며 잎이 돋는다
  METHODS.leafGrow = function (g, W, H, P, finish) {
    const L = Array.from({ length: Math.round(W / 6) }, () => ({ x: Math.random() * W, y: H - Math.random() * H * 1.1, s: 5 + Math.random() * 8, rot: (Math.random() - 0.5) * 2, c: P[(Math.random() * P.length) | 0] }));
    L.forEach((l) => { l.d = (1 - l.y / H) * 0.6 + Math.random() * 0.15; });
    animate(g, W, H, P, 1100, (t) => {
      g.strokeStyle = P[3]; g.lineWidth = 1.5;
      for (const l of L) { const e = Math.min(1, (t - l.d) / 0.25); if (e <= 0) continue;
        g.beginPath(); g.moveTo(l.x, H); g.lineTo(l.x + Math.sin(l.rot) * 4, l.y + (H - l.y) * (1 - e)); g.stroke();
        g.fillStyle = l.c; leaf(g, l.x + Math.sin(l.rot) * 4, l.y, l.s * e, l.rot); }
    }, finish);
  };
  // 자연 오답: 단풍잎이 흔들리며 떨어져 쌓인다
  METHODS.leafFall = function (g, W, H, P, finish) {
    const L = Array.from({ length: Math.round(W / 5) }, () => ({ x: Math.random() * W, s: 5 + Math.random() * 7, d: Math.random() * 0.6, ph: Math.random() * 6.28, c: P[(Math.random() * P.length) | 0], land: H * (0.1 + Math.random() * 0.95) }));
    animate(g, W, H, P, 1150, (t) => {
      for (const l of L) { const e = Math.min(1, (t - l.d) / 0.4); if (e <= 0) continue;
        const y = -10 + (l.land + 10) * e, x = l.x + Math.sin(l.ph + e * 8) * 8 * (1 - e);
        g.fillStyle = l.c; leaf(g, x, y, l.s, l.ph + e * 3); }
    }, finish);
  };
  // 해안가 정답: 물이 물결치며 차오르고 거품이 올라간다
  METHODS.waveRise = function (g, W, H, P, finish) {
    const bub = Array.from({ length: 30 }, () => ({ x: Math.random() * W, r: 1 + Math.random() * 2.5, d: Math.random() * 0.6 }));
    animate(g, W, H, P, 1100, (t) => {
      const lv = H * (1.1 - easeIO(t) * 1.25);
      g.fillStyle = P[2]; g.beginPath(); g.moveTo(0, H);
      for (let x = 0; x <= W; x += 4) g.lineTo(x, lv + Math.sin(x * 0.05 + t * 12) * 4 + Math.sin(x * 0.11 - t * 7) * 2);
      g.lineTo(W, H); g.closePath(); g.fill();
      g.strokeStyle = P[0]; g.lineWidth = 2; g.beginPath(); for (let x = 0; x <= W; x += 4) { const y = lv + Math.sin(x * 0.05 + t * 12) * 4 + Math.sin(x * 0.11 - t * 7) * 2; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
      g.fillStyle = P[0]; for (const b of bub) { const e = t - b.d; if (e <= 0) continue; const y = H - e * H * 2.2; if (y < lv) continue; g.beginPath(); g.arc(b.x, y, b.r, 0, 6.28); g.fill(); }
    }, finish);
  };
  // 해안가 오답: 거친 파도가 옆에서 덮치며 거품이 부서진다
  METHODS.tideCrash = function (g, W, H, P, finish) {
    const fromLeft = Math.random() < 0.5;
    animate(g, W, H, P, 1000, (t) => {
      const front = easeIO(t) * (W + 60) - 30;
      g.save(); if (!fromLeft) { g.translate(W, 0); g.scale(-1, 1); }
      g.fillStyle = P[2]; g.beginPath(); g.moveTo(-10, 0);
      for (let y = 0; y <= H; y += 3) g.lineTo(front + Math.sin(y * 0.3 + t * 20) * 6 - Math.abs(y - H / 2) * 0.4, y);
      g.lineTo(-10, H); g.closePath(); g.fill();
      g.fillStyle = P[0]; for (let i = 0; i < 40; i++) { const y = Math.random() * H; g.globalAlpha = 0.8; g.fillRect(front + Math.random() * 10 - 6, y, 2 + Math.random() * 3, 2); }
      g.globalAlpha = 1; g.restore();
    }, finish);
  };

  /* ---------- 테마 전용 채우기 추가분 (테마마다 정답 3 · 오답 3) ---------- */
  const rr = (a, b) => a + Math.random() * (b - a);
  const pick = (P) => P[(Math.random() * P.length) | 0];
  function heart(g, x, y, s) { g.beginPath(); g.moveTo(x, y + s * 0.3); g.bezierCurveTo(x, y, x - s * 0.5, y, x - s * 0.5, y + s * 0.3); g.bezierCurveTo(x - s * 0.5, y + s * 0.6, x, y + s * 0.8, x, y + s); g.bezierCurveTo(x, y + s * 0.8, x + s * 0.5, y + s * 0.6, x + s * 0.5, y + s * 0.3); g.bezierCurveTo(x + s * 0.5, y, x, y, x, y + s * 0.3); g.fill(); }
  // 흩어진 조각이 각자 시각에 나타나 자라는 공통 틀
  function pieces(n, make, draw, dur) {
    return (g, W, H, P, finish) => { const A = Array.from({ length: n(W, H) }, () => make(W, H, P)); animate(g, W, H, P, dur || 1050, (t) => { for (const a of A) { const e = (t - a.d) / (a.len || 0.3); if (e <= 0) continue; draw(g, a, Math.min(1, e), t, W, H, P); } }, finish); };
  }
  Object.assign(METHODS, {
    // 매트릭스
    mxCode(g, W, H, P, finish) { const fs = 9, rows = Math.ceil(H / fs); const lines = Array.from({ length: rows }, () => Array.from({ length: Math.ceil(W / 5.5) }, mxg).join('')); animate(g, W, H, P, 1000, (t) => { g.font = fs + 'px monospace'; g.textBaseline = 'top'; const k = t * rows * 1.4; for (let r = 0; r < rows; r++) { const e = Math.min(1, Math.max(0, k - r)); if (!e) continue; g.fillStyle = r === Math.floor(k) ? P[0] : P[2]; g.fillText(lines[r].slice(0, Math.floor(lines[r].length * e)), 0, r * fs); } }, finish); },
    mxGrid: pieces((W, H) => Math.ceil(W / 8) * Math.ceil(H / 8), (() => { let i = 0; return (W) => { const c = Math.ceil(W / 8); const x = (i % c) * 8, y = Math.floor(i / c) * 8; i = (i + 1) % 100000; return { x, y, d: Math.random() * 0.7, ch: mxg() }; }; })(), (g, a, e, t, W, H, P) => { g.fillStyle = e < 1 ? P[0] : P[2]; g.globalAlpha = 0.4 + e * 0.6; g.fillRect(a.x, a.y, 7, 7); g.globalAlpha = 1; }),
    mxScan(g, W, H, P, finish) { animate(g, W, H, P, 950, (t) => { const y = easeIO(t) * (H + 10); g.fillStyle = P[2]; g.fillRect(0, 0, W, y); g.fillStyle = P[0]; g.fillRect(0, y - 2, W, 3); g.font = '9px monospace'; for (let i = 0; i < 25; i++) g.fillText(mxg(), Math.random() * W, y - 2 - Math.random() * 10); }, finish); },
    mxCorrupt: pieces((W, H) => Math.round(W * H / 140), () => ({ x: Math.random(), y: Math.random(), w: rr(6, 30), h: rr(3, 12), d: Math.random() * 0.75, len: 0.15 }), (g, a, e, t, W, H, P) => { g.fillStyle = Math.random() < 0.2 ? P[0] : P[2]; g.fillRect(a.x * W + (1 - e) * rr(-8, 8), a.y * H, a.w, a.h); }),
    mxStatic(g, W, H, P, finish) { animate(g, W, H, P, 900, (t) => { const n = Math.round(W * H / 6 * t); for (let i = 0; i < n; i++) { g.fillStyle = pick(P); g.fillRect(Math.random() * W, Math.random() * H, 2, 2); } }, finish); },
    mxDenied(g, W, H, P, finish) { const txt = 'ACCESS DENIED // ERROR 0x00 // '; animate(g, W, H, P, 1000, (t) => { g.font = 'bold 10px monospace'; g.textBaseline = 'top'; g.fillStyle = P[2]; g.globalAlpha = t; g.fillRect(0, 0, W, H); g.globalAlpha = 1; const rows = Math.ceil(H / 11); for (let r = 0; r < rows; r++) { if (r > t * rows * 1.5) break; g.fillStyle = r % 2 ? P[0] : P[3]; g.fillText(txt.repeat(8).slice((r * 3) % 10, (r * 3) % 10 + Math.floor(W / 6 * Math.min(1, t * 2))), 0, r * 11); } }, finish); },
    // 디어 OS
    dearHearts: pieces((W, H) => Math.round(W * H / 110), (W, H, P) => ({ x: Math.random() * W, y: Math.random() * H - 6, s: rr(7, 16), d: Math.random() * 0.7, c: pick(P) }), (g, a, e) => { g.fillStyle = a.c; const p = e < 1 ? e * (1.3 - 0.3 * e) : 1; heart(g, a.x, a.y + (1 - e) * 6, a.s * p * 1.5); }),
    dearBubbles: pieces((W, H) => Math.round(W * H / 120), (W, H, P) => ({ x: Math.random() * W, y: Math.random() * H, r: rr(5, 14), d: Math.random() * 0.7, c: pick(P) }), (g, a, e) => { g.fillStyle = a.c; g.beginPath(); g.arc(a.x, a.y, a.r * e * 1.5, 0, 6.28); g.fill(); g.fillStyle = '#FFFFFF'; g.globalAlpha = 0.5 * (1 - e * 0.5); g.beginPath(); g.arc(a.x - a.r * 0.4 * e, a.y - a.r * 0.4 * e, a.r * 0.25 * e, 0, 6.28); g.fill(); g.globalAlpha = 1; }),
    dearRibbon(g, W, H, P, finish) { const n = 4; animate(g, W, H, P, 1050, (t) => { for (let i = 0; i < n; i++) { const e = Math.min(1, Math.max(0, (t - i * 0.12) / 0.55)); g.fillStyle = P[(i % 2) ? 1 : 2]; g.beginPath(); const y0 = (i / n) * H - 4, h = H / n + 8; g.moveTo(0, y0); for (let x = 0; x <= W * e; x += 6) g.lineTo(x, y0 + Math.sin(x * 0.06 + i) * 3); for (let x = W * e; x >= 0; x -= 6) g.lineTo(x, y0 + h + Math.sin(x * 0.06 + i) * 3); g.fill(); } }, finish); },
    dearTears: pieces((W, H) => Math.round(W / 4), (W, H, P) => ({ x: Math.random() * W, d: Math.random() * 0.6, len: 0.35, land: rr(0.2, 1.05) * H, c: pick(P), r: rr(3, 7) }), (g, a, e) => { const y = -8 + (a.land + 8) * e; g.fillStyle = a.c; g.beginPath(); g.moveTo(a.x, y - a.r * 1.6); g.quadraticCurveTo(a.x + a.r, y, a.x, y + a.r); g.quadraticCurveTo(a.x - a.r, y, a.x, y - a.r * 1.6); g.fill(); if (e >= 1) { g.beginPath(); g.ellipse(a.x, a.land, a.r * 2, a.r * 0.8, 0, 0, 6.28); g.fill(); } }),
    dearGingham(g, W, H, P, finish) { animate(g, W, H, P, 950, (t) => { const c = 8; g.globalAlpha = Math.min(1, t * 1.3) * 0.7; g.fillStyle = P[1]; for (let x = 0; x < W; x += c * 2) g.fillRect(x, 0, c, H * Math.min(1, t * 1.6)); g.fillStyle = P[2]; for (let y = 0; y < H; y += c * 2) g.fillRect(0, y, W * Math.min(1, Math.max(0, t * 1.6 - 0.3)), c); g.globalAlpha = 1; }, finish); },
    dearScribble: strokes((W, H) => { const a = []; const n = Math.max(12, Math.round(W / 14)); for (let i = 0; i <= n; i++) a.push([(i / n) * W + rr(-5, 5), i % 2 ? H + 3 : -3]); return a; }, { width: () => 7, bristles: 6, alpha: 0.85, dur: 1100 }),
    // 올드맥
    macBrush: strokes((W, H) => zig(5, W, H, 4), { width: (W, H) => H / 2.8, bristles: 3, alpha: 1, dur: 1000 }),
    macBucket(g, W, H, P, finish) { const px = Math.random() * W, py = H / 2, B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]; animate(g, W, H, P, 950, (t) => { const R = easeIO(t) * (W + H); g.fillStyle = P[2]; for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) { const d = Math.abs(x - px) + Math.abs(y - py) * 2; if (d < R - 12 || (d < R && B[((y / 2) % 4) * 4 + ((x / 2) % 4)] < 8)) g.fillRect(x, y, 2, 2); } }, finish); },
    macStripes(g, W, H, P, finish) { animate(g, W, H, P, 900, (t) => { g.fillStyle = P[2]; for (let y = 0, i = 0; y < H; y += 3, i++) { const e = Math.min(1, Math.max(0, t * 2 - (i % 2) * 0.6)); g.fillRect(i % 2 ? W * (1 - e) : 0, y, W * e, 2); } }, finish); },
    macCrossHatch(g, W, H, P, finish) { animate(g, W, H, P, 950, (t) => { g.strokeStyle = P[2]; g.lineWidth = 2; const e = easeIO(t); g.beginPath(); for (let x = 0; x < W * e; x += 6) { g.moveTo(x, 0); g.lineTo(x, H); } for (let y = 0; y < H * Math.min(1, e * 1.5); y += 6) { g.moveTo(0, y); g.lineTo(W, y); } g.stroke(); }, finish); },
    macChecker(g, W, H, P, finish) { animate(g, W, H, P, 900, (t) => { g.fillStyle = P[2]; const c = 4; for (let y = 0, r = 0; y < H; y += c, r++) { if (r / (H / c) > t * 1.4) break; for (let x = (r % 2) * c; x < W; x += c * 2) g.fillRect(x, y, c, c); } }, finish); },
    macEraser(g, W, H, P, finish) { const path = zig(4, W, H, 0); animate(g, W, H, P, 1000, (t) => { const k = t * (path.length - 1), i = Math.min(path.length - 2, Math.floor(k)), f = k - i; g.fillStyle = P[2]; for (let j = 0; j <= i; j++) { const [x0, y0] = path[j]; const [x1, y1] = path[j + 1]; const ff = j < i ? 1 : f; const steps = 30; for (let s2 = 0; s2 <= steps * ff; s2++) { const u = s2 / steps; g.fillRect(x0 + (x1 - x0) * u - 10, y0 + (y1 - y0) * u - 8, 20, 16); } } }, finish); },
    // 윈도 95
    winCards: pieces((W, H) => 9, (W, H, P) => ({ x0: rr(0, W), d: Math.random() * 0.4, len: 0.55, c: pick(P), vx: rr(-1, 1) }), (g, a, e, t, W, H) => { for (let k = 0; k < 14 * e; k++) { const u = k / 14; const x = a.x0 + a.vx * W * 0.4 * u, y = H - Math.abs(Math.cos(u * 9)) * H * (1 - u * 0.7) - 14; g.fillStyle = a.c; g.fillRect(x, y, 16, 22); g.fillStyle = '#FFFFFF'; g.fillRect(x + 1, y + 1, 14, 2); } }),
    winPipes(g, W, H, P, finish) { const seg = Array.from({ length: 5 }, (_, i) => ({ y: ((i + 0.5) / 5) * H, c: P[i % P.length], d: i * 0.08 })); animate(g, W, H, P, 1000, (t) => { for (const s2 of seg) { const e = Math.min(1, Math.max(0, (t - s2.d) / 0.6)); const gr = g.createLinearGradient(0, s2.y - 6, 0, s2.y + 6); gr.addColorStop(0, '#FFFFFF'); gr.addColorStop(0.4, s2.c); gr.addColorStop(1, '#000000'); g.fillStyle = gr; g.fillRect(0, s2.y - H / 10 - 2, W * e, H / 5 + 4); } }, finish); },
    winWipe(g, W, H, P, finish) { const B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]; animate(g, W, H, P, 900, (t) => { g.fillStyle = P[2]; for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) { const th = (x / W) * 12 + B[((y / 2) % 4) * 4 + ((x / 2) % 4)] * 0.25; if (th < t * 17) g.fillRect(x, y, 2, 2); } }, finish); },
    winError: pieces((W, H) => Math.round(W * H / 260), (W, H) => ({ x: Math.random() * W, y: Math.random() * H, d: Math.random() * 0.7, len: 0.2 }), (g, a, e, t, W, H, P) => { const r = 9 * e; g.fillStyle = P[2]; g.beginPath(); g.arc(a.x, a.y, r, 0, 6.28); g.fill(); g.strokeStyle = '#FFFFFF'; g.lineWidth = 2; g.beginPath(); g.moveTo(a.x - r * 0.4, a.y - r * 0.4); g.lineTo(a.x + r * 0.4, a.y + r * 0.4); g.moveTo(a.x + r * 0.4, a.y - r * 0.4); g.lineTo(a.x - r * 0.4, a.y + r * 0.4); g.stroke(); }),
    winHourglass(g, W, H, P, finish) { animate(g, W, H, P, 1050, (t) => { const top = H * 0.5 * (1 - t), bot = H * t; g.fillStyle = P[1]; g.fillRect(0, 0, W, top); g.fillStyle = P[2]; g.fillRect(0, H - bot, W, bot); g.fillStyle = P[3]; for (let x = W * 0.05; x < W; x += W / 8) g.fillRect(x, top, 2, H - bot - top); }, finish); },
    winBSOD(g, W, H, P, finish) { animate(g, W, H, P, 950, (t) => { g.fillStyle = P[2]; g.fillRect(0, 0, W * Math.min(1, t * 3), H); g.fillStyle = '#FFFFFF'; const rows = Math.floor(H / 8); for (let r = 0; r < rows; r++) { const len = ((r * 37) % 50 + 30) / 100 * W * Math.min(1, Math.max(0, t * 2 - r * 0.15)); g.fillRect(6, 4 + r * 8, len, 3); } }, finish); },
    // 자연
    flowerBloom: pieces((W, H) => Math.round(W * H / 220), (W, H, P) => ({ x: Math.random() * W, y: Math.random() * H, r: rr(6, 12), d: Math.random() * 0.65, len: 0.35, c: pick(P), rot: Math.random() * 6 }), (g, a, e, t, W, H, P) => { g.fillStyle = a.c; for (let k = 0; k < 5; k++) { const ang = a.rot + k * 1.256; g.beginPath(); g.ellipse(a.x + Math.cos(ang) * a.r * 0.6 * e, a.y + Math.sin(ang) * a.r * 0.6 * e, a.r * 0.55 * e, a.r * 0.3 * e, ang, 0, 6.28); g.fill(); } g.fillStyle = P[0]; g.beginPath(); g.arc(a.x, a.y, a.r * 0.25 * e, 0, 6.28); g.fill(); }),
    grassGrow: pieces((W) => Math.round(W / 2.2), (W, H, P) => ({ x: Math.random() * W, h: rr(0.6, 1.4), d: Math.random() * 0.5, len: 0.45, c: pick(P), bend: rr(-8, 8) }), (g, a, e, t, W, H) => { g.strokeStyle = a.c; g.lineWidth = 3; g.beginPath(); g.moveTo(a.x, H); g.quadraticCurveTo(a.x + a.bend * 0.5, H - H * a.h * e * 0.5, a.x + a.bend * e, H - H * a.h * e); g.stroke(); }),
    sunRays(g, W, H, P, finish) { const n = 14; animate(g, W, H, P, 1000, (t) => { for (let i = 0; i < n; i++) { const a0 = (i / n) * Math.PI * 0.5, a1 = a0 + Math.PI * 0.5 / n * Math.min(1, t * 1.5); g.fillStyle = P[i % 2 ? 1 : 2]; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, (W + H) * easeIO(t) * 1.2, a0, a1); g.closePath(); g.fill(); } }, finish); },
    rainDrops: pieces((W, H) => Math.round(W * H / 70), (W, H, P) => ({ x: Math.random() * W, y: Math.random() * H, d: Math.random() * 0.75, len: 0.18, c: pick(P) }), (g, a, e) => { g.strokeStyle = a.c; g.lineWidth = 1.5; g.beginPath(); g.moveTo(a.x - 3 + 3 * e, a.y - 14 + 14 * e); g.lineTo(a.x, a.y); g.stroke(); if (e >= 1) { g.fillStyle = a.c; g.beginPath(); g.ellipse(a.x, a.y, 5, 2.5, 0, 0, 6.28); g.fill(); } }),
    mudSplat: seep((x, y, W, H, n) => n(x * 0.06, y * 0.06) * W * 0.6 + Math.abs(y - H / 2) * 0.5, { soft: 0.05, rim: true, dur: 1000 }),
    thornVines: strokes((W, H) => { const a = []; for (let x = -5; x <= W + 5; x += 9) a.push([x, H / 2 + ((x / 9) % 2 ? -1 : 1) * H * 0.45]); return a; }, { width: (W, H) => H * 0.5, bristles: 10, alpha: 0.9, dur: 1000 }),
    // 해안가
    bubblesUp: pieces((W, H) => Math.round(W * H / 100), (W, H, P) => ({ x: Math.random() * W, y: Math.random() * H, r: rr(3, 10), d: Math.random() * 0.7, len: 0.35, c: pick(P) }), (g, a, e, t, W, H) => { const y = a.y + (1 - e) * 20; g.fillStyle = a.c; g.beginPath(); g.arc(a.x, y, a.r * e * 1.5, 0, 6.28); g.fill(); g.strokeStyle = '#FFFFFF'; g.globalAlpha = 0.6; g.lineWidth = 1; g.beginPath(); g.arc(a.x - a.r * 0.3, y - a.r * 0.3, a.r * 0.4 * e, 3.5, 5); g.stroke(); g.globalAlpha = 1; }),
    sandRipple(g, W, H, P, finish) { animate(g, W, H, P, 1000, (t) => { const n = 6; for (let i = 0; i < n; i++) { const e = Math.min(1, Math.max(0, t * 1.6 - i * 0.1)); g.fillStyle = P[i % 2 ? 1 : 2]; g.beginPath(); const y0 = (i / n) * H; g.moveTo(0, y0); for (let x = 0; x <= W; x += 5) g.lineTo(x, y0 + Math.sin(x * 0.08 + i) * 3); g.lineTo(W, y0 + (H / n + 4) * e); g.lineTo(0, y0 + (H / n + 4) * e); g.fill(); } }, finish); },
    tideIn(g, W, H, P, finish) { animate(g, W, H, P, 1100, (t) => { for (let k = 0; k < 3; k++) { const e = Math.min(1, Math.max(0, t * 1.4 - k * 0.15)); const front = e * (W + 40) - 20; g.fillStyle = P[[1, 4, 2][k]]; g.beginPath(); g.moveTo(-5, 0); for (let y = 0; y <= H; y += 3) g.lineTo(front + Math.sin(y * 0.25 + t * 10 + k) * 5, y); g.lineTo(-5, H); g.fill(); } }, finish); },
    stormRain(g, W, H, P, finish) { const L = Array.from({ length: Math.round(W * H / 40) }, () => ({ x: Math.random() * (W + H), y: Math.random() * H, d: Math.random() * 0.7 })); animate(g, W, H, P, 950, (t) => { g.fillStyle = P[3]; g.globalAlpha = t * 0.8; g.fillRect(0, 0, W, H); g.globalAlpha = 1; g.strokeStyle = P[0]; g.lineWidth = 1.2; g.beginPath(); for (const l of L) { if (t < l.d) continue; g.moveTo(l.x - l.y * 0.5, l.y); g.lineTo(l.x - l.y * 0.5 - 6, l.y + 10); } g.stroke(); }, finish); },
    foamBurst: pieces((W, H) => Math.round(W * H / 90), (W, H, P) => { const side = Math.random() < 0.5; return { x: side ? rr(0, W * 0.4) : rr(W * 0.6, W), y: Math.random() * H, r: rr(3, 11), d: (side ? 0 : 0.1) + Math.random() * 0.6, len: 0.25, c: pick(P) }; }, (g, a, e) => { g.strokeStyle = a.c; g.fillStyle = a.c; g.globalAlpha = 0.85; g.beginPath(); g.arc(a.x, a.y, a.r * e * 1.6, 0, 6.28); g.fill(); g.globalAlpha = 1; }),
    whirlpool(g, W, H, P, finish) { animate(g, W, H, P, 1050, (t) => { const cx = W / 2, cy = H / 2, R = Math.hypot(W, H) / 2; for (let k = 0; k < 4; k++) { g.strokeStyle = P[k % P.length]; g.lineWidth = H * 0.35; g.beginPath(); for (let a = 0; a < t * 18; a += 0.15) { const r = R * (1 - a / 18) + 2; const x = cx + Math.cos(a + k * 1.57) * r * 1.6, y = cy + Math.sin(a + k * 1.57) * r * 0.5; a ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); } }, finish); },
  });
  /* ---------- 복수극 필름 (P: 0 밝은 노랑, 1 크림, 2 노랑/핏빛 바탕, 3 검정/검붉은색, 4 진노랑/주황) ---------- */
  // 정답: 칼이 대각선으로 베고, 벤 자리부터 노란 화면이 벌어진다
  METHODS.reelSlash = function (g, W, H, P, finish) {
    const ang = -Math.atan2(H, W) * (0.6 + Math.random() * 0.5), L = Math.hypot(W, H) * 1.6;
    animate(g, W, H, P, 900, (t) => {
      const cut = Math.min(1, t / 0.22), open = easeIO(Math.max(0, (t - 0.18) / 0.82)), th = open * Math.hypot(W, H) * 1.1;
      g.save(); g.translate(W / 2, H / 2); g.rotate(ang);
      g.fillStyle = P[2]; g.fillRect(-L / 2, -th / 2, L, th);
      g.fillStyle = P[3]; g.fillRect(-L / 2, -th / 2 - 3, L, 3); g.fillRect(-L / 2, th / 2, L, 3);
      g.globalAlpha = 1 - open * 0.9; g.fillStyle = '#FFFFFF'; g.fillRect(-L / 2, -1.5, L * cut, 3);
      g.globalAlpha = 0.5 * (1 - open); g.fillStyle = P[0]; g.fillRect(-L / 2, -6, L * cut, 12);
      g.restore(); g.globalAlpha = 1;
    }, finish);
  };
  // 정답: 노랑·검정 경고 줄무늬가 밀려 들어온 뒤 노랗게 채워진다
  METHODS.reelStripe = function (g, W, H, P, finish) {
    const sw = 12;
    animate(g, W, H, P, 950, (t) => {
      const front = easeIO(t) * (W + 30);
      g.save(); g.beginPath(); g.rect(0, 0, front, H); g.clip();
      for (let x = -H - sw * 2, k = 0; x < W + H; x += sw, k++) {
        const o = t * 40;
        g.fillStyle = k % 2 ? P[3] : P[2];
        g.beginPath(); g.moveTo(x + o, H); g.lineTo(x + sw + o, H); g.lineTo(x + sw + H + o, 0); g.lineTo(x + H + o, 0); g.closePath(); g.fill();
      }
      g.restore();
    }, finish);
  };
  // 정답: 검게 어두워졌다가 조리개가 동그랗게 열리며 노란 화면
  METHODS.reelIris = function (g, W, H, P, finish) {
    const cx = W * (0.25 + Math.random() * 0.5);
    animate(g, W, H, P, 1000, (t) => {
      g.globalAlpha = Math.min(1, t * 5) * 0.9; g.fillStyle = P[3]; g.fillRect(0, 0, W, H); g.globalAlpha = 1;
      const R = easeIO(Math.max(0, (t - 0.12) / 0.88)) * Math.hypot(W, H);
      if (R <= 0) return;
      g.fillStyle = P[2]; g.beginPath(); g.arc(cx, H / 2, R, 0, 6.283); g.fill();
      g.strokeStyle = P[1]; g.lineWidth = 3; g.stroke();
    }, finish);
  };
  // 정답: 위아래 검은 띠(시네마스코프)가 닫혔다가 가운데부터 노랗게 열린다
  METHODS.reelCard = function (g, W, H, P, finish) {
    animate(g, W, H, P, 1000, (t) => {
      const close = easeIO(Math.min(1, t / 0.4)) * H / 2;
      g.fillStyle = P[3]; g.fillRect(0, 0, W, close); g.fillRect(0, H - close, W, close);
      const open = easeIO(Math.max(0, (t - 0.35) / 0.65));
      if (open > 0) { const w = open * W; g.fillStyle = P[2]; g.fillRect(W / 2 - w / 2, 0, w, H); g.fillStyle = P[1]; g.fillRect(W / 2 - w / 2 - 2, 0, 2, H); g.fillRect(W / 2 + w / 2, 0, 2, H); }
    }, finish);
  };
  // 오답: 핏방울이 튀어 번진다
  METHODS.reelSplatter = function (g, W, H, P, finish) {
    const B = Array.from({ length: 10 }, () => ({ x: Math.random() * W, y: Math.random() * H, r: 5 + Math.random() * Math.max(W, H) * 0.32, d: Math.random() * 0.35,
      s: Array.from({ length: 7 }, () => ({ a: Math.random() * 6.283, k: 1 + Math.random() * 0.9, r: 1 + Math.random() * 3 })) }));
    animate(g, W, H, P, 900, (t) => {
      for (const b of B) {
        const e = Math.max(0, Math.min(1, (t - b.d) / 0.5)); if (!e) continue;
        const r = b.r * (1 - Math.pow(1 - e, 3));
        g.fillStyle = P[2]; g.beginPath(); g.arc(b.x, b.y, r, 0, 6.283); g.fill();
        g.fillStyle = P[3]; for (const s of b.s) { g.beginPath(); g.arc(b.x + Math.cos(s.a) * r * s.k, b.y + Math.sin(s.a) * r * s.k * 0.6, s.r * e, 0, 6.283); g.fill(); }
      }
    }, finish);
  };
  // 오답: 필름이 영사기 열에 타들어 가듯 구멍이 번진다
  METHODS.reelBurn = function (g, W, H, P, finish) {
    const cx = Math.random() * W, cy = Math.random() * H;
    animate(g, W, H, P, 1000, (t) => {
      const R = easeIO(t) * Math.hypot(W, H) * 1.15; if (R < 1) return;
      const gr = g.createRadialGradient(cx, cy, 0, cx, cy, R);
      gr.addColorStop(0, P[2]); gr.addColorStop(0.6, P[1]); gr.addColorStop(0.8, P[4]); gr.addColorStop(0.9, P[3]); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
    }, finish);
  };
  // 오답: 스크래치가 긁히고 화면이 깜빡이다 붉게 물든다
  METHODS.reelScratch = function (g, W, H, P, finish) {
    animate(g, W, H, P, 850, (t) => {
      g.globalAlpha = Math.min(1, t * 1.2) * (Math.random() < 0.3 ? 0.5 : 0.92); g.fillStyle = P[2]; g.fillRect(0, 0, W, H); g.globalAlpha = 1;
      for (let i = 0; i < 5; i++) { g.fillStyle = Math.random() < 0.5 ? P[4] : P[3]; g.fillRect(Math.random() * W, 0, 1 + Math.random() * 1.5, H); }
      g.fillStyle = P[3]; for (let i = 0; i < 24; i++) g.fillRect(Math.random() * W, Math.random() * H, 2, 2);
    }, finish);
  };
  // 오답: 분할 화면 — 왼쪽은 위에서, 오른쪽은 아래에서 붉은 화면이 밀려와 맞물린다
  METHODS.reelSplit = function (g, W, H, P, finish) {
    animate(g, W, H, P, 900, (t) => {
      const e = easeIO(t);
      g.fillStyle = P[2]; g.fillRect(0, -H + e * H, W / 2, H);
      g.fillStyle = P[1]; g.fillRect(W / 2, H - e * H, W / 2, H);
      g.fillStyle = P[3]; g.fillRect(W / 2 - 1.5, 0, 3, H * e);
    }, finish);
  };

  // 아이폰: 광택 있는 진행 막대가 왼쪽에서 오른쪽으로 부드럽게 차오른다
  function iosBar(g, W, H, P, finish, dur) {
    animate(g, W, H, P, dur, (t) => {
      const w = easeIO(t) * W;
      g.fillStyle = P[2]; g.fillRect(0, 0, w, H);
      g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(0, 0, w, H / 2);
      g.fillStyle = P[0]; g.fillRect(Math.max(0, w - 3), 0, 3, H);
    }, finish);
  }
  METHODS.iosOk = (g, W, H, P, finish) => iosBar(g, W, H, P, finish, 700);
  METHODS.iosNo = (g, W, H, P, finish) => iosBar(g, W, H, P, finish, 500);

  // 테마마다 정답 1가지 · 오답 1가지로 고정
  const THEME_FX = {
    matrix: { ok: ['mxScan'], no: ['mxGlitch'] },
    dear: { ok: ['dearHearts'], no: ['dearStitch'] },
    mac: { ok: ['macDither'], no: ['macCrossHatch'] },
    win: { ok: ['winProgress'], no: ['winError'] },
    nature: { ok: ['leafGrow'], no: ['leafFall'] },
    coast: { ok: ['waveRise'], no: ['tideCrash'] },
    ios: { ok: ['iosOk'], no: ['iosNo'] },
    reel: { ok: ['reelSlash'], no: ['reelSplatter'] },
    noir: { ok: ['reelCard'], no: ['reelBurn'] },
    veil: { ok: ['reelIris'], no: ['reelSplit'] },
  };
  const THEMED = new Set(Object.values(THEME_FX).flatMap((x) => x.ok.concat(x.no)));
  const lastThemed = { ok: null, no: null };
  function pickThemed(list, kind) { let m; do { m = list[(Math.random() * list.length) | 0]; } while (list.length > 1 && m === lastThemed[kind]); lastThemed[kind] = m; return m; }
  // 고를 목록: 픽셀(70패턴)은 4칸, 나머지 15가지는 1칸씩
  const METHOD_POOL = ['pixel', 'pixel', 'pixel', 'pixel', ...Object.keys(METHODS).filter((k) => !THEMED.has(k))];

  // 채도 맞추기: 팔레트의 모든 색을 기본색(P[2])과 같은 채도로 바꾼다(색상·밝기는 유지).
  function rgbHsl([r, g, b]) { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; let h = 0, s = 0;
    if (mx !== mn) { const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h /= 6; } return [h, s, l]; }
  function hslHex([h, s, l]) { const f = (n) => { const k = (n + h * 12) % 12, a = s * Math.min(l, 1 - l); const c = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); return Math.round(c * 255).toString(16).padStart(2, '0'); }; return '#' + f(0) + f(8) + f(4); }
  function unifySat(pal) {
    if (!pal[2]) return pal;
    const base = rgbHsl(hexRgb(pal[2]));
    return pal.map((c) => { const h = rgbHsl(hexRgb(c)); return hslHex([h[0], base[1] * 0.55, h[2]]); });   // 채도 낮춤
  }

  function play(btn, kind) {
    if (btn.dataset.pix) return;
    btn.dataset.pix = '1';
    if (reduce) return;
    const r = btn.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const cv = document.createElement('canvas');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
    cv.className = 'pix-ok-cv pix-back';
    btn.classList.add('pix-run');
    btn.appendChild(cv);
    // 두 겹: 뒤층(cv)이 먼저 차고, 앞층(front)이 조금 늦게 따라오며 깊이감을 만든다
    const front = document.createElement('canvas');
    front.width = cv.width; front.height = cv.height;
    front.className = 'pix-ok-cv pix-front';
    btn.appendChild(front);
    const fg = front.getContext('2d'), queue = [], LAG = 130;
    (function follow(now) {
      if (!front.isConnected) return;
      const snap = document.createElement('canvas');
      snap.width = cv.width; snap.height = cv.height;
      if (cv.isConnected) { snap.getContext('2d').drawImage(cv, 0, 0); queue.push([now, snap]); }
      let show = null;
      while (queue.length && now - queue[0][0] >= LAG) show = queue.shift()[1];
      if (show) { fg.clearRect(0, 0, front.width, front.height); fg.drawImage(show, 0, 0); }
      requestAnimationFrame(follow);
    })(performance.now());
    const g = cv.getContext('2d');
    g.scale(dpr, dpr);
    const W = r.width, H = r.height;
    const cssPal = getComputedStyle(btn).getPropertyValue(kind === 'ok' ? '--ok-pix' : '--no-pix').split(',').map((x) => x.trim()).filter(Boolean);
    const P = unifySat(cssPal.length ? cssPal : PAL[kind]);
    const finish = () => setTimeout(() => {
      btn.classList.remove('pix-run');
      for (const c of [cv, front]) { c.style.transition = 'opacity .35s'; c.style.opacity = '0'; }
      setTimeout(() => { cv.remove(); front.remove(); }, 380);
    }, 140 + LAG);
    // 채우는 방법: 픽셀(70패턴) 또는 그라데이션·물 스밈·그림 그리기 계열 중 하나 (직전과 다르게)
    let mi; if (forcedMethod != null) { mi = forcedMethod; forcedMethod = null; } else do { mi = (Math.random() * METHOD_POOL.length) | 0; } while (METHOD_POOL.length > 1 && METHOD_POOL[mi] === lastMethod);
    let method = METHOD_POOL[mi]; lastMethod = method;
    const root = document.documentElement, variant = root.getAttribute('data-variant') || '';
    const key = variant.includes('veil') ? 'veil' : variant.includes('noir') ? 'noir' : root.getAttribute('data-theme');
    const tfx = THEME_FX[key];
    if (tfx) method = forcedThemed && tfx[kind].includes(forcedThemed) ? forcedThemed : pickThemed(tfx[kind], kind);
    forcedThemed = null;
    forcedMx = false;
    if (method !== 'pixel') { btn.dataset.pixPattern = method; METHODS[method](g, W, H, P, finish); return; }
    // 3px 격자 칸을 빠짐없이 채운다. 채우는 순서·날아오는 방향은 70가지 패턴 중 하나(직전과 겹치지 않게).
    const S = 2;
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
      finish();
    }
    requestAnimationFrame(frame);
  }

  window.PIXOK = { forceMx: (name) => { forcedMx = true; forcedThemed = name || null; }, themed: () => JSON.parse(JSON.stringify(THEME_FX)), methods: () => METHOD_POOL.slice(), forceMethod: (name) => { forcedMethod = METHOD_POOL.indexOf(name); lastMethod = null; }, play, count: () => PATTERNS.length, sizes: () => SIZE_MODES.length, force: (i) => { lastPattern = -1; forced = i; } };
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
    if (window.FEEDBACK) window.FEEDBACK.grade(no ? 'no' : 'ok');
  });
  function start() { const v = view(); if (v) mo.observe(v, { childList: true, subtree: true }); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
