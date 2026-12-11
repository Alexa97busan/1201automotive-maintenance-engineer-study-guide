/* 터보 3D '실사' 하우징: 실물 절개품 사진처럼 두꺼운 벽 + 빨간 절단면.
 * 절개: 보는 쪽(-x) 절반을 떼어내고 θ -90°~90° 만 남긴다. 완성품은 360°.
 * 좌표: 축 = Z, θ 는 +x 에서 반시계. 스파이럴 큰 쪽은 θ=0 (turbo3d.js 의 volR 과 같음). */
import * as THREE from '../vendor/three/three.module.min.js';

const TAU = Math.PI * 2, lerp = (a, b, t) => a + (b - a) * t;

function noise(amp) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'), im = g.createImageData(256, 256);
  for (let i = 0; i < im.data.length; i += 4) { im.data[i] = im.data[i + 1] = im.data[i + 2] = 128 + (Math.random() - 0.5) * amp; im.data[i + 3] = 255; }
  g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 4); return t;
}
const std = (color, metalness, roughness, bump = 0) => new THREE.MeshStandardMaterial({ color, metalness, roughness, side: THREE.DoubleSide, ...(bump ? { bumpMap: noise(bump), bumpScale: 2.2 } : {}) });

/* 단면 profile(θ) = {outer:[[r,z]], holes:[[[r,z]]]} 을 θ0→θ1 로 쓸어 만든 면. 점 개수는 θ 마다 같아야 한다. */
function sweep(profile, t0, t1, n) {
  const pos = [], loops = (p) => [p.outer, ...(p.holes || [])];
  const at = ([r, z], t) => [r * Math.cos(t), r * Math.sin(t), z];
  for (let i = 0; i < n; i++) {
    const a = lerp(t0, t1, i / n), b = lerp(t0, t1, (i + 1) / n), A = loops(profile(a)), B = loops(profile(b));
    A.forEach((loop, k) => loop.forEach((p, j) => {
      const q = (j + 1) % loop.length, v0 = at(p, a), v1 = at(loop[q], a), v2 = at(B[k][j], b), v3 = at(B[k][q], b);
      pos.push(...v0, ...v1, ...v2, ...v1, ...v3, ...v2);
    }));
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const uv = []; for (let i = 0; i < pos.length; i += 3) uv.push(pos[i] * 0.3 + pos[i + 2] * 0.3, pos[i + 1] * 0.3);
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}
function cap(profile, t) {                                       // 절단면
  const p = profile(t), v2 = (l) => l.map(([r, z]) => new THREE.Vector2(r, z));
  const outer = v2(p.outer), holes = (p.holes || []).map(v2), all = outer.concat(...holes), pos = [];
  for (const tri of THREE.ShapeUtils.triangulateShape(outer, holes)) for (const i of tri) pos.push(all[i].x * Math.cos(t), all[i].x * Math.sin(t), all[i].y);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}
const circle = (rc, zc, r, n = 28) => Array.from({ length: n }, (_, i) => [rc + r * Math.cos(i / n * TAU), zc + r * Math.sin(i / n * TAU)]);
const rect = (r0, r1, z0, z1) => [[r0, z0], [r1, z0], [r1, z1], [r0, z1]];

export function buildShell({ scene, P, comp, inlet, divider, outG, cooler, ZT, ZC, RT, RC, wg }) {
  const iron = std('#6b4a3c', 0.65, 0.8, 120), alu = std('#cfd3d8', 0.9, 0.38, 40), chra = std('#54575d', 0.75, 0.55, 80),
    zinc = std('#c9bd97', 1, 0.32), steel = std('#dfe2e6', 1, 0.2), red = std('#b5171c', 0.15, 0.42);
  iron.userData.glow = true;
  const mine = [], cutOnly = [], fullOnly = [];
  const mesh = (geo, mat, list, parent, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; m.userData.mine = true; scene.add(m);
    if (parent) parent.attach(m); mine.push(m); if (list) list.push(m); return m;
  };
  /* 돌려 만든 부품: 절개(-90°~90°)와 완성품(360°) 두 벌 */
  function solid(profile, mat, parent, z, whole = profile) {
    const n = 40;
    mesh(sweep(profile, -Math.PI / 2, Math.PI / 2, n), mat, cutOnly, parent, 0, 0, z);
    for (const t of [-Math.PI / 2, Math.PI / 2]) mesh(cap(profile, t), red, cutOnly, parent, 0, 0, z);
    mesh(sweep(whole, 0, TAU, n * 2), mat, fullOnly, parent, 0, 0, z);
  }
  /* 달팽이관: 큰 쪽(θ=0 또는 360°)에서 좁아진다. */
  function volute(spiral, mat, parent, z) {
    const wall = 0.15;
    const prof = (t) => { const [rc, r] = spiral(((t % TAU) + TAU) % TAU); return { outer: circle(rc, 0, r + wall), holes: [circle(rc, 0, r)] }; };
    const web = (zz) => (t) => { const [rc, r] = spiral(((t % TAU) + TAU) % TAU); return { outer: rect(1.0, rc - r - 0.02, zz - 0.055, zz + 0.055) }; };
    for (const [a, b, list, n] of [[0.001, Math.PI / 2, cutOnly, 28], [Math.PI * 1.5, TAU - 0.001, cutOnly, 28], [0.001, TAU - 0.001, fullOnly, 96]]) {
      for (const p of [prof, web(-0.2), web(0.2)]) mesh(sweep(p, a, b, n), mat, list, parent, 0, 0, z);
    }
    for (const t of [0.001, TAU - 0.001]) mesh(cap(prof, t), mat, fullOnly, parent, 0, 0, z);   // 완성품: 큰 끝과 작은 끝을 막는다
    for (const t of [Math.PI / 2, Math.PI * 1.5]) for (const p of [prof, web(-0.2), web(0.2)]) mesh(cap(p, t), red, cutOnly, parent, 0, 0, z);
  }
  volute((t) => { const k = Math.min(1, t / (TAU * 0.92)), r = lerp(0.52, 0.17, k); return [1.72 + (r - 0.14) * 0.9, r]; }, iron, P.volute_t, ZT);
  volute((t) => { const k = t / TAU, r = lerp(0.14, 0.44, k); return [lerp(1.5, RC, k), r]; }, alu, P.volute_c, ZC);

  /* 배기 출구(주철)와 흡입 나팔관(알루미늄) */
  solid(() => ({ outer: [[1.02, 0.2], [0.9, 0.5], [0.88, 1.18], [1.1, 1.2], [1.1, 1.38], [0.74, 1.38], [0.74, 0.58], [1.0, 0.18]] }), iron, P.volute_t, ZT);
  solid(() => ({ outer: [[1.02, -0.2], [0.86, -0.55], [0.9, -1.05], [1.18, -1.42], [1.06, -1.5], [0.72, -1.05], [0.7, -0.55], [1.0, -0.16]] }), alu, P.volute_c, ZC);
  /* 베어링 하우징: 축 구멍·오일 통로(빈칸)·양쪽 플랜지 */
  solid(() => ({
    outer: [[0.19, -0.86], [1.42, -0.86], [1.42, -0.68], [0.62, -0.64], [0.52, -0.42], [0.78, -0.36], [0.78, -0.22], [0.55, -0.16], [0.55, 0.12], [0.8, 0.18], [0.8, 0.32], [0.6, 0.38], [0.66, 0.66], [1.2, 0.7], [1.2, 0.86], [0.19, 0.86]],
    holes: [rect(0.3, 0.46, -0.3, 0.28)],
  }), chra, P.core, 0, () => ({ outer: [[0.19, -0.86], [1.42, -0.86], [1.42, -0.68], [1.02, -0.62], [0.86, -0.44], [0.86, 0.3], [0.98, 0.52], [1.2, 0.68], [1.2, 0.86], [0.19, 0.86]] }));
  /* 완성품: 오일 입구(위)·회수구(아래) 플랜지, 보강 리브, 닫힌 터빈 입구 덕트 */
  for (const s of [1, -1]) {
    mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.36, 28), chra, fullOnly, P.core, 0, s * 0.98, -0.1);
    mesh(new THREE.BoxGeometry(0.7, 0.1, 0.46), chra, fullOnly, P.core, 0, s * 1.19, -0.1);
    for (const dx of [-0.24, 0.24]) mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.1, 6), steel, fullOnly, P.core, dx, s * 1.28, -0.1);
  }
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.5, rib = mesh(new THREE.BoxGeometry(0.2, 0.09, 0.9), chra, fullOnly, null, 0.9 * Math.cos(a), 0.9 * Math.sin(a), -0.06); rib.rotation.z = a; P.core.attach(rib); }
  mesh(new THREE.BoxGeometry(1.22, 2.4, 0.7), iron, fullOnly, inlet, RT, -1.2, ZT - 0.02);

  /* V밴드 클램프와 볼트 */
  const hex = new THREE.CylinderGeometry(0.095, 0.095, 0.13, 6);
  for (const [z, R, parent] of [[-0.78, 1.46, P.core], [0.78, 1.25, P.core], [ZT + 1.29, 1.11, P.volute_t]]) {
    for (const [start, len, list] of [[-Math.PI / 2, Math.PI, cutOnly], [0, TAU, fullOnly]]) {
      const band = mesh(new THREE.TorusGeometry(R, 0.07, 8, 72, len), zinc, list, parent, 0, 0, z); band.rotateZ(start);
      for (let i = 0; i < 6; i++) {
        const a = start + (i + 0.5) / 6 * len, b = mesh(hex, steel, list, null, (R + 0.02) * Math.cos(a), (R + 0.02) * Math.sin(a), z + 0.1);
        b.rotation.x = Math.PI / 2; parent.attach(b);
      }
    }
  }
  /* 컴프레서 코 너트 */
  const nut = mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.2, 6), steel, null, null, 0, 0, ZC - 0.56); nut.rotation.x = Math.PI / 2; comp.attach(nut);
  const stud = mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.2, 14), chra, null, null, 0, 0, ZC - 0.72); stud.rotation.x = Math.PI / 2; comp.attach(stud);

  /* 트윈 스크롤 격벽(실사용) — divider 의 보임/숨김을 그대로 따른다 */
  const dwall = (t) => { const k = Math.min(1, t / (TAU * 0.92)), r = lerp(0.52, 0.17, k), rc = 1.72 + (r - 0.14) * 0.9; return { outer: rect(rc - 0.03, rc + 0.03, -r, r) }; };
  const norm = (t) => dwall(((t % TAU) + TAU) % TAU);
  for (const [a, b, list] of [[0.001, Math.PI / 2, cutOnly], [Math.PI * 1.5, TAU - 0.001, cutOnly], [0.001, TAU * 0.9, fullOnly]]) mesh(sweep(norm, a, b, 48), chra, list, divider, 0, 0, ZT);

  /* 컴프레서 출구: 둥근 알루미늄 관 + 클램프 */
  for (const [r, mat] of [[0.5, alu], [0.38, chra]]) {
    mesh(new THREE.CylinderGeometry(r, r, 2.1, 40, 1, true, 0, Math.PI), mat, cutOnly, outG, RC, 1.05, ZC);          // 0~π = x≥0 쪽
    mesh(new THREE.CylinderGeometry(r, r, 2.1, 40, 1, true), mat, fullOnly, outG, RC, 1.05, ZC);
  }
  for (const s of [-1, 1]) mesh(new THREE.PlaneGeometry(0.12, 2.1), red, cutOnly, outG, RC, 1.05, ZC + s * 0.44).rotation.y = Math.PI / 2;
  const ring = mesh(new THREE.TorusGeometry(0.53, 0.06, 8, 48), zinc, null, outG, RC, 1.75, ZC); ring.rotateX(Math.PI / 2);

  /* 원래(그림체) 부품: 실사에서는 감춘다. layers 는 자식에게 이어지지 않아, 위에 붙인 실사 부품은 계속 보인다. */
  const own = new Set(mine);
  function inCooler(o) { for (; o; o = o.parent) if (o === cooler) return true; return false; }
  /* 감출 것은 부를 때마다 다시 찾는다(테마를 바꾸면 윤곽선이 새로 생긴다). 윤곽선(선)도 같이 감춘다. */
  const hide = (roots, on) => roots.filter(Boolean).forEach((root) => root.traverse((o) => { if ((o.isMesh || o.isLine) && !own.has(o) && !o.userData.mine && !inCooler(o)) o.layers.set(on ? 1 : 0); }));
  /* 테마 칠: 툰·평면·와이어 테마는 그 재질 + 외곽선, 금속(ios)·실사는 실물 재질 그대로. */
  const PART = new Map([[iron, 'hot'], [alu, 'comp'], [chra, 'dark'], [zinc, 'vane'], [steel, 'steel'], [red, 'divider']]);
  let paints = new Map();
  function paint(cfg) {
    const themed = cfg.kind !== 'metal' && cfg.kind !== 'real';
    paints.forEach((m) => m.dispose()); paints = new Map();
    for (const m of mine) {
      const orig = m.userData.orig || (m.userData.orig = m.material);
      let line = m.userData.edge;
      if (!themed) { m.material = orig; if (line) line.visible = false; continue; }
      const part = PART.get(orig) || 'steel';
      let mat = paints.get(part);
      if (!mat) {
        const color = new THREE.Color(cfg.c[part]); if (color.getHSL({}).l < 0.12) color.offsetHSL(0, 0, 0.05);   // 검정은 배경에 묻히지 않게
        const base = { color, side: THREE.DoubleSide };
        mat = cfg.kind === 'toon' ? new THREE.MeshToonMaterial({ ...base, emissive: color, emissiveIntensity: 0.42 })
          : cfg.kind === 'wire' ? new THREE.MeshBasicMaterial({ ...base, transparent: true, opacity: 0.55 })
            : new THREE.MeshLambertMaterial({ ...base, emissive: color, emissiveIntensity: 0.4 });
        paints.set(part, mat);
      }
      m.material = mat;
      if (!line && cfg.edge) {
        line = m.userData.edge = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 28), new THREE.LineBasicMaterial());
        line.userData.mine = true; m.add(line);
      }
      if (line) { line.visible = !!cfg.edge; if (cfg.edge) line.material.color.set(cfg.edge); }
    }
  }
  return {
    paint,
    set(real, closed) {
      real = real || closed;                                      // 완성품은 항상 실제 제품 모습
      hide([P.volute_t, P.volute_c, P.core, divider, outG], real);
      hide([inlet, wg], closed);
      scene.traverse((o) => { if (o.userData.old) o.traverse((c) => c.layers.set(real ? 1 : 0)); });
      mine.forEach((m) => { m.visible = real; });
      cutOnly.forEach((m) => { m.visible = real && !closed; });
      fullOnly.forEach((m) => { m.visible = real && closed; });
    },
  };
}
