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

const ICON = {                                        // 24×24 선 그림
  engine: 'M7 7h3V5h5v2h2l2 3h2v7h-2l-2 2H9l-3-3H4v-4h2V9zM2 10v8',
  oil: 'M3 10l4 1 4-2h4l-1 7H7l-1-4zM11 9V6m-2 0h4M15 11l7-2-5 5M20 15q-2 3 0 3.6q2-.6 0-3.6',
  batt: 'M3 7h18v12H3zM6 7V5h3v2M15 7V5h3v2M6 12h4M14 12h4M16 10v4',
  temp: 'M12 14V4h3M12 7h3M12 10h3M12 14a2.5 2.5 0 1 0 .01 0M3 20q3-2 6 0t6 0t6 0',
  brake: 'M12 5a7 7 0 1 0 .01 0M12 8.5v4M12 15v.6M4 6q-4 6 0 12M20 6q4 6 0 12',
  boost: 'M12 5a7 7 0 1 0 7 7h-7zM19 12V6h3M12 9a3 3 0 1 0 .01 0',
  shift: 'M12 3l9 10h-5v8H8v-8H3z',
};
const NAME = { engine: '엔진 점검', oil: '유압', batt: '충전', temp: '고온', brake: '브레이크', boost: '과급', shift: '변속 시점' };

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
