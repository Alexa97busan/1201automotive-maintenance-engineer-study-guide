/* 엔진 3D 계기판: 엔진마다 기준 차량(최고속도·단수·무게)을 두고 자동차·오토바이·비행기 계기판을 그린다.
   최고속도는 2026-12-11 웹(제조사 제원·위키·자동차 DB)에서 대조했다.
   공식 값이 없어 대략값인 것: VT I8 V2 V4T V4N NV6 NV25 V8 B4 R2 P2 PD16 RD20, 특정 차종이 아닌 것: V6 D4 S2. */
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
  V6: c('3.5L V6 중형 세단', 230, 1650), MB6: c('메르세데스 E350', 250, 1800, 7), AU6: c('아우디 S4', 250, 1750, 8),
  NV6: c('SM7 노바 3.5', 230, 1700, 6), NV25: c('인피니티 G25', 220, 1650, 7), LX6: c('렉서스 IS350', 230, 1700, 6),
  V8: c('쉐보레 카마로 SS', 290, 1750), V10: c('람보르기니 우라칸', 325, 1550, 7), V12: c('람보르기니 아벤타도르 SV', 350, 1700, 7),
  B4: c('수바루 임프레자 2.5', 205, 1400), B6: c('포르쉐 911 GT3', 318, 1450, 7), W12: c('벤틀리 컨티넨탈 GT', 333, 2300, 8),
  W16: c('부가티 시롱', 420, 2050, 7), R2: c('마쓰다 RX-7(FD)', 250, 1300, 5), FP8: c('페라리 458 이탈리아', 325, 1500, 7),
  P2: b('야마하 MT-07', 214, 260), D4: c('2.0 디젤 세단', 210, 1600), PD20: c('푸조 407 2.0 HDi', 208, 1700),
  PD16: c('푸조 308 1.6 HDi', 190, 1450), RD15: c('르노 메간 1.5 dCi', 190, 1350), RD20: c('르노삼성 QM5 2.0 dCi', 184, 1750),
  HY4: c('토요타 프리우스', 180, 1450, 0), S2: b('2행정 125cc 스쿠터', 95, 180, 4), RAD: p('F4F 와일드캣 전투기', 515, 3600, 140),
  OP: p('융커스 Ju 86(엔진 1기당)', 325, 4000, 120),
};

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
let uid = 0;

export function cluster(gauge, tacho) {
  const box = document.createElement('div'); box.className = 'wg-e-spd'; tacho.after(box);
  const ref = document.createElement('p'); ref.className = 'wg-e-vref';
  const gears = document.createElement('div'); gears.className = 'wg-e-gears'; gears.setAttribute('role', 'group'); gears.setAttribute('aria-label', '변속 단수');
  gauge.append(gears, ref);
  let V = null, E = null, spd = null, lamp = null, extra = [], sel = -1, v = 0, t = 0, alt = 0, vsi = 0, sc = null, ui = {};
  gears.addEventListener('click', (ev) => { const b2 = ev.target.closest('[data-gear]'); if (!b2) return; sel = +b2.dataset.gear; mark(); });
  const mark = () => gears.querySelectorAll('button').forEach((x) => { const on = +x.dataset.gear === sel; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); });
  const add = (cls, html, first) => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; if (first) gauge.prepend(d); else gauge.insertBefore(d, gears); extra.push(d); return d; };

  function build() {
    extra.forEach((x) => x.remove()); extra = []; ui = {}; gauge.querySelector('.cl-lamps')?.remove();
    gauge.classList.remove('v-car', 'v-bike', 'v-plane'); gauge.classList.add('v-' + V.type);
    sc = nice(V.top); sel = -1; v = 0; alt = 0; vsi = 0; box.textContent = ''; spd = null;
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
    ref.textContent = `기준: ${V.ref} · 최고 약 ${V.top} km/h`;
  }

  const gearTop = (g) => V.top * Math.pow(g / V.gears, 0.8);
  const put = (el, txt) => { if (el && el.textContent !== txt) el.textContent = txt; };

  return {
    engine(name, e) { const nv = VEH[name] || c('일반 승용차', 200, 1400); E = e; if (nv !== V) { V = nv; build(); } return V; },
    update(r, cls) {
      if (!V || !E) return;
      const now = performance.now(), dt = Math.min(0.1, (now - t) / 1000 || 0); t = now;
      const f = clamp((r - E.idle) / (E.red * 0.97 - E.idle)), ms = v / 3.6;
      const goal = V.type === 'plane' ? V.top * Math.sqrt(f) : sel === 0 ? 0 : sel < 0 || !V.gears ? V.top * f : f > 0 || v > 1 ? gearTop(sel) * Math.min(1, r / (E.red * 0.97)) : 0;
      // 가속: 남는 출력 ÷ (무게 × 속도). 출발할 때는 타이어 접지가 한계, 최고속도 근처는 공기저항이 대부분을 먹는다
      const P = E.hp * 735.5 * 0.85 * clamp(0.25 + 0.75 * r / E.hpAt), grip = V.type === 'plane' ? 4 : V.type === 'bike' ? 9 : E.hp / V.mass > 0.35 ? 11 : 6;
      const up = Math.min(grip, P / (V.mass * Math.max(ms, 6))) * Math.max(0.05, 1 - (v / V.top) ** 3);
      const dn = (sel === 0 ? 0.35 : 1.2) + 7 * (v / V.top) ** 2;
      v = goal > v ? Math.min(goal, v + up * 3.6 * dt) : Math.max(goal, v - dn * 3.6 * dt);
      const kmh = Math.round(v), txt = String(kmh);
      if (spd) { spd.set(150 + 240 * v / sc.max); put(box.lastChild, txt); }
      let g = sel === 0 ? 'N' : sel > 0 ? sel : 1;
      if (sel < 0) while (g < V.gears && v > gearTop(g)) g++;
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
    },
  };
}
