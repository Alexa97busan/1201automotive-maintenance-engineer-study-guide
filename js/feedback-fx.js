/* 문제 답 효과: 보기를 고르면 테마에 맞는 파티클(정답) 또는 흔들림·조각(오답)이 보기 위에서 터진다.
 * 사용: OFX.at(버튼요소, 정답여부). 움직임 줄이기 설정이면 아무것도 하지 않는다.
 */
(function () {
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const theme = () => {
    const d = document.documentElement.dataset, v = d.variant || '';
    if (d.theme === 'reel' && /\bnoir\b/.test(v)) return 'noir';
    if (d.theme === 'reel' && /\bveil\b/.test(v)) return 'veil';
    return d.theme || 'dear';
  };
  // 테마별 모양·색·개수. shape: 파티클 모양 종류, fx: 움직임 종류(burst 퍼짐 / fall 떨어짐 / rise 올라감 / drip 흘러내림)
  const P = {
    dear:   { ok: { s: 'glyph', g: ['✦', '♥', '★', '✿'], c: ['#F7B5C8', '#8FD9B6', '#FFD86B', '#9CC4F4'], n: 16, fx: 'burst', sh: 'pop' },
              no: { s: 'glyph', g: ['☁', '·'], c: ['#B8C2D6', '#E9EEF6'], n: 7, fx: 'rise', sh: 'wob' } },
    coast:  { ok: { s: 'dot', c: ['#D6F2FF', '#7CC8F0', '#FFFFFF'], n: 14, fx: 'rise', sh: 'ring' },
              no: { s: 'dot', c: ['#F9B49A', '#FFD8C8'], n: 8, fx: 'drip', sh: 'wob' } },
    nature: { ok: { s: 'glyph', g: ['❦', '✿', '•'], c: ['#6C963C', '#A6C96A', '#F2E3A0'], n: 12, fx: 'fall', sh: 'sway' },
              no: { s: 'glyph', g: ['•', '·'], c: ['#8B5A2B', '#B5833F'], n: 8, fx: 'drip', sh: 'wilt' } },
    ios:    { ok: { s: 'dot', c: ['#FFFFFF', '#A6F2B8', '#E6FFEE'], n: 12, fx: 'burst', sh: 'glow' },
              no: { s: 'dot', c: ['#FF9A90'], n: 0, fx: 'burst', sh: 'shake' } },
    win:    { ok: { s: 'pixel', c: ['#000080', '#008000', '#FFFF00', '#00FFFF'], n: 18, fx: 'burst', sh: 'blink' },
              no: { s: 'pixel', c: ['#FF0000', '#808080'], n: 14, fx: 'burst', sh: 'shake' } },
    mac:    { ok: { s: 'pixel', c: ['#000000'], n: 14, fx: 'burst', sh: 'invert' },
              no: { s: 'pixel', c: ['#000000'], n: 10, fx: 'burst', sh: 'shake' } },
    matrix: { ok: { s: 'glyph', g: ['ｱ', 'ｶ', 'ｻ', 'ﾀ', '0', '1', 'Z'], c: ['#00FF41', '#B6FFC6'], n: 16, fx: 'fall', sh: 'glitch' },
              no: { s: 'glyph', g: ['0', '1', '#', '%'], c: ['#00FF41'], n: 10, fx: 'fall', sh: 'glitch' } },
    reel:   { ok: { s: 'spark', c: ['#FFD400', '#FFFFFF', '#FFB000'], n: 18, fx: 'burst', sh: 'flash' },
              no: { s: 'shard', c: ['#E10600', '#FFFFFF'], n: 12, fx: 'burst', sh: 'slam' } },
    noir:   { ok: { s: 'ember', c: ['#E8CA48', '#FFF3B0', '#B59B38'], n: 16, fx: 'rise', sh: 'gold' },
              no: { s: 'drip', c: ['#C8102E', '#5C0609'], n: 7, fx: 'drip', sh: 'slash' } },
    veil:   { ok: { s: 'drop', c: ['#0A0A0A', '#4A4A4A'], n: 12, fx: 'burst', sh: 'ink' },
              no: { s: 'blot', c: ['#B3122E', '#0A0A0A'], n: 9, fx: 'burst', sh: 'blot' } }
  };
  const rnd = (a) => a[Math.floor(Math.random() * a.length)];

  function at(el, ok) {
    if (!el) return;
    const t = theme(), cfg = (P[t] || P.dear)[ok ? 'ok' : 'no'];
    el.classList.remove('fx-ok', 'fx-no', 'fx-sh-' + (el._sh || ''));
    void el.offsetWidth;                                   // 같은 클래스를 다시 붙여 애니메이션을 처음부터
    const sh = cfg.sh;
    el.classList.add(ok ? 'fx-ok' : 'fx-no', 'fx-sh-' + sh);
    el._sh = sh;
    setTimeout(() => el.classList.remove('fx-ok', 'fx-no', 'fx-sh-' + sh), 1000);
    const wrap = document.createElement('span');
    wrap.className = 'fx-wrap';
    for (let i = 0; i < cfg.n; i++) {
      const p = document.createElement('span');
      const a = Math.random() * Math.PI * 2, d = 40 + Math.random() * 90;
      p.className = 'fxp fxp-' + cfg.s + ' fxm-' + cfg.fx;
      p.style.setProperty('--dx', (Math.cos(a) * d).toFixed(1) + 'px');
      p.style.setProperty('--dy', (Math.sin(a) * d - (cfg.fx === 'rise' ? 30 : 0)).toFixed(1) + 'px');
      p.style.setProperty('--dl', (Math.random() * .12).toFixed(2) + 's');
      p.style.setProperty('--c', rnd(cfg.c));
      p.style.setProperty('--x', (10 + Math.random() * 80).toFixed(1) + '%');
      if (cfg.g) p.textContent = rnd(cfg.g);
      wrap.appendChild(p);
    }
    el.appendChild(wrap);
    setTimeout(() => wrap.remove(), 1100);
  }
  window.OFX = { at };
})();
