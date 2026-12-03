/* 매트릭스 테마 전용 연출 (html[data-theme="matrix"] 일 때만)
   1) 해독 효과: 새로 나온 제목·지문이 무작위 글자로 떴다가 한 글자씩 진짜 글자로 바뀐다 (설정 decode, 기본 켬)
      같은 글은 10분 안에 다시 해독하지 않는다(보기를 누를 때마다 화면을 다시 그려도 반복되지 않게).
   2) 결과 점수: 숫자가 굴러가다 왼쪽부터 멈춘다.
   3) 가끔 글리치: 30~70초에 한 번 화면이 0.15초 어긋난다 (설정 glitch, 기본 켬, 맨 바깥 창에서만) */
(function () {
  const root = document.documentElement;
  const isMatrix = () => root.getAttribute('data-theme') === 'matrix';
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const opt = (k) => { try { const s = window.THEME ? window.THEME.get() : {}; return s[k] !== false; } catch (e) { return true; } };
  const GLYPHS = 'ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ0123456789:=*+-<>';
  const rg = () => GLYPHS[(Math.random() * GLYPHS.length) | 0];
  const seen = new Map();

  /* ---------- 1. 해독 ---------- */
  function textNodes(el) {
    const out = []; const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let n; while ((n = w.nextNode())) if (n.nodeValue.trim()) out.push(n);
    return out;
  }
  function decode(el) {
    if (el.dataset.mxDec) return;
    el.dataset.mxDec = '1';
    const full = el.textContent.trim();
    if (!full || full.length > 260) return;
    const now = Date.now();
    if (seen.has(full) && now - seen.get(full) < 600000) return;
    seen.set(full, now);
    const nodes = textNodes(el).map((n) => ({ n, src: n.nodeValue }));
    const total = nodes.reduce((a, x) => a + x.src.length, 0);
    const DUR = Math.min(700, 260 + total * 6), t0 = performance.now();
    // 글자마다 확정되는 시각: 왼쪽부터 + 약간 무작위
    let k = 0; nodes.forEach((x) => { x.at = Array.from(x.src, () => { const v = (k++ / Math.max(1, total)) * 0.75 + Math.random() * 0.25; return v; }); });
    (function f(now2) {
      const t = (now2 - t0) / DUR;
      let done = true;
      for (const x of nodes) {
        let s = '';
        for (let i = 0; i < x.src.length; i++) {
          const ch = x.src[i];
          if (ch === ' ' || ch === '\n' || t >= x.at[i]) s += ch;
          else { s += rg(); done = false; }
        }
        if (x.n.nodeValue !== s) x.n.nodeValue = s;
      }
      if (!done && t < 1.2) requestAnimationFrame(f);
      else nodes.forEach((x) => { x.n.nodeValue = x.src; });
    })(t0);
  }

  /* ---------- 2. 점수 굴리기 ---------- */
  function roll(el) {
    if (el.dataset.mxRoll) return;
    el.dataset.mxRoll = '1';
    const nodes = textNodes(el).filter((n) => /\d/.test(n.nodeValue));
    if (!nodes.length) return;
    const src = nodes.map((n) => n.nodeValue);
    const t0 = performance.now(), DUR = 900;
    (function f(now) {
      const t = (now - t0) / DUR;
      let left = 0;
      nodes.forEach((n, j) => {
        n.nodeValue = Array.from(src[j], (ch) => {
          if (!/\d/.test(ch)) return ch;
          left++;
          return t >= 0.35 + left * 0.12 ? ch : String((Math.random() * 10) | 0);
        }).join('');
      });
      if (t < 0.35 + (left + 1) * 0.12) requestAnimationFrame(f);
      else nodes.forEach((n, j) => { n.nodeValue = src[j]; });
    })(t0);
  }

  function scan() {
    if (!isMatrix() || reduce) return;
    const v = document.getElementById('view'); if (!v) return;
    if (opt('decode')) v.querySelectorAll('.page-title, .q-stem, .card-title-row h3').forEach(decode);
    const label = v.querySelector('.page-title .label');
    if (label && /결과/.test(label.textContent)) v.querySelectorAll('.stat-num').forEach(roll);
  }
  let pending = false;
  const mo = new MutationObserver(() => { if (pending) return; pending = true; requestAnimationFrame(() => { pending = false; scan(); }); });
  function start() { const v = document.getElementById('view'); if (v) { mo.observe(v, { childList: true, subtree: true }); scan(); } }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

  /* ---------- 3. 가끔 글리치 (맨 바깥 창만) ---------- */
  if (window.top === window && !reduce) {
    const next = () => setTimeout(tick, 30000 + Math.random() * 40000);
    function tick() {
      if (isMatrix() && opt('glitch') && !document.hidden) {
        root.classList.add('mx-glitch');
        setTimeout(() => root.classList.remove('mx-glitch'), 150 + Math.random() * 120);
      }
      next();
    }
    next();
  }
})();
