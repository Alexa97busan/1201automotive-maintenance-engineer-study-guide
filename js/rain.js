/* 디지털 레인 (DESIGN.md §5.2): 약 14fps(천천히), 화면 숨김 시 정지, reduced-motion이면 정적 한 프레임.
 * GPU 부담을 줄이려고 캔버스를 CPU(소프트웨어)로 그린다(willReadFrequently). 레티나에서는 2배 해상도로 그려 글자를 선명하게. */
(function () {
  const canvas = document.getElementById('rain');
  if (!canvas || !canvas.getContext) return;
  const ctx = canvas.getContext('2d', { alpha: true, willReadFrequently: true });
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const GLYPHS = 'ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ0123456789ABCDEFZ:.=*+-<>';
  const FONT = 14;
  const FPS = 14;
  let dpr = 1;
  let cols = 0;
  let drops = [];
  let timer = null;
  let headColor = '#D8FFE0';
  let trailColor = '#00FF41';

  /* 팔레트(설정)에 맞춰 레인 색을 다시 읽는다 */
  function readPalette() {
    const cs = getComputedStyle(document.documentElement);
    trailColor = cs.getPropertyValue('--matrix-phosphor').trim() || '#00FF41';
    headColor = cs.getPropertyValue('--matrix-bloom').trim() || '#D8FFE0';
  }

  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(window.innerWidth * dpr);
    canvas.height = Math.round(window.innerHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cols = Math.ceil(window.innerWidth / FONT);
    drops = Array.from({ length: cols }, () => Math.random() * -50);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, window.innerWidth, window.innerHeight);
  }

  function step() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.1)';
    ctx.fillRect(0, 0, w, h);
    ctx.font = '700 ' + FONT + 'px "JetBrains Mono", monospace';
    for (let i = 0; i < cols; i++) {
      const ch = GLYPHS[(Math.random() * GLYPHS.length) | 0];
      const x = i * FONT;
      const y = drops[i] * FONT;
      ctx.fillStyle = Math.random() < 0.06 ? headColor : trailColor;
      ctx.fillText(ch, x, y);
      if (y > h && Math.random() > 0.975) drops[i] = 0;
      drops[i] += 1;
    }
  }

  function start() {
    if (timer || reduce || document.documentElement.classList.contains('no-rain')) return;
    timer = setInterval(step, 1000 / FPS);
  }
  function stop() {
    if (timer) { clearInterval(timer); timer = null; }
  }

  readPalette();
  document.addEventListener('themechange', () => {
    readPalette();
    if (document.documentElement.classList.contains('no-rain')) stop(); else start();
  });
  resize();
  if (reduce) { step(); return; }
  start();
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
})();
