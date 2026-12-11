/* 터보 3D 위젯: 트윈 스크롤 · VGT 시뮬레이션 (three.js).
 * 부품: scripts/cad_turbo_parts.py(build123d) → blender_turbo_parts.py → assets/turbo/parts.glb
 * 물리: 교육용 단순 모델(배기 유량 → 터빈 속도 1차 지연 → 부스트). 실측값이 아니다.
 * 배치: 축 = Z, 터빈은 앞(z=+1.25), 컴프레서는 뒤(z=-1.5). 소용돌이관은 뒤쪽 절반만 있어 속이 보인다. */
import { needle as mkNeedle, lamps as mkLamps } from './cluster.js?v=1';
import * as THREE from '../vendor/three/three.module.min.js';
import { RoomEnvironment } from '../vendor/three/RoomEnvironment.js';
import { GLTFLoader } from '../vendor/three/GLTFLoader.js';
import { sound, temps, race, quiz, PARTS } from './turbo3d-extra.js?v=2';
import { build, REAL, realMaterial, MASSES } from './turbo3d-real.js?v=4';
import { buildShell } from './turbo3d-shell.js?v=5';
import { createBay } from './turbo3d-bay.js?v=4';

const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const MODES = { single: ['싱글 스크롤', '#8d99a8'], twin: ['트윈 스크롤', '#ff8a3d'], vgt: ['VGT', '#35c27d'], eturbo: ['e-Turbo', '#3aa0ff'] };
const NOTE = {
  single: '배기관 4개가 한 통로로 합쳐집니다. 1번 배기 밸브가 닫히기 전에 3번이 열려 압력파가 거꾸로 밀립니다(배기 간섭, 붉은 고리).',
  twin: '1·4번과 2·3번을 따로 묶어 두 통로로 보냅니다. 맥동이 서로 부딪히지 않아 저회전에서 터빈이 더 빨리 돕니다. 과급압은 웨이스트게이트가 제한합니다.',
  vgt: '터빈 둘레의 가변 베인이 저회전에서는 닫혀 배기 유속을 높이고, 고회전에서는 열려 배압을 줄입니다. 웨이스트게이트가 필요 없습니다.',
  eturbo: '터빈 축에 전기 모터를 달아 배기가 모자란 순간에 먼저 돌립니다. 랙이 거의 없고, 배기가 남을 때는 모터가 발전기가 되어 배터리를 채웁니다.',
};
const FIRE = [0, 540, 180, 360];          // 점화 1-3-4-2 : 실린더 1~4 의 크랭크 위상(도)
let ROTOR = 1, MASS = 1500;                 // 회전체 무게 배수 · 차량 무게(kg)
const TARGET = 1.2;                       // 목표 과급압(bar)

/* ---------- 물리(한 걸음) ---------- */
function step(s, mode, rpm, load, dt) {
  const flow = (rpm / 6000) * (0.12 + 0.88 * load) * (1 + 0.6 * s.boost);       // 배기 유량(상대값)
  let area = 1, eff = mode === 'single' ? 0.82 : mode === 'eturbo' ? 0.9 : 1;
  if (mode === 'vgt') {
    eff = 0.93;
    const want = s.boost > TARGET * 0.97 ? s.area + (s.boost - TARGET * 0.97) * 2.5 : clamp(flow / 0.85, 0.34, 1);
    s.area += (clamp(want, 0.34, 1) - s.area) * Math.min(1, dt * 7);
    area = s.area;
  }
  const drive = eff * flow / Math.pow(area, 0.8);
  const wTarget = clamp(1.34 * drive, 0.09, 1.1);   // 공회전에도 약 2만 rpm 은 돈다
  let tau = 0.9 / (0.12 + drive); if (mode === 'twin') tau *= 0.82;
  if (wTarget < s.w) tau = 0.9;
  tau *= ROTOR;
  s.w += (wTarget - s.w) * Math.min(1, dt / tau);
  s.motor = false;
  if (mode === 'eturbo') {
    if (load > 0.4 && s.soc > 1 && 1.8 * s.w * s.w * (0.25 + 0.75 * load) < TARGET * 0.95) { s.w = Math.min(0.9, s.w + dt * 2.6 * load / ROTOR); s.soc -= dt * 9; s.motor = true; }
    else if (s.gate > 0 || load < 0.1) s.soc = Math.min(100, s.soc + dt * (s.gate > 0 ? 12 * s.gate : 3 * s.w));
  }
  const raw = 1.8 * s.w * s.w * (0.25 + 0.75 * load);
  s.gate = mode === 'vgt' ? 0 : clamp((raw - TARGET) / 0.5, 0, 1);
  if (s.gate > 0) s.w -= (s.w - Math.sqrt(TARGET / 1.8 / (0.25 + 0.75 * load))) * Math.min(1, dt * 5);
  s.boost = Math.min(raw, TARGET + 0.06);
  s.back = Math.min(2.5, 0.9 * Math.pow(flow * (1 - 0.35 * s.gate) / area, 2));  // 배압(bar, 상대 추정)
  s.flow = flow;
  return s;
}
const fresh = () => ({ w: 0.09, boost: 0, area: 0.34, gate: 0, back: 0, flow: 0, soc: 80, motor: false });
function curve(mode, rpm) {              // 가속 페달을 갑자기 밟은 뒤 5초
  const s = fresh(); for (let i = 0; i < 240; i++) step(s, mode, rpm, 0.05, 1 / 60);
  const out = []; for (let i = 0; i <= 300; i++) { out.push(s.boost); step(s, mode, rpm, 1, 1 / 60); }
  return out;
}

/* ---------- 차량(1,500kg · 2.0L 터보 · 6단 자동) ---------- */
const GEARS = [4.4, 2.7, 1.8, 1.35, 1.0, 0.8], FINAL = 3.5, RWHEEL = 0.32, IDLE = 800, LIMIT = 6500;
function drive(c, pedal, brake, neutral, boost, dt) {
  const wheelRpm = (g) => c.v / (TAU * RWHEEL) * 60 * GEARS[g] * FINAL;
  c.shift = Math.max(0, c.shift - dt);
  let target, torque = 0;
  if (neutral) {                                         // 중립: 짐이 없어 회전만 오르내린다
    target = IDLE + pedal * (LIMIT - IDLE);
    c.rpm += (target - c.rpm) * Math.min(1, dt / (target > c.rpm ? 0.35 : 0.7));
  } else {
    const wr = wheelRpm(c.gear);
    if (c.shift === 0) {
      if (c.gear < 5 && wr > 2300 + pedal * 3800) { c.gear++; c.shift = 0.28; }
      else if (c.gear > 0 && wr < 1100 + pedal * 1500 && wheelRpm(c.gear - 1) < 5600) { c.gear--; c.shift = 0.28; }
    }
    target = Math.max(wheelRpm(c.gear), IDLE + pedal * 950);      // 낮은 속도에서는 토크컨버터가 미끄러진다
    c.rpm += (target - c.rpm) * Math.min(1, dt / 0.16);
    const x = (c.rpm - 3900) / 5200, na = 195 * (1 - x * x);        // 과급 없는 토크(N·m)
    torque = c.rpm >= LIMIT || c.shift > 0 ? 0 : na * (pedal * (1 + 0.8 * boost) + (pedal < 0.02 && c.v < 1.8 ? 0.08 : 0));
  }
  c.rpm = clamp(c.rpm, IDLE, LIMIT);
  c.torque = neutral ? 0 : torque;
  c.hp = c.torque * c.rpm * TAU / 60 / 735.5;
  const push = Math.min(8200, torque * GEARS[c.gear] * FINAL * 0.9 / RWHEEL);
  const resist = c.v > 0.05 ? 0.012 * MASS * 9.81 + 0.5 * 1.2 * 0.85 * c.v * c.v + (pedal < 0.02 && !neutral ? 350 : 0) : 0;
  c.v = Math.max(0, c.v + (push - resist - brake * 9000) / MASS * dt);
  return c;
}
const car0 = () => ({ v: 0, rpm: IDLE, gear: 0, shift: 0, torque: 0, hp: 0 });

