// 엔진 소리 물리 모델 오프라인 점검: node scripts/engine_sound_test.mjs [출력폴더] [엔진...]
// 각 엔진을 공회전 → 풀 스로틀 가속 → 유지 → 스로틀 놓기(오버런) → 공회전 순서로 렌더해 WAV로 쓰고,
// NaN·클리핑·음량과 "유지 구간에서 점화 주파수가 실제로 가장 센가"를 확인한다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
globalThis.sampleRate = 48000;
await import(pathToFileURL(path.join(here, '../js/engine-worklet.js')).href);
const { ENGS, synthConfig } = await import(pathToFileURL(path.join(here, '../js/engine3d.js')).href);

const out = process.argv[2] || path.join(here, '../.engine_wavs');
const only = process.argv.slice(3);
fs.mkdirSync(out, { recursive: true });
const SR = 48000, BL = 128;

function wav(file, L, R) {
  const n = L.length, b = Buffer.alloc(44 + n * 4);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22);
  b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) { b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i])) * 32767), 44 + i * 4); b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i])) * 32767), 46 + i * 4); }
  fs.writeFileSync(file, b);
}
const goertzel = (x, f) => { const w = 2 * Math.PI * f / SR, c = 2 * Math.cos(w); let s1 = 0, s2 = 0; for (const v of x) { const s = v + c * s1 - s2; s2 = s1; s1 = s; } return (s1 * s1 + s2 * s2 - c * s1 * s2) / (x.length * x.length); };

const rows = [];
for (const name of Object.keys(ENGS)) {
  if (only.length && !only.includes(name)) continue;
  const E = ENGS[name], cfg = synthConfig(name), syn = new globalThis.EngineSynth(SR);
  syn.configure(cfg);
  const idle = cfg.idle, top = Math.min(cfg.red, cfg.lim) * 0.85, hold = top;
  // 시나리오: [길이 s, 시작 rpm, 끝 rpm, 부하]
  const seg = [[1.5, idle, idle, 0.12], [3, idle, top, 1], [1.2, hold, hold, 0.75], [1.6, hold, Math.max(idle * 1.3, top * 0.35), 0.0], [1.2, idle * 1.05, idle, 0.12]];
  const tot = Math.round(seg.reduce((a, s) => a + s[0], 0) * SR / BL) * BL, L = new Float32Array(tot), R = new Float32Array(tot);
  let pos = 0, prev = null;
  const holdRange = [];
  for (const [dur, r0, r1, ld] of seg) {
    const nb = Math.round(dur * SR / BL), st = pos;
    for (let k = 0; k < nb && pos < tot; k++) {
      const P = { rpm: r0 + (r1 - r0) * (k + 1) / nb, load: ld, cut: 0, vt: E.vtec && r0 + (r1 - r0) * k / nb > E.vtec ? 1 : 0 };
      const l = L.subarray(pos, pos + BL), r = R.subarray(pos, pos + BL);
      syn.render(l, r, BL, prev || P, P); prev = P; pos += BL;
    }
    if (ld === 0.75) holdRange.push(st + SR * 0.2, pos);
  }
  let nan = 0, clip = 0, peak = 0;
  for (let i = 0; i < tot; i++) { const a = Math.abs(L[i]), b2 = Math.abs(R[i]); if (!Number.isFinite(L[i] + R[i])) nan++; if (Math.max(a, b2) > 0.79) clip++; peak = Math.max(peak, a, b2); }
  const rms = (a, b2) => { let s = 0; for (let i = a; i < b2; i++) s += (L[i] + R[i]) ** 2 / 4; return Math.sqrt(s / (b2 - a)); };
  const idleR = rms(SR * 0.3, SR * 1.4), holdR = rms(holdRange[0], holdRange[1]);
  // 유지 구간의 점화 주파수 성분: 회전수 × 점화 수/회전
  const seg2 = Array.from(L.subarray(holdRange[0], holdRange[1])).map((v, i) => v + R[holdRange[0] + i]);
  const perRev = cfg.rotary ? 2 : E.n / 2, ff = hold / 60 * perRev;
  const eF = goertzel(seg2, ff), eH = goertzel(seg2, ff * 0.5), eN = (goertzel(seg2, ff * 0.73) + goertzel(seg2, ff * 1.31)) / 2;
  wav(path.join(out, name + '.wav'), L, R);
  rows.push({ name, nan, clipPct: +(100 * clip / tot).toFixed(2), peak: +peak.toFixed(2), idleRms: +idleR.toFixed(3), holdRms: +holdR.toFixed(3), fireHz: Math.round(ff), fireVsNb: +(10 * Math.log10(eF / eN)).toFixed(1), halfOrd: +(10 * Math.log10(eH / eN)).toFixed(1) });
}
console.table(rows);
console.log('WAV →', out);
