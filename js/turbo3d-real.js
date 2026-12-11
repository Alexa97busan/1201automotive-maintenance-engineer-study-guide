/* 터보 3D 실사화: 닫힌 하우징·플랜지·볼트·액추에이터·오일 배관, 시험대와 그림자, 바람, 중력(오일·낙하), 발열.
 * turbo3d.js 가 부른다. 좌표: 축 = Z, 터빈 z=+1.25, 컴프레서 z=-1.5, 바닥 y=FLOOR. */
import * as THREE from '../vendor/three/three.module.min.js';

const TAU = Math.PI * 2, FLOOR = -4.75, G = 9.81, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const MASSES = { turbine: 0.35, comp: 0.18, volute_t: 4.2, volute_c: 1.6, vanes: 0.4, ring: 0.2, shaft: 0.25, core: 1.8, cooler: 3.5 };   // kg, 대략값

function noiseTex(base, amp, n = 256) {                       // 주물 표면 거칠기
  const c = document.createElement('canvas'); c.width = c.height = n;
  const g = c.getContext('2d'), im = g.createImageData(n, n);
  for (let i = 0; i < im.data.length; i += 4) { const v = base + (Math.random() - 0.5) * amp; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
  g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); return t;
}

export const REAL = { kind: 'real', edge: null, c: { hot: '#6a4a3a', turbine: '#a8907c', cold: '#b9bec4', comp: '#e6e9ee', vane: '#b89a5a', steel: '#c4c8ce', dark: '#3a3f46', divider: '#7a5a44' } };

export function realMaterial(THREE_, role, base) {
  const R = { hot: [0.55, 0.95], turbine: [0.9, 0.32], cold: [0.85, 0.55], comp: [1, 0.2], vane: [1, 0.35], steel: [1, 0.28], dark: [0.7, 0.6], divider: [0.6, 0.85] }[role] || [0.8, 0.4];
  const m = new THREE.MeshStandardMaterial({ ...base, metalness: R[0], roughness: R[1] });
  if (role === 'hot' || role === 'cold' || role === 'dark' || role === 'divider') { m.roughnessMap = realMaterial.rough || (realMaterial.rough = noiseTex(205, 90)); m.bumpMap = realMaterial.bump || (realMaterial.bump = noiseTex(128, 120)); m.bumpScale = 1.6; }
  return m;
}