/* ---------- 둥근 계기(엔진 3D 회전계와 같은 모양) ---------- */
function gauge(max, step_, label, red, unit, fmt) {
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

/* ---------- 테마별 재질(엔진 3D 와 같은 결) ---------- */
function themeCfg() {
  const h = document.documentElement, t = h.dataset.theme || 'ios', v = h.dataset.variant || '';
  const metal = { kind: 'metal', edge: null, c: { hot: '#4a3328', turbine: '#8a6a50', cold: '#9aa0a8', comp: '#d5d9de', vane: '#c9a75c', steel: '#b8bcc2', dark: '#2c3a4a', divider: '#d9a441' } };
  const set = (kind, edge, a) => ({ kind, edge, c: { hot: a[0], turbine: a[1], cold: a[2], comp: a[3], vane: a[4], steel: a[5], dark: a[6], divider: a[4] } });
  if (t === 'win') return set('flat', '#000000', ['#808080', '#c0c0c0', '#c0c0c0', '#ffffff', '#ffff00', '#dfdfdf', '#808080']);
  if (t === 'mac') return set('flat', '#000000', ['#8a8a8a', '#d8d8d8', '#ffffff', '#ffffff', '#6a6a6a', '#e8e8e8', '#8a8a8a']);
  if (t === 'matrix') return set('wire', '#00ff41', ['#03230d', '#03230d', '#03230d', '#03230d', '#0b5d1e', '#03230d', '#03230d']);
  if (t === 'reel' && v.includes('veil')) return set('flat', '#0a0a0a', ['#bdbdbd', '#e8e8e8', '#d0d0d0', '#ffffff', '#c8102e', '#e8e8e8', '#2a2a2a']);
  if (t === 'reel' && v.includes('noir')) return set('flat', '#c9b27c', ['#151515', '#c9b27c', '#242424', '#b09a66', '#c8102e', '#c9b27c', '#101010']);
  if (t === 'reel') return set('flat', '#f2c200', ['#151515', '#f2c200', '#242424', '#e0b000', '#c8101c', '#f2c200', '#101010']);
  if (t === 'dear') return set('toon', '#26305c', ['#9fb4ff', '#ffe3ec', '#b9c4f2', '#ffffff', '#ffe27a', '#ffd3e2', '#26305c']);
  if (t === 'coast') return set('toon', '#1c3f5e', ['#2d6fa8', '#e7d3b0', '#8fb9d9', '#f4ebdd', '#f6d365', '#e7d3b0', '#1c3f5e']);
  if (t === 'nature') return set('toon', '#14260f', ['#6b4a2e', '#c9a66b', '#8db255', '#f1e6c8', '#e9c46a', '#c9a66b', '#14260f']);
  return metal;
}

export function mount(root) {
  const sec = root.closest('.dm-wg'); if (sec) sec.classList.add('dm-wg-engine');     // 엔진 3D 위젯의 모양을 그대로 쓴다
  const btn = (attr, text, title, cls = '') => `<button type="button" class="wg-btn wg-e-shell ${cls}" ${attr} title="${title}">${text}</button>`;
  root.innerHTML = '<div class="wg-e-tabs tb-tabs">' + Object.keys(MODES).map((m) => `<button type="button" class="wg-btn wg-e-tab" data-mode="${m}">${MODES[m][0]}</button>`).join('') + '</div>'
    + '<div class="wg-e-view"><span class="tb-badge"></span><span class="tb-lb" data-l="t">터빈</span><span class="tb-lb" data-l="c">컴프레서</span><span class="tb-lb" data-l="i">인터쿨러</span><span class="tb-lb" data-l="e">4기통</span><span class="tb-lb" data-l="w">웨이스트게이트</span><span class="tb-lb" data-l="b">블로우오프</span><span class="tb-lb tb-tmp" data-l="t2"></span><span class="tb-lb tb-tmp" data-l="t3"></span><span class="wg-e-hint">끌어서 돌리기 · 휠로 확대</span></div>'
    + '<div class="wg-e-info"></div><div class="wg-e-leg tb-leg"></div>'
    + '<div class="tb-gauges">' + ['rpm', 'spd', 'bst'].map((k) => `<div class="tb-g tb-g-${k}"><svg class="wg-e-tacho" viewBox="0 0 120 120"></svg><b class="wg-e-gr">0</b><span></span></div>`).join('') + '</div>'
    + '<div class="wg-row wg-e-ctl"><label>가속 페달 <input type="range" class="wg-e-rpm tb-ped" min="0" max="100" value="0" aria-label="가속 페달"></label><span class="wg-e-rv tb-pv">0%</span></div>'
    + '<div class="wg-row wg-e-ctl">' + btn('data-act="brake"', '브레이크', '누르고 있는 동안 제동') + btn('data-act="gear" aria-pressed="false"', 'D 주행', 'D(주행) / N(중립) 바꾸기') + btn('data-act="kick"', '⚡ 0→100', '정지 상태에서 풀 가속') + btn('data-act="reset"', '정지', '차를 세우고 처음으로') + '</div>'
    + '<div class="wg-row wg-e-ctl"><label title="화면 속 엔진이 실제 회전 속도의 몇 %로 도는지">속도 <input type="range" class="wg-e-spd tb-spd" min="0" max="100" value="100" aria-label="화면 속도 비율"></label><span class="wg-e-rv tb-sv">100%</span></div>'
    + '<div class="wg-row wg-e-ctl">' + btn('data-act="pause"', '❚❚', '멈춤/재생') + btn('data-act="front"', '정면', '정면에서 보기') + btn('data-act="side"', '비스듬히', '비스듬히 보기') + btn('data-act="shell" aria-pressed="false"', '외피', '하우징을 반투명으로 보기') + '</div>'
    + '<div class="wg-row wg-e-ctl">' + btn('data-act="snd" aria-pressed="false"', '소리 OFF', '터보 소리 켜기/끄기') + btn('data-act="lift"', '발 떼기', '가속 페달을 갑자기 놓기(블로우오프)') + btn('data-act="explode" aria-pressed="false"', '분해', '부품을 펼치고, 누르면 설명') + btn('data-act="race"', '비교 주행', '네 방식을 같은 조건으로 달려 보기') + '</div>'
    + '<div class="wg-row wg-e-ctl">' + btn('data-act="real" aria-pressed="false"', '실사', '실제 금속 질감 / 테마 그림체') + btn('data-act="closed" aria-pressed="false"', '완성품', '하우징을 닫은 실제 모습 / 단면') + btn('data-act="bay" aria-pressed="false"', '장착', '엔진에 터보를 실차 배치대로 단 모습') + btn('data-act="drop" aria-pressed="false"', '낙하', '부품을 시험대에 떨어뜨리기(중력·무게)') + '</div>'
    + '<div class="wg-row wg-e-ctl"><label title="앞쪽부터 잘라서 속을 봐요">단면 <input type="range" class="wg-e-rpm tb-cut" min="0" max="100" value="0" aria-label="단면"></label><span class="wg-e-rv tb-cv">0%</span></div>'
    + '<div class="wg-row wg-e-ctl"><label title="터빈·컴프레서·축의 무게. 가벼울수록 빨리 돌아요">회전체 <input type="range" class="wg-e-rpm tb-rot" min="50" max="200" step="10" value="100"></label><span class="wg-e-rv tb-rv">100%</span></div>'
    + '<div class="wg-row wg-e-ctl"><label>차 무게 <input type="range" class="wg-e-rpm tb-mass" min="900" max="2600" step="50" value="1500"></label><span class="wg-e-rv tb-mv">1,500kg</span></div>'
    + '<div class="tb-part" hidden></div><div class="tb-race" hidden><canvas width="960" height="240"></canvas><table></table></div>'
    + '<p class="tb-rec"></p><canvas class="tb-graph" width="960" height="340"></canvas><p class="wg-e-note"></p>'
    + '<details class="wg-e-more tb-quiz"><summary>과급장치 기출문제 풀기</summary><div></div></details><details class="wg-e-more"><summary>더보기 · 어떻게 계산하나요</summary><p>부품은 build123d(CAD)로 설계해 Blender에서 재질을 입혔어요. 차는 1,500kg·2.0L 터보·6단 자동으로 가정해, 페달 → 배기 유량 → 터빈 속도(지연) → 부스트 → 토크 → 가속 순서로 계산해요. 원리를 보여주는 단순 모델이라 실측값이 아니에요. 터빈은 실제로 분당 수십만 번 돌아 화면에서는 느리게 보여줘요.</p></details>';
  const $ = (q) => root.querySelector(q);
  const view = $('.wg-e-view'), hud = $('.tb-badge'), pedEl = $('.tb-ped'), spdEl = $('.tb-spd'), graph = $('.tb-graph');
  const G = {
    rpm: [gauge(8000, 500, 2, 6500, '×1000 r/min', (v) => v / 1000), 8000],
    spd: [gauge(260, 20, 4, 999, 'km/h', (v) => v), 260],
    bst: [gauge(1.6, 0.2, 2, 1.4, 'bar 부스트', (v) => v.toFixed(1)), 1.6],
  };
  for (const k in G) $(`.tb-g-${k} svg`).innerHTML = G[k][0];
  const dials = Object.fromEntries(Object.keys(G).map((k) => [k, mkNeedle($(`.tb-g-${k} svg`))]));
  const lamp = mkLamps($('.tb-gauges'), ['engine', 'oil', 'batt', 'temp', 'brake', 'boost', 'shift']); let trip = 0;
  const needle = (k, v) => dials[k].set(150 + 240 * clamp(v / G[k][1], 0, 1.02));

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  view.prepend(renderer.domElement);
  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  const sun = new THREE.DirectionalLight(0xffffff, 1.4); sun.position.set(3, 5, 6); scene.add(sun);
  const camera = new THREE.PerspectiveCamera(32, 1.4, 0.1, 100);
  let az = 0.3, el = 0.22, dist = 15.5; const look = new THREE.Vector3(0.2, -0.55, 0);

  const mat = (color, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color, metalness: 0.7, roughness: 0.45, side: THREE.DoubleSide }, o));
  const role = (name) => { const m = mat('#888'); m.userData.role = name; return m; };
  const add = (geo, m, x = 0, y = 0, z = 0, p = scene) => { const k = new THREE.Mesh(geo, m); k.position.set(x, y, z); p.add(k); return k; };
  const box = (w, h, d, m, x, y, z, p) => add(new THREE.BoxGeometry(w, h, d), m, x, y, z, p);

  const ZT = 1.25, ZC = -1.5, RT = 2.06, RC = 1.93;
  const volR = (t) => { const r = lerp(0.52, 0.14, t); return [1.72 + (r - 0.14) * 0.9, r]; };
  const iron = role('hot'), alu = role('cold'), piMat = role('steel');

  /* 터빈 입구 덕트(바깥벽·안벽·뒷판)와 트윈 스크롤 격벽 */
  const inlet = new THREE.Group(); inlet.position.z = ZT; scene.add(inlet);
  box(0.09, 2.4, 0.52, iron, RT + 0.56, -1.2, -0.26, inlet);
  box(0.09, 2.4, 0.52, iron, RT - 0.56, -1.2, -0.26, inlet);
  box(1.2, 2.4, 0.06, iron, RT, -1.2, -0.55, inlet);
  const divider = new THREE.Group(); scene.add(divider); divider.position.z = ZT;
  box(0.055, 2.4, 0.46, role('divider'), RT, -1.2, -0.25, divider);
  {
    const n = 90, pos = [], idx = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n * 0.86, a = t * TAU * 330 / 360, [rc, r] = volR(t);
      pos.push(rc * Math.cos(a), rc * Math.sin(a), 0, rc * Math.cos(a), rc * Math.sin(a), -r * 0.96);
      if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    add(g, role('divider'), 0, 0, 0, divider);
  }

  /* 컴프레서 출구 → 인터쿨러 → 흡기 */
  const outG = new THREE.Group(); outG.position.z = ZC; scene.add(outG);
  for (const dx of [-0.5, 0.5]) box(0.07, 2.1, 0.45, alu, RC + dx, 1.05, -0.23, outG);
  box(1.07, 2.1, 0.05, alu, RC, 1.05, -0.48, outG);
  const cooler = new THREE.Group(); cooler.position.set(RC - 0.2, 2.55, -0.25); outG.add(cooler);
  box(2.2, 0.9, 0.1, role('dark'), 0, 0, -0.2, cooler);
  for (let i = 0; i < 17; i++) box(0.035, 0.9, 0.3, role('comp'), -1.04 + i * 0.13, 0, 0, cooler);

  /* 4기통: 피스톤·커넥팅 로드·크랭크(슬라이더-크랭크 식으로 위치 계산) + 배기관 */
  const cyls = [], CY = -4.15, CR = 0.2, CL = 0.55;
  const glass = mat('#7f8da0', { transparent: true, opacity: 0.18, metalness: 0.1, depthWrite: false });
  for (let k = 0; k < 4; k++) {
    const x = -0.55 + k * 0.82, g = new THREE.Group(); g.position.set(x, CY, ZT - 0.3); scene.add(g);
    add(new THREE.CylinderGeometry(0.31, 0.31, 0.95, 28, 1, true), glass, 0, 0.5, 0, g);
    const piston = add(new THREE.CylinderGeometry(0.28, 0.28, 0.26, 28), piMat, 0, 0, 0, g);
    const rod = box(0.07, CL, 0.07, role('steel'), 0, 0, 0, g);
    const pin = add(new THREE.SphereGeometry(0.07, 12, 8), piMat, 0, 0, 0, g);
    const gas = add(new THREE.CylinderGeometry(0.27, 0.27, 1, 24), mat('#ff7a1a', { transparent: true, opacity: 0, emissive: '#ff5a00', depthWrite: false }), 0, 0, 0, g);
    const warn = add(new THREE.TorusGeometry(0.34, 0.035, 8, 32), new THREE.MeshBasicMaterial({ color: '#ff2b2b' }), 0, 0.98, 0, g);
    warn.rotation.x = Math.PI / 2; warn.visible = false;
    cyls.push({ x, piston, rod, pin, gas, warn, paths: {} });
  }
  const pipes = new THREE.Group(); scene.add(pipes);
  const pipeMat = mat('#8a7468', { transparent: true, opacity: 0.38, depthWrite: false });
  function buildPipes(twin) {
    pipes.children.slice().forEach((c) => { pipes.remove(c); c.geometry.dispose(); });
    cyls.forEach((c, k) => {
      const outer = k === 0 || k === 3, ex = twin ? RT + (outer ? 0.27 : -0.27) : RT;
      c.path = new THREE.CubicBezierCurve3(new THREE.Vector3(c.x, CY + 0.98, ZT - 0.3), new THREE.Vector3(c.x, CY + 1.55, ZT - 0.3),
        new THREE.Vector3(ex, -3.1, ZT - 0.22), new THREE.Vector3(ex, -2.4, ZT - 0.22));
      add(new THREE.TubeGeometry(c.path, 36, 0.14, 12, false), pipeMat, 0, 0, 0, pipes);
    });
  }

  /* 잔상: 빠를수록 짙어지는 소용돌이 원판(화면 60장으로는 실제 회전을 그릴 수 없다) */
  const streak = document.createElement('canvas'); streak.width = streak.height = 256;
  { const g = streak.getContext('2d'); g.lineCap = 'round';
    for (let i = 0; i < 90; i++) { const r = 28 + (i * 37) % 96, a = (i * 2.4) % TAU; g.strokeStyle = i % 3 ? 'rgba(70,80,95,.55)' : 'rgba(255,255,255,.8)'; g.lineWidth = 1.5 + i % 4; g.beginPath(); g.arc(128, 128, r, a, a + 0.5 + (i % 5) * 0.28); g.stroke(); } }
  const blurTex = new THREE.CanvasTexture(streak); blurTex.colorSpace = THREE.SRGBColorSpace;
  const blurs = [ZT + 0.45, ZC - 0.4].map((z) => add(new THREE.CircleGeometry(0.98, 48), new THREE.MeshBasicMaterial({ map: blurTex, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }), 0, 0, z));

  /* CAD 부품 */
  const turbine = new THREE.Group(), comp = new THREE.Group(), vanes = new THREE.Group(), ring = new THREE.Group();
  turbine.position.z = ZT; comp.position.z = ZC; vanes.position.z = ZT - 0.2; ring.position.z = ZT - 0.42;
  scene.add(turbine, comp, vanes, ring);
  new GLTFLoader().load(new URL('assets/turbo/parts.glb?v=1', document.baseURI).href, (gl) => {
    const ROLE = { turbine: 'turbine', compressor: 'comp', volute_t: 'hot', volute_c: 'cold', vane: 'vane', ring: 'steel', shaft: 'steel', core: 'dark' };
    gl.scene.traverse((o) => { if (o.isMesh) { o.material = role(ROLE[o.name] || 'steel'); if (o.name.startsWith('volute')) o.userData.shell = true; } });
    const P = {}; gl.scene.traverse((o) => { if (o.isMesh) { o.material.side = THREE.DoubleSide; P[o.name] = o; } });
    turbine.add(P.turbine);
    P.compressor.rotation.x = Math.PI; comp.add(P.compressor);
    P.volute_t.position.z = ZT; scene.add(P.volute_t);
    P.volute_c.position.z = ZC; P.volute_c.scale.y = -1; scene.add(P.volute_c);
    P.shaft.position.z = -0.1; scene.add(P.shaft);
    P.core.position.z = -0.12; scene.add(P.core);
    for (let i = 0; i < 11; i++) {
      const v = P.vane.clone(), a = i / 11 * TAU; v.position.set(1.27 * Math.cos(a), 1.27 * Math.sin(a), 0); v.userData.a = a; vanes.add(v);
    }
    ring.add(P.ring);
    for (let i = 0; i < 11; i++) { const a = i / 11 * TAU; add(new THREE.SphereGeometry(0.06, 8, 6), role('vane'), 1.49 * Math.cos(a), 1.49 * Math.sin(a), 0.06, ring); }
    view.classList.add('ready'); fx.attach(P); fx.setClosed(closed); restyle(); shell = buildShell({ scene, P, comp, inlet, divider, outG, cooler, wg, ZT, ZC, RT, RC }); shell.set(realOn, closed); shell.paint(cfg); wheels = { turbine, comp };
    reg(turbine, 'turbine', 0, 0, 1.9); reg(P.volute_t, 'volute_t', -1.2, 0, 0.7); reg(vanes, 'vanes', 0, 0, 1.0); reg(ring, 'ring', 0, 0, 0.35);
    reg(P.core, 'core', 0, -0.2, 0); reg(P.shaft, 'shaft', 0, 1.9, 0); reg(comp, 'comp', 0, 0, -1.6); reg(P.volute_c, 'volute_c', 1.0, 0, -0.5); reg(cooler, 'cooler', 0.5, 1.0, 0);
    wg.traverse((o) => { o.castShadow = true; });
  }, undefined, () => { hud.textContent = '3D 부품을 불러오지 못했어요'; });

  /* 웨이스트게이트(배기 우회로의 뚜껑) · 블로우오프 밸브(압축 공기 방출) */
  const wg = new THREE.Group(); scene.add(wg);
  const byPath = new THREE.CubicBezierCurve3(new THREE.Vector3(RT + 0.6, -1.5, ZT - 0.2), new THREE.Vector3(RT + 1.5, -1.2, ZT + 0.1), new THREE.Vector3(1.7, -1.4, ZT + 1.5), new THREE.Vector3(0.6, -0.75, ZT + 1.7));
  add(new THREE.TubeGeometry(byPath, 40, 0.17, 12, false), mat('#8a7468', { transparent: true, opacity: 0.4, depthWrite: false }), 0, 0, 0, wg);
  const flapPivot = new THREE.Group(); flapPivot.position.copy(byPath.getPoint(0.42)); flapPivot.lookAt(byPath.getPoint(0.5)); wg.add(flapPivot);
  const hinge = new THREE.Group(); hinge.position.y = 0.22; flapPivot.add(hinge);
  add(new THREE.CylinderGeometry(0.24, 0.24, 0.07, 24), role('vane'), 0, -0.22, 0, hinge).rotation.x = Math.PI / 2;
  const bovG = new THREE.Group(); bovG.position.set(RC + 0.55, 1.15, ZC - 0.2); scene.add(bovG);
  add(new THREE.CylinderGeometry(0.2, 0.2, 0.5, 20), role('cold'), 0.2, 0, 0, bovG).rotation.z = Math.PI / 2;
  const bovCap = add(new THREE.CylinderGeometry(0.27, 0.27, 0.12, 20), role('vane'), 0.5, 0, 0, bovG); bovCap.rotation.z = Math.PI / 2;

  /* 분해 보기: [부품, 이름, 펼치는 방향] */
  const explode = []; let exT = 0, ex = 0;
  const reg = (obj, key, x, y, z) => { obj.userData.part = key; explode.push({ obj, home: obj.position.clone(), d: new THREE.Vector3(x, y, z) }); };
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
  function pick(e) {
    const r = renderer.domElement.getBoundingClientRect(); ptr.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ptr, camera);
    for (const h of ray.intersectObjects(explode.map((x) => x.obj), true)) {
      let o = h.object; while (o && !o.userData.part) o = o.parent;
      if (o && o.visible) { const [name, what, check] = PARTS[o.userData.part], el_ = $('.tb-part'); el_.hidden = false; el_.innerHTML = `<b>${name}</b> · 약 ${MASSES[o.userData.part]}kg<br>${what}<br><b>점검</b> ${check}`; return; }
    }
  }

  /* 테마 입히기: 역할별 색 + (평면·툰·선 테마) 윤곽선 */
  let wheels = null, shell = null, bay = null, bayOn = false, realOn = false, closed = false, cfg = themeCfg(), shellOn = false;
  const edges = new Map();
  function restyle() {
    cfg = realOn ? REAL : themeCfg(); view.classList.toggle('tb-real', realOn);
    const list = []; scene.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && o.material.userData.role) list.push(o); });
    for (const o of list) {
      const r = o.material.userData.role, color = cfg.c[r], ghost = shellOn && o.userData.shell;
      const base = { color, side: THREE.DoubleSide, transparent: ghost, opacity: ghost ? 0.18 : 1, depthWrite: !ghost };
      const m = cfg.kind === 'real' ? realMaterial(THREE, r, base) : cfg.kind === 'metal' ? new THREE.MeshStandardMaterial({ ...base, metalness: 0.75, roughness: r === 'hot' ? 0.6 : 0.35 })
        : cfg.kind === 'toon' ? new THREE.MeshToonMaterial(base)
          : cfg.kind === 'wire' ? new THREE.MeshBasicMaterial({ ...base, transparent: true, opacity: ghost ? 0.08 : 0.55 })
            : new THREE.MeshLambertMaterial({ ...base, emissive: color, emissiveIntensity: 0.18 });
      m.userData.role = r; o.material.dispose(); o.material = m;
      let line = o.userData.line;
      if (!line && cfg.edge) {
        if (!edges.has(o.geometry)) edges.set(o.geometry, new THREE.EdgesGeometry(o.geometry, 32));
        line = o.userData.line = new THREE.LineSegments(edges.get(o.geometry), new THREE.LineBasicMaterial()); o.add(line);
      }
      if (line) { line.visible = !!cfg.edge; if (cfg.edge) line.material.color.set(cfg.edge); }
    }
    // 색이 고정된 부품(플랜지·배관·액추에이터 등)도 테마 색으로 맞춘다. 금속(ios)·실사는 그대로.
    scene.traverse((o) => {
      const m = o.isMesh && !o.isInstancedMesh && o.material;
      if (!m || o.userData.mine || m.userData.role || !m.isMeshStandardMaterial || (m.emissive && m.emissive.getHex())) return;
      const base = m.userData.base || (m.userData.base = m.color.clone());
      m.color.copy(base);
      if (cfg.kind === 'metal' || cfg.kind === 'real') return;
      const hsl = base.getHSL({});
      const to = hsl.s > 0.5 ? cfg.c.vane : m.transparent ? cfg.c.hot : hsl.l < 0.4 ? cfg.c.dark : cfg.c.cold;
      m.color.lerp(new THREE.Color(to), 0.85);
    });
    shell?.paint(cfg); bay?.paint(cfg);
    const mono = document.documentElement.dataset.theme;
    $('.tb-leg').innerHTML = [['배기 1·4', '#ff5b2e'], ['배기 2·3', '#e0a800'], ['흡기', '#2f9fe8'], ['압축 공기', '#ff4d1a']]
      .map(([n, c]) => `<span><i style="background:${cfg.kind === 'wire' ? '#00ff41' : mono === 'mac' && !realOn ? '#000' : c}"></i>${n}</span>`).join('');
  }
  new MutationObserver(() => { restyle(); shell?.set(realOn, closed); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-variant'] });

  const fx = build({ scene, renderer, sun, role, ZT, ZC, RT, RC });

  /* 입자 */
  function cloud(n, size) {
    const m = new THREE.InstancedMesh(new THREE.SphereGeometry(size, 8, 6), new THREE.MeshBasicMaterial(), n);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; scene.add(m);
    const zero = new THREE.Matrix4().makeScale(0, 0, 0), white = new THREE.Color('#fff');
    for (let i = 0; i < n; i++) { m.setMatrixAt(i, zero); m.setColorAt(i, white); }
    return { m, list: Array.from({ length: n }, () => ({ on: false })), next: 0 };
  }
  const exh = cloud(700, 0.055), air = cloud(420, 0.05);
  const spawn = (c, d) => { Object.assign(c.list[c.next], d, { on: true }); c.next = (c.next + 1) % c.list.length; };
  const V = new THREE.Vector3(), M = new THREE.Matrix4(), C = new THREE.Color(), HOT = new THREE.Color('#ff4d1a');

  function exhaustPos(p) {                 // s: 0~1 배기관, 1~2 입구 덕트, 2~3 소용돌이관, 3~4 휠로, 4~5 출구
    if (p.by && p.s >= 1.37) { byPath.getPoint(Math.min(1, (p.s - 1.37) / 1.63), V); V.x += p.j * 0.4; V.z += p.jz * 0.6; return V; }
    const off = mode === 'twin' ? (p.outer ? 0.27 : -0.27) : p.j * 1.6;
    if (p.s < 1) { cyls[p.k].path.getPoint(p.s, V); V.x += p.j * 0.5; V.z += p.jz; return V; }
    if (p.s < 2) return V.set(RT + off, lerp(-2.4, 0, p.s - 1), ZT - 0.2 + p.jz);
    const exitT = p.exit;
    if (p.s < 3) {
      const t = (p.s - 2) * exitT, a = t * TAU * 330 / 360, [rc, r] = volR(t), R = rc + (mode === 'twin' ? (p.outer ? 0.5 : -0.5) * r : p.j * r * 5);
      return V.set(R * Math.cos(a), R * Math.sin(a), ZT - r * 0.45 + p.jz * 0.5);
    }
    const a0 = exitT * TAU * 330 / 360, [rc, r] = volR(exitT), R0 = rc + (mode === 'twin' ? (p.outer ? 0.5 : -0.5) * r : 0);
    const tight = mode === 'vgt' ? lerp(1.7, 0.7, (S.area - 0.34) / 0.66) : 1.0;       // 베인이 닫히면 더 접선 방향으로 돈다
    if (p.s < 4) { const u = p.s - 3, a = a0 + u * tight * 1.3, R = lerp(R0, 0.65, u); return V.set(R * Math.cos(a), R * Math.sin(a), ZT - 0.18 + p.jz * 0.4 + u * 0.2); }
    const u = p.s - 4, a = a0 + tight * 1.3 + u * 2.4, R = 0.65 - 0.25 * u;
    return V.set(R * Math.cos(a), R * Math.sin(a), ZT + u * 1.8);
  }
  function airPos(p) {                     // 0~1 흡입, 1~2 임펠러, 2~3 소용돌이관, 3~4 출구관, 4~5 인터쿨러 이후
    if (p.s < 1) return V.set(0.5 * p.r * Math.cos(p.a), 0.5 * p.r * Math.sin(p.a), lerp(ZC - 2.3, ZC - 0.3, p.s));
    if (p.s < 2) { const u = p.s - 1, a = p.a + u * 2, R = lerp(0.5 * p.r, 1.55, u); return V.set(R * Math.cos(a), R * Math.sin(a), ZC - 0.3 + 0.15 * u); }
    const a1 = (p.a + 2) % TAU;
    if (p.s < 3) { const a = lerp(a1, TAU, p.s - 2), R = lerp(1.55, RC, Math.min(1, (p.s - 2) * 1.4)); return V.set(R * Math.cos(a), R * Math.sin(a), ZC - 0.15 + p.j); }
    if (p.s < 4) return V.set(RC + p.j * 2.5, lerp(0, 2.55, p.s - 3), ZC - 0.2 + p.j);
    return V.set(lerp(RC + p.j * 2.5, -1.3, p.s - 4), 2.55 + p.j * 2, ZC - 0.05);
  }

  /* 상태 */
  let mode = 'twin', paused = false, ca = 0, S = fresh(), car = car0(), curves, last = 0, graphRpm = 0, spinT = 0, spdPct = 100;
  let neutral = false, brake = 0, run = null, dropped = false, egt = 250; const rec = {};
  const snd = sound(); let pedSlow = 0, bov = 0, bovCool = 0, raceData = null, raceT = 0;
  function redraw(r) { graphRpm = r; curves = {}; for (const m in MODES) curves[m] = curve(m, r); }
  const showRec = () => { $('.tb-rec').textContent = '0→100km/h  ' + Object.keys(MODES).map((m) => MODES[m][0] + ' ' + (rec[m] ? rec[m].toFixed(1) + '초' : '—')).join(' · '); };
  function setMode(m) {
    mode = m;
    root.querySelectorAll('[data-mode]').forEach((b) => { const on = b.dataset.mode === m; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    divider.visible = m === 'twin'; vanes.visible = ring.visible = m === 'vgt'; wg.visible = m !== 'vgt'; view.querySelector('[data-l="w"]').hidden = m === 'vgt';
    buildPipes(m === 'twin'); exh.list.forEach((p) => { p.on = false; });
    $('.wg-e-note').textContent = NOTE[m];
  }
  function stop() { car = car0(); S = fresh(); run = null; pedEl.value = 0; }
  /* 그래프 색·글꼴·선 모양은 테마 CSS(--gg-*)에서 읽는다. 바탕·테두리는 CSS 가 그린다. */
  function palette() {
    const cs = getComputedStyle(graph), v = (n, d) => cs.getPropertyValue('--gg-' + n).trim() || d;
    return { ink: v('ink', '#e6eef8'), sub: v('sub', '#8593a5'), grid: v('grid', '#2b3644'), font: v('font', 'system-ui, sans-serif'), glow: +v('glow', '0'),
      mono: v('mono', '0') === '1', gdash: v('gdash', '') ? v('gdash', '').split(' ').map(Number) : [],
      c: Object.fromEntries(Object.keys(MODES).map((m, k) => [m, v('c' + k, MODES[m][1])])) };
  }
  const DASH = [[3, 7], [], [16, 8], [14, 3]];                    // 흑백 테마는 선 모양으로 구분
  const dashOf = (p, m) => (p.mono ? DASH[Object.keys(MODES).indexOf(m)] : []);
  function drawGraph() {
    const p = palette(), g = graph.getContext('2d'), W = graph.width, H = graph.height, L = 66, T = 86, B = 40, X = (t) => L + t / 5 * (W - L - 24), Y = (b) => H - B - b / 1.4 * (H - B - T);
    g.clearRect(0, 0, W, H); g.lineWidth = 1; g.shadowBlur = 0; g.textAlign = 'left';
    g.fillStyle = p.ink; g.font = 'bold 22px ' + p.font; g.fillText(graphRpm.toLocaleString('ko-KR') + 'rpm 에서 급가속할 때의 부스트(bar)', 20, 32);
    g.strokeStyle = p.grid; g.setLineDash(p.gdash);
    g.font = '20px ' + p.font; g.fillStyle = p.sub;
    for (let b = 0; b <= 1.2; b += 0.4) { g.beginPath(); g.moveTo(L, Y(b)); g.lineTo(W - 24, Y(b)); g.stroke(); g.fillText(b.toFixed(1), 20, Y(b) + 7); }
    for (let t = 0; t <= 5; t++) { g.beginPath(); g.moveTo(X(t), T); g.lineTo(X(t), Y(0)); g.stroke(); g.fillText(t + '초', X(t) - 14, H - 10); }
    let lx = 20;
    for (const m in MODES) {
      const on = m === mode, col = p.c[m];
      g.strokeStyle = col; g.lineWidth = on ? 6 : 2.5; g.setLineDash(dashOf(p, m)); g.shadowColor = col; g.shadowBlur = on ? p.glow : 0;
      g.beginPath(); curves[m].forEach((b, i) => { const x = X(i / 60), y = Y(b); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.stroke();
      g.beginPath(); g.moveTo(lx, 62); g.lineTo(lx + 34, 62); g.stroke(); g.setLineDash([]); g.shadowBlur = 0;
      const t90 = curves[m].findIndex((b) => b >= TARGET * 0.9), txt = MODES[m][0] + (t90 < 0 ? ' (목표 미달)' : ' ' + (t90 / 60).toFixed(1) + '초');
      g.fillStyle = on ? p.ink : p.sub; g.font = (on ? 'bold ' : '') + '20px ' + p.font; g.fillText(txt, lx + 42, 69);
      const w = g.measureText(txt).width; if (on) g.fillRect(lx + 42, 76, w, 2); lx += 42 + w + 26;
    }
    g.setLineDash([]);
  }

  root.addEventListener('pointerdown', (e) => { e.stopPropagation(); if (e.target.closest('[data-act="brake"]')) brake = 1; });
  window.addEventListener('pointerup', () => { brake = 0; });
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return; const a = b.dataset.act;
    if (b.dataset.mode) { setMode(b.dataset.mode); stop(); }
    else if (a === 'kick') { stop(); neutral = false; gearBtn(); pedEl.value = 100; run = 0; paused = false; $('[data-act="pause"]').textContent = '❚❚'; }
    else if (a === 'reset') stop();
    else if (a === 'gear') { neutral = !neutral; run = null; gearBtn(); }
    else if (a === 'pause') { paused = !paused; b.textContent = paused ? '▶' : '❚❚'; }
    else if (a === 'front') { az = 0; el = 0.02; }
    else if (a === 'side') { az = 0.75; el = 0.28; }
    else if (a === 'real') { realOn = !realOn; toggle(b, realOn); restyle(); shell?.set(realOn, closed); az = realOn ? -1.15 : 0.3; el = realOn ? 0.2 : 0.22; }
    else if (a === 'bay' && wheels) {
      bayOn = !bayOn; toggle(b, bayOn);
      if (!bay) bay = createBay({ view, environment: scene.environment, ...wheels, ZT, ZC, RT, RC, FIRE });
      bay.show(bayOn); bay.paint(cfg); setCut(); view.classList.toggle('tb-bayview', bayOn);
      az = bayOn ? -0.8 : 0.3; el = bayOn ? 0.38 : 0.22; dist = bayOn ? 21 : 15.5; look.x = bayOn ? -0.8 : 0.2;
    }
    else if (a === 'closed') { closed = !closed; toggle(b, closed); b.textContent = closed ? '단면 보기' : '완성품'; fx.setClosed(closed); shell?.set(realOn, closed); }
    else if (a === 'drop') {
      if (dropped) { dropped = false; toggle(b, false); b.textContent = '낙하'; $('.tb-part').hidden = true; }
      else if (!fx.fallen) { dropped = true; toggle(b, true); b.textContent = '조립'; exT = 0; ex = 0; explode.forEach((x) => x.obj.position.copy(x.home)); fx.drop(explode); const el_ = $('.tb-part'); el_.hidden = false; el_.textContent = '무거운 부품일수록 덜 튀어요. 부품을 누르면 무게와 점검 항목이 나와요.'; }
    }
    else if (a === 'snd') { const on = snd.toggle(); b.textContent = on ? '소리 ON' : '소리 OFF'; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }
    else if (a === 'lift') { pedEl.value = 0; run = null; }
    else if (a === 'explode' && !fx.fallen) { exT = exT ? 0 : 1; b.textContent = exT ? '조립' : '분해'; b.classList.toggle('on', !!exT); const el_ = $('.tb-part'); el_.hidden = !exT; el_.textContent = exT ? '부품을 누르면 역할과 점검 항목이 나와요.' : ''; }
    else if (a === 'race') startRace();
    else if (a === 'shell') { shellOn = !shellOn; b.classList.toggle('on', shellOn); b.setAttribute('aria-pressed', String(shellOn)); restyle(); }
  });
  const toggle = (b, on) => { b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); };
  // 단면: 앞(+z)에서부터 평면으로 잘라낸다. 장착 보기는 장면이 더 깊다.
  const clipP = new THREE.Plane(new THREE.Vector3(0, 0, -1), 99); let cut = 0;
  const setCut = () => { const [front, depth] = bayOn ? [3.2, 6] : [2.4, 4.2]; clipP.constant = front - cut / 100 * depth; renderer.clippingPlanes = cut ? [clipP] : []; };
  $('.tb-cut').addEventListener('input', (e) => { cut = +e.target.value; $('.tb-cv').textContent = cut + '%'; setCut(); });
  $('.tb-rot').addEventListener('input', (e) => { ROTOR = +e.target.value / 100; $('.tb-rv').textContent = e.target.value + '%'; graphRpm = 0; });
  $('.tb-mass').addEventListener('input', (e) => { MASS = +e.target.value; $('.tb-mv').textContent = MASS.toLocaleString('ko-KR') + 'kg'; });
  function startRace() {
    raceData = race(Object.keys(MODES), { fresh, step, car0, drive }); raceT = 0;
    const box = $('.tb-race'); box.hidden = false;
    const f = (v) => (v ? v.toFixed(2) + '초' : '12초 초과'), best = Math.min(...Object.values(raceData).map((r) => r.t40 || 99));
    box.querySelector('table').innerHTML = '<tr><th>방식</th><th>0→100</th><th>40→100 추월</th></tr>' + Object.keys(MODES).map((m) => `<tr${raceData[m].t40 === best ? ' class="best"' : ''}><td>${MODES[m][0]}</td><td>${f(raceData[m].t0)}</td><td>${f(raceData[m].t40)}</td></tr>`).join('');
    box.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  function drawRace() {                       // 40km/h 에서 동시에 풀 가속: 달린 거리
    const c = $('.tb-race canvas'), g = c.getContext('2d'), W = c.width, H = c.height, i = Math.min(Math.floor(raceT * 60), 720);
    const lead = Math.max(...Object.values(raceData).map((r) => r.trace[i]));
    const p = palette(); g.clearRect(0, 0, W, H); g.font = 'bold 22px ' + p.font;
    Object.keys(MODES).forEach((m, k) => {
      const y = 26 + k * 52, d = raceData[m].trace[i], x = 190 + (W - 300) * (lead ? Math.max(0, 1 - (lead - d) / 12) : 0) * Math.min(1, raceT / 1.2), col = p.c[m];
      g.strokeStyle = p.grid; g.lineWidth = 2; g.setLineDash([14, 10]); g.beginPath(); g.moveTo(180, y + 18); g.lineTo(W - 20, y + 18); g.stroke(); g.setLineDash([]);
      g.fillStyle = p.ink; g.fillText(MODES[m][0], 12, y + 16);
      g.fillStyle = col; g.shadowColor = col; g.shadowBlur = p.glow;
      g.beginPath(); g.moveTo(x, y + 12); g.lineTo(x, y + 2); g.lineTo(x + 10, y); g.lineTo(x + 17, y - 9); g.lineTo(x + 32, y - 9); g.lineTo(x + 39, y); g.lineTo(x + 47, y + 3); g.lineTo(x + 47, y + 12); g.closePath(); g.fill();
      g.shadowBlur = 0; g.fillStyle = p.ink; for (const wx of [11, 36]) { g.beginPath(); g.arc(x + wx, y + 13, 6, 0, TAU); g.fill(); }
      g.fillText(d < lead - 0.05 ? '-' + (lead - d).toFixed(1) + 'm' : '선두', x + 54, y + 12);
    });
    g.fillStyle = p.sub; g.fillText(Math.min(raceT, 12).toFixed(1) + '초', W - 76, H - 8);
  }
  function gearBtn() { const b = $('[data-act="gear"]'); b.textContent = neutral ? 'N 중립' : 'D 주행'; b.setAttribute('aria-pressed', String(neutral)); b.classList.toggle('on', neutral); }
  spdEl.addEventListener('input', () => { const v = +spdEl.value; spdPct = v <= 0 ? 1 : Math.round(Math.pow(10, v / 50) * 10) / 10; if (spdPct >= 10) spdPct = Math.round(spdPct); $('.tb-sv').textContent = spdPct + '%'; });
  const cv = renderer.domElement; let drag = null;
  let down = null;
  cv.addEventListener('pointerdown', (e) => { drag = [e.clientX, e.clientY]; down = drag.slice(); cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointerup', (e) => { drag = null; if ((exT || fx.fallen) && down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 5) pick(e); });
  const quizEl = $('.tb-quiz'); quizEl.addEventListener('toggle', () => { if (quizEl.open && !quizEl.dataset.on) { quizEl.dataset.on = 1; quiz(quizEl.querySelector('div')); } });
  document.addEventListener('visibilitychange', () => { if (document.hidden) snd.pause(); });
  cv.addEventListener('pointermove', (e) => { if (!drag) return; az -= (e.clientX - drag[0]) * 0.008; el = clamp(el + (e.clientY - drag[1]) * 0.006, -1.2, 1.3); drag = [e.clientX, e.clientY]; });
  cv.addEventListener('wheel', (e) => { e.preventDefault(); dist = clamp(dist * (1 + e.deltaY * 0.001), 6, 24); }, { passive: false });

  function particles(dt) {
    const sp = 0.5 + S.flow * 2.2;
    exh.list.forEach((p, i) => {
      if (p.on) {
        const nozzle = mode === 'vgt' && p.s > 2.6 && p.s < 4 ? 0.8 / S.area : 1;
        if (!p.by && mode !== 'vgt' && p.s >= 1.2 && p.s < 1.37 && p.gate < S.gate * 0.55) p.by = true;
        if (p.by && p.s >= 3) { p.on = false; }
        p.s += dt * sp * nozzle * (p.s < 1 ? 1.6 : p.s < 2 ? 1.1 : p.s < 3 ? 0.9 / Math.max(0.35, p.exit) : 1.5);
        if (p.s >= 5) p.on = false;
      }
      if (p.on) { const k = p.s > 4 ? 5 - p.s : 1; M.makeScale(k, k, k).setPosition(exhaustPos(p)); C.set(mode === 'twin' ? (p.outer ? '#ff5b2e' : '#e0a800') : '#ff7a2e'); if (cfg.kind === 'wire') C.set(p.outer ? '#00ff41' : '#7cffb0'); if (p.s > 4) C.lerp(new THREE.Color('#77808c'), p.s - 4); exh.m.setColorAt(i, C); }
      else M.makeScale(0, 0, 0);
      if (closed && p.by) M.makeScale(0, 0, 0);          // 완성품: 우회로는 하우징 속
      exh.m.setMatrixAt(i, M);
    });
    air.list.forEach((p, i) => {
      if (p.on && p.puff) { p.s += dt * 2.2; if (p.s >= 1) p.on = p.puff = false; else { M.makeScale(1 - p.s, 1 - p.s, 1 - p.s).setPosition(RC + 1.05 + p.s * (0.6 + p.r), 1.15 + p.j * p.s * 2, ZC - 0.2 + Math.sin(p.a) * p.s * 0.5); air.m.setColorAt(i, C.set(cfg.kind === 'wire' ? '#d8ffe0' : '#9fb8cc')); air.m.setMatrixAt(i, M); return; } }
      if (p.on) { p.s += dt * (0.25 + S.w * 1.9) * (p.s > 1 && p.s < 3 ? 1.4 : 1); if (p.s >= 5) p.on = false; }
      if (p.on) {
        M.makeTranslation(airPos(p));
        C.set('#4db8ff'); if (p.s > 1 && p.s < 4) C.lerp(HOT, clamp((p.s - 1), 0, 1) * clamp(S.boost / TARGET, 0.1, 1)); else if (p.s >= 4) C.set('#35b8d8'); if (cfg.kind === 'wire') C.set('#1faf45');
        air.m.setColorAt(i, C);
      } else M.makeScale(0, 0, 0);
      air.m.setMatrixAt(i, M);
    });
    for (const c of [exh, air]) { c.m.instanceMatrix.needsUpdate = true; c.m.instanceColor.needsUpdate = true; }
  }

  const LABELS = { t: new THREE.Vector3(-1.5, 1.9, ZT), c: new THREE.Vector3(-0.6, 1.9, ZC), i: new THREE.Vector3(RC - 0.2, 3.25, ZC), e: new THREE.Vector3(-1.3, CY, ZT), w: new THREE.Vector3(RT + 1.25, -1.0, ZT + 0.5), b: new THREE.Vector3(RC + 1.1, 0.8, ZC), t2: new THREE.Vector3(RC + 0.2, 1.8, ZC), t3: new THREE.Vector3(-1.2, 2.55, ZC) };
  function labels(w, h) {
    for (const k in LABELS) { const e = view.querySelector(`[data-l="${k}"]`); V.copy(LABELS[k]).project(camera); e.style.left = ((V.x + 1) / 2 * w) + 'px'; e.style.top = ((1 - V.y) / 2 * h) + 'px'; }
  }
  let acc = 0, airAcc = 0, hudT = 0;
  function frame(t) {
    requestAnimationFrame(frame);
    if (!view.offsetWidth || !view.offsetHeight || document.hidden) { last = t; snd.pause(); return; }
    const dt = Math.min(0.05, (t - last) / 1000 || 0.016); last = t;
    const w = view.clientWidth, h = view.clientHeight;
    if (cv.width !== Math.floor(w * renderer.getPixelRatio()) || cv.height !== Math.floor(h * renderer.getPixelRatio())) { renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); }
    const d = dist * Math.max(1, 1.25 / camera.aspect) * (1 + 0.3 * ex) * (dropped ? 1.15 : 1);
    look.y += ((bayOn ? 1.0 : dropped ? -2.8 : -0.55) - look.y) * Math.min(1, dt * 4);   // 낙하 중에는 시험대 바닥을 본다
    camera.position.set(look.x + d * Math.cos(el) * Math.sin(az), look.y + d * Math.sin(el), look.z + d * Math.cos(el) * Math.cos(az)); camera.lookAt(look);
    const pedal = pedEl.value / 100;
    const shake = paused || fx.fallen ? 0 : (0.004 + 0.016 * pedal) * (car.rpm / 6500); camera.position.x += (Math.random() - 0.5) * shake; camera.position.y += (Math.random() - 0.5) * shake;
    let slow = dt * Math.max(0.08, Math.sqrt(spdPct / 100));
    if (!paused) {
      drive(car, pedal, brake, neutral, S.boost, dt);
      step(S, mode, car.rpm, neutral ? pedal * 0.25 : pedal, dt);
      pedSlow = Math.max(pedal, pedSlow - dt * 0.9); bovCool = Math.max(0, bovCool - dt); bov = Math.max(0, bov - dt * 1.8);
      if (pedSlow - pedal > 0.2 && S.boost > 0.35 && !bovCool) {          // 스로틀이 갑자기 닫힘 → 블로우오프
        snd.blowOff(S.boost); bov = 1; bovCool = 0.9; pedSlow = pedal; S.boost *= 0.35;
        for (let i = 0; i < 45; i++) spawn(air, { s: 0, puff: true, a: Math.random() * TAU, r: Math.random(), j: (Math.random() - 0.5) * 0.5 });
      }
      snd.update(car.rpm, neutral ? pedal * 0.3 : pedal, S.w, S.boost, mode === 'vgt' ? 0 : S.gate, S.motor);
      hinge.rotation.x = -S.gate * 1.1; bovCap.position.x = 0.5 + bov * 0.28;
      if (run !== null) { if (brake || neutral || pedal < 0.9) run = null; else { run += dt; if (car.v * 3.6 >= 100) { rec[mode] = run; run = null; showRec(); } } }
      const step_ = dt * car.rpm * 6 * spdPct / 100;                 // 크랭크 각도(도): 100% = 실제 회전 속도
      ca = (ca + step_) % 720;
      acc += slow * (40 + 260 * S.flow); airAcc += slow * (8 + 150 * S.w);
      const open = [];
      cyls.forEach((c, k) => {
        const ph = (ca - FIRE[k] + 720) % 720, th = ph * Math.PI / 180;
        const py = CR * Math.cos(th) + Math.sqrt(CL * CL - (CR * Math.sin(th)) ** 2);     // 핀 높이
        c.piston.position.y = py + 0.13; c.pin.position.set(CR * Math.sin(th), CR * Math.cos(th), 0.02);
        c.rod.position.set(CR * Math.sin(th) / 2, (py + CR * Math.cos(th)) / 2, 0.02); c.rod.rotation.z = Math.atan2(CR * Math.sin(th), py - CR * Math.cos(th));
        const top = 0.98, bottom = py + 0.26;
        c.gas.position.y = (top + bottom) / 2; c.gas.scale.y = Math.max(0.02, top - bottom);
        c.gas.material.opacity = ph < 180 ? 0.65 * (1 - ph / 220) : ph < 365 ? 0.22 : 0;
        if (ph >= 160 && ph < 372) open.push(k);
      });
      cyls.forEach((c) => { c.warn.visible = false; });
      if (mode === 'single' && open.length > 1) { const first = open.find((k) => (ca - FIRE[k] + 720) % 720 > 300); if (first !== undefined) cyls[first].warn.visible = true; }
      if (step_ > 90) open.splice(0, open.length, 0, 1, 2, 3);      // 빠를 때는 네 통이 번갈아 뿜는다
      while (acc >= 1) {
        acc -= 1; if (!open.length) continue;
        const k = open[(Math.random() * open.length) | 0];
        spawn(exh, { s: 0, by: false, k, outer: k === 0 || k === 3, j: (Math.random() - 0.5) * 0.2, jz: (Math.random() - 0.5) * 0.14, exit: 0.06 + Math.random() * 0.86, gate: Math.random() });
      }
      while (airAcc >= 1) { airAcc -= 1; spawn(air, { s: 0, puff: false, a: Math.random() * TAU, r: 0.3 + Math.random() * 0.9, j: (Math.random() - 0.5) * 0.18 }); }
      spinT += slow * (4 + Math.min(1, S.w) * 13);          // 날개 11장이 거꾸로 돌아 보이지 않는 한도(초당 약 17rad)
      if (!fx.fallen) turbine.rotation.z = comp.rotation.z = spinT;
      blurs.forEach((b, i) => { b.rotation.z += slow * (6 + S.w * 30) * (i ? 1.15 : 1); b.material.opacity = clamp((S.w - 0.12) * 1.1, 0, 0.75); });
      const phi = lerp(0.09, 0.8, (S.area - 0.34) / 0.66);
      vanes.children.forEach((v) => { v.rotation.z = v.userData.a + Math.PI / 2 + phi; });
      ring.rotation.z = phi * 0.22;
      particles(slow);
    }
    ex += (exT - ex) * Math.min(1, dt * 6);
    blurs.forEach((b) => { b.visible = ex < 0.05 && !fx.fallen; });
    if (fx.fallen) { if (dropped) fx.stepFall(dt); else fx.lift(dt); } else explode.forEach((x) => x.obj.position.copy(x.home).addScaledVector(x.d, ex));
    const apart = ex > 0.05 || fx.fallen; exh.m.visible = air.m.visible = pipes.visible = !apart; inlet.visible = outG.children.every(() => true) && !apart; divider.visible = mode === 'twin' && !apart; wg.visible = mode !== 'vgt' && !apart; bovG.visible = !apart;
    outG.children.forEach((c) => { c.visible = c === cooler || !apart; });
    egt += (temps(S.boost, neutral ? pedal * 0.25 : pedal, car.rpm).egt - egt) * Math.min(1, dt * 0.6);
    fx.update(paused ? 0 : dt, { rpm: car.rpm, load: pedal, w: S.w, boost: S.boost, gate: mode === 'vgt' ? 0 : S.gate, kmh: car.v * 3.6, egt, apart });
    if (raceData) { raceT += dt; if (raceT < 12.5) drawRace(); }
    hudT += dt;
    needle('rpm', car.rpm); needle('spd', car.v * 3.6); needle('bst', S.boost);
    trip += car.v * dt / 1000; lamp.odo('TRIP ' + trip.toFixed(2) + ' km');
    lamp.set('brake', brake); lamp.set('boost', S.boost > 0.35); lamp.set('shift', car.rpm > 6000); lamp.set('temp', egt > 880);
    if (hudT > 0.12) {
      hudT = 0;
      const kmh = car.v * 3.6, set = (k, big, small) => { $(`.tb-g-${k} b`).textContent = big; $(`.tb-g-${k} span`).textContent = small; };
      set('rpm', (Math.round(car.rpm / 10) * 10).toLocaleString('ko-KR'), 'r/min · ' + (neutral ? 'N' : (car.gear + 1) + '단'));
      set('spd', Math.round(kmh), 'km/h' + (run !== null ? ' · ' + run.toFixed(1) + '초' : ''));
      set('bst', S.boost.toFixed(2), 'bar · ' + Math.round(car.hp) + '마력');
      hud.textContent = '터빈 ' + (S.w * 22).toFixed(1) + '만 rpm · 화면은 느리게 표시';
      $('.wg-e-info').textContent = '배압 ' + S.back.toFixed(2) + ' bar · ' + (mode === 'vgt' ? '베인 개도 ' + Math.round((S.area - 0.34) / 0.66 * 100) + '%' : '웨이스트게이트 ' + Math.round(S.gate * 100) + '%')
        + ' · 토크 ' + Math.round(car.torque) + ' N·m · 실제 ' + (car.rpm / 60).toFixed(0) + '회전/초 · 화면 ' + (car.rpm / 60 * spdPct / 100).toFixed(spdPct < 20 ? 1 : 0);
      const T = temps(S.boost, neutral ? pedal * 0.25 : pedal, car.rpm, car.v * 3.6); T.egt = Math.round(egt);
      $('.wg-e-info').textContent += ' · 배기 ' + T.egt + '℃' + (mode === 'eturbo' ? ' · 배터리 ' + Math.round(S.soc) + '%' + (S.motor ? ' (모터 보조)' : '') : '') + (T.knock ? ' · ⚠ 노킹 주의(저회전 고부하)' : '') + (bov ? ' · 블로우오프 작동' : '');
      view.querySelector('[data-l="t2"]').textContent = '압축 후 ' + T.t2 + '℃'; view.querySelector('[data-l="t3"]').textContent = '냉각 후 ' + T.t3 + '℃';
      $('.tb-pv').textContent = pedEl.value + '%';
      const r = Math.max(1500, Math.round(car.rpm / 500) * 500); if (r !== graphRpm) redraw(r);
      drawGraph();
    }
    labels(w, h);
    view.querySelectorAll('.tb-lb:not(.tb-bl)').forEach((e) => { e.style.visibility = bayOn || ex > 0.05 || fx.fallen ? 'hidden' : ''; });
    if (bayOn) { bay.update(paused ? 0 : dt, { camera, w, h, ca, rpm: car.rpm, load: pedal, spin: spinT }); renderer.render(bay.scene, camera); }
    else renderer.render(scene, camera);
  }
  redraw(1500); setMode('twin'); restyle(); showRec(); requestAnimationFrame(frame);
}
