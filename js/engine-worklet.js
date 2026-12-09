/* 엔진 소리 물리 모델 합성기 (AudioWorklet).
 * 샘플을 녹음해 트는 대신, 실제 엔진에서 소리가 생기는 길을 그대로 계산한다:
 *  1) 실린더마다 배기 밸브가 열리는 순간(EVO) 고압 가스가 터져 나오는 "블로다운" 압력 펄스 + 피스톤이 밀어내는 배출 흐름
 *     · 크랭크각으로 계산하므로 점화순서·점화간격(불균등 포함)·V각·핀 위상이 그대로 소리 리듬이 된다
 *     · 매 폭발마다 연소 세기가 조금씩 다르고(사이클 편차), 실린더마다 고정된 편차가 있어 반차수(0.5 order) 성분이 생긴다
 *  2) 배기 러너(매니폴드 관) 하나하나를 양방향 도파관(waveguide)으로: 길이에 따라 펄스가 늦게 도착하고, 밸브가 닫히면 관 끝이 막혀 공명
 *  3) 컬렉터(뱅크별로 모임) → 배기관 → 레이아웃(싱글 / 듀얼 / X·H 파이프) → 머플러(챔버 공명 + 흡음 저역통과) → 테일파이프 공명
 *  4) 관 끝에서 공기로 나가는 소리는 흐름의 미분(방사) → 고음이 살아남
 *  5) 흡기(서지탱크 공명 + 스로틀 바람 소리), 밸브 트레인 째깍, 직분사 인젝터, 건식 클러치, 터보(배기를 먹먹하게 + 휘슬 + 블로오프),
 *     감속 오버런 팝·크래클, 리미터 연료 차단, 로터리 공회전 브랍
 * 참고: Baldan 외 "Physically informed car engine sound synthesis"(2015)의 펄스 + 도파관 구조를 단순화.
 * Node 테스트용으로 globalThis.EngineSynth 도 내보낸다.
 */
const SR0 = typeof sampleRate === 'number' ? sampleRate : 48000;

