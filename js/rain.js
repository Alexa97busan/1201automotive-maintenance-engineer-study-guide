/* 디지털 레인 (DESIGN.md §5.2): 1x 해상도, 약 22fps, 화면 숨김 시 정지, reduced-motion이면 정적 한 프레임 */
(function () {
  const canvas = document.getElementById('rain');
  if (!canvas || !canvas.getContext) return;
  const ctx = canvas.getContext('2d');
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const GLYPHS = 'ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ0123456789ABCDEFZ:.=*+-<>';
  const FONT = 14;
  const FPS = 22;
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
    canvas.width = window.innerWidth;   // 1x 해상도
    canvas.height = window.innerHeight;
    cols = Math.ceil(canvas.width / FONT);
    drops = Array.from({ length: cols }, () => Math.random() * -50);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  function step() {
    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.08)';
    ctx.fillRect(0, 0, w, h);
    ctx.font = FONT + 'px "JetBrains Mono", monospace';
    for (let i = 0; i < cols; i++) {
      const ch = GLYPHS[(Math.random() * GLYPHS.length) | 0];
      const x = i * FONT;
      const y = drops[i] * FONT;
      ctx.fillStyle = Math.random() < 0.02 ? headColor : trailColor;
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
