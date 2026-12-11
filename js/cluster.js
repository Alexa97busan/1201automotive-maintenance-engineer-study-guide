/* 실차 계기판 공용: 바늘 관성·시동 스윕·바늘 그림자·경고등. 터보 3D 와 엔진 3D 가 같이 쓴다. */
const NS = 'http://www.w3.org/2000/svg';
const BOOT = 1600;                                   // 키 ON: 바늘이 끝까지 갔다 오고 경고등이 켜진다(ms)

function el(tag, attrs) {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  return e;
}

/* SVG 에 안쪽 단차·바늘 그림자·캡 광택·비스듬한 반사를 얹는다. innerHTML 을 다시 그리면 다시 얹는다. */
function layers(svg) {
  let sh = svg.querySelector('.tc-sh');
  if (sh) return sh;
  const nd = svg.querySelector('.tc-nd'); if (!nd) return null;
  svg.insertBefore(el('circle', { class: 'tc-lip', cx: 60, cy: 60, r: 55 }), svg.firstChild);
  svg.insertBefore(el('circle', { class: 'tc-ring', cx: 60, cy: 60, r: 21 }), nd);
  sh = el('g', { class: 'tc-sh' }); sh.appendChild(nd.querySelector('.tc-pin').cloneNode()); sh.firstChild.setAttribute('class', 'tc-shp'); svg.insertBefore(sh, nd);
  nd.appendChild(el('ellipse', { class: 'tc-shine', cx: 58, cy: 57.6, rx: 3.4, ry: 2.2, transform: 'rotate(-35 58 57.6)' }));
  svg.appendChild(el('path', { class: 'tc-glare', d: 'M22 92L88 18Q98 25 104 36L40 106Q30 100 22 92Z' }));
  return sh;
}

export function needle(svg, min = 150, max = 390) {
  let a = min, w = 0, target = min, raf = 0, last = 0, fed = 0, boot = 0, booted = false;
  const draw = (deg) => {
    const sh = layers(svg); if (!sh) return;
    svg.querySelector('.tc-nd').setAttribute('transform', `rotate(${deg.toFixed(2)} 60 60)`);
    sh.setAttribute('transform', `translate(1.8 3) rotate(${deg.toFixed(2)} 60 60)`);
  };
  const step = (now) => {
    const dt = Math.min(0.032, (now - last) / 1000 || 0.016); last = now;
    let goal = target;
    if (boot) { const k = (now - boot) / BOOT; if (k >= 1) boot = 0; else goal = min + (max - min) * Math.sin(Math.PI * Math.min(1, k * 1.08)) ** 2; }
    w += ((boot ? 700 : 240) * (goal - a) - (boot ? 52 : 23) * w) * dt; a += w * dt;      // 감쇠 스프링: 살짝 넘쳤다 돌아온다
    if (a < min - 1.5) { a = min - 1.5; w *= -0.25; }                                     // 멈춤 핀
    const live = now - fed < 250 && target > min + 4;
    draw(a + (live ? Math.sin(now / 23) * 0.22 + Math.sin(now / 61) * 0.18 : 0));          // 회전 중 잔떨림
    raf = boot || live || Math.abs(goal - a) > 0.05 || Math.abs(w) > 0.5 ? requestAnimationFrame(step) : 0;
  };
  const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); } };
  const io = new IntersectionObserver((es) => { if (!booted && es.some((e) => e.isIntersecting)) { booted = true; io.disconnect(); boot = performance.now(); wake(); } });
  io.observe(svg); draw(a);
  return { set(deg) { target = deg; fed = performance.now(); wake(); } };
}

