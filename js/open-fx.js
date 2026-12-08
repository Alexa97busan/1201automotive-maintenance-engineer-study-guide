/* 창·위젯이 나타날 때의 등장 효과 (테마별).
 * 기본: 페이드인·확대 계열(테마마다 다름). 윈도우: 픽셀 조각이 모여 창이 생김. 매트릭스: 검은 막이 레인을 따라 걷히며 창이 드러나고, 글리치가 섞임.
 * 움직임 줄이기 설정이면 효과 없이 바로 나온다. 창을 만드는 코드는 건드리지 않고 DOM 변화를 보고 실행한다.
 * 부하 관리: 효과는 창 크기만큼만 그리고(전체 화면 캔버스 X), 페이지를 처음 열 때(1.5초)는 가벼운 페이드만 쓴다.
 */
(function () {
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const isWin = () => document.documentElement.dataset.theme === 'win';
  const BOOT_MS = 1500;
  const booting = () => performance.now() < BOOT_MS;

  // 테마별 등장 방식: 아래 CSS의 .ofx-<종류> 애니메이션을 고른다.
  function kindOf() {
    const d = document.documentElement.dataset, v = d.variant || '';
    if (d.theme === 'reel' && /\bnoir\b/.test(v)) return 'noir';
    if (d.theme === 'reel' && /\bveil\b/.test(v)) return 'veil';
    return ({ dear: 'dear', coast: 'coast', ios: 'ios', reel: 'reel', nature: 'nature', mac: 'mac', matrix: 'matrix' })[d.theme] || 'fade';
  }
  function fade(el) {
    const k = kindOf();
    el.classList.add('ofx', 'ofx-' + k);
    el.addEventListener('animationend', () => el.classList.remove('ofx', 'ofx-' + k), { once: true });
  }
  // 캔버스를 창 주변(여유 pad)만큼만 만든다. 화면 전체 캔버스는 쓰지 않는다.
  function overlay(r, pad) {
    const L = Math.max(0, r.left - pad), T = Math.max(0, r.top - pad);
    const R = Math.min(window.innerWidth, r.right + pad), B = Math.min(window.innerHeight, r.bottom + pad);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cv = document.createElement('canvas');
    cv.width = Math.round((R - L) * dpr); cv.height = Math.round((B - T) * dpr);
    cv.style.cssText = `position:fixed;left:${L}px;top:${T}px;width:${R - L}px;height:${B - T}px;pointer-events:none;z-index:99999`;
    const ctx = cv.getContext('2d');
    ctx.scale(dpr, dpr);
    return { cv, ctx, L, T, W: R - L, H: B - T, dpr };
  }

  // 윈도우: 창을 작은 픽셀 조각으로 나눠 사방에서 날아와 제자리에 모인다
  function pixels(el) {
    const r = el.getBoundingClientRect();
    if (r.width < 40 || r.height < 40) return fade(el);
    const S = 4, PAD = 150, o = overlay(r, PAD), dur = 640, cells = [];
    for (let y = 0; y < r.height; y += S) {
      for (let x = 0; x < r.width; x += S) {
        const top = y < 24;
        const edge = x < 10 || y < 20;
        const col = top ? (x > r.width * .75 ? '#C0C0C0' : '#000080') : (edge ? '#FFFFFF' : (x > r.width - 20 || y > r.height - 20 ? '#808080' : '#C0C0C0'));
        const tx = r.left + x - o.L, ty = r.top + y - o.T;
        const a = Math.random() * Math.PI * 2, d = 60 + Math.random() * 90;
        cells.push({ col, tx, ty, sx: tx + Math.cos(a) * d, sy: ty + Math.sin(a) * d, t0: Math.random() * 240 });
      }
    }
    cells.sort((a, b) => (a.col < b.col ? -1 : a.col > b.col ? 1 : 0));     // 색별로 모아 그려 부하를 줄인다
    document.body.appendChild(o.cv);
    el.style.opacity = '0';                                            // 픽셀이 다 모일 때까지 진짜 창은 숨긴다(겹쳐 보임 방지)
    const t0 = performance.now(), ease = (t) => 1 - Math.pow(1 - t, 3);
    (function frame(now) {
      const t = now - t0;
      o.ctx.clearRect(0, 0, o.W, o.H);
      let last = '';
      for (const c of cells) {
        const k = Math.max(0, Math.min(1, (t - c.t0) / (dur - 240)));
        if (k <= 0) continue;
        const e = ease(k);
        if (c.col !== last) o.ctx.fillStyle = last = c.col;
        o.ctx.fillRect(Math.round(c.sx + (c.tx - c.sx) * e), Math.round(c.sy + (c.ty - c.sy) * e), S, S);
      }
      if (t < dur) return requestAnimationFrame(frame);
      el.style.opacity = '';
      o.cv.style.transition = 'opacity .14s linear'; o.cv.style.opacity = '0';
      setTimeout(() => o.cv.remove(), 160);
    })(t0);
  }

  // 매트릭스: 검은 막이 창을 덮고 있다가, 열 줄(레인)마다 막이 걷히며 창이 드러난다. 드러날 때 글리치가 섞인다.
  function matrix(el) {
    const r = el.getBoundingClientRect();
    if (r.width < 40 || r.height < 40) return fade(el);
    const C = 14, DUR = 1150, o = overlay(r, 0), W = o.W, H = o.H;
    const cols = [];
    for (let x = 0; x < W; x += C) {
      cols.push({ x, head: -Math.random() * H * .3, v: H * 1.3 * (1 + Math.random() * .25) });
    }
    document.body.appendChild(o.cv);
    const t0 = performance.now();
    let nextBurst = 0, lastFrame = t0, burst = false;
    (function frame(now) {
      const t = now - t0, p = Math.min(1, t / DUR);
      const amp = Math.sin(Math.PI * p);                              // 글리치 세기: 가운데에서 가장 세고 끝에서 0
      const dt = Math.min(.05, (now - lastFrame) / 1000); lastFrame = now;
      o.ctx.globalCompositeOperation = 'source-over';
      o.ctx.fillStyle = '#000'; o.ctx.fillRect(0, 0, W, H);            // 막
      for (const c of cols) {
        c.head += c.v * dt;
        const h = Math.max(0, Math.min(H, c.head));
        o.ctx.clearRect(c.x, 0, C, h);                                  // 레인이 지나간 자리 드러남
        if (c.head > 0 && c.head < H) {                                 // 레인 머리의 밝은 띠
          o.ctx.fillStyle = 'rgba(180,255,190,.55)';
          o.ctx.fillRect(c.x, c.head - 2, C, 2);
        }
      }
      // 글리치: 세기에 따라 가끔, 가로 조각을 밀고, 밝은 주사선과 창의 짧은 떨림을 준다
      if (t > nextBurst && t < DUR - 120 && Math.random() < .25 + amp * .5) {
        burst = true;
        nextBurst = t + 60 + Math.random() * 140;
        const n = 1 + Math.floor(Math.random() * (1 + amp * 4));
        for (let k = 0; k < n; k++) {
          const y = Math.random() * H, bh = 2 + Math.random() * 7 * (.4 + amp), dx = (Math.random() - .5) * 36 * amp;
          o.ctx.drawImage(o.cv, 0, y * o.dpr, o.cv.width, bh * o.dpr, dx, y, W, bh);
        }
        if (Math.random() < amp * .5) {                                 // 밝은 주사선 한 줄
          o.ctx.fillStyle = 'rgba(0,255,65,.45)';
          o.ctx.fillRect(0, Math.random() * H, W, 1);
        }
        el.style.transform = `translateX(${((Math.random() - .5) * 10 * amp).toFixed(1)}px)`;
        el.style.opacity = (1 - Math.random() * .35 * amp).toFixed(2);
      } else if (burst && t > nextBurst - 30) {
        burst = false; el.style.transform = ''; el.style.opacity = '';
      }
      if (t < DUR) return requestAnimationFrame(frame);
      o.cv.remove(); el.style.transform = ''; el.style.opacity = '';
    })(t0);
  }

  // 창 안 앱은 효과가 끝난 뒤에 불러온다(불러오는 작업이 효과와 겹치면 프레임이 멈춘다)
  const CSS_MS = { fade: 220, dear: 420, coast: 550, nature: 700, ios: 400, reel: 550, mac: 260, noir: 600, veil: 500 };
  window.OPENFX = { delay: () => (booting() ? 240 : isWin() ? 820 : kindOf() === 'matrix' ? 1180 : (CSS_MS[kindOf()] || 220) + 30) };

  function open(el) {
    if (!el || el.nodeType !== 1) return;
    shown.add(el);
    if (booting()) return fade(el);                                     // 처음 열 때는 가볍게
    if (isWin()) pixels(el);
    else if (kindOf() === 'matrix') matrix(el);
    else fade(el);
  }
  const isWin_ = (n) => n.nodeType === 1 && n.matches && n.matches('.dm-win, .dm-wg');

  // 이미 나타난 창을 다시 붙이는 것(끌 때 맨 위로 올리기 등)은 새 등장이 아니다
  const shown = new WeakSet();
  const added = (el) => { if (!shown.has(el)) open(el); };

  const mo = new MutationObserver((muts) => {
    for (const m of muts) {
      if (m.type === 'childList') {
        m.addedNodes.forEach((n) => {
          if (isWin_(n)) added(n);
          else if (n.nodeType === 1 && n.querySelectorAll) n.querySelectorAll('.dm-win, .dm-wg').forEach(added);
        });
      } else if (m.type === 'attributes' && m.attributeName === 'hidden' && isWin_(m.target) && !m.target.hidden) {
        open(m.target);
      }
    }
  });
  const start = () => {
    document.querySelectorAll('.dm-win, .dm-wg').forEach((el) => shown.add(el));   // 감시 전에 이미 있던 창
    mo.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
