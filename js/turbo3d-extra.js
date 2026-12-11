/* 터보 3D 부가 기능: 소리 합성 · 비교 주행 · 온도 · 부품 설명 · 기출문제 (turbo3d.js 가 불러온다) */

/* ---------- 소리(Web Audio 합성): 엔진 낮은 음 + 터빈 휘파람 + 흡기 바람 + 블로우오프 + 웨이스트게이트 ---------- */
export function sound() {
  let ac = null, n = null;
  function build() {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    const out = ac.createGain(); out.gain.value = 0.5; out.connect(ac.destination);
    const buf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const noise = (type, f, q) => { const s = ac.createBufferSource(); s.buffer = buf; s.loop = true; const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = ac.createGain(); g.gain.value = 0; s.connect(fl).connect(g).connect(out); s.start(); return { g, fl }; };
    const osc = (type, f, lp) => { const o = ac.createOscillator(); o.type = type; o.frequency.value = f; const g = ac.createGain(); g.gain.value = 0; let t = o; if (lp) { const fl = ac.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = lp; t = o.connect(fl); } t.connect(g).connect(out); o.start(); return { o, g }; };
    return { out, noise, eng: osc('sawtooth', 40, 320), eng2: osc('square', 80, 220), whistle: osc('sine', 900), motor: osc('triangle', 600), air: noise('bandpass', 1400, 0.9), gate: noise('bandpass', 420, 3), bov: noise('highpass', 1800, 0.7) };
  }
  const set = (p, v, tc = 0.05) => p.setTargetAtTime(v, ac.currentTime, tc);
  return {
    on: false,
    toggle() { this.on = !this.on; if (this.on) { if (!n) n = build(); ac.resume(); } else if (ac) ac.suspend(); return this.on; },
    pause() { if (ac && ac.state === 'running') ac.suspend(); },
    update(rpm, load, w, boost, gate, motor) {
      if (!this.on || !n) return;
      if (ac.state !== 'running') ac.resume();
      set(n.eng.o.frequency, rpm / 30); set(n.eng2.o.frequency, rpm / 15);
      set(n.eng.g.gain, 0.09 + 0.14 * load); set(n.eng2.g.gain, 0.03 + 0.05 * load);
      set(n.whistle.o.frequency, 700 + w * 3600); set(n.whistle.g.gain, 0.055 * w * w);
      set(n.air.fl.frequency, 800 + w * 2200); set(n.air.g.gain, 0.10 * boost * load);
      set(n.gate.g.gain, gate > 0.15 ? 0.12 * gate * (0.55 + 0.45 * Math.sin(ac.currentTime * 70)) : 0, 0.01);
      set(n.motor.o.frequency, 500 + w * 2400); set(n.motor.g.gain, motor ? 0.045 : 0);
    },
    blowOff(boost) {
      if (!this.on || !n) return;
      const t = ac.currentTime, g = n.bov.g.gain, a = Math.min(0.5, 0.35 * boost);
      g.cancelScheduledValues(t); g.setValueAtTime(a, t); g.exponentialRampToValueAtTime(0.001, t + 0.55); g.setValueAtTime(0, t + 0.56);
      n.bov.fl.frequency.cancelScheduledValues(t); n.bov.fl.frequency.setValueAtTime(3200, t); n.bov.fl.frequency.exponentialRampToValueAtTime(900, t + 0.55);
    },
  };
}

/* ---------- 온도(℃): 단열 압축(효율 0.72) → 인터쿨러(효율 0.75) ---------- */
export function temps(boost, load, rpm, kmh = 60) {
  const amb = 298, t2 = amb + amb * (Math.pow(1 + boost / 1.013, 0.286) - 1) / 0.72, t3 = t2 - (0.45 + 0.35 * Math.min(1, kmh / 90)) * (t2 - amb);   // 주행풍이 셀수록 잘 식는다
  return { t2: Math.round(t2 - 273), t3: Math.round(t3 - 273), egt: Math.round(250 + 650 * (0.15 + 0.85 * load) * Math.sqrt(rpm / 6000)), knock: load > 0.9 && rpm < 2200 && boost > 0.8 };
}

