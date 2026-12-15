/* 엔진 3D 계기판: 엔진마다 기준 차량(최고속도·단수·무게)을 두고 자동차·오토바이·비행기 계기판을 그린다.
   최고속도는 2026-12-11 웹(제조사 제원·위키·자동차 DB)에서 대조했다.
   공식 값이 없어 대략값인 것: VT I8 V2 V4T V4N NV6 NV25 V8 B4 R2 P2 PD16 RD20, 특정 차종이 아닌 것: S2. (V6 캠리·D4 320d 는 2026-12-15 에 실차로 바꾼 대략값) */
import { needle, lamps, dial } from './cluster.js?v=3';

const c = (ref, top, mass, gears = 6) => ({ type: 'car', ref, top, mass, gears });
const b = (ref, top, mass, gears = 6) => ({ type: 'bike', ref, top, mass, gears });
const p = (ref, top, mass, v0) => ({ type: 'plane', ref, top, mass, v0, gears: 0 });
export const VEH = {
  I2: c('피아트 500 트윈에어', 173, 1050), I3: c('포드 포커스 1.0 에코부스트', 193, 1350), I4: c('마쓰다 MX-5 2.0', 214, 1100),
  VT: c('혼다 시빅 타입R(EK9)', 235, 1100, 5), I5: c('아우디 RS3(옵션 해제)', 290, 1600, 7), I6: c('BMW M3(E36)', 250, 1550),
  BM6: c('BMW M340i', 250, 1750, 8), I8: c('뷰익 로드마스터(1930년대)', 145, 2000, 3), V2: b('두카티 1299 파니갈레', 299, 270),
  V4: c('포르쉐 919 하이브리드', 340, 950, 7), DV4: b('두카티 파니갈레 V4', 299, 275), DV4R: b('두카티 파니갈레 V4 R', 315, 265),
  V4T: c('포드 타우누스 V4', 150, 1000, 4), V4N: c('란치아 풀비아 쿠페', 170, 1000, 5), VR6: c('폭스바겐 골프 VR6', 225, 1350, 5),
  V6: c('토요타 캠리 3.5 V6', 230, 1600), MB6: c('메르세데스 E350', 250, 1800, 7), AU6: c('아우디 S4', 250, 1750, 8),
  NV6: c('SM7 노바 3.5', 230, 1700, 6), NV25: c('인피니티 G25', 220, 1650, 7), LX6: c('렉서스 IS350', 230, 1700, 6),
  V8: c('쉐보레 카마로 SS', 290, 1750), V10: c('람보르기니 우라칸', 325, 1550, 7), V12: c('람보르기니 아벤타도르 SV', 350, 1700, 7),
  B4: c('수바루 임프레자 2.5', 205, 1400), B6: c('포르쉐 911 GT3', 318, 1450, 7), W12: c('벤틀리 컨티넨탈 GT', 333, 2300, 8),
  W16: c('부가티 시롱', 420, 2050, 7), R2: c('마쓰다 RX-7(FD)', 250, 1300, 5), FP8: c('페라리 458 이탈리아', 325, 1500, 7),
  P2: b('야마하 MT-07', 214, 260), D4: c('BMW 320d(F30)', 230, 1500), PD20: c('푸조 407 2.0 HDi', 208, 1700),
  PD16: c('푸조 308 1.6 HDi', 190, 1450), RD15: c('르노 메간 1.5 dCi', 190, 1350), RD20: c('르노삼성 QM5 2.0 dCi', 184, 1750),
  HY4: c('토요타 프리우스', 180, 1450, 0), S2: b('2행정 125cc 스쿠터', 95, 180, 4), RAD: p('F4F 와일드캣 전투기', 515, 3600, 140),
  OP: p('융커스 Ju 86(엔진 1기당)', 325, 4000, 120),
};