/* 눈금판 SVG 내용: label 칸마다 큰 눈금·숫자, red 부터 빨간 구간 */
export function dial(max, step_, label, red, unit, fmt) {
  const pt = (v, r) => { const a = (150 + 240 * v / max) * Math.PI / 180; return [(60 + r * Math.cos(a)).toFixed(1), (60 + r * Math.sin(a)).toFixed(1)]; };
  let h = '<circle class="tc-face" cx="60" cy="60" r="57"/>';
  if (red < max) { const [a, b] = pt(red, 47), [x, y] = pt(max, 47); h += `<path class="tc-red" d="M${a} ${b}A47 47 0 0 1 ${x} ${y}"/>`; }
  for (let i = 1; i < Math.round(max / step_) * 5; i++) {              // 잔눈금
    if (i % 5) { const v = i * step_ / 5, [a, b] = pt(v, 47), [x, y] = pt(v, 50); h += `<line class="tc-fn${v >= red ? ' tc-rd' : ''}" x1="${a}" y1="${b}" x2="${x}" y2="${y}"/>`; }
  }
  for (let i = 0; i <= Math.round(max / step_); i++) {
    const v = i * step_, major = i % label === 0, [a, b] = pt(v, major ? 40 : 44), [x, y] = pt(v, 50);
    h += `<line class="${major ? 'tc-mj' : 'tc-mn'}${v >= red ? ' tc-rd' : ''}" x1="${a}" y1="${b}" x2="${x}" y2="${y}"/>`;
    if (major) { const [tx, ty] = pt(v, 31); h += `<text class="tc-n" x="${tx}" y="${ty}">${fmt(v)}</text>`; }
  }
  return h + `<text class="tc-u" x="60" y="81">${unit}</text><g class="tc-nd"><path class="tc-pin" d="M47 57.9L60 57.6L105 59.5L105 60.5L60 62.4L47 62.1Z"/><circle class="tc-cap" cx="60" cy="60" r="7.5"/><circle class="tc-dot" cx="60" cy="60" r="2.6"/></g><path class="tc-glass" d="M13 47A49 49 0 0 1 107 47Q86 33 60 36Q32 39 13 47Z"/>`;
}

const ICON = {                                        // 24×24 선 그림
  engine: 'M7 7h3V5h5v2h2l2 3h2v7h-2l-2 2H9l-3-3H4v-4h2V9zM2 10v8',
  oil: 'M3 10l4 1 4-2h4l-1 7H7l-1-4zM11 9V6m-2 0h4M15 11l7-2-5 5M20 15q-2 3 0 3.6q2-.6 0-3.6',
  batt: 'M3 7h18v12H3zM6 7V5h3v2M15 7V5h3v2M6 12h4M14 12h4M16 10v4',
  temp: 'M12 14V4h3M12 7h3M12 10h3M12 14a2.5 2.5 0 1 0 .01 0M3 20q3-2 6 0t6 0t6 0',
  brake: 'M12 5a7 7 0 1 0 .01 0M12 8.5v4M12 15v.6M4 6q-4 6 0 12M20 6q4 6 0 12',
  boost: 'M12 5a7 7 0 1 0 7 7h-7zM19 12V6h3M12 9a3 3 0 1 0 .01 0',
  shift: 'M12 3l9 10h-5v8H8v-8H3z',
};
Object.assign(ICON, {
  neutral: 'M7 19V5l10 14V5',
  beam: 'M13 6c5 0 8 3 8 6s-3 6-8 6zM3 7h6M3 12h6M3 17h6',
  stall: 'M12 3l10 18H2zM12 10v5M12 18v.4',
});
const NAME = { neutral: '중립', beam: '상향등', stall: '실속', engine: '엔진 점검', oil: '유압', batt: '충전', temp: '고온', brake: '브레이크', boost: '과급', shift: '변속 시점' };

/* 경고등 줄. 처음 보일 때 전부 켜 전구를 점검한 뒤 set() 값대로 켠다. */
export function lamps(host, keys) {
  const row = document.createElement('div'); row.className = 'cl-lamps';
  row.innerHTML = keys.map((k) => `<i class="cl-${k}" title="${NAME[k]} 경고등"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[k]}"/></svg></i>`).join('') + '<b class="cl-odo"></b>';
  host.appendChild(row);
  const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); row.classList.add('boot'); setTimeout(() => row.classList.remove('boot'), BOOT); } });
  io.observe(row);
  return {
    set(k, on) { row.querySelector('.cl-' + k)?.classList.toggle('on', !!on); },
    odo(t) { const o = row.querySelector('.cl-odo'); if (o.textContent !== t) o.textContent = t; },
  };
}
