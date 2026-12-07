/* 창·위젯이 나타날 때의 등장 효과.
 * 기본(모든 테마): 살짝 작은 상태에서 페이드인·확대. 윈도우 테마: 픽셀이 흩어져 있다가 모여서 창이 생긴다.
 * 움직임 줄이기 설정이 켜져 있으면 아무 효과 없이 바로 나온다. 창을 만드는 코드는 건드리지 않고, DOM 변화를 보고 실행한다.
 */
(function () {
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const isWin = () => document.documentElement.dataset.theme === 'win';

  // 테마별 등장 방식: 아래 CSS의 .ofx-<종류> 애니메이션을 고른다. 윈도우는 pixels()가 맡는다.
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

  // 윈도우: 창 모양을 작은 픽셀 조각으로 나눠 사방에서 날아와 제자리에 모인다
  function pixels(el) {
    const r = el.getBoundingClientRect();
    if (r.width < 40 || r.height < 40) return;
    const W = window.innerWidth, H = window.innerHeight, dpr = Math.min(window.devicePixelRatio || 1, 2);
    const S = 8;                                    // 조각 크기(px)
    const cv = document.createElement('canvas');
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cv.style.cssText = `position:fixed;left:0;top:0;width:${W}px;height:${H}px;pointer-events:none;z-index:99999`;
    const ctx = cv.getContext('2d');
    ctx.scale(dpr, dpr);
    const cells = [];
    for (let y = 0; y < r.height; y += S) {
      for (let x = 0; x < r.width; x += S) {
        const top = y < 22;                         // 제목줄은 남색, 나머지는 윈도우 회색(모서리 밝기 차이 포함)
        const edge = x < S || y < S * 2;
        const col = top ? (x > r.width * .75 ? '#C0C0C0' : '#000080') : (edge ? '#FFFFFF' : (x > r.width - S * 2 || y > r.height - S * 2 ? '#808080' : '#C0C0C0'));
        const tx = r.left + x, ty = r.top + y;
        const a = Math.random() * Math.PI * 2, d = 120 + Math.random() * 260;
        cells.push({ col, tx, ty, sx: tx + Math.cos(a) * d, sy: ty + Math.sin(a) * d, t0: Math.random() * 260, s: S });
      }
    }
    el.style.visibility = 'hidden';
    document.body.appendChild(cv);
    const DUR = 620, t0 = performance.now();
    const ease = (t) => 1 - Math.pow(1 - t, 3);
    (function frame(now) {
      const t = now - t0;
      ctx.clearRect(0, 0, W, H);
      let done = true;
      for (const c of cells) {
        const k = Math.max(0, Math.min(1, (t - c.t0) / (DUR - 260)));
        if (k < 1) done = false;
        const e = ease(k);
        const x = c.sx + (c.tx - c.sx) * e, y = c.sy + (c.ty - c.sy) * e;
        ctx.globalAlpha = k <= 0 ? 0 : Math.min(1, k * 2.5);
        ctx.fillStyle = c.col;
        ctx.fillRect(Math.round(x), Math.round(y), c.s, c.s);
      }
      if (!done && t < DUR + 200) return requestAnimationFrame(frame);
      cv.remove();
      el.style.visibility = '';
    })(t0);
  }

  // 매트릭스: 창 위로 초록 글자 비가 내리고, 비가 지나간 자리부터 창이 나타난다
  function rain(el) {
    const r = el.getBoundingClientRect();
    if (r.width < 40 || r.height < 40) return fade(el);
    const k = 'matrix';
    el.classList.add('ofx', 'ofx-' + k);
    el.addEventListener('animationend', () => el.classList.remove('ofx', 'ofx-' + k), { once: true });
    const dpr = Math.min(window.devicePixelRatio || 1, 2), C = 12, DUR = 1100;
    const cv = document.createElement('canvas');
    cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
    cv.style.cssText = `position:fixed;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;pointer-events:none;z-index:99999`;
    const ctx = cv.getContext('2d');
    ctx.scale(dpr, dpr);
    ctx.font = '13px monospace'; ctx.textBaseline = 'top';
    const chars = 'ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉ0123456789ABCDEFZ';
    const pick = () => chars[Math.floor(Math.random() * chars.length)];
    const cols = [];
    for (let x = 0; x < r.width; x += C) {
      cols.push({ x, y: -Math.random() * r.height * .9, v: 90 + Math.random() * 170, len: 6 + Math.floor(Math.random() * 9), g: [] });
    }
    document.body.appendChild(cv);
    const t0 = performance.now();
    let last = t0;
    (function frame(now) {
      const dt = Math.min(.05, (now - last) / 1000); last = now;
      ctx.clearRect(0, 0, r.width, r.height);
      for (const c of cols) {
        c.y += c.v * dt;
        if (c.y - c.len * C > r.height) { c.y = -Math.random() * r.height * .4; c.v = 90 + Math.random() * 170; c.len = 6 + Math.floor(Math.random() * 9); }
        for (let i = 0; i < c.len; i++) {
          const yy = c.y - i * C;
          if (yy < -C || yy > r.height) continue;
          ctx.fillStyle = i === 0 ? '#E6FFE9' : `rgba(0,255,65,${Math.max(.08, (1 - i / c.len) * .85).toFixed(2)})`;
          ctx.fillText(Math.random() < .25 ? pick() : (c.g[i] || (c.g[i] = pick())), c.x, yy);
        }
      }
      if (now - t0 < DUR) return requestAnimationFrame(frame);
      cv.remove();
    })(t0);
  }

  function open(el) {
    if (!el || el.nodeType !== 1) return;
    if (isWin()) pixels(el);
    else if (kindOf() === 'matrix') rain(el);
    else fade(el);
  }
  const isWin_ = (n) => n.nodeType === 1 && n.matches && n.matches('.dm-win, .dm-wg');

  const mo = new MutationObserver((muts) => {
    for (const m of muts) {
      if (m.type === 'childList') {
        m.addedNodes.forEach((n) => {
          if (isWin_(n)) open(n);
          else if (n.nodeType === 1 && n.querySelectorAll) n.querySelectorAll('.dm-win, .dm-wg').forEach(open);
        });
      } else if (m.type === 'attributes' && m.attributeName === 'hidden' && isWin_(m.target) && !m.target.hidden) {
        open(m.target);   // 숨겨 둔 위젯을 다시 켤 때
      }
    }
  });
  const start = () => mo.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