/* 실차 0→100 km/h(초, 최고속도 105 이하는 0→60). 2026-12-11 웹 검색 요약으로 확인. 없는 차(D4 S2)는 모델 값.
   대략값: I3 VT V2 V4 DV4 DV4R V4N NV6 NV25 LX6 V8 B4 R2 PD16 RD15 RD20 · 추정값: I8, 비행기(RAD OP, 이륙 활주). */
const Z100 = {
  I2: 11.0, I3: 11.1, I4: 7.3, VT: 6.6, I5: 3.8, I6: 5.5, BM6: 4.4, I8: 18, V2: 3.2, V4: 2.2, DV4: 3.2, DV4R: 3.2,
  V4T: 20, V4N: 12.4, VR6: 7.6, MB6: 6.3, AU6: 4.7, NV6: 8.3, NV25: 7.6, LX6: 5.9, V8: 4.5, V10: 3.2, V12: 2.8,
  B4: 8.7, B6: 3.4, W12: 3.7, W16: 2.4, R2: 5.2, FP8: 3.4, P2: 3.8, PD20: 9.8, PD16: 11.4, RD15: 12.3, RD20: 10.4,
  HY4: 10.4, RAD: 8, OP: 9, D4: 7.5,
};
const MANUAL = new Set(['I2', 'I3', 'I4', 'VT', 'I6', 'V4T', 'V4N', 'VR6', 'V8', 'B4', 'R2', 'P2', 'PD20', 'PD16', 'RD15']);
const mark100 = (V) => (V.top > 105 ? 100 : 60);          // 최고속도가 낮으면 0→60 을 잰다

/* 가속도(m/s²): 접지 한계와 출력÷(무게×속도) 중 작은 쪽, 최고속도에 가까울수록 공기저항이 먹는다. k 는 실차 시간에 맞춘 보정값. */
function accel(V, E, v, k) {
  const grip = V.type === 'plane' ? 4 : V.type === 'bike' ? 9 : E.hp / V.mass > 0.35 ? 11 : 6;
  return k * Math.min(grip, E.hp * 735.5 * 0.85 / (V.mass * Math.max(v / 3.6, 6))) * Math.max(0.05, 1 - (v / V.top) ** 3);
}
const gearTopOf = (V, g) => V.top * Math.pow(g / V.gears, 0.8);
const SHIFT_AT = 0.98;                                       // 풀 스로틀이면 레드라인 바로 아래에서 올린다
function time100(V, E, k, goal) {                          // D 단 풀 스로틀로 0→goal 걸리는 시간(변속 시간 포함)
  let v = 0, t = 0, g = 1;
  for (; v < goal && t < 120; t += 0.02) {
    if (g < V.gears && v >= gearTopOf(V, g) * SHIFT_AT) { g++; t += V.shift; }
    v += accel(V, E, v, k) * 3.6 * 0.02;
  }
  return t;
}
function fit(V, E) {                                      // 실차 시간이 나오는 k 를 이분 탐색
  if (!V.z) return 1;
  let lo = 0.2, hi = 4;
  for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; if (time100(V, E, mid, mark100(V)) > V.z) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}

const clamp = (v, a = 0, z = 1) => Math.min(z, Math.max(a, v));
const nice = (top) => {                                  // 눈금판: 최고속도보다 조금 큰 끝값과 숫자 간격
  const max = Math.ceil(top * 1.08 / 40) * 40;
  const [step, label] = max <= 160 ? [10, 2] : max <= 320 ? [20, 2] : max <= 480 ? [20, 4] : [40, 2];
  return { max, step, label };
};
const svg = (cls, name, html) => `<svg class="wg-e-tacho ${cls}" viewBox="0 0 120 120" role="img" aria-label="${name}">${html}</svg>`;
const pol = (deg, r) => [60 + r * Math.cos(deg * Math.PI / 180), 60 + r * Math.sin(deg * Math.PI / 180)].map((x) => x.toFixed(1));
const arc = (a, z, max, r, cls) => { const [x, y] = pol(150 + 240 * a / max, r), [u, v] = pol(150 + 240 * z / max, r); return `<path class="${cls}" d="M${x} ${y}A${r} ${r} 0 ${240 * (z - a) / max > 180 ? 1 : 0} 1 ${u} ${v}"/>`; };
const NEEDLE = '<g class="tc-nd"><path class="tc-pin" d="M47 57.9L60 57.6L105 59.5L105 60.5L60 62.4L47 62.1Z"/><circle class="tc-cap" cx="60" cy="60" r="7.5"/><circle class="tc-dot" cx="60" cy="60" r="2.6"/></g>';
let uid = 0, launchRaf = 0;

