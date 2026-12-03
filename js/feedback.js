/* 채점 피드백: 테마마다 다른 소리 + 진동 + 진도 알림
   - 소리: Web Audio 로 직접 합성 (파일 없음). 설정 sound, 기본 켬
   - 진동: navigator.vibrate (안드로이드 크롬 등 지원 기기만). 설정 haptic, 기본 켬
   - 진도 알림: 연속 정답 3·5·10·15·20번, 풀이 절반·마지막 문항에서 테마 모양 알림 + 축하음
   pixel-ok.js 가 채점 순간 FEEDBACK.grade('ok' | 'no') 를 부른다. */
(function () {
  const root = document.documentElement;
  const theme = () => root.getAttribute('data-theme') || 'dear';
  const opt = (k) => { try { const s = window.THEME ? window.THEME.get() : {}; return s[k] !== false; } catch (e) { return true; } };
  let ac = null;
  function ctx() {
    if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; ac = new A(); }
    if (ac.state === 'suspended') ac.resume();
    return ac;
  }
  // 첫 클릭 때 오디오를 깨워 둔다 (브라우저 자동재생 정책)
  document.addEventListener('pointerdown', () => { if (opt('sound')) ctx(); }, { capture: true, once: true });

  /* ---------- 합성 도구 ---------- */
  function tone(a, { f = 440, f2 = null, type = 'sine', at = 0, dur = 0.15, vol = 0.18, att = 0.005, q = null, filter = null }) {
    const t = a.currentTime + at;
    const o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + att); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = o;
    if (filter) { const bq = a.createBiquadFilter(); bq.type = filter; bq.frequency.value = q || 1200; node.connect(bq); node = bq; }
    node.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + 0.05);
  }
  function noise(a, { at = 0, dur = 0.2, vol = 0.12, filter = 'lowpass', f = 800, f2 = null }) {
    const t = a.currentTime + at, n = Math.floor(a.sampleRate * dur);
    const buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const s = a.createBufferSource(); s.buffer = buf;
    const bq = a.createBiquadFilter(); bq.type = filter; bq.frequency.setValueAtTime(f, t); if (f2) bq.frequency.exponentialRampToValueAtTime(f2, t + dur);
    const g = a.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(bq); bq.connect(g); g.connect(a.destination); s.start(t); s.stop(t + dur);
  }
  const N = (m) => 440 * Math.pow(2, (m - 69) / 12);  // MIDI 번호 → Hz

  /* ---------- 테마별 소리 ---------- */
  const SOUNDS = {
    dear: {   // 파스텔 레트로: 부드러운 칩튠
      ok: (a) => { [72, 76, 79].forEach((m, i) => tone(a, { f: N(m), type: 'square', at: i * 0.07, dur: 0.12, vol: 0.06, filter: 'lowpass', q: 2400 })); },
      no: (a) => { tone(a, { f: N(64), f2: N(57), type: 'square', dur: 0.28, vol: 0.06, filter: 'lowpass', q: 1400 }); },
      win: (a) => { [72, 76, 79, 84].forEach((m, i) => tone(a, { f: N(m), type: 'square', at: i * 0.08, dur: 0.16, vol: 0.06, filter: 'lowpass', q: 2600 })); },
    },
    mac: {    // 옛 맥: 짧고 맑은 사인 경고음
      ok: (a) => { tone(a, { f: N(84), dur: 0.18, vol: 0.16 }); tone(a, { f: N(91), at: 0.09, dur: 0.22, vol: 0.12 }); },
      no: (a) => { tone(a, { f: N(57), type: 'triangle', dur: 0.12, vol: 0.2 }); tone(a, { f: N(57), type: 'triangle', at: 0.15, dur: 0.12, vol: 0.2 }); },
      win: (a) => { [79, 84, 88, 91].forEach((m, i) => tone(a, { f: N(m), at: i * 0.06, dur: 0.25, vol: 0.1 })); },
    },
    win: {    // 윈도 95: 화음 "따단" / 낮은 오류음
      ok: (a) => { [67, 71, 74].forEach((m) => tone(a, { f: N(m), type: 'triangle', dur: 0.35, vol: 0.08 })); tone(a, { f: N(79), type: 'triangle', at: 0.1, dur: 0.35, vol: 0.08 }); },
      no: (a) => { tone(a, { f: N(45), type: 'square', dur: 0.22, vol: 0.07, filter: 'lowpass', q: 900 }); tone(a, { f: N(44), type: 'square', at: 0.02, dur: 0.22, vol: 0.06, filter: 'lowpass', q: 900 }); },
      win: (a) => { [[60, 64, 67], [65, 69, 72], [67, 71, 74, 79]].forEach((ch, i) => ch.forEach((m) => tone(a, { f: N(m), type: 'triangle', at: i * 0.16, dur: 0.3, vol: 0.06 }))); },
    },
    nature: { // 숲: 새소리 / 나무 두드림
      ok: (a) => { tone(a, { f: 2200, f2: 3600, dur: 0.08, vol: 0.08 }); tone(a, { f: 2600, f2: 4200, at: 0.1, dur: 0.1, vol: 0.07 }); tone(a, { f: N(79), type: 'triangle', dur: 0.3, vol: 0.06 }); },
      no: (a) => { tone(a, { f: 220, f2: 120, type: 'triangle', dur: 0.18, vol: 0.22 }); noise(a, { dur: 0.08, vol: 0.06, filter: 'bandpass', f: 600 }); },
      win: (a) => { [76, 79, 83, 88].forEach((m, i) => tone(a, { f: N(m), type: 'triangle', at: i * 0.09, dur: 0.35, vol: 0.07 })); tone(a, { f: 2400, f2: 4000, at: 0.4, dur: 0.1, vol: 0.06 }); },
    },
    coast: {  // 바다: 물방울 / 낮은 파도
      ok: (a) => { tone(a, { f: 700, f2: 1700, dur: 0.12, vol: 0.18 }); tone(a, { f: N(88), at: 0.06, dur: 0.4, vol: 0.04 }); },
      no: (a) => { noise(a, { dur: 0.5, vol: 0.12, filter: 'lowpass', f: 300, f2: 1200 }); tone(a, { f: 160, f2: 110, dur: 0.35, vol: 0.08 }); },
      win: (a) => { [0, 0.12, 0.24].forEach((t, i) => tone(a, { f: 600 + i * 200, f2: 1600 + i * 300, at: t, dur: 0.12, vol: 0.14 })); noise(a, { at: 0.2, dur: 0.6, vol: 0.06, filter: 'highpass', f: 3000 }); },
    },
    reel: {   // 복수극 필름: 칼 뽑는 '스릉' / 둔탁한 타격 / 북 + 금관 찌르기
      ok: (a) => { noise(a, { dur: 0.16, vol: 0.10, filter: 'highpass', f: 2500, f2: 7000 }); tone(a, { f: 2350, f2: 2600, at: 0.05, dur: 0.6, vol: 0.05 }); tone(a, { f: 3520, at: 0.07, dur: 0.45, vol: 0.025 }); },
      no: (a) => { tone(a, { f: 110, f2: 38, dur: 0.35, vol: 0.32 }); noise(a, { dur: 0.12, vol: 0.18, filter: 'lowpass', f: 900 }); [52, 55, 58].forEach((m) => tone(a, { f: N(m), type: 'sawtooth', at: 0.04, dur: 0.4, vol: 0.035, filter: 'lowpass', q: 1100 })); },
      win: (a) => { tone(a, { f: 90, f2: 45, dur: 0.25, vol: 0.3 }); noise(a, { dur: 0.08, vol: 0.12, filter: 'bandpass', f: 1800 }); [[57, 61, 64], [58, 62, 65], [60, 64, 67, 72]].forEach((ch, i) => ch.forEach((m) => tone(a, { f: N(m), type: 'sawtooth', at: 0.12 + i * 0.13, dur: i === 2 ? 0.6 : 0.12, vol: 0.035, filter: 'lowpass', q: 2200 }))); },
    },
    matrix: { // 매트릭스: 디지털 블립 / 글리치 잡음
      ok: (a) => { [84, 91, 96].forEach((m, i) => tone(a, { f: N(m), type: 'sawtooth', at: i * 0.035, dur: 0.06, vol: 0.05, filter: 'bandpass', q: 3000 })); },
      no: (a) => { noise(a, { dur: 0.18, vol: 0.14, filter: 'bandpass', f: 1800, f2: 300 }); tone(a, { f: 70, type: 'sawtooth', dur: 0.25, vol: 0.07, filter: 'lowpass', q: 400 }); },
      win: (a) => { for (let i = 0; i < 8; i++) tone(a, { f: N(72 + ((i * 5) % 24)), type: 'square', at: i * 0.04, dur: 0.05, vol: 0.04, filter: 'bandpass', q: 2500 }); },
    },
  };
  const VIBES = {
    dear: { ok: [15, 40, 15], no: [60], win: [15, 30, 15, 30, 40] },
    mac: { ok: [10], no: [40, 30, 40], win: [10, 40, 10, 40, 10] },
    win: { ok: [20, 30, 20], no: [90], win: [20, 30, 20, 30, 60] },
    nature: { ok: [12, 20, 12], no: [50, 20, 30], win: [12, 20, 12, 20, 12, 20, 40] },
    coast: { ok: [8, 30, 8, 30, 8], no: [100], win: [10, 40, 20, 40, 40] },
    reel: { ok: [8, 20, 40], no: [120, 30, 60], win: [40, 60, 40, 60, 120] },
    matrix: { ok: [5, 15, 5, 15, 5], no: [30, 10, 30, 10, 60], win: [5, 10, 5, 10, 5, 10, 5, 10, 40] },
  };
  function play(ev) {
    const th = SOUNDS[theme()] ? theme() : 'dear';
    if (opt('sound')) { const a = ctx(); if (a) try { SOUNDS[th][ev](a); } catch (e) { /* 소리 실패는 무시 */ } }
    if (opt('haptic') && navigator.vibrate) try { navigator.vibrate(VIBES[th][ev]); } catch (e) { /* 무시 */ }
  }

  /* ---------- 진도 알림 ---------- */
  const TEXT = {
    matrix: { streak: (n) => `> STREAK x${n} // 연속 정답 ${n}`, half: () => '> PROGRESS 50% // 절반 통과', last: () => '> FINAL // 마지막 문항' },
    reel: { streak: (n) => `◆ ${n}연속 명중 — 아무도 막을 수 없다`, half: () => '◆ 인터미션 — 절반 통과', last: () => '◆ 최종장 — 마지막 문항' },
    _: { streak: (n) => `${n}연속 정답!`, half: () => '절반 왔어요!', last: () => '마지막 문항이에요' },
  };
  function toast(msg) {
    const el = document.createElement('div');
    el.className = 'fb-toast';
    el.textContent = msg;
    document.body.appendChild(el);
    requestAnimationFrame(() => el.classList.add('in'));
    setTimeout(() => { el.classList.remove('in'); setTimeout(() => el.remove(), 400); }, 1800);
  }
  let streak = 0; const told = {};
  function progress() {
    const v = document.getElementById('view'); if (!v) return null;
    const t = v.textContent; const m = t.match(/응답\s*(\d+)\s*\/\s*(\d+)/);
    return m ? { done: Number(m[1]), total: Number(m[2]), key: location.hash.split('/').slice(0, 3).join('/') } : null;
  }
  function grade(kind) {
    play(kind);
    const T = TEXT[theme()] || TEXT._;
    streak = kind === 'ok' ? streak + 1 : 0;
    if ([3, 5, 10, 15, 20].includes(streak) || (streak > 20 && streak % 10 === 0)) { setTimeout(() => { play('win'); toast(T.streak(streak)); }, 350); return; }
    const p = progress();
    if (!p || !p.total) return;
    const half = Math.ceil(p.total / 2);
    if (p.done === half && !told[p.key + 'h']) { told[p.key + 'h'] = 1; setTimeout(() => { play('win'); toast(T.half()); }, 350); }
    else if (p.done === p.total - 1 && !told[p.key + 'l']) { told[p.key + 'l'] = 1; setTimeout(() => toast(T.last()), 350); }
  }
  window.addEventListener('hashchange', () => { streak = 0; });
  window.FEEDBACK = { grade, play };
})();
