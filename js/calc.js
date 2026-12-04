/* 계산기: 가상 컴퓨터 안의 프로그램 (#/calc). eval 없이 직접 계산한다.
 * 사칙연산 · % · √ · x² · 1/x · ± · 지우기, 키보드(숫자·+−*÷·Enter·Esc·Backspace) 지원, 아래에 계산 기록. */
(function () {
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const OPS = { '+': (a, b) => a + b, '-': (a, b) => a - b, '*': (a, b) => a * b, '/': (a, b) => a / b };
  const SYM = { '+': '+', '-': '−', '*': '×', '/': '÷' };
  let s = { cur: '0', acc: null, op: null, fresh: true, expr: '', tape: [] };

  const fmt = (n) => {
    if (!isFinite(n)) return '오류';
    const r = Math.round(n * 1e10) / 1e10;
    return Math.abs(r) >= 1e15 || (r !== 0 && Math.abs(r) < 1e-9) ? r.toExponential(8) : String(r);
  };
  const num = () => parseFloat(s.cur);
  function input(d) {
    if (s.cur === '오류') s.cur = '0';
    if (s.fresh) { s.cur = d === '.' ? '0.' : d; s.fresh = false; return; }
    if (d === '.' && s.cur.includes('.')) return;
    if (s.cur.replace(/[-.]/g, '').length >= 15) return;
    s.cur = s.cur === '0' && d !== '.' ? d : s.cur + d;
  }
  function op(o) {
    if (s.op && !s.fresh) { s.acc = OPS[s.op](s.acc, num()); s.cur = fmt(s.acc); }
    else if (s.acc == null || !s.op) s.acc = num();
    s.op = o; s.fresh = true; s.expr = fmt(s.acc) + ' ' + SYM[o];
  }
  function equals() {
    if (!s.op) return;
    const b = num(), r = OPS[s.op](s.acc, b);
    const line = `${fmt(s.acc)} ${SYM[s.op]} ${fmt(b)} = ${fmt(r)}`;
    s.tape.unshift(line); s.tape = s.tape.slice(0, 30);
    s.cur = fmt(r); s.expr = line.replace(/ = .*/, ' ='); s.acc = null; s.op = null; s.fresh = true;
  }
  function unary(f, label) {
    const a = num(), r = f(a);
    s.tape.unshift(`${label.replace('x', fmt(a))} = ${fmt(r)}`); s.tape = s.tape.slice(0, 30);
    s.cur = fmt(r); s.fresh = true;
  }
  function act(k) {
    if (/^[0-9.]$/.test(k)) input(k);
    else if (OPS[k]) op(k);
    else if (k === '=') equals();
    else if (k === 'C') s = { cur: '0', acc: null, op: null, fresh: true, expr: '', tape: s.tape };
    else if (k === 'CE') { s.cur = '0'; s.fresh = true; }
    else if (k === 'BS') { if (!s.fresh) s.cur = s.cur.length > 1 && s.cur !== '-0' ? s.cur.slice(0, -1).replace(/^-$/, '0') : '0'; }
    else if (k === 'NEG') { if (s.cur !== '0') s.cur = s.cur.startsWith('-') ? s.cur.slice(1) : '-' + s.cur; }
    else if (k === '%') { s.cur = fmt(s.acc != null && s.op ? s.acc * num() / 100 : num() / 100); s.fresh = true; }
    else if (k === 'SQRT') unary(Math.sqrt, '√(x)');
    else if (k === 'SQ') unary((a) => a * a, '(x)²');
    else if (k === 'INV') unary((a) => 1 / a, '1/(x)');
    else if (k === 'TAPE0') s.tape = [];
    draw();
  }
  const KEYS = [['C', 'C'], ['CE', 'CE'], ['BS', '⌫'], ['/', '÷'], ['SQRT', '√'], ['7', '7'], ['8', '8'], ['9', '9'], ['*', '×'], ['SQ', 'x²'],
    ['4', '4'], ['5', '5'], ['6', '6'], ['-', '−'], ['INV', '1/x'], ['1', '1'], ['2', '2'], ['3', '3'], ['+', '+'], ['%', '%'], ['NEG', '±'], ['0', '0'], ['.', '.'], ['=', '=']];
  function draw() {
    const d = document.getElementById('calc-disp'); if (!d) return;
    d.textContent = s.cur;
    document.getElementById('calc-expr').textContent = s.expr || ' ';
    document.getElementById('calc-tape').innerHTML = s.tape.length ? s.tape.map((t) => `<li>${esc(t)}</li>`).join('') : '<li class="muted">계산 기록이 여기에 쌓입니다.</li>';
  }
  function onKey(e) {
    if (!document.getElementById('calc-disp')) { document.removeEventListener('keydown', onKey); return; }
    if (e.target.closest && e.target.closest('input, textarea, select')) return;
    const m = { Enter: '=', '=': '=', Escape: 'C', Backspace: 'BS', Delete: 'CE', x: '*', X: '*', '÷': '/', ',': '.' };
    const k = m[e.key] || e.key;
    if (/^[0-9.]$/.test(k) || OPS[k] || ['=', 'C', 'BS', 'CE', '%'].includes(k)) { e.preventDefault(); act(k); }
  }
  function render() {
    const view = document.getElementById('view');
    view.innerHTML = `
      <div class="page-title"><span class="label">공식 계산 · 단위 환산 · 키보드 입력 가능</span>계산기</div>
      <div class="calc-wrap">
        <div class="card calc">
          <div class="calc-screen"><div id="calc-expr" class="calc-expr"></div><div id="calc-disp" class="calc-disp">0</div></div>
          <div class="calc-keys">${KEYS.map(([k, t]) => `<button type="button" class="btn calc-k${/^[0-9.]$/.test(k) ? ' num' : k === '=' ? ' primary eq' : ''}" data-k="${k}">${t}</button>`).join('')}</div>
        </div>
        <div class="card calc-side"><div class="row" style="justify-content:space-between;align-items:center"><b>계산 기록</b><button type="button" class="btn sm" data-k="TAPE0">기록 지우기</button></div><ol id="calc-tape" class="calc-tape"></ol>
          <p class="muted" style="font-size:13px;margin-top:10px">예) 제동력 합: 150 + 132 = 282 → ÷ 650 → × 100<br>키보드: 숫자 · + − * / · Enter(=) · Esc(C) · ⌫</p></div>
      </div>`;
    view.onclick = (e) => { const b = e.target.closest('[data-k]'); if (b) act(b.dataset.k); };
    document.removeEventListener('keydown', onKey); document.addEventListener('keydown', onKey);
    draw();
  }
  const st = document.createElement('style');
  st.textContent = '.calc-wrap{display:flex;gap:16px;flex-wrap:wrap;align-items:flex-start}.calc{width:min(100%,380px)}.calc-side{flex:1;min-width:220px}'
    + '.calc-screen{border:2px inset currentColor;background:#F4F8EF;color:#111;padding:8px 12px;margin-bottom:12px;text-align:right;font-family:ui-monospace,Menlo,Consolas,monospace}'
    + '.calc-expr{min-height:18px;font-size:13px;opacity:.7}.calc-disp{font-size:32px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
    + '.calc-keys{display:grid;grid-template-columns:repeat(5,1fr);gap:6px}.calc-k{min-height:46px;justify-content:center;font-size:18px;padding:0}.calc-k.eq{grid-column:span 2}'
    + '.calc-tape{margin:8px 0 0;padding-left:20px;max-height:340px;overflow:auto;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:14px}.calc-tape li{margin:3px 0}';
  document.head.appendChild(st);
  window.CALC = { render };
})();
