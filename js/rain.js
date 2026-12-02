/* 디지털 레인 (DESIGN.md §5.2)
 * - 천천히 내리되 부드럽게: 화면은 30fps 로 다시 그리고, 빗줄기 머리는 칸 단위가 아니라 소수점 위치로 움직인다.
 *   글자는 격자에 고정되어 있고 밝기만 머리 위치에 따라 연속으로 바뀌므로 뚝뚝 끊기지 않는다.
 * - 글자는 미리 그려 둔 글자판(아틀라스)에서 drawImage 로 찍어 매 프레임 글꼴 그리기 비용을 없앴다.
 * - GPU 부담을 줄이려고 캔버스는 CPU(소프트웨어)로 그린다(willReadFrequently). 레티나에서는 2배 해상도로 선명하게.
 * - 작업표시줄 버튼으로 멈춤/재생, 화면 숨김 시 정지, reduced-motion 이면 정적 한 프레임. */
(function () {
  const canvas = document.getElementById('rain');
  if (!canvas || !canvas.getContext) return;
  const ctx = canvas.getContext('2d', { alpha: true, willReadFrequently: true });
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const GLYPHS = 'ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ0123456789ABCDEFZ:.=*+-<>';
  const FONT = 14;           // 칸 크기(CSS px)
  const FPS = 30;            // 화면 갱신 (부드러움)
  const SPEED_MIN = 3.5;     // 빗줄기 속도: 초당 칸 수 (천천히)
  const SPEED_MAX = 7;
  const TRAIL_MIN = 12;      // 꼬리 길이(칸)
  const TRAIL_MAX = 26;
  const PAUSE_KEY = 'study-rain-paused';
  let paused = false;
  try { paused = localStorage.getItem(PAUSE_KEY) === '1'; } catch (e) { /* 저장 불가 */ }
  const btn = document.getElementById('dmRain');

  let dpr = 1, cols = 0, rows = 0, W = 0, H = 0;
  let streams = [];          // 열마다 { y(머리 위치, 칸), v(칸/초), len }
  let cells = [];            // 열마다 칸별 글자 번호
  let raf = 0, last = 0, acc = 0;
  let headColor = '#D8FFE0';
  let trailColor = '#00FF41';
  let atlasTrail = null, atlasHead = null, cellPx = FONT;

  function readPalette() {
    const cs = getComputedStyle(document.documentElement);
    trailColor = cs.getPropertyValue('--matrix-phosphor').trim() || '#00FF41';
    headColor = cs.getPropertyValue('--matrix-bloom').trim() || '#D8FFE0';
    buildAtlas();
  }

  /* 글자판: 모든 글자를 한 줄로 미리 그려 둔다 (꼬리색·머리색 2장) */
  function makeAtlas(color) {
    const a = document.createElement('canvas');
    a.width = cellPx * GLYPHS.length;
    a.height = cellPx;
    const g = a.getContext('2d');
    g.font = '700 ' + Math.round(FONT * dpr) + 'px "JetBrains Mono", monospace';
    g.textBaseline = 'top';
    g.fillStyle = color;
    for (let i = 0; i < GLYPHS.length; i++) g.fillText(GLYPHS[i], i * cellPx, Math.round(dpr));
    return a;
  }
  function buildAtlas() {
    cellPx = Math.round(FONT * dpr);
    atlasTrail = makeAtlas(trailColor);
    atlasHead = makeAtlas(headColor);
  }

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function newStream(top) {
    return { y: top ? rnd(-rows, 0) : rnd(-30, -2), v: rnd(SPEED_MIN, SPEED_MAX), len: Math.round(rnd(TRAIL_MIN, TRAIL_MAX)) };
  }
  function randGlyph() { return (Math.random() * GLYPHS.length) | 0; }

  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    cols = Math.ceil(W / FONT);
    rows = Math.ceil(H / FONT) + 1;
    streams = Array.from({ length: cols }, () => newStream(true));
    cells = Array.from({ length: cols }, () => Array.from({ length: rows }, randGlyph));
    buildAtlas();
    draw();
  }

  function update(dt) {
    for (let i = 0; i < cols; i++) {
      const s = streams[i];
      s.y += s.v * dt;
      if (s.y - s.len > rows) streams[i] = newStream(false);
    }
    // 가끔 글자 바꾸기 (살아 있는 느낌)
    const flips = Math.max(1, (cols * rows * 0.6 * dt) | 0);
    for (let k = 0; k < flips; k++) {
      const c = (Math.random() * cols) | 0, r = (Math.random() * rows) | 0;
      cells[c][r] = randGlyph();
    }
  }

  function draw() {
    if (!atlasTrail) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < cols; i++) {
      const s = streams[i];
      const head = s.y;
      const top = Math.max(0, Math.floor(head - s.len));
      const bottom = Math.min(rows - 1, Math.ceil(head));
      const x = Math.round(i * FONT * dpr);
      for (let r = top; r <= bottom; r++) {
        const d = head - r;                     // 머리에서 떨어진 거리(칸, 소수)
        if (d < -1 || d > s.len) continue;
        // 앞쪽 1칸은 서서히 나타나고(페이드 인), 뒤쪽은 꼬리 길이에 걸쳐 서서히 사라진다
        const a = d < 0 ? 1 + d : 1 - d / s.len;
        if (a <= 0.02) continue;
        const gi = cells[i][r];
        const y = Math.round(r * FONT * dpr);
        ctx.globalAlpha = a;
        ctx.drawImage(atlasTrail, gi * cellPx, 0, cellPx, cellPx, x, y, cellPx, cellPx);
        if (d < 1.5) {                          // 머리 근처는 밝은 색을 겹쳐 빛나게
          ctx.globalAlpha = a * (1 - Math.max(0, d) / 1.5);
          ctx.drawImage(atlasHead, gi * cellPx, 0, cellPx, cellPx, x, y, cellPx, cellPx);
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  function frame(t) {
    raf = requestAnimationFrame(frame);
    if (!last) last = t;
    const dt = Math.min(0.1, (t - last) / 1000);
    last = t;
    acc += dt;
    if (acc < 1 / FPS - 0.002) return;          // 30fps 로 제한 (모니터 주사율과 무관)
    update(acc);
    acc = 0;
    draw();
  }

  function start() {
    if (raf || reduce || paused || document.documentElement.classList.contains('no-rain')) return;
    last = 0; acc = 0;
    raf = requestAnimationFrame(frame);
  }
  function stop() {
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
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
    if (paused) stop(); else start();
    syncBtn();
  });
  syncBtn();

  readPalette();
  resize();
  document.addEventListener('themechange', () => {
    readPalette();
    draw();
    if (document.documentElement.classList.contains('no-rain')) stop(); else start();
  });
  // 글꼴이 늦게 로드되면 글자판을 다시 만든다
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { buildAtlas(); draw(); });
  if (reduce) return;
  start();
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
})();