export function cluster(gauge, tacho) {
  const box = document.createElement('div'); box.className = 'wg-e-spd'; tacho.after(box);
  const ref = document.createElement('p'); ref.className = 'wg-e-vref';
  const gears = document.createElement('div'); gears.className = 'wg-e-gears'; gears.setAttribute('role', 'group'); gears.setAttribute('aria-label', '변속 단수');
  gauge.append(gears, ref);
  let K = 1, run = null, last = '', pause = 0, curGear = 1, V = null, E = null, spd = null, lamp = null, extra = [], sel = -1, v = 0, t = 0, alt = 0, vsi = 0, sc = null, ui = {};
  gears.addEventListener('click', (ev) => { const b2 = ev.target.closest('[data-gear]'); if (!b2) return; sel = +b2.dataset.gear; mark(); });
  const mark = () => gears.querySelectorAll('button').forEach((x) => { const on = +x.dataset.gear === sel; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); });
  const add = (cls, html, first) => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; if (first) gauge.prepend(d); else gauge.insertBefore(d, gears); extra.push(d); return d; };

  function build() {
    extra.forEach((x) => x.remove()); extra = []; ui = {}; gauge.querySelector('.cl-lamps')?.remove();
    gauge.classList.remove('v-car', 'v-bike', 'v-plane'); gauge.classList.add('v-' + V.type);
    sc = nice(V.top); K = fit(V, E); run = null; last = ''; pause = 0; curGear = 1; sel = -1; v = 0; alt = 0; vsi = 0; box.textContent = ''; spd = null;
    const plane = V.type === 'plane', bike = V.type === 'bike';
    if (!bike) {
      const arcs = plane ? arc(V.v0 * 0.8, V.top * 0.45, sc.max, 53, 'tc-arc-w') + arc(V.v0, V.top * 0.8, sc.max, 49.5, 'tc-arc-g') + arc(V.top * 0.8, V.top, sc.max, 49.5, 'tc-arc-y') : '';
      box.innerHTML = svg('wg-e-speedo', plane ? '대기속도계' : '속도계', arcs + dial(sc.max, sc.step, plane ? sc.label * 2 : sc.label, V.top, plane ? 'IAS km/h' : 'km/h', String)) + '<b class="wg-e-kmh">0</b>';
      spd = needle(box.firstChild);
    }
    if (bike) {
      add('wg-e-leds', '<i></i>'.repeat(12), true);
      const d = add('wg-e-tft', `<div class="tf-top"><b class="tf-spd">0</b><span>km/h</span><em class="tf-gear">N</em></div><div class="tf-bar"><i></i><u style="left:${(V.top / sc.max * 100).toFixed(1)}%"></u></div>`
        + `<div class="tf-sc">${[0, 0.25, 0.5, 0.75, 1].map((k) => `<span>${Math.round(sc.max * k)}</span>`).join('')}</div><small class="tf-info"></small>`);
      ui = { spd: d.querySelector('.tf-spd'), gear: d.querySelector('.tf-gear'), bar: d.querySelector('.tf-bar i'), info: d.querySelector('.tf-info'), leds: [...gauge.querySelectorAll('.wg-e-leds i')] };
    }
    if (plane) {
      const id = 'att' + (++uid);
      const ladder = [-20, -10, 10, 20].map((d) => `<path d="M50 ${60 - d * 1.2}h20" class="at-l"/><text x="45" y="${60 - d * 1.2}" class="at-t">${Math.abs(d)}</text>`).join('');
      const att = add('wg-e-air a-att', svg('a-ai', '자세계', `<clipPath id="${id}"><circle cx="60" cy="60" r="48"/></clipPath><g clip-path="url(#${id})"><g class="at-h"><rect x="-40" y="-100" width="200" height="160" fill="#2f7fd0"/><rect x="-40" y="60" width="200" height="160" fill="#7a4a22"/><path d="M-40 60h200" class="at-l"/>${ladder}</g></g><path class="at-p" d="M26 60h22l6 7M94 60H72l-6 7M57 60h6"/><path class="at-m" d="M60 14l-4-8h8z"/>`));
      let tick = ''; for (let i = 0; i < 50; i++) { const [x, y] = pol(-90 + i * 7.2, 50), [x2, y2] = pol(-90 + i * 7.2, i % 5 ? 46 : 42); tick += `<line class="${i % 5 ? 'tc-fn' : 'tc-mj'}" x1="${x}" y1="${y}" x2="${x2}" y2="${y2}"/>`; if (i % 5 === 0) { const [tx, ty] = pol(-90 + i * 7.2, 33); tick += `<text class="tc-n" x="${tx}" y="${ty}">${i / 5}</text>`; } }
      const am = add('wg-e-air a-alt', svg('a-al', '고도계', `<circle class="tc-face" cx="60" cy="60" r="57"/>${tick}<text class="tc-u" x="60" y="43">ALT ×100 m</text><path class="al-k" d="M57 60L59 34L61 34L63 60Z"/>` + NEEDLE.replace('L105 59.5L105 60.5', 'L106 59.5L106 60.5')) + '<b class="a-val">0</b>');
      const mp = add('wg-e-air a-map', svg('a-mp', '흡기압계', dial(60, 5, 2, 50, 'MAP inHg', String)));
      const vs = add('wg-e-air a-vsi', svg('a-vs', '승강계', dial(20, 2.5, 2, 999, 'VSI m/s', (x) => x - 10)));
      add('wg-e-air a-state', '<b></b>');
      ui = { hor: att.querySelector('.at-h'), alt: am.querySelector('.tc-nd'), altK: am.querySelector('.al-k'), altV: am.querySelector('.a-val'), map: needle(mp.querySelector('svg')), vsi: needle(vs.querySelector('svg')), state: gauge.querySelector('.a-state b') };
    }
    gears.hidden = plane;
    if (!plane) {
      gears.innerHTML = '<span>단수</span>' + ['N', 'D', ...Array.from({ length: V.gears }, (_, i) => i + 1)].map((g) => `<button type="button" class="wg-btn" data-gear="${g === 'N' ? 0 : g === 'D' ? -1 : g}">${g}</button>`).join('');
      mark();
    }
    lamp = lamps(gauge, plane ? ['batt', 'oil', 'temp', 'stall'] : bike ? ['neutral', 'beam', 'engine', 'oil', 'temp'] : ['engine', 'oil', 'batt', 'temp', 'shift']);
    show();
  }

  const gearTop = (g) => gearTopOf(V, g);
  const show = () => put(ref, `기준: ${V.ref} · 최고 약 ${V.top} km/h` + (V.z ? ` · 0→${mark100(V)} ${V.z}초` : '') + last);
  const put = (el, txt) => { if (el && el.textContent !== txt) el.textContent = txt; };

  return {
    engine(name, e) { const nv = VEH[name] || c('일반 승용차', 200, 1400); nv.z = Z100[name] || 0; nv.shift = nv.type === 'plane' ? 0 : MANUAL.has(name) ? 0.35 : 0.1; E = e; if (nv !== V) { V = nv; build(); } return V; },
    info() { return V ? { ref: V.ref, mass: V.mass, top: V.top, type: V.type, z: V.z, gears: V.gears } : null; },
    /* 다이노 창 가속 측정: 정지에서 풀 스로틀로 0→goal(km/h). 실차 0→100 시간에 맞춘 보정값 K 로 계산하고, 오래 걸리면 배속으로 빨리 감아 보여 준다. */
    launch(goal, cb) {
      this.stopLaunch();
      if (!V || !E) return false;
      const total = time100(V, E, K, goal);
      if (V.top < goal * 0.995 || total >= 120) { cb({ fail: true, top: V.top }); return false; }
      const sp = Math.max(1, total / 12);
      let sv = 0, st = 0, g = 1, hold = 0, prev = performance.now();
      const step = (now) => {
        let left = Math.min(0.1, (now - prev) / 1000) * sp; prev = now;
        while (left > 1e-9 && sv < goal) {
          const h = Math.min(0.01, left); left -= h; st += h;
          if (hold > 0) { hold -= h; continue; }
          if (g < V.gears && sv >= gearTopOf(V, g) * SHIFT_AT) { g++; hold = V.shift; continue; }
          sv += accel(V, E, sv, K) * 3.6 * h;
        }
        const done = sv >= goal, rpm = V.gears ? Math.min(E.lim, Math.max(E.idle, sv / gearTopOf(V, g) * E.red, g === 1 || sv < 25 ? E.idle + (E.red - E.idle) * 0.45 : 0)) : E.red * clamp(sv / V.top);
        cb({ v: Math.min(sv, goal), t: st, g: V.gears ? g : 0, rpm, sp, done });
        if (done) { launchRaf = 0; return; }
        launchRaf = requestAnimationFrame(step);
      };
      launchRaf = requestAnimationFrame((n) => { prev = n; step(n); });
      return true;
    },
    stopLaunch() { if (launchRaf) cancelAnimationFrame(launchRaf); launchRaf = 0; },
    update(r, cls, throttle, stopK = 1) {   // stopK: 정지할 때 속도 표시도 함께 0 으로
      if (!V || !E) return;
      const now = performance.now(), dt = Math.min(0.1, (now - t) / 1000 || 0); t = now;
      const f = clamp((throttle - E.idle) / (E.red * 0.97 - E.idle));                 // 가속은 스로틀(목표 회전수)이 정한다
      const goal = V.type === 'plane' ? V.top * Math.sqrt(f) : sel === 0 ? 0 : sel < 0 || !V.gears ? V.top * f : Math.min(V.top * f, gearTop(sel));
      const auto = sel < 0 && V.gears > 0, span = E.red - E.idle;
      const upAt = E.idle + span * (0.32 + (SHIFT_AT - 0.32) * f);          // 살살 밟으면 일찍, 끝까지 밟으면 레드라인에서
      const roadRpm = (g2) => v / gearTop(g2) * E.red;
      if (auto) {                                           // D 단: 올릴 때가 되면 올리고, 힘이 필요하면 내린다
        if (f > 0.05 && curGear < V.gears && roadRpm(curGear) >= upAt - 1) { curGear++; pause = V.shift; }      // 발을 떼면 올리지 않는다
        else if (curGear > 1) {                              // 킥다운, 또는 회전이 너무 떨어지면 한 단 내린다(올린 직후 되내리지 않는 문턱)
          const low = Math.max(E.idle * 1.1, Math.min(upAt * 0.5, E.idle + span * 0.12)), under = roadRpm(curGear - 1);
          if ((f > 0.9 && under < upAt * 0.9) || (roadRpm(curGear) < low && under < upAt * 0.98)) { curGear--; pause = V.shift; }
        }
      }
      const dn = (sel === 0 ? 0.35 : 1.2) + 7 * (v / V.top) ** 2;
      const before = v;
      if (pause > 0) pause -= dt;                            // 변속 중에는 동력이 끊긴다
      if (goal > v) { if (pause <= 0) v = Math.min(goal, v + accel(V, E, v, K * (0.25 + 0.75 * f)) * 3.6 * dt); }
      else v = Math.max(goal, v - dn * 3.6 * dt);
      const mk = mark100(V);                                  // 정지 상태에서 D 단 풀 스로틀이면 시간을 잰다
      if (auto && before < 1 && v >= before && f > 0.98) run ??= 0;
      if (run !== null) {
        if (!auto || f < 0.98) run = null;
        else { run += dt; if (v >= mk) { last = ` · 지금 측정 ${run.toFixed(1)}초`; run = null; show(); } }
      }
      const kmh = Math.round(v * stopK), txt = String(kmh);
      if (spd) { spd.set(150 + 240 * v * stopK / sc.max); put(box.lastChild, txt); }
      let g = sel === 0 ? 'N' : sel > 0 ? sel : 1;
      if (auto) g = curGear;
      if (V.type === 'plane') {
        const air = alt > 0 || v >= V.v0;
        vsi += ((air ? clamp((f - 0.5) * 20, -7, 9) : 0) - vsi) * Math.min(1, dt / 1.5);
        alt = Math.max(0, alt + (v < V.v0 * 0.85 && alt > 0 ? -12 : vsi) * dt * 4);
        const roll = alt > 5 ? Math.sin(now / 2600) * 3 : 0;
        ui.hor.setAttribute('transform', `rotate(${roll.toFixed(1)} 60 60) translate(0 ${(vsi * 1.8).toFixed(1)})`);
        ui.alt.setAttribute('transform', `rotate(${(-90 + (alt % 1000) * 0.36).toFixed(1)} 60 60)`);
        ui.altK.setAttribute('transform', `rotate(${(alt * 0.036).toFixed(1)} 60 60)`);
        put(ui.altV, Math.round(alt).toLocaleString('ko-KR') + ' m');
        ui.map.set(150 + 240 * (15 + f * 33) / 60); ui.vsi.set(150 + 240 * (vsi + 10) / 20);
        put(ui.state, alt > 5 ? (vsi > 1 ? '상승 중' : vsi < -1 ? '하강 중' : '수평 순항') : v > 5 ? '지상 활주 · 이륙 ' + V.v0 + ' km/h' : '대기 · 스로틀을 올리면 활주');
        lamp.set('stall', alt > 5 && v < V.v0);
      } else if (V.type === 'bike') {
        put(ui.spd, txt); put(ui.gear, String(g)); ui.bar.style.width = (v / sc.max * 100).toFixed(1) + '%';
        const k = Math.round(clamp((r - E.red * 0.55) / (E.red * 0.45)) * ui.leds.length), lim = cls.contains('e-lim');
        ui.leds.forEach((x, i) => { x.className = i < k ? (lim ? 'on flash' : 'on') : ''; });
        put(ui.info, f > 0 ? 'THROTTLE ' + Math.round(f * 100) + '%' : 'IDLE');
        lamp.set('neutral', sel === 0 || (v < 1 && f === 0)); lamp.set('beam', v > 100);
      } else {
        lamp.set('shift', cls.contains('e-red') || cls.contains('e-lim'));
        put(gears.firstChild, sel < 0 && v > 1 ? '단수 D' + g : '단수');
      }
      gears.querySelectorAll('button').forEach((x) => x.classList.toggle('cur', auto && v > 1 && +x.dataset.gear === curGear));
      if (!V.gears || sel === 0 || cls.contains('e-dyno')) return null;      // 중립·다이노·비행기: 회전수는 스로틀대로
      const road = roadRpm(auto ? curGear : sel), slip = E.idle + span * 0.45 * f;     // 출발할 때는 클러치가 미끄러진다
      return Math.min(E.lim, Math.max(E.idle, road, (auto ? curGear : sel) === 1 || v < 25 ? slip : 0));
    },
  };
}
