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

  // 매트릭스: 창은 검은 막에 가려져 있다가, 열 한 줄(레인)마다 글자 줄기가 내려가며 그 자리만 창이 드러난다.
  // 드러나는 순간 가로 잘림·밀림(글리치)을 섞고, 끝나면 막을 걷는다.
  function rain(el) {
    const r = el.getBoundingClientRect();
    if (r.width < 40 || r.height < 40) return fade(el);
    const dpr = Math.min(window.devicePixelRatio || 1, 2), C = 12, W = Math.round(r.width), H = Math.round(r.height), DUR = 1300;
    const cv = document.createElement('canvas');
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cv.style.cssText = `position:fixed;left:${r.left}px;top:${r.top}px;width:${W}px;height:${H}px;pointer-events:none;z-index:99999`;
    const ctx = cv.getContext('2d');
    ctx.scale(dpr, dpr);
    ctx.font = '13px monospace'; ctx.textBaseline = 'top';
    const chars = 'ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉ0123456789ABCDEFZ';
    const pick = () => chars[Math.floor(Math.random() * chars.length)];
    const cols = [];
    for (let x = 0; x < W; x += C) {
      const head0 = -Math.random() * H * .35;
      cols.push({ x, head: head0, v: H * 1.35 * (1 + Math.random() * .3), len: 6 + Math.floor(Math.random() * 9), g: [] });
    }
    document.body.appendChild(cv);
    const t0 = performance.now();
    let last = t0, nextGlitch = 0, wobble = 0;
    (function frame(now) {
      const dt = Math.min(.05, (now - last) / 1000); last = now;
      const t = now - t0;
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);            // 아직 안 드러난 곳은 검은 막
      for (const c of cols) {
        c.head += c.v * dt;
        const h = Math.max(0, Math.min(H, c.head));
        ctx.clearRect(c.x, 0, C, h);                               // 레인이 지나간 자리는 창이 보인다
        for (let i = 0; i < c.len; i++) {                          // 레인 줄기(머리는 밝게, 꼬리는 흐리게)
          const yy = c.head - i * C;
          if (yy < -C || yy > H) continue;
          ctx.fillStyle = i === 0 ? '#E6FFE9' : `rgba(0,255,65,${Math.max(.1, (1 - i / c.len) * .9).toFixed(2)})`;
          ctx.fillText(Math.random() < .25 ? pick() : (c.g[i] || (c.g[i] = pick())), c.x, yy);
        }
      }
      // 글리치: 가로 조각을 옆으로 밀고, 창 자체도 잠깐 떨리게
      if (t > nextGlitch && t < DUR - 150 && Math.random() < .5) {
        nextGlitch = t + 70 + Math.random() * 120;
        for (let k = 0; k < 2 + Math.floor(Math.random() * 3); k++) {
          const y = Math.random() * H, bh = 2 + Math.random() * 10, dx = (Math.random() - .5) * 46;
          ctx.drawImage(cv, 0, y * dpr, cv.width, bh * dpr, dx, y, W, bh);
        }
        wobble = (Math.random() - .5) * 8;
        el.style.transform = `translateX(${wobble.toFixed(1)}px)`;
        el.style.filter = Math.random() < .5 ? 'hue-rotate(70deg) brightness(1.25)' : 'saturate(2.2) contrast(1.2)';
      } else if (t > nextGlitch - 40) {
        el.style.transform = ''; el.style.filter = '';
      }
      if (t < DUR) return requestAnimationFrame(frame);
      cv.remove(); el.style.transform = ''; el.style.filter = '';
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