/* ---------- 비교 주행: 방식마다 같은 차를 계산으로 달려 본다 ---------- */
export function race(modes, { fresh, step, car0, drive }) {
  const dt = 1 / 60, out = {};
  for (const m of modes) {
    const go = (from) => {                       // from km/h 에서 정속하다가 풀 가속
      const S = fresh(), c = car0(); c.v = from / 3.6;
      for (let i = 0; i < 300; i++) { const p = from ? 0.2 : 0; drive(c, p, from ? 0 : 1, false, S.boost, dt); c.v = from / 3.6; step(S, m, c.rpm, p, dt); }
      let t = 0, x = 0; const trace = [0]; let to = null;
      while (t < 12) { drive(c, 1, 0, false, S.boost, dt); step(S, m, c.rpm, 1, dt); t += dt; x += c.v * dt; trace.push(x); if (to === null && c.v * 3.6 >= 100) to = t; }
      return { t: to, trace };
    };
    const a = go(0), b = go(40);
    out[m] = { t0: a.t, t40: b.t, trace: b.trace };
  }
  return out;
}

export const PARTS = {
  turbine: ['터빈 휠', '배기가스의 압력과 열로 회전해 같은 축의 컴프레서를 돌려요.', '날개 휨·깨짐, 이물 충돌 흔적, 카본 퇴적을 확인해요.'],
  comp: ['컴프레서 휠', '흡입 공기를 압축해 실린더로 더 많은 공기를 보내요.', '날개 끝 손상, 하우징과 닿은 흔적, 서지로 인한 손상을 확인해요.'],
  volute_t: ['터빈 하우징', '배기 통로(스크롤). 갈수록 좁아져 배기를 휠 전체에 고르게 보내요.', '열 균열, 플랜지 배기 누설, 웨이스트게이트 자리 마모를 확인해요.'],
  volute_c: ['컴프레서 하우징', '휠을 빠져나온 공기의 속도를 압력으로 바꿔요.', '호스 이음부 누설, 안쪽의 오일 흔적을 확인해요.'],
  vanes: ['가변 노즐 베인', '저회전에는 닫혀 유속을 높이고 고회전에는 열려 배압을 줄여요.', '카본으로 고착되지 않았는지, 액추에이터가 전 구간 움직이는지 확인해요.'],
  ring: ['유니슨 링', '베인 전체를 같은 각도로 한꺼번에 돌려요.', '마모·고착, 링크 유격을 확인해요.'],
  shaft: ['터빈 축', '터빈과 컴프레서를 잇고 분당 수십만 번까지 돌아요.', '반경·축 방향 유격을 다이얼 게이지로 재고 차종별 정비지침서 값과 비교해요.'],
  core: ['베어링 하우징', '축을 받치고 엔진 오일(필요하면 냉각수)로 윤활·냉각해요.', '오일 공급·회수관 막힘과 누유를 확인해요. 오일 관리가 수명을 좌우해요.'],
  cooler: ['인터쿨러', '압축하며 뜨거워진 공기를 식혀 밀도를 높이고 노킹을 줄여요.', '핀 막힘, 오일 고임, 압력 시험으로 누설을 확인해요.'],
};

export function quiz(box) {
  const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  let list = null, i = 0;
  const show = () => {
    const q = list[i % list.length];
    box.innerHTML = `<p class="tb-q">${esc(q.question)}</p>` + q.choices.map((c, k) => `<button type="button" class="wg-btn tb-ch" data-k="${k + 1}">${k + 1}. ${esc(c)}</button>`).join('') + `<p class="tb-ex" hidden></p><button type="button" class="wg-btn" data-qnext>다음 문제 (${i % list.length + 1}/${list.length})</button>`;
  };
  box.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return; e.stopPropagation();
    if (b.hasAttribute('data-qnext')) { i++; show(); return; }
    const q = list[i % list.length], ex = box.querySelector('.tb-ex'), ok = +b.dataset.k === q.answer;
    ex.hidden = false; ex.innerHTML = (ok ? '<b>정답!</b> ' : `<b>정답은 ${q.answer}번.</b> `) + esc(q.explanation || '');
  });
  box.textContent = '문제를 불러오는 중…';
  fetch(new URL('data/questions.json', document.baseURI)).then((r) => r.json()).then((d) => {
    list = d.filter((q) => /과급|터보|인터쿨러|웨이스트|VGT|터빈/.test(q.question + q.choices.join()) && !/토크 ?컨버터|스테이터|자동변속/.test(q.question + q.choices.join()));
    if (list.length) show(); else box.textContent = '관련 문제가 없어요.';
  }).catch(() => { box.textContent = '문제를 불러오지 못했어요.'; });
}
