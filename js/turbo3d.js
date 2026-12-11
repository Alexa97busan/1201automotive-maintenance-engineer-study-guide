/* 터보 3D 위젯: 트윈 스크롤 · VGT 시뮬레이션 (three.js).
 * 부품: scripts/cad_turbo_parts.py(build123d) → blender_turbo_parts.py → assets/turbo/parts.glb
 * 물리: 교육용 단순 모델(배기 유량 → 터빈 속도 1차 지연 → 부스트). 실측값이 아니다.
 * 배치: 축 = Z, 터빈은 앞(z=+1.25), 컴프레서는 뒤(z=-1.5). 소용돌이관은 뒤쪽 절반만 있어 속이 보인다. */
import * as THREE from '../vendor/three/three.module.min.js';
import { RoomEnvironment } from '../vendor/three/RoomEnvironment.js';
import { GLTFLoader } from '../vendor/three/GLTFLoader.js';

const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const MODES = { single: ['싱글 스크롤', '#8d99a8'], twin: ['트윈 스크롤', '#ff8a3d'], vgt: ['VGT', '#35c27d'] };
const NOTE = {
  single: '배기관 4개가 한 통로로 합쳐집니다. 1번 배기 밸브가 닫히기 전에 3번이 열려 압력파가 거꾸로 밀립니다(배기 간섭, 붉은 고리).',
  twin: '1·4번과 2·3번을 따로 묶어 두 통로로 보냅니다. 맥동이 서로 부딪히지 않아 저회전에서 터빈이 더 빨리 돕니다. 과급압은 웨이스트게이트가 제한합니다.',
  vgt: '터빈 둘레의 가변 베인이 저회전에서는 닫혀 배기 유속을 높이고, 고회전에서는 열려 배압을 줄입니다. 웨이스트게이트가 필요 없습니다.',
};
const FIRE = [0, 540, 180, 360];          // 점화 1-3-4-2 : 실린더 1~4 의 크랭크 위상(도)
const TARGET = 1.2;                       // 목표 과급압(bar)

/* ---------- 물리(한 걸음) ---------- */
function step(s, mode, rpm, load, dt) {
  const flow = (rpm / 6000) * (0.12 + 0.88 * load) * (1 + 0.6 * s.boost);       // 배기 유량(상대값)
  let area = 1, eff = mode === 'single' ? 0.82 : 1;
  if (mode === 'vgt') {
    eff = 0.93;
    const want = s.boost > TARGET * 0.97 ? s.area + (s.boost - TARGET * 0.97) * 2.5 : clamp(flow / 0.85, 0.34, 1);
    s.area += (clamp(want, 0.34, 1) - s.area) * Math.min(1, dt * 7);
    area = s.area;
  }
  const drive = eff * flow / Math.pow(area, 0.8);
  const wTarget = Math.min(1.1, 1.34 * drive);
  let tau = 0.9 / (0.12 + drive); if (mode === 'twin') tau *= 0.82;
  if (wTarget < s.w) tau = 0.9;
  s.w += (wTarget - s.w) * Math.min(1, dt / tau);
  const raw = 1.8 * s.w * s.w * (0.25 + 0.75 * load);
  s.gate = mode === 'vgt' ? 0 : clamp((raw - TARGET) / 0.5, 0, 1);
  if (s.gate > 0) s.w -= (s.w - Math.sqrt(TARGET / 1.8 / (0.25 + 0.75 * load))) * Math.min(1, dt * 5);
  s.boost = Math.min(raw, TARGET + 0.06);
  s.back = Math.min(2.5, 0.9 * Math.pow(flow * (1 - 0.35 * s.gate) / area, 2));  // 배압(bar, 상대 추정)
  s.flow = flow;
  return s;
}
const fresh = () => ({ w: 0.05, boost: 0, area: 0.34, gate: 0, back: 0, flow: 0 });
function curve(mode, rpm) {              // 가속 페달을 갑자기 밟은 뒤 5초
  const s = fresh(); for (let i = 0; i < 240; i++) step(s, mode, rpm, 0.05, 1 / 60);
  const out = []; for (let i = 0; i <= 300; i++) { out.push(s.boost); step(s, mode, rpm, 1, 1 / 60); }
  return out;
}

