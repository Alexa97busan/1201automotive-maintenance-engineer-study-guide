/* 계산기: 가상 컴퓨터 안의 프로그램 (#/calc). 공학용 계산기(2줄 수식 LCD) 모양, eval 없이 직접 계산한다.
 * 수식 입력 → = 로 계산. SHIFT(노란 기능)·ALPHA(분홍 변수)·STO(SHIFT+RCL)·M+/M−·DEG/RAD(MODE)·ENG·S⇔D(분수) ·
 * ◀▶ 커서, ▲▼ 이전 식. 키보드: 숫자 · + − * / ^ ( ) · Enter(=) · Backspace(DEL) · Esc(AC).
 * 모양은 styles-calc.css 에서 테마마다 조금씩 다르게 칠한다. */
(function () {
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const VARS = ['A', 'B', 'C', 'D', 'E', 'F', 'X', 'Y', 'M'];
  let st = { t: [], cur: 0, res: '', err: '', shift: false, alpha: false, sto: false, hyp: false, rad: false, eng: false, frac: false,
    ans: 0, v: { A: 0, B: 0, C: 0, D: 0, E: 0, F: 0, X: 0, Y: 0, M: 0 }, hist: [], hi: -1, shown: false, tape: [] };

  /* ── 계산 ── */
  const FN = {
    'sin(': (x) => Math.sin(rad(x)), 'cos(': (x) => Math.cos(rad(x)), 'tan(': (x) => Math.tan(rad(x)),
    'sin⁻¹(': (x) => deg(Math.asin(x)), 'cos⁻¹(': (x) => deg(Math.acos(x)), 'tan⁻¹(': (x) => deg(Math.atan(x)),
    'sinh(': Math.sinh, 'cosh(': Math.cosh, 'tanh(': Math.tanh, 'sinh⁻¹(': Math.asinh, 'cosh⁻¹(': Math.acosh, 'tanh⁻¹(': Math.atanh,
    'log(': Math.log10, 'ln(': Math.log, '√(': Math.sqrt, '∛(': Math.cbrt, 'Abs(': Math.abs, '10^(': (x) => 10 ** x, 'e^(': Math.exp
  };
  const rad = (x) => (st.rad ? x : x * Math.PI / 180);
  const deg = (x) => (st.rad ? x : x * 180 / Math.PI);
  const isNumTok = (k) => /^[0-9.]$/.test(k);
  const CONST = { 'π': () => Math.PI, 'e': () => Math.E, 'Ans': () => st.ans, 'Ran#': () => Math.round(Math.random() * 1000) / 1000 };
  const startsPrimary = (k) => k != null && (isNumTok(k) || k in CONST || VARS.includes(k) || k === '(' || k in FN || k === 'E');
  const SYN = () => { const e = new Error('Syntax ERROR'); e.k = 1; return e; };

  function evaluate(t) {
    let i = 0;
    const peek = () => t[i];
    const close = () => { if (peek() === ')') i++; else if (i < t.length) throw SYN(); };
    function number() {
      let s = '';
      while (isNumTok(peek())) s += t[i++];
      if (s && (s.split('.').length > 2 || s === '.')) throw SYN();
      let v = s ? parseFloat(s) : 1;
      if (peek() === 'E') {
        i++; let sg = 1;
        if (peek() === '−') { sg = -1; i++; } else if (peek() === '+') i++;
        let d = ''; while (/^[0-9]$/.test(peek() || '')) d += t[i++];
        if (!d) throw SYN();
        v *= 10 ** (sg * parseInt(d, 10));
      }
      return v;
    }
    function primary() {
      const k = peek();
      if (k == null) throw SYN();
      if (isNumTok(k) || k === 'E') return number();
      if (k in CONST) { i++; return CONST[k](); }
      if (VARS.includes(k)) { i++; return st.v[k]; }
      if (k in FN) { i++; const a = expr(); close(); return FN[k](a); }
      if (k === '(') { i++; const a = expr(); close(); return a; }
      throw SYN();
    }
    function post(v) {
      for (;;) {
        const k = peek();
        if (k === '²') { i++; v = v * v; }
        else if (k === '³') { i++; v = v * v * v; }
        else if (k === '⁻¹') { i++; v = 1 / v; }
        else if (k === '%') { i++; v = v / 100; }
        else if (k === '!') {
          i++; if (v < 0 || v > 170 || v !== Math.floor(v)) throw new Error('Math ERROR');
          let r = 1; for (let n = 2; n <= v; n++) r *= n; v = r;
        } else return v;
      }
    }
    function power() {
      let b = post(primary());
      while (peek() === '^(') { i++; const e = expr(); close(); b = post(b ** e); }
      return b;
    }
    function unary() {
      if (peek() === '−') { i++; return -unary(); }
      if (peek() === '+') { i++; return unary(); }
      return power();
    }
    function term() {
      let v = unary();
      for (;;) {
        const k = peek();
        if (k === '×') { i++; v *= unary(); }
        else if (k === '÷') { i++; v /= unary(); }
        else if (startsPrimary(k)) v *= power();          // 2π, 3(4+1), 2sin(30) 같은 생략 곱셈
        else return v;
      }
    }
    function expr() {
      let v = term();
      while (peek() === '+' || peek() === '−') { const k = t[i++]; v = k === '+' ? v + term() : v - term(); }
      return v;
    }
    if (!t.length) throw SYN();
    const v = expr();
    if (i < t.length) throw SYN();
    if (!isFinite(v) || isNaN(v)) throw new Error('Math ERROR');
    return v;
  }

  /* ── 표시 ── */
  const SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
  const sup = (n) => String(n).split('').map((c) => SUP[c] || c).join('');
  function fmtSci(n, eng) {
    let e = Math.floor(Math.log10(Math.abs(n)));
    if (eng) e = Math.floor(e / 3) * 3;
    let m = n / 10 ** e;
    m = parseFloat(m.toPrecision(eng ? 10 : 10));
    if (!eng && Math.abs(m) >= 10) { m /= 10; e += 1; }
    return `${m}×10${sup(e)}`;
  }
  function fmt(n) {
    if (n === 0) return '0';
    const a = Math.abs(n);
    if (st.eng) return fmtSci(n, true);
    if (a >= 1e10 || a < 1e-9) return fmtSci(n, false);
    return String(parseFloat(n.toPrecision(10)));
  }
  function toFrac(x) {
    if (x === Math.floor(x)) return null;
    let h1 = 1, h0 = 0, k1 = 0, k0 = 1, b = x;
    for (let n = 0; n < 20; n++) {
      const a = Math.floor(b);
      [h1, h0] = [a * h1 + h0, h1]; [k1, k0] = [a * k1 + k0, k1];
      if (Math.abs(x - h1 / k1) < 1e-10) break;
      b = 1 / (b - a);
    }
    return k1 <= 9999 && Math.abs(x - h1 / k1) < 1e-10 ? `${h1}⌟${k1}` : null;
  }
  const showTok = (k) => (k === 'E' ? 'ᴇ' : k === '^(' ? '^(' : k);

  /* ── 키 ── [id, 글자, SHIFT 글자, ALPHA 글자, 종류] */
  const TOP_L = [['SHIFT', 'SHIFT', '', '', 'rnd sh'], ['ALPHA', 'ALPHA', '', '', 'rnd al']];
  const TOP_R = [['MODE', 'MODE', 'SETUP', '', 'rnd'], ['ON', 'ON', '', '', 'rnd']];
  const R1L = [['CALC', 'CALC', '', '', 'fn'], ['Abs', 'Abs', '', '', 'fn']];
  const R1R = [['INV', 'x⁻¹', 'x!', '', 'fn'], ['PI', 'π', 'e', '', 'fn']];
  const FNROWS = [
    [['PCT', '%', '', '', 'fn'], ['SQRT', '√▫', '∛▫', '', 'fn'], ['SQ', 'x²', 'x³', '', 'fn'], ['POW', 'x▫', '', '', 'fn'], ['LOG', 'log', '10▫', '', 'fn'], ['LN', 'ln', 'e▫', '', 'fn']],
    [['NEG', '(−)', '', 'A', 'fn'], ['RAN', 'Ran#', '', 'B', 'fn'], ['HYP', 'hyp', '', 'C', 'fn'], ['SIN', 'sin', 'sin⁻¹', 'D', 'fn'], ['COS', 'cos', 'cos⁻¹', 'E', 'fn'], ['TAN', 'tan', 'tan⁻¹', 'F', 'fn']],
    [['RCL', 'RCL', 'STO', '', 'fn'], ['ENG', 'ENG', '', '', 'fn'], ['(', '(', '', '', 'fn'], [')', ')', '', 'X', 'fn'], ['SD', 'S⇔D', '', 'Y', 'fn'], ['MP', 'M+', 'M−', 'M', 'fn']]
  ];
  const NUMROWS = [
    [['7', '7'], ['8', '8'], ['9', '9'], ['DEL', 'DEL', 'INS', '', 'hot'], ['AC', 'AC', 'OFF', '', 'hot']],
    [['4', '4'], ['5', '5'], ['6', '6'], ['×', '×'], ['÷', '÷']],
    [['1', '1'], ['2', '2'], ['3', '3'], ['+', '+'], ['−', '−']],
    [['0', '0'], ['.', '•', 'Ran#'], ['EXP', '×10ˣ', 'π'], ['ANS', 'Ans', 'DRG'], ['=', '=']]
  ];
  const ALPHA_OF = {}; FNROWS.flat().forEach((k) => { if (k[3]) ALPHA_OF[k[0]] = k[3]; });

  function ins(tok) {
    if (st.shown) {                                       // 결과 뒤 바로 연산자 → Ans 이어서, 숫자 → 새 식
      st.shown = false;
      if (['+', '−', '×', '÷', '²', '³', '⁻¹', '!', '%', '^('].includes(tok)) { st.t = ['Ans']; st.cur = 1; }
      else { st.t = []; st.cur = 0; }
    }
    st.t.splice(st.cur, 0, tok); st.cur++; st.err = ''; st.hi = -1;
  }
  function calc() {
    if (!st.t.length) return;
    try {
      const v = evaluate(st.t);
      st.ans = v; st.err = '';
      st.res = st.frac ? (toFrac(v) || fmt(v)) : fmt(v);
      const line = st.t.map(showTok).join('') + ' = ' + fmt(v);
      if (!st.hist.length || st.hist[0].join('') !== st.t.join('')) st.hist.unshift(st.t.slice());
      st.hist = st.hist.slice(0, 30);
      st.tape.unshift(line); st.tape = st.tape.slice(0, 30);
      st.shown = true; st.hi = -1;
    } catch (e) { st.err = e.message || 'Math ERROR'; st.res = ''; }
  }
  function act(k) {
    const sh = st.shift, al = st.alpha, sto = st.sto;
    st.shift = false; st.alpha = false; st.sto = false;
    if ((al || sto) && ALPHA_OF[k]) {
      const v = ALPHA_OF[k];
      if (sto) { try { st.v[v] = st.t.length && !st.shown ? evaluate(st.t) : st.ans; st.res = `${v} ← ${fmt(st.v[v])}`; st.err = ''; st.shown = true; } catch (e) { st.err = e.message; } }
      else ins(v);
      return draw();
    }
    if (isNumTok(k) && !(sh && k === '.')) ins(k);
    else if (['+', '−', '×', '÷', '(', ')'].includes(k)) ins(k);
    else switch (k) {
      case 'SHIFT': st.shift = !sh; st.alpha = false; break;
      case 'ALPHA': st.alpha = !al; break;
      case 'MODE': st.rad = !st.rad; break;
      case 'ON': st = Object.assign(st, { t: [], cur: 0, res: '', err: '', hyp: false, eng: false, frac: false, shown: false, ans: 0 }); VARS.forEach((v) => { st.v[v] = 0; }); break;
      case 'CALC': if (st.hist[0]) { st.t = st.hist[0].slice(); st.cur = st.t.length; st.shown = false; calc(); } break;
      case 'Abs': ins('Abs('); break;
      case 'INV': ins(sh ? '!' : '⁻¹'); break;
      case 'PI': ins(sh ? 'e' : 'π'); break;
      case 'PCT': ins('%'); break;
      case 'SQRT': ins(sh ? '∛(' : '√('); break;
      case 'SQ': ins(sh ? '³' : '²'); break;
      case 'POW': ins('^('); break;
      case 'LOG': ins(sh ? '10^(' : 'log('); break;
      case 'LN': ins(sh ? 'e^(' : 'ln('); break;
      case 'NEG': ins('−'); break;
      case 'RAN': ins('Ran#'); break;
      case 'HYP': st.hyp = !st.hyp; break;
      case 'SIN': case 'COS': case 'TAN': {
        const f = k.toLowerCase() + (st.hyp ? 'h' : '') + (sh ? '⁻¹' : '') + '(';
        st.hyp = false; ins(f); break;
      }
      case 'RCL': if (sh) st.sto = true; else st.alpha = true; break;
      case 'ENG': st.eng = !st.eng; if (st.shown) st.res = fmt(st.ans); break;
      case 'SD': st.frac = !st.frac; if (st.shown) st.res = st.frac ? (toFrac(st.ans) || fmt(st.ans)) : fmt(st.ans); break;
      case 'MP': {
        let v = st.ans;
        try { if (st.t.length && !st.shown) { v = evaluate(st.t); st.ans = v; } } catch (e) { st.err = e.message; break; }
        st.v.M += sh ? -v : v; st.res = fmt(v); st.shown = true; break;
      }
      case 'DEL': if (st.shown) { st.shown = false; st.cur = st.t.length; } if (st.cur > 0) { st.t.splice(st.cur - 1, 1); st.cur--; } st.err = ''; break;
      case 'AC': st.t = []; st.cur = 0; st.res = ''; st.err = ''; st.shown = false; st.hi = -1; break;
      case '.': ins('Ran#'); break;                     // SHIFT + •
      case 'EXP': ins(sh ? 'π' : 'E'); break;
      case 'ANS': if (sh) st.rad = !st.rad; else ins('Ans'); break;
      case '=': calc(); break;
      case 'L': st.shown = false; st.cur = Math.max(0, st.cur - 1); break;
      case 'R': st.shown = false; st.cur = Math.min(st.t.length, st.cur + 1); break;
      case 'U': case 'D': {
        if (!st.hist.length) break;
        st.hi = Math.max(0, Math.min(st.hist.length - 1, st.hi + (k === 'U' ? 1 : -1)));
        st.t = st.hist[st.hi].slice(); st.cur = st.t.length; st.shown = false; st.res = ''; st.err = ''; break;
      }
      case 'TAPE0': st.tape = []; break;
    }
    draw();
  }

  /* ── 그리기 ── */
  const keyHtml = ([id, t, s = '', a = '', cls = '']) => {
    const num = /^[0-9.]$/.test(id) || ['×', '÷', '+', '−', 'EXP', 'ANS', '='].includes(id);
    return `<div class="ck-cell${cls.includes('rnd') ? ' rnd-cell' : ''}"><div class="ck-lab"><b class="ck-s">${esc(s)}</b><b class="ck-a">${esc(a)}</b></div>`
      + `<button type="button" class="ck ${num ? 'num' : ''} ${cls}" data-k="${esc(id)}"><span>${esc(t)}</span></button></div>`;
  };
  function draw() {
    const lcd = document.getElementById('calc-lcd'); if (!lcd) return;
    const toks = st.t.map((k) => `<span>${esc(showTok(k))}</span>`);
    toks.splice(st.cur, 0, '<i class="lcd-cur"></i>');
    const ind = [st.shift ? 'S' : '', st.alpha ? 'A' : '', st.sto ? 'STO' : '', st.v.M ? 'M' : '', st.hyp ? 'hyp' : '', st.rad ? 'R' : 'D', st.eng ? 'ENG' : '', 'Math ▲'];
    lcd.innerHTML = `<div class="lcd-ind">${ind.map((x) => `<b>${esc(x)}</b>`).join('')}</div>`
      + `<div class="lcd-expr">${toks.join('')}</div>`
      + `<div class="lcd-res${st.err ? ' err' : ''}">${esc(st.err || st.res || (st.t.length ? '' : '0'))}</div>`;
    const ex = lcd.querySelector('.lcd-expr'); ex.scrollLeft = ex.scrollWidth;
    document.querySelectorAll('.calc-body [data-k="SHIFT"]').forEach((b) => b.classList.toggle('on', st.shift));
    document.querySelectorAll('.calc-body [data-k="ALPHA"]').forEach((b) => b.classList.toggle('on', st.alpha || st.sto));
    document.getElementById('calc-tape').innerHTML = st.tape.length ? st.tape.map((t) => `<li>${esc(t)}</li>`).join('') : '<li class="muted">계산 기록이 여기에 쌓입니다.</li>';
  }
  function onKey(e) {
    if (!document.getElementById('calc-lcd')) { document.removeEventListener('keydown', onKey); return; }
    if (e.target.closest && e.target.closest('input, textarea, select')) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const m = { Enter: '=', '=': '=', Escape: 'AC', Backspace: 'DEL', Delete: 'AC', '*': '×', x: '×', X: '×', '/': '÷', '-': '−', '+': '+',
      '^': 'POW', ',': '.', ArrowLeft: 'L', ArrowRight: 'R', ArrowUp: 'U', ArrowDown: 'D', '(': '(', ')': ')', '%': 'PCT' };
    const k = m[e.key] || (/^[0-9.]$/.test(e.key) ? e.key : null);
    if (k) { e.preventDefault(); act(k); }
  }
  function render() {
    const view = document.getElementById('view');
    view.innerHTML = `
      <div class="page-title"><span class="label">공학용 계산기 · 수식 입력 · 키보드 입력 가능</span>계산기</div>
      <div class="calc-wrap">
        <div class="calc-body" role="application" aria-label="공학용 계산기">
          <div class="calc-head"><b class="calc-brand">CBT</b><b class="calc-model">SCI-1201 PLUS</b></div>
          <div class="calc-sub"><i>2-LINE MATH DISPLAY</i><b>정비산업기사 edition</b></div>
          <div class="calc-lcd-frame"><div id="calc-lcd" class="calc-lcd"></div></div>
          <div class="calc-top">
            <div class="calc-tl">${TOP_L.map(keyHtml).join('')}${R1L.map(keyHtml).join('')}</div>
            <div class="calc-pad"><button type="button" class="pd u" data-k="U" aria-label="위">▲</button><button type="button" class="pd l" data-k="L" aria-label="왼쪽">◀</button><button type="button" class="pd r" data-k="R" aria-label="오른쪽">▶</button><button type="button" class="pd d" data-k="D" aria-label="아래">▼</button><span class="pd-c"></span></div>
            <div class="calc-tl">${TOP_R.map(keyHtml).join('')}${R1R.map(keyHtml).join('')}</div>
          </div>
          <div class="calc-fn">${FNROWS.flat().map(keyHtml).join('')}</div>
          <div class="calc-num">${NUMROWS.flat().map(keyHtml).join('')}</div>
        </div>
        <div class="card calc-side"><div class="row" style="justify-content:space-between;align-items:center"><b>계산 기록</b><button type="button" class="btn sm" data-k="TAPE0">기록 지우기</button></div><ol id="calc-tape" class="calc-tape"></ol>
          <p class="muted" style="font-size:13px;margin-top:10px">예) 제동력: (150+132)÷650×100 =<br>SHIFT → 노란 기능, ALPHA → 분홍 변수, SHIFT RCL(STO) → 변수에 저장<br>MODE: 도(D)·라디안(R) 전환, ◀▶ 커서, ▲▼ 이전 식<br>키보드: 숫자 · + − * / ^ ( ) · Enter · ⌫ · Esc</p></div>
      </div>`;
    view.onclick = (e) => { const b = e.target.closest('[data-k]'); if (b) act(b.dataset.k); };
    document.removeEventListener('keydown', onKey); document.addEventListener('keydown', onKey);
    draw();
  }
  window.CALC = { render, _eval: (s) => evaluate(s) };
})();
