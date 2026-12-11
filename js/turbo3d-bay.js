/* 터보 3D '장착' 보기: 직렬 4기통에 터보를 실차 배치대로 단다.
 * 엔진 부품은 엔진 3D 위젯의 assets/engine/parts.glb 를 그대로 쓴다. 축: 크랭크 = Z(터보 축과 나란), 배기 = -x, 흡기 = +x, 차 앞 = +z. */
import * as THREE from '../vendor/three/three.module.min.js';
import { GLTFLoader } from '../vendor/three/GLTFLoader.js';
import { buildShell } from './turbo3d-shell.js?v=5';

const TAU = Math.PI * 2, R = 0.55, L = 1.75, PH = 0.6, GAP = 1.05, DECK = R + L + PH / 2 + 0.45, S = 0.45;
const V3 = (a) => new THREE.Vector3(...a);

export function createBay({ view, environment, turbine, comp, ZT, ZC, RT, RC, FIRE }) {
  const scene = new THREE.Scene(); scene.environment = environment;
  scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x3a3128, 0.35));
  const sun = new THREE.DirectionalLight(0xfff0dc, 1.8); sun.position.set(-5, 10, 6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, far: 40 }); scene.add(sun);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.2 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -2.3; floor.receiveShadow = true; scene.add(floor);

  const std = (color, metalness, roughness, extra) => new THREE.MeshStandardMaterial({ color, metalness, roughness, ...extra });
  const see = (color, opacity, metalness = 0.6) => std(color, metalness, 0.45, { transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });
  const alu = std('#c3c8ce', 0.85, 0.42), iron = std('#6b4a3c', 0.65, 0.8), dark = std('#34383e', 0.5, 0.65), steel = std('#dfe2e6', 1, 0.25);
  const add = (geo, mat, x = 0, y = 0, z = 0, p = scene) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = !mat.transparent; m.receiveShadow = true; p.add(m); return m; };
  const box = (w, h, d, mat, x, y, z, p) => add(new THREE.BoxGeometry(w, h, d), mat, x, y, z, p);
  const curve = (pts) => new THREE.CatmullRomCurve3(pts.map(V3), false, 'centripetal');
  const pipe = (c, r, mat) => add(new THREE.TubeGeometry(c, 64, r, 20, false), mat);
  const clamp_ = (c, t, r) => { const m = add(new THREE.TorusGeometry(r, 0.035, 8, 32), steel); m.position.copy(c.getPoint(t)); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), c.getTangent(t)); };

  /* 블록·크랭크케이스·오일팬·헤드 커버 */
  box(1.55, DECK - 0.75, 4.35, see('#aeb8c4', 0.16), 0, 0.75 + (DECK - 0.75) / 2, 0);
  box(1.9, 1.3, 4.45, see('#8f99a6', 0.2), 0, 0.1, 0);
  box(1.8, 0.75, 4.2, dark, 0, -0.95, 0);
  box(1.35, 0.34, 4.3, std('#8c1d1d', 0.4, 0.45), 0, DECK + 0.62, 0);
  box(1.5, 0.07, 4.4, dark, 0, DECK + 0.43, 0);
  for (let i = 0; i < 4; i++) add(new THREE.CylinderGeometry(0.15, 0.15, 0.18, 24), dark, 0, DECK + 0.86, -1.575 + i * GAP);   // 점화 코일

  /* 움직이는 부품(블렌더 부품이 오면 채운다) */
  const movers = []; let pulley = null, fly = null;
  new GLTFLoader().load(new URL('../assets/engine/parts.glb?v=20261206c', import.meta.url).href, (gl) => {
    const G = {}; gl.scene.children.forEach((o) => { G[o.name] = o; });
    const put = (name, x, y, z, p = scene) => { const o = G[name].clone(); o.position.set(x, y, z); o.traverse((m) => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; } }); p.add(o); return o; };
    for (let k = 0; k < 4; k++) {
      const z = -1.575 + k * GAP;
      put('head_unit', 0, DECK + 0.2, z);
      add(new THREE.CylinderGeometry(0.52, 0.52, L + 0.9, 28, 1, true), see('#c6d4e6', 0.13), 0, (L + 0.9) / 2 + 0.35, z);
      const piston = put('piston', 0, 0, z), beam = put('rod_beam', 0, 0, z), big = put('rod_big', 0, 0, z), small = put('rod_small', 0, 0, z);
      const throw_ = new THREE.Group(); throw_.position.z = z; scene.add(throw_);
      put('crank_pin', 0, R, 0, throw_).scale.z = 0.4; put('crank_web', 0, 0, -0.27, throw_); put('crank_web', 0, 0, 0.27, throw_);
      movers.push({ k, piston, beam, big, small, throw_ });
    }
    const shaft = add(new THREE.CylinderGeometry(0.17, 0.17, 4.9, 24), steel); shaft.rotation.x = Math.PI / 2;
    fly = put('flywheel', 0, 0, -2.42); pulley = put('pulley', 0, 0, 2.45);
  });

  /* 터보: 실사 하우징(완성품) + 휠. 터빈 입구가 헤드(+x·위)를 보도록 축 둘레로 90° 돌린다 */
  const tb = new THREE.Group(); tb.position.set(-2.4, 2.1, 0); tb.scale.setScalar(S); tb.rotation.z = Math.PI / 2; scene.add(tb);
  const vt = new THREE.Group(), vc = new THREE.Group(), core = new THREE.Group(); tb.add(vt, vc, core);
  const tw = turbine.clone(), cw = comp.clone(); tw.position.set(0, 0, ZT); cw.position.set(0, 0, ZC); tw.visible = cw.visible = true; cw.traverse((o) => { o.visible = true; }); tb.add(tw, cw);
  const turboShell = buildShell({ scene: tb, P: { volute_t: vt, volute_c: vc, core }, comp: cw, inlet: new THREE.Group(), divider: new THREE.Group(), outG: new THREE.Group(), cooler: new THREE.Group(), ZT, ZC, RT, RC });
  turboShell.set(true, true);
  box(1.25, 2.4, 0.75, iron, RT, -1.2, ZT, tb); box(1.75, 0.18, 1.0, iron, RT, -2.45, ZT, tb);
  add(new THREE.CylinderGeometry(0.46, 0.46, 2.4, 32), alu, RC, 1.2, ZC, tb);
  const can = add(new THREE.CylinderGeometry(0.2, 0.2, 0.26, 28), std('#b8a56a', 1, 0.35), -1.9, 3.15, -0.75); can.rotation.x = Math.PI / 2;   // 웨이스트게이트 액추에이터
  pipe(curve([[-1.9, 3.15, -0.6], [-2.1, 2.9, 0], [-2.4, 2.85, 0.75]]), 0.035, steel);

  /* 배관: [경로, 굵기, 재질, 입자색, 입자 수, 속도] */
  const flows = [];
  const line = (pts, r, mat, color, n, speed, clamps = []) => { const c = curve(pts); pipe(c, r, mat); clamps.forEach((t) => clamp_(c, t, r + 0.015)); if (color) { const m = new THREE.InstancedMesh(new THREE.SphereGeometry(Math.min(0.1, r * 0.55), 8, 6), new THREE.MeshBasicMaterial({ color }), n); m.frustumCulled = false; scene.add(m); flows.push({ c, m, n, speed, t: Math.random() }); } return c; };
  const inT = [-1.3, 3.03, ZT * S];                                       // 터빈 입구 플랜지
  [-1.575, -0.525, 0.525, 1.575].forEach((z, k) => line([[-0.72, DECK + 0.2, z], [-1.05, DECK + 0.22, z], [-1.2, 3.12, z * 0.35 + ZT * S * 0.65], inT], 0.17, see('#7a5444', 0.72), k === 0 || k === 3 ? '#ff6a2a' : '#ffc21e', 7, 1.4));
  line([[-2.4, 2.1, 1.15], [-2.5, 1.9, 1.75], [-2.7, 0.4, 1.9], [-2.6, -1.35, 1.3], [-2.6, -1.55, 0.3]], 0.34, see('#8b7468', 0.7), '#b8a39a', 16, 0.9, [0.02]);
  const cat = add(new THREE.CylinderGeometry(0.52, 0.52, 1.5, 32), std('#9aa0a8', 0.9, 0.5), -2.6, -1.55, -0.45); cat.rotation.x = Math.PI / 2;   // 촉매
  line([[-2.6, -1.55, -1.2], [-2.6, -1.55, -2.4], [-2.3, -1.6, -3.9]], 0.3, see('#8b7468', 0.7), '#b8a39a', 9, 0.9);
  line([[-3.2, 2.5, -3.2], [-2.8, 2.2, -2.2], [-2.4, 2.1, -1.4]], 0.4, see('#22262c', 0.62, 0.1), '#37a8ff', 12, 0.9, [0.97]);
  box(1.5, 1.1, 1.3, dark, -3.4, 2.5, -3.75);                              // 에어필터 박스
  line([[-3.55, 2.97, ZC * S], [-4.1, 2.7, -0.2], [-4.05, 1.2, 1.9], [-3.0, 0.55, 3.35], [-1.75, 0.55, 3.55]], 0.24, see('#b9c0c8', 0.6, 0.9), '#ff4a2a', 22, 0.8, [0.1, 0.9]);
  box(3.1, 1.25, 0.35, std('#8d949c', 0.8, 0.45), 0, 0.55, 3.6);             // 인터쿨러 코어
  for (let i = 0; i < 31; i++) box(0.025, 1.25, 0.42, dark, -1.5 + i * 0.1, 0.55, 3.6);
  for (const s of [-1, 1]) box(0.32, 1.35, 0.5, alu, s * 1.72, 0.55, 3.6);
  line([[1.75, 0.55, 3.55], [2.7, 0.8, 3.35], [2.85, 2.2, 2.9], [2.1, 3.15, 2.55]], 0.24, see('#b9c0c8', 0.6, 0.9), '#36d6e6', 20, 0.8, [0.1]);
  add(new THREE.CylinderGeometry(0.34, 0.34, 0.5, 32), alu, 1.85, 3.15, 2.45).rotation.x = Math.PI / 2;   // 스로틀 보디
  const plenum = add(new THREE.CylinderGeometry(0.38, 0.38, 4.1, 32), see('#aeb6c0', 0.55, 0.8), 1.85, 3.15, 0.15); plenum.rotation.x = Math.PI / 2;
  [-1.575, -0.525, 0.525, 1.575].forEach((z) => line([[1.7, 3.35, z], [1.2, 3.65, z], [0.72, DECK + 0.22, z]], 0.17, see('#aeb6c0', 0.65, 0.8), '#36d6e6', 5, 1.5));
  line([[-0.78, 2.5, -0.2], [-1.6, 3.0, -0.75], [-2.4, 2.65, -0.1]], 0.045, steel, '#d8901a', 8, 0.7);               // 오일 공급
  line([[-2.4, 1.55, -0.05], [-2.0, 0.6, -0.1], [-0.95, -0.35, -0.15]], 0.09, see('#c9ced6', 0.5, 0.5), '#d8901a', 9, 0.5);   // 오일 회수(중력)

  const LABELS = [['터보차저', [-3.3, 3.3, 0.2]], ['배기 매니폴드', [-1.1, 3.9, -1.6]], ['흡기 다기관', [2.2, 3.9, -1.2]], ['스로틀', [2.3, 3.7, 2.5]], ['인터쿨러', [0, 1.5, 3.7]], ['에어필터', [-3.4, 3.4, -3.8]], ['다운파이프', [-3.2, 0.6, 1.9]], ['촉매', [-3.3, -1.5, -0.45]], ['오일 회수관', [-1.9, 0.5, 0.3]], ['오일팬', [1.1, -1.4, 0]]];
  const labels = LABELS.map(([text, p]) => { const e = document.createElement('span'); e.className = 'tb-lb tb-bl'; e.textContent = text; e.hidden = true; view.appendChild(e); return { e, p: V3(p) }; });

  const M = new THREE.Matrix4(), V = new THREE.Vector3();
  return {
    scene,
    paint(cfg) { turboShell.paint(cfg); },
    show(on) { labels.forEach((l) => { l.e.hidden = !on; }); },
    update(dt, { camera, w, h, ca, rpm, load, spin }) {
      for (const m of movers) {
        const th = ((ca - FIRE[m.k] + 720) % 720) * Math.PI / 180, px = R * Math.sin(th), py = R * Math.cos(th), wy = py + Math.sqrt(L * L - px * px), a = Math.atan2(px, wy - py);
        m.throw_.rotation.z = -th; m.piston.position.y = wy; m.small.position.set(0, wy, m.piston.position.z); m.big.position.set(px, py, m.piston.position.z);
        m.beam.position.set(px, py, m.piston.position.z); m.beam.scale.y = L; m.beam.rotation.z = a;
      }
      if (fly) { fly.rotation.z = pulley.rotation.z = -ca * Math.PI / 180; }
      tw.rotation.z = cw.rotation.z = spin;
      const k = 0.12 + (rpm / 7000) * 0.5 + load * 0.25;
      for (const f of flows) {
        f.t = (f.t + dt * f.speed * k * 0.8) % 1;
        for (let i = 0; i < f.n; i++) f.m.setMatrixAt(i, M.makeTranslation(f.c.getPoint((f.t + i / f.n) % 1, V)));
        f.m.instanceMatrix.needsUpdate = true;
      }
      for (const l of labels) { V.copy(l.p).project(camera); l.e.style.left = ((V.x + 1) / 2 * w) + 'px'; l.e.style.top = ((1 - V.y) / 2 * h) + 'px'; }
    },
  };
}
