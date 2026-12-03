/* 테마별 연출 (매트릭스·디어 OS·올드맥·윈도 95·자연·해안가)
   1) 글자 등장 효과: 새 제목·지문이 테마 기호로 떴다가 진짜 글자로 바뀐다 (윈도 95는 타자기처럼 한 글자씩).
      같은 글은 10분 안에 다시 하지 않는다. 설정 decode(기본 켬)
   2) 결과 점수: 숫자가 굴러가다 왼쪽부터 멈추고, 멈추면 테마 모양으로 한 번 튄다(CSS .fx-rolled)
   3) 가끔 화면 연출: 30~70초에 한 번 (맨 바깥 창에서만). 설정 glitch(기본 켬)
      매트릭스 = 글리치, 디어 = 반짝이, 올드맥 = 화면 다시 그리기 선, 윈도 95 = 창 확대 테두리, 자연 = 낙엽, 해안가 = 물빛 일렁임 */
(function () {
  const root = document.documentElement;
  const theme = () => root.getAttribute('data-theme') || 'dear';
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const opt = (k) => { try { const s = window.THEME ? window.THEME.get() : {}; return s[k] !== false; } catch (e) { return true; } };
  const REVEAL = {
    matrix: { glyphs: 'ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ0123456789:=*+-<>', ms: 6 },
    dear: { glyphs: '♡☆✧✿♪°·', ms: 5 },
    mac: { glyphs: '░▒▓█▚▞', ms: 5 },
    win: { type: true, ms: 9 },
    nature: { glyphs: '·˚✿❀☘❦⁂', ms: 6 },
    coast: { glyphs: '~≈∽°·○◌', ms: 6 },
    reel: { glyphs: '█▓▒░╱╲✕◆', ms: 5 },
  };
  const seen = new Map();

  function textNodes(el) {
    const out = []; const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let n; while ((n = w.nextNode())) if (n.nodeValue.trim()) out.push(n);
    return out;
  }
  /* ---------- 1. 글자 등장 ---------- */
  function reveal(el) {
    if (el.dataset.fxDec) return;
    el.dataset.fxDec = '1';
    const cfg = REVEAL[theme()]; if (!cfg) return;
    const full = el.textContent.trim();
    if (!full || full.length > 260) return;
    const now = Date.now();
    if (seen.has(full) && now - seen.get(full) < 600000) return;
    seen.set(full, now);
    const nodes = textNodes(el).map((n) => ({ n, src: n.nodeValue }));
    const total = nodes.reduce((a, x) => a + x.src.length, 0);
    const DUR = Math.min(cfg.type ? 900 : 700, 240 + total * cfg.ms), t0 = performance.now();
    let k = 0;
    nodes.forEach((x) => { x.at = Array.from(x.src, () => (cfg.type ? (k++ / Math.max(1, total)) : (k++ / Math.max(1, total)) * 0.75 + Math.random() * 0.25)); });
    const G = cfg.glyphs || '';
    (function f(now2) {
      const t = (now2 - t0) / DUR;
      let done = true;
      for (const x of nodes) {
        let s = '';
        for (let i = 0; i < x.src.length; i++) {
          const ch = x.src[i];
          if (ch === ' ' || ch === '\n' || t >= x.at[i]) s += ch;
          else { done = false; if (!cfg.type) s += G[(Math.random() * G.length) | 0]; }
        }
        if (x.n.nodeValue !== s) x.n.nodeValue = s;
      }
      if (!done && t < 1.2) requestAnimationFrame(f);
      else nodes.forEach((x) => { x.n.nodeValue = x.src; });
    })(t0);
  }
  /* ---------- 2. 점수 굴리기 ---------- */
  function roll(el) {
    if (el.dataset.fxRoll) return;
    el.dataset.fxRoll = '1';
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
      else { nodes.forEach((n, j) => { n.nodeValue = src[j]; }); el.classList.add('fx-rolled'); }
    })(t0);
  }
  function scan() {
    if (reduce || !REVEAL[theme()]) return;
    const v = document.getElementById('view'); if (!v) return;
    if (opt('decode')) v.querySelectorAll('.page-title, .q-stem, .card-title-row h3').forEach(reveal);
    const label = v.querySelector('.page-title .label');
    if (label && /결과/.test(label.textContent)) v.querySelectorAll('.stat-num').forEach(roll);
  }
  let pending = false;
  const mo = new MutationObserver(() => { if (pending) return; pending = true; requestAnimationFrame(() => { pending = false; scan(); }); });
  function start() { const v = document.getElementById('view'); if (v) { mo.observe(v, { childList: true, subtree: true }); scan(); } }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

  /* ---------- 3. 가끔 화면 연출 (맨 바깥 창만) ---------- */
  function layer(cls, ms) {
    const el = document.createElement('div');
    el.className = 'fx-event ' + cls; el.setAttribute('aria-hidden', 'true');
    document.body.appendChild(el);
    setTimeout(() => el.remove(), ms);
    return el;
  }
  const EVENTS = {
    matrix() { root.classList.add('mx-glitch'); setTimeout(() => root.classList.remove('mx-glitch'), 150 + Math.random() * 120); },
    dear() { const L = layer('fx-sparkles', 1600); for (let i = 0; i < 10; i++) { const s = document.createElement('i'); s.textContent = '✦'; s.style.left = Math.random() * 100 + 'vw'; s.style.top = Math.random() * 100 + 'vh'; s.style.animationDelay = Math.random() * 0.6 + 's'; s.style.fontSize = 10 + Math.random() * 16 + 'px'; L.appendChild(s); } },
    mac() { layer('fx-redraw', 600); },
    win() { const L = layer('fx-zoomrects', 700); for (let i = 0; i < 4; i++) { const r = document.createElement('i'); r.style.animationDelay = i * 0.07 + 's'; L.appendChild(r); } },
    nature() { const L = layer('fx-leaves', 4200); for (let i = 0; i < 7; i++) { const s = document.createElement('i'); s.textContent = ['❦', '☘', '✿'][i % 3]; s.style.top = Math.random() * 70 + 'vh'; s.style.animationDelay = Math.random() * 1.2 + 's'; s.style.fontSize = 14 + Math.random() * 14 + 'px'; L.appendChild(s); } },
    coast() { layer('fx-shimmer', 1500); },
    reel() { const L = layer('fx-reel', 1400); for (let i = 0; i < 4; i++) { const s = document.createElement('i'); s.style.left = Math.random() * 100 + 'vw'; s.style.animationDelay = Math.random() * 0.5 + 's'; L.appendChild(s); } L.appendChild(document.createElement('b')); },
  };
  if (window.top === window && !reduce) {
    const next = () => setTimeout(tick, 30000 + Math.random() * 40000);
    function tick() {
      const ev = EVENTS[theme()];
      if (ev && opt('glitch') && !document.hidden) ev();
      next();
    }
    next();
    window.THEMEFX = { event: () => { const ev = EVENTS[theme()]; if (ev) ev(); } };
  }
})();
