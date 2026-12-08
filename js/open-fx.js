/* 창·위젯이 나타날 때의 등장 효과 (테마별).
 * 기본: 페이드인·확대 계열(테마마다 다름). 윈도우·복수극 필름(노랑): 단순히 서서히 나타남. 매트릭스: 검은 막이 레인을 따라 걷히며 창이 드러나고, 글리치가 섞임.
 * 움직임 줄이기 설정이면 효과 없이 바로 나온다. 창을 만드는 코드는 건드리지 않고 DOM 변화를 보고 실행한다.
 * 부하 관리: 효과는 창 크기만큼만 그리고(전체 화면 캔버스 X), 페이지를 처음 열 때(1.5초)는 가벼운 페이드만 쓴다.
 */
(function () {
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const BOOT_MS = 1500;
  const booting = () => performance.now() < BOOT_MS;

  // 테마별 등장 방식: 아래 CSS의 .ofx-<종류> 애니메이션을 고른다.
  function kindOf() {
    const d = document.documentElement.dataset, v = d.variant || '';
    if (d.theme === 'reel' && /\bnoir\b/.test(v)) return 'noir';
    if (d.theme === 'reel' && /\bveil\b/.test(v)) return 'veil';
    return ({ dear: 'dear', coast: 'coast', ios: 'ios', reel: 'soft', win: 'soft', nature: 'nature', mac: 'mac', matrix: 'matrix' })[d.theme] || 'fade';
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

  // 매트릭스: 검은 막이 창을 덮고 있다가, 열 줄(레인)마다 막이 걷히며 창이 드러난다. 드러날 때 글리치가 섞인다.
  function matrix(el) {
    const r = el.getBoundingClientRect();
    if (r.width < 40 || r.height < 40) return fade(el);
    const C = 14, DUR = 1900, o = overlay(r, 0), W = o.W, H = o.H;
    const cols = [];
    for (let x = 0; x < W; x += C) {
      cols.push({ x, head: -Math.random() * H * .3, v: H * .78 * (1 + Math.random() * .25) });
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

  // 창 안 앱이 글자까지 그려진 뒤에 효과를 시작한다. 그래야 창과 글자가 함께 나타나고, 불러오는 작업이 효과와 겹치지 않는다.
  const WAIT_MS = 1200;                                                 // 이보다 오래 걸리면 그냥 보여 준다
  function ready(f) {
    try {
      const d = f.contentDocument;
      if (!d) return false;                                             // 다른 사이트는 load 이벤트로 판단
      if (d.URL === 'about:blank' || d.readyState !== 'complete') return false;
      const v = d.getElementById('view');
      return !v || (v.children.length > 0 && !v.textContent.includes('불러오는 중'));
    } catch (e) { return false; }
  }
  function whenReady(el, f, run) {
    el.style.visibility = 'hidden';
    const t0 = performance.now();
    let loaded = false;
    f.addEventListener('load', () => { loaded = true; }, { once: true });
    (function check() {
      let foreign = false;
      try { foreign = !f.contentDocument; } catch (e) { foreign = true; }
      if (ready(f) || (foreign && loaded) || performance.now() - t0 > WAIT_MS) { el.style.visibility = ''; run(); return; }
      setTimeout(check, 30);
    })();
  }

  function open(el) {
    if (!el || el.nodeType !== 1) return;
    shown.add(el);
    const run = () => {
      if (booting()) return fade(el);                                   // 처음 열 때는 가볍게
      if (kindOf() === 'matrix') matrix(el);
      else fade(el);
    };
    const f = el.querySelector('.dm-win-body > iframe');
    if (f && !ready(f)) whenReady(el, f, run); else run();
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