export function mount(root) {
  root.innerHTML = '<div class="tb-row tb-tabs">' + Object.keys(MODES).map((m) => `<button type="button" data-mode="${m}">${MODES[m][0]}</button>`).join('') + '</div>'
    + '<div class="tb-view"><div class="tb-hud"></div></div>'
    + '<div class="tb-row"><label>회전수 <input type="range" class="tb-rpm" min="900" max="6000" step="50" value="1800"><b></b></label></div>'
    + '<div class="tb-row"><label>가속 페달 <input type="range" class="tb-load" min="0" max="100" value="100"><b></b></label></div>'
    + '<div class="tb-row"><button type="button" data-act="kick">⚡ 급가속</button><button type="button" data-act="pause">❚❚</button><button type="button" data-act="front">정면</button><button type="button" data-act="side">비스듬히</button></div>'
    + '<canvas class="tb-graph" width="960" height="300"></canvas><p class="tb-note"></p>'
    + '<p class="tb-small">부품: build123d CAD → Blender → three.js. 수치는 원리를 보여주는 단순 모델의 추정값이며 실측이 아닙니다.</p>';
  const $ = (q) => root.querySelector(q);
  const view = $('.tb-view'), hud = $('.tb-hud'), rpmEl = $('.tb-rpm'), loadEl = $('.tb-load'), graph = $('.tb-graph');

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  view.prepend(renderer.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#10151d');
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  const sun = new THREE.DirectionalLight(0xffffff, 1.4); sun.position.set(3, 5, 6); scene.add(sun);
  const camera = new THREE.PerspectiveCamera(32, 1.4, 0.1, 100);
  let az = 0.55, el = 0.22, dist = 14.5; const look = new THREE.Vector3(0.2, -0.55, 0);

  const mat = (color, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color, metalness: 0.7, roughness: 0.45, side: THREE.DoubleSide }, o));
  const add = (geo, m, x = 0, y = 0, z = 0, p = scene) => { const k = new THREE.Mesh(geo, m); k.position.set(x, y, z); p.add(k); return k; };
  const box = (w, h, d, m, x, y, z, p) => add(new THREE.BoxGeometry(w, h, d), m, x, y, z, p);

  const ZT = 1.25, ZC = -1.5, RT = 2.06, RC = 1.93;
  const volR = (t) => { const r = lerp(0.52, 0.14, t); return [1.72 + (r - 0.14) * 0.9, r]; };
  const iron = mat('#4a3328'), alu = mat('#8d949c');

  /* 터빈 입구 덕트(바깥벽·안벽·뒷판)와 트윈 스크롤 격벽 */
  const inlet = new THREE.Group(); inlet.position.z = ZT; scene.add(inlet);
  box(0.09, 2.4, 0.52, iron, RT + 0.56, -1.2, -0.26, inlet);
  box(0.09, 2.4, 0.52, iron, RT - 0.56, -1.2, -0.26, inlet);
  box(1.2, 2.4, 0.06, iron, RT, -1.2, -0.55, inlet);
  const divider = new THREE.Group(); scene.add(divider); divider.position.z = ZT;
  box(0.055, 2.4, 0.46, mat('#d9a441'), RT, -1.2, -0.25, divider);
  {
    const n = 90, pos = [], idx = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n * 0.86, a = t * TAU * 330 / 360, [rc, r] = volR(t);
      pos.push(rc * Math.cos(a), rc * Math.sin(a), 0, rc * Math.cos(a), rc * Math.sin(a), -r * 0.96);
      if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    add(g, mat('#d9a441'), 0, 0, 0, divider);
  }

  /* 컴프레서 출구 → 인터쿨러 → 흡기 */
  const outG = new THREE.Group(); outG.position.z = ZC; scene.add(outG);
  for (const dx of [-0.5, 0.5]) box(0.07, 2.1, 0.45, alu, RC + dx, 1.05, -0.23, outG);
  box(1.07, 2.1, 0.05, alu, RC, 1.05, -0.48, outG);
  const cooler = new THREE.Group(); cooler.position.set(RC - 0.2, 2.55, -0.25); outG.add(cooler);
  box(2.2, 0.9, 0.1, mat('#2c3a4a'), 0, 0, -0.2, cooler);
  for (let i = 0; i < 17; i++) box(0.035, 0.9, 0.3, mat('#b9c4d0'), -1.04 + i * 0.13, 0, 0, cooler);

  /* 4기통: 피스톤·커넥팅 로드·크랭크(슬라이더-크랭크 식으로 위치 계산) + 배기관 */
  const cyls = [], CY = -4.15, CR = 0.2, CL = 0.55;
  const glass = mat('#7f8da0', { transparent: true, opacity: 0.18, metalness: 0.1, depthWrite: false });
  for (let k = 0; k < 4; k++) {
    const x = -0.55 + k * 0.82, g = new THREE.Group(); g.position.set(x, CY, ZT - 0.3); scene.add(g);
    add(new THREE.CylinderGeometry(0.31, 0.31, 0.95, 28, 1, true), glass, 0, 0.5, 0, g);
    const piston = add(new THREE.CylinderGeometry(0.28, 0.28, 0.26, 28), alu, 0, 0, 0, g);
    const rod = box(0.07, CL, 0.07, mat('#9aa3ad'), 0, 0, 0, g);
    const pin = add(new THREE.SphereGeometry(0.07, 12, 8), alu, 0, 0, 0, g);
    const gas = add(new THREE.CylinderGeometry(0.27, 0.27, 1, 24), mat('#ff7a1a', { transparent: true, opacity: 0, emissive: '#ff5a00', depthWrite: false }), 0, 0, 0, g);
    const warn = add(new THREE.TorusGeometry(0.34, 0.035, 8, 32), new THREE.MeshBasicMaterial({ color: '#ff2b2b' }), 0, 0.98, 0, g);
    warn.rotation.x = Math.PI / 2; warn.visible = false;
    cyls.push({ x, piston, rod, pin, gas, warn, paths: {} });
  }
  const pipes = new THREE.Group(); scene.add(pipes);
  const pipeMat = mat('#5a4338', { transparent: true, opacity: 0.38, depthWrite: false });
  function buildPipes(twin) {
    pipes.children.slice().forEach((c) => { pipes.remove(c); c.geometry.dispose(); });
    cyls.forEach((c, k) => {
      const outer = k === 0 || k === 3, ex = twin ? RT + (outer ? 0.27 : -0.27) : RT;
      c.path = new THREE.CubicBezierCurve3(new THREE.Vector3(c.x, CY + 0.98, ZT - 0.3), new THREE.Vector3(c.x, CY + 1.55, ZT - 0.3),
        new THREE.Vector3(ex, -3.1, ZT - 0.22), new THREE.Vector3(ex, -2.4, ZT - 0.22));
      add(new THREE.TubeGeometry(c.path, 36, 0.14, 12, false), pipeMat, 0, 0, 0, pipes);
    });
  }

  /* CAD 부품 */
  const turbine = new THREE.Group(), comp = new THREE.Group(), vanes = new THREE.Group(), ring = new THREE.Group();
  turbine.position.z = ZT; comp.position.z = ZC; vanes.position.z = ZT - 0.2; ring.position.z = ZT - 0.42;
  scene.add(turbine, comp, vanes, ring);
  new GLTFLoader().load(new URL('assets/turbo/parts.glb?v=1', document.baseURI).href, (gl) => {
    const P = {}; gl.scene.traverse((o) => { if (o.isMesh) { o.material.side = THREE.DoubleSide; P[o.name] = o; } });
    turbine.add(P.turbine);
    P.compressor.rotation.x = Math.PI; comp.add(P.compressor);
    P.volute_t.position.z = ZT; scene.add(P.volute_t);
    P.volute_c.position.z = ZC; P.volute_c.scale.y = -1; scene.add(P.volute_c);
    P.shaft.rotation.x = Math.PI / 2; P.shaft.position.z = -0.1; scene.add(P.shaft);
    P.core.rotation.set(Math.PI / 2, 0, 0); P.core.position.z = -0.12; scene.add(P.core);
    for (let i = 0; i < 11; i++) {
      const v = P.vane.clone(), a = i / 11 * TAU; v.position.set(1.27 * Math.cos(a), 1.27 * Math.sin(a), 0); v.userData.a = a; vanes.add(v);
    }
    ring.add(P.ring);
    for (let i = 0; i < 11; i++) { const a = i / 11 * TAU; add(new THREE.SphereGeometry(0.06, 8, 6), mat('#e8c46a'), 1.49 * Math.cos(a), 1.49 * Math.sin(a), 0.06, ring); }
    view.classList.add('ready');
  }, undefined, () => { hud.textContent = '3D 부품을 불러오지 못했어요'; });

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
  let mode = 'twin', paused = false, ca = 0, S = fresh(), curves, kickT = null, last = 0, shownRpm = 0, spinT = 0;
  function redraw() { shownRpm = +rpmEl.value; curves = {}; for (const m in MODES) curves[m] = curve(m, shownRpm); }
  function setMode(m) {
    mode = m;
    root.querySelectorAll('[data-mode]').forEach((b) => { const on = b.dataset.mode === m; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    divider.visible = m === 'twin'; vanes.visible = ring.visible = m === 'vgt';
    buildPipes(m === 'twin'); exh.list.forEach((p) => { p.on = false; });
    $('.tb-note').textContent = NOTE[m];
  }
  function drawGraph() {
    const g = graph.getContext('2d'), W = graph.width, H = graph.height, L = 70, B = 40, X = (t) => L + t / 5 * (W - L - 16), Y = (b) => H - B - b / 1.4 * (H - B - 40);
    g.fillStyle = '#10151d'; g.fillRect(0, 0, W, H); g.font = '22px system-ui, sans-serif'; g.lineWidth = 1;
    g.strokeStyle = '#2b3644'; g.fillStyle = '#8593a5';
    for (let b = 0; b <= 1.2; b += 0.4) { g.beginPath(); g.moveTo(L, Y(b)); g.lineTo(W - 16, Y(b)); g.stroke(); g.fillText(b.toFixed(1), 20, Y(b) + 7); }
    for (let t = 0; t <= 5; t++) g.fillText(t + '초', X(t) - 14, H - 10);
    let lx = L;
    for (const m in MODES) {
      g.strokeStyle = g.fillStyle = MODES[m][1]; g.lineWidth = m === mode ? 6 : 2.5; g.beginPath();
      curves[m].forEach((b, i) => { const x = X(i / 60), y = Y(b); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.stroke();
      const t90 = curves[m].findIndex((b) => b >= TARGET * 0.9), txt = MODES[m][0] + (t90 < 0 ? ' (목표 미달)' : ' ' + (t90 / 60).toFixed(1) + '초');
      g.fillText(txt, lx, 26); lx += g.measureText(txt).width + 36;
    }
    if (kickT !== null && kickT <= 5) { g.fillStyle = '#fff'; g.beginPath(); g.arc(X(kickT), Y(curves[mode][Math.round(kickT * 60)]), 9, 0, TAU); g.fill(); }
  }

  root.addEventListener('pointerdown', (e) => e.stopPropagation());
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.mode) setMode(b.dataset.mode);
    else if (b.dataset.act === 'kick') { loadEl.value = 100; S = fresh(); for (let i = 0; i < 240; i++) step(S, mode, +rpmEl.value, 0.05, 1 / 60); kickT = 0; paused = false; $('[data-act="pause"]').textContent = '❚❚'; }
    else if (b.dataset.act === 'pause') { paused = !paused; b.textContent = paused ? '▶' : '❚❚'; }
    else if (b.dataset.act === 'front') { az = 0; el = 0.02; }
    else if (b.dataset.act === 'side') { az = 0.75; el = 0.28; }
  });
  const cv = renderer.domElement; let drag = null;
  cv.addEventListener('pointerdown', (e) => { drag = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointerup', () => { drag = null; });
  cv.addEventListener('pointermove', (e) => { if (!drag) return; az -= (e.clientX - drag[0]) * 0.008; el = clamp(el + (e.clientY - drag[1]) * 0.006, -1.2, 1.3); drag = [e.clientX, e.clientY]; });
  cv.addEventListener('wheel', (e) => { e.preventDefault(); dist = clamp(dist * (1 + e.deltaY * 0.001), 6, 24); }, { passive: false });

  function particles(dt, rpm, load) {
    const sp = 0.5 + S.flow * 2.2;
    exh.list.forEach((p, i) => {
      if (p.on) {
        const nozzle = mode === 'vgt' && p.s > 2.6 && p.s < 4 ? 0.8 / S.area : 1;
        p.s += dt * sp * nozzle * (p.s < 1 ? 1.6 : p.s < 2 ? 1.1 : p.s < 3 ? 0.9 / Math.max(0.35, p.exit) : 1.5);
        if (p.s >= 5) p.on = false;
        else if (p.s >= 2 && p.s < 2.2 && mode !== 'vgt' && p.gate < S.gate * 0.4) p.on = false;    // 웨이스트게이트로 우회
      }
      if (p.on) { const k = p.s > 4 ? 5 - p.s : 1; M.makeScale(k, k, k).setPosition(exhaustPos(p)); C.set(mode === 'twin' ? (p.outer ? '#ff5b2e' : '#ffd23d') : '#ff7a2e'); if (p.s > 4) C.lerp(new THREE.Color('#77808c'), p.s - 4); exh.m.setColorAt(i, C); }
      else M.makeScale(0, 0, 0);
      exh.m.setMatrixAt(i, M);
    });
    air.list.forEach((p, i) => {
      if (p.on) { p.s += dt * (0.25 + S.w * 1.9) * (p.s > 1 && p.s < 3 ? 1.4 : 1); if (p.s >= 5) p.on = false; }
      if (p.on) {
        M.makeTranslation(airPos(p));
        C.set('#4db8ff'); if (p.s > 1 && p.s < 4) C.lerp(HOT, clamp((p.s - 1), 0, 1) * clamp(S.boost / TARGET, 0.1, 1)); else if (p.s >= 4) C.set('#8fe3ff');
        air.m.setColorAt(i, C);
      } else M.makeScale(0, 0, 0);
      air.m.setMatrixAt(i, M);
    });
    for (const c of [exh, air]) { c.m.instanceMatrix.needsUpdate = true; c.m.instanceColor.needsUpdate = true; }
  }

  let acc = 0, airAcc = 0, hudT = 0;
  function frame(t) {
    requestAnimationFrame(frame);
    if (!view.offsetWidth || !view.offsetHeight || document.hidden) { last = t; return; }
    const dt = Math.min(0.05, (t - last) / 1000 || 0.016); last = t;
    const w = view.clientWidth, h = view.clientHeight;
    if (cv.width !== Math.floor(w * renderer.getPixelRatio()) || cv.height !== Math.floor(h * renderer.getPixelRatio())) { renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); }
    const d = dist * Math.max(1, 1.25 / camera.aspect);
    camera.position.set(look.x + d * Math.cos(el) * Math.sin(az), look.y + d * Math.sin(el), look.z + d * Math.cos(el) * Math.cos(az)); camera.lookAt(look);
    const rpm = +rpmEl.value, load = loadEl.value / 100;
    if (rpm !== shownRpm) { redraw(); kickT = null; }
    if (!paused) {
      step(S, mode, rpm, load, dt);
      if (kickT !== null) { kickT += dt; if (kickT > 5) kickT = null; }
      const vis = rpm / 3600;                               // 화면용 크랭크 속도(회전/초) — 실제보다 느리게
      ca = (ca + dt * vis * 360) % 720;
      acc += dt * (40 + 260 * S.flow); airAcc += dt * (8 + 150 * S.w);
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
      while (acc >= 1) {
        acc -= 1; if (!open.length) continue;
        const k = open[(Math.random() * open.length) | 0];
        spawn(exh, { s: 0, k, outer: k === 0 || k === 3, j: (Math.random() - 0.5) * 0.2, jz: (Math.random() - 0.5) * 0.14, exit: 0.06 + Math.random() * 0.86, gate: Math.random() });
      }
      while (airAcc >= 1) { airAcc -= 1; spawn(air, { s: 0, a: Math.random() * TAU, r: 0.3 + Math.random() * 0.9, j: (Math.random() - 0.5) * 0.18 }); }
      spinT += dt * (1 + S.w * 24);
      turbine.rotation.z = spinT; comp.rotation.z = spinT;
      const phi = lerp(0.09, 0.8, (S.area - 0.34) / 0.66);
      vanes.children.forEach((v) => { v.rotation.z = v.userData.a + Math.PI / 2 + phi; });
      ring.rotation.z = phi * 0.22;
      particles(dt, rpm, load);
    }
    hudT += dt;
    if (hudT > 0.12) {
      hudT = 0;
      hud.innerHTML = `<b>부스트 ${S.boost.toFixed(2)} bar</b><span>터빈 약 ${(S.w * 22).toFixed(1)}만 rpm</span><span>배압 ${S.back.toFixed(2)} bar</span>`
        + `<span>${mode === 'vgt' ? '베인 개도 ' + Math.round((S.area - 0.34) / 0.66 * 100) + '%' : '웨이스트게이트 ' + Math.round(S.gate * 100) + '%'}</span>`;
      rpmEl.nextElementSibling.textContent = rpm + ' rpm'; loadEl.nextElementSibling.textContent = loadEl.value + '%';
      drawGraph();
    }
    renderer.render(scene, camera);
  }
  redraw(); setMode('twin'); requestAnimationFrame(frame);
}