export function build({ scene, renderer, sun, role, ZT, ZC, RT, RC }) {
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  sun.position.set(2.5, 11, 3); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0015; sun.shadow.radius = 4;
  Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, far: 30 }); sun.shadow.camera.updateProjectionMatrix();
  const cast = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };
  const add = (geo, mat, x, y, z, p = scene) => { const k = cast(new THREE.Mesh(geo, mat)); k.position.set(x, y, z); p.add(k); return k; };
  const tube = (pts, r, mat, p = scene) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((a) => new THREE.Vector3(...a))), 48, r, 14, false), mat, 0, 0, 0, p);

  /* 시험대 바닥(그림자 받기) */
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.18 })); floor.rotation.x = -Math.PI / 2; floor.position.y = FLOOR; floor.receiveShadow = true; scene.add(floor);
  const grid = new THREE.GridHelper(24, 24, 0x7d8794, 0x7d8794); grid.position.y = FLOOR + 0.002; grid.material.transparent = true; grid.material.opacity = 0.18; scene.add(grid);

  /* 플랜지·볼트·흡입구·배기구: 단면(뒤 절반) / 완성품(전체) 두 벌 */
  const fit = new THREE.Group(); scene.add(fit);
  const front = [];                                            // 완성품일 때만 보이는 것
  const hex = new THREE.CylinderGeometry(0.085, 0.085, 0.12, 6);
  function flange(z, r, mat, parent) {
    const n0 = parent.children.length;
    const ring = add(new THREE.TorusGeometry(r, 0.09, 10, 48, Math.PI), mat, 0, 0, z, parent); ring.rotation.z = Math.PI;
    const upper = add(new THREE.TorusGeometry(r, 0.09, 10, 48, Math.PI), mat, 0, 0, z, parent); front.push(upper);
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + 0.2, b = add(hex, role('steel'), (r + 0.02) * Math.cos(a), (r + 0.02) * Math.sin(a), z + 0.08 * Math.sign(z), parent); b.rotation.x = Math.PI / 2; if (Math.sin(a) > 0) front.push(b); }
    parent.children.slice(n0).forEach((o) => { o.userData.old = true; });
  }
  function snout(z0, z1, r0, r1, mat) {                          // 축 방향 목(뒤·아래 절반 + 앞·위 절반)
    const pts = [new THREE.Vector2(r0, z0), new THREE.Vector2(r0 * 0.98, (z0 + z1) / 2), new THREE.Vector2(r1, z1), new THREE.Vector2(r1 + 0.07, z1), new THREE.Vector2(r0 + 0.1, z0)];
    for (const [start, isFront] of [[Math.PI / 2, false], [-Math.PI / 2, true]]) {
      const g = new THREE.LatheGeometry(pts, 40, 0, Math.PI); g.rotateX(Math.PI / 2);
      const m = add(g, mat, 0, 0, 0, fit); m.userData.old = true; m.rotation.z = isFront ? 0 : Math.PI; if (isFront) front.push(m);
      void start;
    }
  }
  snout(ZT + 0.5, ZT + 1.25, 0.82, 0.86, role('hot')); flange(ZT + 1.25, 0.93, role('hot'), fit);
  snout(ZC - 0.5, ZC - 1.35, 0.8, 1.12, role('cold')); flange(ZC - 0.55, 0.98, role('cold'), fit);

  /* 입구 플랜지(배기 매니폴드 체결부)와 볼트 */
  const fl = add(new THREE.BoxGeometry(1.7, 0.16, 0.5), role('hot'), RT, -2.45, ZT - 0.3, fit);
  for (const dx of [-0.72, 0.72]) add(hex, role('steel'), RT + dx, -2.34, ZT - 0.2, fit);
  void fl;

  /* 웨이스트게이트 액추에이터: 압력 캔 + 로드 + 레버 */
  const act = new THREE.Group(); fit.add(act);
  const can = add(new THREE.CylinderGeometry(0.34, 0.34, 0.5, 28), role('dark'), 3.25, 0.55, 0.25, act);
  add(new THREE.CylinderGeometry(0.36, 0.36, 0.07, 28), role('steel'), 3.25, 0.55, 0.25, act);
  const rod = add(new THREE.CylinderGeometry(0.045, 0.045, 1.6, 10), role('steel'), 3.25, -0.5, 0.25, act);
  const clevis = add(new THREE.BoxGeometry(0.22, 0.12, 0.12), role('vane'), 3.25, -1.3, 0.25, act);
  tube([[RC + 0.4, 0.9, ZC], [3.1, 1.5, -0.7], [3.25, 0.85, 0.25]], 0.035, role('dark'), act);   // 부스트 압력 호스
  void can;

  /* 오일 공급관(위) · 회수관(아래: 중력으로 흘러내린다) · 냉각수관 */
  const oil = new THREE.MeshStandardMaterial({ color: '#c9ced6', metalness: 0.2, roughness: 0.2, transparent: true, opacity: 0.3, depthWrite: false });
  tube([[-1.9, 1.7, -0.12], [-0.7, 1.35, -0.12], [0, 0.55, -0.12]], 0.07, role('steel'), fit);
  const drain = tube([[0, -0.6, -0.12], [0, -1.7, -0.12], [-0.45, -2.8, -0.12], [-1.5, -3.6, -0.12], [-1.5, -4.15, -0.12]], 0.15, oil, fit); drain.castShadow = false;
  const path = new THREE.CatmullRomCurve3([[0, -0.6], [0, -1.7], [-0.45, -2.8], [-1.5, -3.6], [-1.5, -4.15]].map(([x, y]) => new THREE.Vector3(x, y, -0.12)));
  add(new THREE.BoxGeometry(1.3, 0.55, 0.9), role('dark'), -1.5, FLOOR + 0.3, -0.12, fit);        // 오일팬

  const dots = (n, r, color, opacity) => { const m = new THREE.InstancedMesh(new THREE.SphereGeometry(r, 8, 6), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }), n); m.frustumCulled = false; scene.add(m); return m; };
  const oilDots = dots(36, 0.07, '#d8901a', 0.95), drops = Array.from({ length: 36 }, (_, i) => ({ u: i / 36, v: 0 }));
  const smoke = dots(130, 0.07, '#8a929c', 0.09), puffs = Array.from({ length: 130 }, () => ({ life: 1 }));

  /* 바람: 속도만큼 늘어난 선 */
  function streaks(n, color) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3));
    const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.7 })); l.frustumCulled = false; scene.add(l);
    return { l, p: Array.from({ length: n }, () => ({ t: Math.random(), a: Math.random() * TAU, r: Math.random() })) };
  }
  const intake = streaks(110, '#2f9fe8'), ram = streaks(90, '#35b8d8'), jet = streaks(90, '#ff7a2e');

  const M = new THREE.Matrix4(), V = new THREE.Vector3(), zero = new THREE.Matrix4().makeScale(0, 0, 0);
  let smokeNext = 0, smokeAcc = 0;

  /* 낙하(중력·반발·무게) */
  let fall = null;
  const box = new THREE.Box3();
  function drop(items) {
    fall = items.map((it) => { box.setFromObject(it.obj); const m = MASSES[it.obj.userData.part] || 1; return { ...it, m, v: 0, vx: (Math.random() - 0.5) * 0.8 / m, w: (Math.random() - 0.5) * 2.4 / Math.sqrt(m), bottom: box.min.y - it.obj.position.y, rx: it.obj.rotation.x, still: false }; });
  }
  function stepFall(dt) {
    for (const f of fall) {
      if (f.still) continue;
      f.v -= G * dt * 1.6; f.obj.position.y += f.v * dt; f.obj.position.x += f.vx * dt; f.obj.rotation.x += f.w * dt;
      const over = FLOOR - (f.obj.position.y + f.bottom);
      if (over > 0) {                                           // 무거울수록 덜 튄다
        f.obj.position.y += over; const e = 0.42 / (1 + f.m * 0.35);
        if (Math.abs(f.v) < 0.7) { f.v = 0; f.still = true; } else { f.v = -f.v * e; f.vx *= 0.6; f.w *= 0.5; }
      }
    }
  }

  return {
    attach(P) {                                                 // CAD 부품이 오면: 앞 절반(완성품용)과 그림자
      for (const k of ['volute_t', 'volute_c']) { const f = P[k].clone(); f.position.set(0, 0, 0); f.rotation.set(0, 0, 0); f.scale.set(1, 1, -1); f.userData.shell = true; P[k].add(f); front.push(f); }
      scene.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && o !== floor && !o.material.transparent) { o.castShadow = true; o.receiveShadow = true; } });
    },
    setClosed(on) { front.forEach((o) => { o.visible = on; }); },
    drop, get fallen() { return !!fall; },
    /* 조립으로 돌아오기 */
    lift(dt) {
      if (!fall) return;
      let done = true;
      for (const f of fall) { f.obj.position.lerp(f.home, Math.min(1, dt * 7)); f.obj.rotation.x += (f.rx - f.obj.rotation.x) * Math.min(1, dt * 7); if (f.obj.position.distanceTo(f.home) > 0.01) done = false; }
      if (done) { fall.forEach((f) => { f.obj.position.copy(f.home); f.obj.rotation.x = f.rx; }); fall = null; }
    },
    stepFall,
    update(dt, s) {                                             // s: {rpm, load, w, boost, gate, kmh, egt, apart}
      fit.visible = !s.apart;
      /* 오일: 중력으로 아래로 갈수록 빨라진다 */
      drops.forEach((d, i) => {
        if (s.apart) { oilDots.setMatrixAt(i, zero); return; }
        const slope = Math.max(0.15, -path.getTangent(d.u, V).y);
        d.v += G * slope * dt * 0.09; d.v *= 1 - dt * 1.4; d.u += (0.06 + d.v) * dt * (0.6 + s.rpm / 6000);
        if (d.u >= 1) { d.u = 0; d.v = 0; }
        oilDots.setMatrixAt(i, M.makeTranslation(path.getPoint(d.u, V)));
      });
      oilDots.instanceMatrix.needsUpdate = true;
      /* 배기 연기: 분출 속도 + 부력, 식으면서 퍼진다 */
      smokeAcc += dt * (6 + 60 * s.load * s.rpm / 6000);
      while (smokeAcc >= 1) { smokeAcc -= 1; const a = Math.random() * TAU, r = Math.random() * 0.5, sp = 0.8 + s.w * 4.5; Object.assign(puffs[smokeNext], { life: 0, x: r * Math.cos(a), y: r * Math.sin(a), z: ZT + 1.3, vx: -Math.sin(a) * s.w * 1.6, vy: Math.cos(a) * s.w * 1.6, vz: sp }); smokeNext = (smokeNext + 1) % puffs.length; }
      puffs.forEach((p, i) => {
        if (p.life >= 1 || s.apart) { smoke.setMatrixAt(i, zero); return; }
        p.life += dt * 0.7; p.vy += dt * 1.1; p.vx *= 1 - dt * 1.2; p.vz *= 1 - dt * 0.9; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        const k = 0.4 + p.life * 2.2; smoke.setMatrixAt(i, M.makeScale(k, k, k).setPosition(p.x, p.y, p.z));
      });
      smoke.instanceMatrix.needsUpdate = true;
      const draw = (st, count, speed, fn) => {
        const a = st.l.geometry.attributes.position;
        st.p.forEach((q, i) => {
          q.t += dt * speed * (0.7 + q.r * 0.6); if (q.t >= 1) { q.t %= 1; q.a = Math.random() * TAU; q.r = Math.random(); }
          if (i >= count || s.apart) { a.setXYZ(i * 2, 0, -99, 0); a.setXYZ(i * 2 + 1, 0, -99, 0); return; }
          a.setXYZ(i * 2, ...fn(q, q.t)); a.setXYZ(i * 2 + 1, ...fn(q, Math.min(1, q.t + 0.03 + speed * 0.025)));
        });
        a.needsUpdate = true;
      };
      /* 흡입: 넓게 퍼진 공기가 소용돌이치며 컴프레서 입구로 모인다 */
      draw(intake, Math.round(15 + 95 * s.w), 0.35 + s.w * 1.8, (q, t) => { const R = (0.25 + q.r * 0.8) * (1 + (1 - t) * (1 - t) * 2.2), a = q.a + t * t * (1 + s.w * 2); return [R * Math.cos(a), R * Math.sin(a), ZC - 3.4 + t * 2.9]; });
      draw(jet, Math.round(8 + 80 * s.load * s.w), 0.5 + s.w * 2.2, (q, t) => { const R = (0.15 + q.r * 0.5) * (1 + t * 1.6), a = q.a + t * (2 + s.w * 3); return [R * Math.cos(a), R * Math.sin(a), ZT + 1.3 + t * (1 + s.w * 2.5)]; });
      /* 주행풍: 차속만큼 인터쿨러를 앞에서 뒤로 지나간다 */
      draw(ram, Math.round(clamp(s.kmh / 100, 0, 1) * 90), 0.4 + s.kmh / 70, (q, t) => [RC - 1.25 + q.r * 2.1, 2.1 + (q.a / TAU) * 0.9, ZC + 2.6 - t * 4.6]);
      /* 액추에이터 로드 · 하우징 발열 */
      rod.position.y = -0.5 - s.gate * 0.28; clevis.position.y = -1.3 - s.gate * 0.28;
      const glow = clamp((s.egt - 620) / 280, 0, 1);
      scene.traverse((o) => { if (o.isMesh && (o.material.userData.role === 'hot' || o.material.userData.glow) && o.material.emissive) { o.material.emissive.set('#a81c00'); o.material.emissiveIntensity += (glow * glow * 0.2 - o.material.emissiveIntensity) * Math.min(1, dt * 0.8); } });
    },
  };
}