// ---------- 작은 DSP 부품 ----------
class Rng {   // xorshift32: 재현 가능한 난수(보정 시뮬레이션용)
  constructor(s) { this.s = (s >>> 0) || 0x9E3779B9; }
  u() { let x = this.s; x ^= x << 13; x ^= x >>> 17; x ^= x << 5; this.s = x >>> 0; return this.s / 4294967296; }
  n() { return (this.u() + this.u() + this.u() + this.u() - 2) * 1.732; }   // 대략 정규분포(σ≈1)
  w() { return this.u() * 2 - 1; }
}
class Delay {   // 분수 지연선(선형 보간)
  constructor() { this.b = new Float32Array(4096); this.w = 0; }
  push(x) { this.b[this.w] = x; this.w = (this.w + 1) & 4095; }
  read(d) { const p = this.w - d + 8192, i = p | 0, f = p - i, a = this.b[i & 4095]; return a + (this.b[(i + 1) & 4095] - a) * f; }
}
class Biquad {   // RBJ 쿡북 2차 필터
  constructor() { this.b0 = 1; this.b1 = 0; this.b2 = 0; this.a1 = 0; this.a2 = 0; this.x1 = 0; this.x2 = 0; this.y1 = 0; this.y2 = 0; }
  set(type, fs, f, q, db) {
    f = Math.min(f, fs * 0.45);
    const w = 2 * Math.PI * f / fs, c = Math.cos(w), s = Math.sin(w), al = s / (2 * q), A = Math.pow(10, (db || 0) / 40);
    let b0, b1, b2, a0, a1, a2;
    if (type === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
    else if (type === 'hp') { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
    else if (type === 'bp') { b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
    else { b0 = 1 + al * A; b1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * c; a2 = 1 - al / A; }   // peak
    this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0; this.a1 = a1 / a0; this.a2 = a2 / a0;
    return this;
  }
  run(x) { const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2; this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y; return y; }
}
// 관 하나 = 양방향 도파관. 가까운 끝(입력, 밸브·접합부)과 먼 끝(출력) 반사계수, 관 손실(길수록 크고 고음이 깎임)
class Pipe {
  constructor(fs, len, c, rOut, cut) {
    this.D = Math.max(2, len / c * fs); this.f = new Delay(); this.b = new Delay();
    this.rOut = rOut; this.loss = Math.exp(-0.22 * len); this.k = 1 - Math.exp(-2 * Math.PI * cut / fs); this.lf = 0; this.lb = 0;
  }
  step(x, rIn) {
    const fo = this.f.read(this.D), bo = this.b.read(this.D);
    this.lb += this.k * (this.rOut * fo - this.lb); this.b.push(this.lb * this.loss);
    this.lf += this.k * (x + rIn * bo - this.lf); this.f.push(this.lf * this.loss);
    return (1 + this.rOut) * fo;   // 먼 끝으로 빠져나가는 압력
  }
}
class Comb {   // 테일파이프: 되먹임 빗살(음수 g = 한쪽 막힌 1/4 파장 관 → 홀수 배음)
  constructor(fs, len, c, g, cut) { this.D = Math.max(2, len / c * fs); this.d = new Delay(); this.g = g; this.k = 1 - Math.exp(-2 * Math.PI * cut / fs); this.l = 0; }
  run(x) { this.l += this.k * (this.d.read(this.D) - this.l); const y = x + this.g * this.l; this.d.push(y); return y; }
}

const REF = 0.2;   // 보정 지점(중간 회전·절반 부하)의 배기음 RMS
// 흰 잡음을 통과시켰을 때 RMS 가 1 이 되도록 필터 이득을 잰다(잡음 성분의 음량을 dB 비율로 정하려고)
function normBP(bq) {
  const t = new Biquad(); Object.assign(t, { b0: bq.b0, b1: bq.b1, b2: bq.b2, a1: bq.a1, a2: bq.a2 });
  const r = new Rng(7); let s = 0; for (let i = 0; i < 8192; i++) { const y = t.run(r.w()); if (i > 1024) s += y * y; }
  bq.nrm = 1 / (Math.sqrt(s / 7167) || 1); return bq;
}

const DEF = {   // 엔진별 소리 설정 기본값 (engine3d.js 의 SND 가 덮어씀)
  ex: 'single', run: 0.45, col: 1.0, tail: 1.3, mufF: 95, mufG: 6, mufLP: 2200, evo: 130, blow: 30, rise: 4, disp: 0.18,
  lope: 0, rough: 0, rip: 1, bass: 1, crk: 0, turbo: 0, bov: false, whine: 0, tick: 0, tickF: 7200, howl: 0, howlK: 3, vtBoost: 0.7, shudder: 0, shudderF: 100, judder: 0, roar: 0, roarF: 1100, body: 0, bodyF: 650, knock: 0, knockF: 1700, knockQ: 1.1, pilot: 0, thump: 0, thumpF: 150, mech: 0.25, mechF: 3200, induct: 1, intakeF: 320, pops: 0, idleBrap: false, dry: false,
};

class EngineSynth {
  constructor(fs) { this.fs = fs || SR0; this.gEx = 1; this.gIn = 1; this.cal = { on: false }; this.ok = false; }

  // c: { cyc, rotary, idle, red, lim, cyl: [{ f(점화 상사점 각), b(뱅크 0/1), num }], s: 소리 설정 }
  configure(c) {
    this.c = c; this.S = Object.assign({}, DEF, c.s || {});
    // 보정: 공회전·중간·고회전 세 지점에서 잠깐 돌려 배기음·흡기음 RMS 를 잰다.
    // 중간 회전 배기음을 기준 음량(REF)으로, 공회전은 그 약 −10dB, 고회전 풀 스로틀은 +5dB 가 되게 회전수 곡선을 맞춘다
    // (실제 차는 +25dB 넘게 차이 나지만 위젯에선 눌러서 들려줌). 흡기음·기계음·터보는 배기음에 대한 비율(설정값)로 섞는다
    const top = Math.min(c.red, c.lim || c.red), mid = Math.max(c.idle * 1.6, top * 0.45), lo = c.idle, hi = top * 0.85;
    this.calRpm = mid; this.gEx = 1; this.gIn = 1; this.k1 = 0; this.k2 = 0;
    // 세 지점 모두 같은 부하로 잰다: 회전수 곡선만 보정하고, 스로틀(부하)에 따른 음량 변화는 물리 모델 그대로 둔다
    const M = this.measure(mid, 0.55), I = this.measure(lo, 0.55), H = this.measure(hi, 0.55);
    this.gEx = REF / M.ex; this.gIn = REF * 0.22 / Math.max(M.ind, 0.004);   // 흡기 진동이 거의 상쇄되는 엔진에서 이득이 폭주하지 않게 하한
    const clamp = (v) => Math.max(-2, Math.min(2, v));
    this.k1 = clamp(Math.log(0.45 * M.ex / I.ex) / Math.log(lo / mid));
    this.k2 = clamp(Math.log(1.5 * M.ex / H.ex) / Math.log(hi / mid));
    this.build(987654);   // 상태를 깨끗이 다시
    this.ok = true;
  }

  measure(rpm, load) {
    this.build(1234);
    const n = 128, L = new Float32Array(n), R = new Float32Array(n), P = { rpm, load, cut: 0, vt: 0 };
    this.cal = { ex: 0, ind: 0, cnt: 0, on: false };
    const steps = Math.round(0.4 * this.fs / n);
    for (let k = 0; k < steps; k++) { this.cal.on = k * n > 0.15 * this.fs; this.render(L, R, n, P, P); }
    const cnt = Math.max(1, this.cal.cnt), r = { ex: Math.sqrt(this.cal.ex / cnt) || 1e-4, ind: Math.sqrt(this.cal.ind / cnt) || 1e-4 };
    this.cal = { on: false };
    return r;
  }

  build(seed) {
    const fs = this.fs, c = this.c, S = this.S, hot = 560, cool = 420;   // 배기가스 음속(뜨거운 러너 / 식은 테일)
    this.rng = new Rng(seed);
    this.cyc = c.cyc || 720; this.th = this.rng.u() * this.cyc;
    this.dur = c.rotary ? 270 : 245;   // 배기 밸브(포트) 열림 기간
    this.ivo = c.rotary ? 40 : 350; this.idur = c.rotary ? 270 : 240;
    const runs = Array.isArray(S.run) ? S.run : null, dly = S.delay || null;
    this.cy = c.cyl.map((q, i) => {
      const len = runs ? (runs[(q.num || i + 1) - 1] || 0.45) : S.run * (0.96 + 0.08 * this.rng.u());   // 같은 길이라도 제작 오차
      return { f: q.f + (dly ? (dly[(q.num || i + 1) - 1] || 0) : 0), b: q.b, pipe: new Pipe(fs, len, hot, -0.55, 5200 - len * 1500),
        bE: 0, bS: 0, A: 0.5, bias: 1 + (this.rng.u() - 0.5) * 0.12, lastD: 1e9, lastI: 1e9, lastP: 1e9 };
    });
    this.bank = [0, 1].map((k) => new Pipe(fs, S.col * (k ? 1.04 : 1), hot * 0.9, -0.45, 4200));
    this.muf = [0, 1].map((k) => ({
      ch: new Biquad().set('peak', fs, S.mufF * (k ? 1.05 : 1), 1.1, S.mufG),
      body: new Biquad().set('peak', fs, S.mufF * 4.3, 1.4, 2.5),
      lp: new Biquad().set('lp', fs, S.mufLP, 0.6),
      lp2: new Biquad().set('lp', fs, S.mufLP * 1.8, 0.7),
      tail: new Comb(fs, S.tail * (k ? 1.07 : 1), cool, -0.42, 3000),
      res: new Comb(fs, S.tail * 0.53 * (k ? 0.96 : 1), cool, -0.3, 2200),   // 보조 공명기(레조네이터): 길이가 달라 머플러 안에서 두 번째 울림이 겹침
      y1: 0,
    }));
    // 터빈은 펄스를 먹어 고음을 깎지만, 점화 기본음까지 지우진 않는다 → 레드존 점화 주파수보다 위에서 깎음
    const fireRed = (c.red || 7000) / 60 * (c.rotary ? c.cyl.length : c.cyl.length / 2), tf = Math.max(700, fireRed * 1.4);
    this.turbLP = [new Biquad().set('lp', fs, tf, 0.6), new Biquad().set('lp', fs, tf, 0.6)];
    this.hpIn = [new Biquad().set('hp', fs, 22, 0.7), new Biquad().set('hp', fs, 22, 0.7)];   // 흐름의 직류(평균 배기 유량)는 소리가 아님
    this.intk = new Biquad().set('bp', fs, S.intakeF, 2.2); this.intk2 = new Biquad().set('lp', fs, 1600, 0.7);
    this.hiss = normBP(new Biquad().set('bp', fs, 2600, 0.7));
    this.mechBP = normBP(new Biquad().set('bp', fs, S.mechF, 1.3)); this.tickBP = normBP(new Biquad().set('bp', fs, S.tickF, 2)); this.thBP = normBP(new Biquad().set('bp', fs, S.thumpF, 1.2)); this.pil = []; this.shBP = normBP(new Biquad().set('bp', fs, S.shudderF, 1.4)); this.shN = 0; this.roBP = normBP(new Biquad().set('bp', fs, S.roarF, 0.45)); this.roHP = normBP(new Biquad().set('hp', fs, 3500, 0.6)); this.bdBP = normBP(new Biquad().set('bp', fs, S.bodyF, 0.7)); this.rEnv = 0;
    this.knBP = normBP(new Biquad().set('bp', fs, S.knockF, S.knockQ)); this.blkBP = normBP(new Biquad().set('bp', fs, 1300, 0.8)); this.clBP = normBP(new Biquad().set('bp', fs, 2600, 5));
    this.bovBP = normBP(new Biquad().set('bp', fs, 3800, 0.9)); this.popLP = normBP(new Biquad().set('lp', fs, 2400, 0.7));
    this.bLP = [new Biquad().set('lp', fs, 210, 0.7), new Biquad().set('lp', fs, 210, 0.7)];   // 저음 보강: 낮은 대역에서 2·3배음을 만들어 작은 스피커에서도 기본음이 "들리게"
    this.bHP = [new Biquad().set('hp', fs, 120, 0.7), new Biquad().set('hp', fs, 120, 0.7)]; this.bLP2 = [new Biquad().set('lp', fs, 900, 0.7), new Biquad().set('lp', fs, 900, 0.7)];
    this.rs = null; this.rip = 0; this.crkEnv = 0; this.crkLP = normBP(new Biquad().set('bp', fs, 1500, 0.9));
    this.fin = [new Biquad().set('lp', fs, 11000, 0.7), new Biquad().set('lp', fs, 11000, 0.7)];
    this.dc = [0, 0, 0, 0]; this.fade = 0;   // 켤 때·엔진 바꿀 때 80ms 페이드인(관이 비어 있다 차는 순간의 튐 방지)
    this.vtS = 0; this.load = 0.3; this.rpmS = c.idle; this.boost = 0; this.prevLoad = 0.3;
    this.heat = 0.4; this.burb = 0; this.burbT = 0; this.lastPop = 0; this.wasOv = false; this.mEnv = 0; this.kEnv = 0; this.rEnv = 0; this.tEnv = 0; this.bEnv = 0; this.cEnv = 0; this.bov = 0; this.pop = 0; this.popT = 0; this.popWait = -1;
    this.tPh = 0; this.tPh2 = 0; this.gPh = 0; this.popPh = 0;
  }

  bang(q, k) {   // 한 번의 팝: 짧은 "탁" 잡음 + 낮은 "퍽" 압력 덩어리, 세기는 배기관 열기·회전수·무작위
    const r = this.rng, f = Math.min(1, (this.rpmS - this.c.idle * 1.7) / (this.c.red * 0.3 + 1)) * 0.7 + 0.3;
    const big = r.u() < 0.1 ? 2 : 1, a = (0.35 + 1.1 * r.u() * r.u()) * (0.45 + 0.8 * this.heat) * f * big * k;
    q.bE = a; q.bS = a * (0.5 + 0.6 * r.u()); this.lastPop = 1;
  }

  amp(i, P) {   // 이번 폭발의 세기
    const S = this.S, c = this.c, q = this.cy[i], rpm = this.rpmS;
    const idleF = Math.max(0, 1 - (rpm - c.idle) / (c.idle * 1.5));
    let a = P.cut ? 0.05 : 0.25 + 0.75 * this.load;   // 부하(흡기 압력)만큼 실린더 압력이 높다(가볍게 ↔ 풀 스로틀 약 +9dB)
    if (!P.cut && this.load < 0.06) a = 0.08;      // 오버런: 연료 거의 없이 공기만
    const sig = 0.03 + idleF * (0.06 + S.lope * 0.3) + S.rough * 0.5;
    a *= q.bias * Math.max(0.2, 1 + sig * this.rng.n());
    if (S.idleBrap && rpm < c.idle * 1.6 && this.rng.u() < 0.3) a *= 0.25 + this.rng.u() * 0.35;   // 로터리: 포트 오버랩 → 공회전 연소가 들쭉날쭉
    if (S.lope && idleF > 0.2 && this.rng.u() < S.lope * 0.12) a *= 0.45;                          // 큰 캠 오버랩: 가끔 약한 폭발("두둥 둥")
    // 오버런 팝: 배기관 안에서 미연소 연료가 터짐
    // 기준은 순정 차량(pops 0 = 안 터짐). 엔진 설정 pops 는 실제 차량 기준: 0.3 순정 스포츠 모드 약한 버블 · 0.7 다이내믹 모드 크래클(RS3류) · 1.0 이상 레이스·튜닝
    // 배기 팝: 연료가 남은 가스가 이번 배기 밸브가 열릴 때 뜨거운 관 안에서 타며 터진다 → 폭발 타이밍(점화순서)에 맞춰 실린더별로 터짐
    const ov = !P.cut && this.load < 0.1 && rpm > c.idle * 1.7, ckA = Math.max(S.pops || 0, S.crk);
    if (ov || P.cut) {
      if (P.cut) { if (ckA >= 0.6 && this.rng.u() < 0.3 * ckA) this.bang(q, 0.9); }   // 순정은 리미터가 연료만 끊어 조용 · 튜닝·레이스는 점화 컷 때 터짐
      else {
        if (!this.wasOv && this.heat > 0.3) this.burb = 1, this.burbT = 0.4 + 0.8 * this.rng.u();   // 스로틀을 막 뗀 순간 첫 팝 무리
        if (!this.burb && this.rng.u() < 0.003) this.burb = 1, this.burbT = 0.12 + 0.7 * this.rng.u();   // 팝이 몰려 나오는 구간("두두두 타닥")
        if (this.burb && this.rng.u() < Math.min(0.9, (this.lastPop ? 0.3 : 0.12) * ckA * (0.5 + this.heat))) this.bang(q, 1);
        else this.lastPop = 0;
      }
    } else this.burb = 0;
    this.wasOv = ov;
    if (S.dry && rpm < 4500 && this.rng.u() < 0.35) this.cEnv = 0.6 + this.rng.u() * 0.4;     // 건식 클러치 찰랑
    return a;
  }

  // P0 → P1 로 블록 안에서 회전수를 선형 보간한다. quiet: 보정용(이벤트 소리 생략 안 함)
  render(L, R, n, P0, P1, quiet) {
    const fs = this.fs, S = this.S, c = this.c, cy = this.cy, nc = cy.length, rng = this.rng, cyc = this.cyc;
    const dur = this.dur, ivo = this.ivo, idur = this.idur, rise = S.rise, dispK = S.disp;
    const lerp = 1 / n, aL = 1 - Math.exp(-1 / (0.04 * fs)), aR = 1 - Math.exp(-1 / (0.03 * fs));
    const mDec = Math.exp(-1 / (0.0022 * fs)), tDec = Math.exp(-1 / (0.0012 * fs)), bDec = Math.exp(-1 / (0.006 * fs)), kDec = Math.exp(-1 / (0.0032 * fs)), cDec = Math.exp(-1 / (0.02 * fs));
    const bEdec = Math.exp(-1 / (0.0028 * fs)), bSdec = Math.exp(-1 / (0.014 * fs)), bovDec = Math.exp(-1 / (0.3 * fs)), popDec = Math.exp(-1 / (0.018 * fs));
    const red = c.red || 7000, lim = c.lim || red, cal = this.cal || {};
    const ex = S.ex, wide = ex === 'dual' ? 1 : ex === 'h' ? 0.75 : ex === 'x' ? 0.6 : 0.5;
    for (let s = 0; s < n; s++) {
      const rpmT = P0.rpm + (P1.rpm - P0.rpm) * s * lerp;
      if (this.rs === null) this.rs = rpmT;
      this.rs += (rpmT - this.rs) * aR;   // 화면 프레임 단위로 끊겨 들어오는 회전수를 부드럽게(플라이휠 관성)
      const rpm = this.rs;
      this.rpmS = rpm;
      this.load += aL * ((P1.cut ? 0 : P1.load) - this.load);
      const dth = rpm * 6 / fs * (1 + this.rip);   // 크랭크 속도는 폭발·압축마다 출렁인다(공회전일수록 크게)
      let tq = 0;
      this.heat += ((this.load > 0.3 ? Math.min(1, rpm / red * 1.5) : 0) - this.heat) * (this.load > 0.3 ? 1 / (2.5 * fs) : 1 / (7 * fs));   // 배기관 열: 세게 달릴수록 데워지고 천천히 식음
      if (this.burb && (this.burbT -= 1 / fs) < 0) this.burb = 0;
      this.th += dth; if (this.th >= cyc) this.th -= cyc;
      const wb = (S.blow * (1 + 0.25 * rpm / red));   // 고회전일수록 블로다운이 크랭크각으로는 조금 길어짐
      let b0 = 0, b1 = 0, intake = 0;
      for (let i = 0; i < nc; i++) {
        const q = cy[i];
        let p = this.th - q.f; if (p < 0) p += cyc; if (p < 0) p += cyc;
        let d = p - S.evo; if (d < 0) d += cyc;
        if (d < q.lastD) q.A = this.amp(i, P1);   // 새 배기 사이클 시작
        if (q.lastD < dur && d >= dur) this.mEnv += 0.8;   // 배기 밸브가 시트에 닫힘: 째깍
        q.lastD = d;
        if (p < 180) tq += (0.3 + 0.7 * this.load) * q.A * Math.sin(Math.PI * p / 180);        // 동력 행정
        else if (p >= 540) tq -= 0.55 * (0.4 + 0.2 * this.load) * Math.sin(Math.PI * (p - 540) / 180);   // 압축 행정
        let src = 0, rIn = 0.85;   // 밸브가 닫혀 있으면 러너 끝이 막혀 강하게 반사
        if (d < dur) {
          src = q.A * ((1 - Math.exp(-d / rise)) * Math.exp(-d / wb) + dispK * Math.sin(Math.PI * d / dur));
          rIn = 0.25;
        }
        if (q.bE > 0.002) { src += q.bE * 0.6 * rng.w() + q.bS * 0.9; q.bE *= bEdec; q.bS *= bSdec; rIn = Math.min(rIn, 0.5); }   // 팝 중엔 밸브가 닫혀도 관 안에서 계속 울림
        const o = q.pipe.step(src, rIn);
        if (q.b) b1 += o; else b0 += o;
        // 흡기: 밸브가 열린 동안 공기를 빨아들임(음압 펄스)
        let e = p - ivo; if (e < 0) e += cyc;
        if (e < idur) { const sn = Math.sin(Math.PI * e / idur), u = e / idur; intake -= sn * sn * (0.35 + 1.3 * u * (1.4 - u)); }   // 피스톤이 빨리 내려가는 행정 중반~후반에 흐름이 몰림(비대칭)
        else if (q.lastI < idur) this.mEnv += 0.6;   // 흡기 밸브 닫힘
        q.lastI = e;
        if (S.tick && q.lastP < 400 && p >= 400) this.tEnv += 1;   // 직분사 인젝터
        if (q.lastP > p) this.bEnv += 0.5 + this.load;
        if (S.roar && q.lastP > p) this.rEnv += 0.6 + 0.8 * this.load;   // 디젤 연소 소음 "쏴": 폭발 때마다 터지는 광대역 소음
        if (S.knock && q.lastP > p) {   // 디젤 노크: 폭발마다 세기가 들쭉날쭉, 부하가 낮을수록(공회전·가벼운 가속) 또렷. pilot: 파일럿 분사의 작은 "타" 뒤에 본 연소 "탁"이 따라와 "타-탁" 두 박자
          const ka = (0.55 + 0.9 * rng.u()) * (1.25 - 0.75 * Math.min(1, this.load));
          if (S.pilot) { this.kEnv += S.pilot * 0.45 * ka; this.pil.push({ n: Math.round(fs * (0.0008 + 0.0009 * rng.u())), a: ka }); } else this.kEnv += ka;
        }
        q.lastP = p;
      }
      {
        const mean = nc * (0.3 + 0.7 * this.load - 0.55 * (0.4 + 0.2 * this.load)) * (360 / Math.PI) / cyc;
        const kJ = 3.2e-3 * S.rip * Math.pow(c.idle / Math.max(rpm, c.idle * 0.5), 1.6) * Math.sqrt(4 / nc);
        this.rip += (tq - mean) * dth / (1 + this.rip) * kJ - this.rip * dth * 0.03;
        if (this.rip > 0.08) this.rip = 0.08; else if (this.rip < -0.08) this.rip = -0.08;
      }
      // 컬렉터 → 배기관 두 줄
      let x0 = this.bank[0].step(b0, 0.35), x1 = this.bank[1].step(b1, 0.35);
      // 레이아웃: 싱글(한 줄로 합침) · 듀얼(좌우 따로) · X/H 파이프(일부 섞음)
      let m0, m1;
      if (ex === 'dual') { m0 = x0; m1 = x1; }
      else if (ex === 'x') { m0 = 0.62 * x0 + 0.38 * x1; m1 = 0.38 * x0 + 0.62 * x1; }
      else if (ex === 'h') { m0 = 0.78 * x0 + 0.22 * x1; m1 = 0.22 * x0 + 0.78 * x1; }
      else { m0 = m1 = 0.7 * (x0 + x1); }
      // 터보: 터빈이 펄스를 먹어 소리가 먹먹해짐(부스트가 걸릴수록)
      if (S.turbo) {
        const tgt = Math.max(0, Math.min(1, (rpm / red - 0.18) / 0.45)) * this.load;
        this.boost += (tgt - this.boost) * (tgt > this.boost ? 1.4 : 4) / fs;
        if (this.prevLoad > 0.4 && this.load < 0.2 && this.boost > 0.35 && S.bov) { this.bov = this.boost; this.boost *= 0.3; }
        const t = Math.min(0.75, S.turbo * (0.3 + 0.4 * this.boost));
        m0 = (1 - t) * m0 + t * 1.6 * this.turbLP[0].run(m0); m1 = (1 - t) * m1 + t * 1.6 * this.turbLP[1].run(m1);
      }
      this.prevLoad = this.load;
      // 머플러 + 테일파이프 + 방사
      let out0 = 0, out1 = 0;
      for (let k = 0; k < 2; k++) {
        const M = this.muf[k];
        let y = M.ch.run(this.hpIn[k].run(k ? m1 : m0)); y = M.body.run(y); y = M.lp.run(y); y = M.lp2.run(y); y = M.tail.run(y); y = 0.68 * y + 0.5 * M.res.run(y);
        const r = y - 0.38 * M.y1 + 0.3 * y; M.y1 = y;   // 관 끝 방사(미분 성분 + 원신호)
        if (k) out1 = r; else out0 = r;
      }
      let exL = out0 * (0.5 + 0.5 * wide) + out1 * (0.5 - 0.5 * wide), exR = out1 * (0.5 + 0.5 * wide) + out0 * (0.5 - 0.5 * wide);
      // 흡기음: 서지탱크 공명(VTEC 고속 캠이면 커짐)
      this.vtS += ((P1.vt ? 1 : 0) - this.vtS) * 0.0008;   // 고회전 전환(VTEC·듀얼 흡기)은 약 25ms에 걸쳐 부드럽게 넘어감
      const vt = 1 + S.vtBoost * this.vtS;
      if (this.vtS > 0.001) { const vg = 1 + 0.22 * this.vtS * S.vtBoost; exL *= vg; exR *= vg; }   // 전환 뒤에는 배기음도 한 단계 커짐
      const indRaw = this.intk2.run(this.intk.run(intake * (0.25 + 0.75 * this.load) * vt));
      if (cal.on) { cal.ex += exL * exL + exR * exR; cal.ind += 2 * indRaw * indRaw; cal.cnt += 2; }
      const rr = Math.max(0.2, rpm / this.calRpm), gx = this.gEx * Math.pow(rr, rr < 1 ? this.k1 : this.k2);   // 보정한 회전수-음량 곡선
      exL *= gx; exR *= gx;
      if (S.bass > 0) {   // 저음 보강(심리음향): 저역을 살짝 찌그러뜨려 2·3배음 → "묵직함"이 작은 스피커에서도 전달
        const z0 = this.bLP[0].run(exL) / REF, z1 = this.bLP[1].run(exR) / REF;
        exL += this.bLP2[0].run(this.bHP[0].run(Math.tanh(z0 * 2.2) * REF)) * 0.55 * S.bass;
        exR += this.bLP2[1].run(this.bHP[1].run(Math.tanh(z1 * 2.2) * REF)) * 0.55 * S.bass;
      }
      // 아래부터는 배기음 기준(REF)에 대한 비율로 섞는다
      let ctr = indRaw * this.gIn * S.induct + this.hiss.run(rng.w()) * this.hiss.nrm * REF * 0.12 * S.induct * this.load * (rpm / lim) * vt;   // 스로틀 바람 소리
      if (S.howl && !c.rotary) ctr += Math.sin(this.th * 0.017453293 * (nc * 0.5 * S.howlK)) * REF * 0.5 * S.howl * (0.15 + 0.85 * this.load) * Math.pow(Math.min(1, rpm / lim), 1.7) * vt;   // 흡기 하울: 점화차수의 정수배 고조파가 회전수를 따라 같이 올라가며 고회전·풀 스로틀에서 날카로운 "크으—" 소리
      // 오버런 팝: 머플러를 지난 뒤의 "팡·타닥"
      if (this.popWait >= 0 && --this.popWait < 0) this.pop = 0.5 + 0.5 * rng.u();
      if (this.pop > 0.001) {
        const ps = this.popLP.run(rng.w()) * this.popLP.nrm * 0.8 + Math.sin(this.popPh) * 0.9; this.popPh += 2 * Math.PI * 85 / fs;
        exL += ps * this.pop * REF * 1.3; exR += ps * this.pop * REF * 1.2; this.pop *= popDec;
      }
      // 기계음(차 뒤에서 들으면 배기음보다 20dB 넘게 작음): 밸브 트레인·인젝터·연소 타격·건식 클러치
      const mask = S.knock ? 1 - 0.6 * Math.min(1, rpm / red) : 1;   // 디젤: 회전이 오를수록 배기·흡기 소리가 커져 째깍·노크는 묻힘 → 소음 층이 엔진 위에 얹혀 들리지 않고 섞임
      ctr += this.mechBP.run(rng.w() * this.mEnv) * this.mechBP.nrm * REF * 0.5 * S.mech * mask / Math.sqrt(nc);   // 밸브 수만큼 쌓이는 째깍은 서로 무관하게 더해짐(√)
      if (S.tick) ctr += this.tickBP.run(rng.w() * this.tEnv) * this.tickBP.nrm * REF * 0.6 * S.tick * mask / Math.sqrt(nc);
      ctr += this.blkBP.run(rng.w() * this.bEnv) * this.blkBP.nrm * REF * 0.04 * S.mech;
      if (this.pil.length) for (let k = this.pil.length - 1; k >= 0; k--) if (--this.pil[k].n <= 0) { this.kEnv += this.pil[k].a; this.pil.splice(k, 1); }
      if (S.shudder) {   // 디젤 "덜덜덜": 공회전·저회전 고부하(러깅)에서 엔진 전체가 떠는 저음 진동. 크랭크 0.5·1·2차 성분이 폭발 편차로 흔들리고 포화(tanh)돼 가청 배음이 생김
        const idle2 = Math.max(0, 1 - (rpm - c.idle) / (c.idle * 1.4)), lug = this.load * Math.max(0, 1 - (rpm - c.idle) / (c.idle * 1.2)), ph = this.th * 0.017453293;
        this.shN += (rng.w() - this.shN) * 0.0016;   // 약 12Hz로 느리게 출렁이는 불규칙 흔들림(폭발 세기·마운트 공진 편차)
        const sh = 0.55 * Math.sin(ph) + 0.45 * Math.sin(0.5 * ph + 0.7) + 0.5 * Math.sin(2 * ph + 0.3);
        ctr += this.shBP.run(Math.tanh(2.2 * sh * (0.75 + 9 * this.shN))) * this.shBP.nrm * REF * 0.05 * S.shudder * (idle2 * idle2 + 0.7 * lug);
      }
      if (S.roar) {   // 광대역 연소·기계 소음(참고 녹음: 디젤은 400Hz~10kHz가 고르게 깔림). 부하·회전수가 오를수록 커지고 폭발마다 맥동
        const rl = 0.3 + 0.7 * this.load, rr = 0.45 + 0.55 * Math.min(1, rpm / red), rn = rng.w() * (this.rEnv * 0.45 + 0.7 * rl * rr);
        ctr += (this.roBP.run(rn) * this.roBP.nrm + this.roHP.run(rn) * this.roHP.nrm * 0.6) * REF * 0.35 * S.roar * rl * rr * (1 + 1.4 * this.load * rr) / Math.sqrt(nc);
        this.rEnv *= 0.9985;
      }
      if (S.body) ctr += this.bdBP.run(rng.w() * this.kEnv) * this.bdBP.nrm * REF * 0.55 * S.body * (1 - 0.25 * Math.min(1, rpm / red)) / Math.sqrt(nc);   // 블록·헤드 몸통 울림(500~800Hz)
      if (S.thump) ctr += this.thBP.run(rng.w() * this.kEnv) * this.thBP.nrm * REF * 0.5 * S.thump / Math.sqrt(nc);   // 연소가 블록을 때리는 저음 "쿵"(대배기량일수록 두드러짐)
      if (S.knock) ctr += this.knBP.run(rng.w() * this.kEnv) * this.knBP.nrm * REF * 0.5 * S.knock * mask / Math.sqrt(nc);   // 디젤 연소 노크: 폭발마다 블록을 때리는 "딸" (저회전일수록 뚜렷)
      if (this.cEnv > 0.001) { ctr += this.clBP.run(rng.w() * this.cEnv) * this.clBP.nrm * REF * 0.35; this.cEnv *= cDec; }
      this.mEnv *= mDec; this.tEnv *= tDec; this.bEnv *= bDec; this.kEnv *= kDec;
      // 터보 휘슬·블로오프 "치익", 기어·모터 윙
      if (S.turbo) {
        if (S.knock) {   // 디젤 터보: 맑은 사인 하나가 9kHz까지 치솟지 않고, 낮은 대역(2.3→5k)의 약한 휘슬 + 바람 소리가 부스트가 찬 뒤에야 엔진 소리 안에서 스며 나옴
          const bf = Math.min(1, rpm / red), b2 = this.boost * this.boost;
          this.tPh += 2 * Math.PI * (2300 + 2700 * this.boost * bf) / fs; this.tPh2 += 2 * Math.PI * (2300 + 2700 * this.boost * bf) * 1.52 / fs;
          ctr += (Math.sin(this.tPh) + 0.3 * Math.sin(this.tPh2)) * REF * 0.045 * S.turbo * b2 + this.hiss.run(rng.w()) * this.hiss.nrm * REF * 0.035 * S.turbo * b2;
        } else {
          this.tPh += 2 * Math.PI * (1800 + 7200 * this.boost * Math.min(1, rpm / red)) / fs;
          ctr += Math.sin(this.tPh) * REF * 0.15 * S.turbo * this.boost;
        }
        if (this.bov > 0.001) { ctr += this.bovBP.run(rng.w()) * this.bovBP.nrm * REF * 0.9 * this.bov; this.bov *= bovDec; }
      }
      if (S.whine) { this.gPh += 2 * Math.PI * (1400 + 2900 * rpm / lim) / fs; ctr += Math.sin(this.gPh) * REF * 0.12 * S.whine * (0.3 + 0.7 * rpm / lim); }
      if (S.judder) {   // 덜덜 떨림: 공회전·저회전 고부하에서 엔진 전체 소리의 크기가 크랭크 0.5·1차(공회전 약 7~13Hz)로 불규칙하게 출렁임 → 드럼 롤처럼 "덜덜덜덜"
        const idleJ = Math.max(0, 1 - (rpm - c.idle) / (c.idle * 1.4)), lugJ = this.load * Math.max(0, 1 - (rpm - c.idle) / (c.idle * 1.2)), phJ = this.th * 0.017453293;
        const md = Math.max(-1, Math.min(1, 0.6 * Math.sin(0.5 * phJ + 0.7) + 0.5 * Math.sin(phJ) + 6 * this.shN));
        const dJ = Math.min(0.9, S.judder * (idleJ * idleJ + 0.6 * lugJ)), gJ = (1 - dJ * (0.5 + 0.5 * md)) / (1 - 0.5 * dJ);   // 평균 음량은 유지하고 출렁이기만 함
        exL *= gJ; exR *= gJ; ctr *= gJ;
      }
      let l = this.fin[0].run(exL + ctr), r2 = this.fin[1].run(exR + ctr);
      // DC 제거 + 부드러운 클리핑
      const dl = l - this.dc[0] + 0.995 * this.dc[1]; this.dc[0] = l; this.dc[1] = dl;
      const dr = r2 - this.dc[2] + 0.995 * this.dc[3]; this.dc[2] = r2; this.dc[3] = dr;
      if (this.fade < 1) this.fade = Math.min(1, this.fade + 1 / (0.08 * fs));
      const fd = this.fade * this.fade;
      L[s] = Math.tanh(dl * 1.3 * fd) * 0.8; R[s] = Math.tanh(dr * 1.3 * fd) * 0.8;
    }
  }
}
globalThis.EngineSynth = EngineSynth;

if (typeof registerProcessor === 'function') {
  class EngineProc extends AudioWorkletProcessor {
    static get parameterDescriptors() {
      return [
        { name: 'rpm', defaultValue: 800, minValue: 0, maxValue: 30000, automationRate: 'k-rate' },
        { name: 'load', defaultValue: 0.2, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
        { name: 'cut', defaultValue: 0, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
        { name: 'vt', defaultValue: 0, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
      ];
    }
    constructor() {
      super();
      this.syn = new EngineSynth(sampleRate); this.prev = null;
      this.port.onmessage = (e) => { if (e.data && e.data.cfg) { this.syn.configure(e.data.cfg); this.prev = null; } };
    }
    process(inputs, outputs, params) {
      const o = outputs[0]; if (!o || !o[0]) return true;
      const L = o[0], R = o[1] || o[0];
      if (!this.syn.ok) { L.fill(0); if (o[1]) R.fill(0); return true; }
      const P = { rpm: params.rpm[0], load: params.load[0], cut: params.cut[0] > 0.5 ? 1 : 0, vt: params.vt[0] > 0.5 ? 1 : 0 };
      this.syn.render(L, R, L.length, this.prev || P, P);
      this.prev = P;
      return true;
    }
  }
  registerProcessor('engine-synth', EngineProc);
}
