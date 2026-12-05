/* 채점 피드백: 테마마다 다른 소리 + 진동 + 진도 알림
   - 소리: Web Audio 로 직접 합성 (파일 없음). 설정 sound, 기본 켬
   - 진동: 안드로이드 navigator.vibrate 짧은 펄스(세지 않게, 여러 세기), 아이폰은 숨긴 switch 로 시스템 '톡'. 설정 haptic, 기본 켬
   - 조작 손맛: 버튼 탭·보기 고르기·다음/이전 문제마다 다른 진동+작은 틱 소리 (다음=약→강 또르륵)
   - 진도 알림: 연속 정답 3·5·10·15·20번, 풀이 절반·마지막 문항에서 테마 모양 알림 + 축하음
   pixel-ok.js 가 채점 순간 FEEDBACK.grade('ok' | 'no') 를 부른다. */
(function () {
  const root = document.documentElement;
  const theme = () => root.getAttribute('data-theme') || 'dear';
  const num = (k, d) => { try { const v = (window.THEME ? window.THEME.get() : {})[k]; return typeof v === 'number' ? v : d; } catch (e) { return d; } };
  const opt = (k) => { try { const s = window.THEME ? window.THEME.get() : {}; return s[k] !== false; } catch (e) { return true; } };
  let ac = null;
  function ctx() {
    if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; ac = new A(); }
    if (ac.state === 'suspended') ac.resume();
    if (!ac.__out) { ac.__out = ac.createGain(); ac.__out.connect(ac.destination); }
    const v = num('vol', 70);
    ac.__out.gain.value = v <= 0 ? 0 : Math.pow(v / 70, 1.4);   // 70% = 기본 크기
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
    node.connect(g); g.connect(a.__out || a.destination); o.start(t); o.stop(t + dur + 0.05);
  }
  function noise(a, { at = 0, dur = 0.2, vol = 0.12, filter = 'lowpass', f = 800, f2 = null }) {
    const t = a.currentTime + at, n = Math.floor(a.sampleRate * dur);
    const buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const s = a.createBufferSource(); s.buffer = buf;
    const bq = a.createBiquadFilter(); bq.type = filter; bq.frequency.setValueAtTime(f, t); if (f2) bq.frequency.exponentialRampToValueAtTime(f2, t + dur);
    const g = a.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(bq); bq.connect(g); g.connect(a.__out || a.destination); s.start(t); s.stop(t + dur);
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
  /* ---------- 진동: 세지 않게, 세기를 여러 단계로 ----------
     안드로이드: navigator.vibrate 짧은 펄스(최대 18ms)로 세기를 나눈다. 길이가 짧을수록 약하게 느껴진다.
     아이폰(사파리): 진동 API가 없어 숨긴 <input switch> 를 터치 순간 눌러 시스템 '톡'을 1번 낸다(iOS 17.4+).
     다음 문제 = 약→강 3번 '또르륵'(앞으로 넘어감), 이전 문제 = 강→약(뒤로), 보기 고르기 = 아주 짧은 딸깍. */
  const BASE = {
    tap:    [7],                         // 일반 버튼
    select: [5],                         // 보기 고르기(딸깍)
    toggle: [6],
    next:   [4, 24, 7, 24, 11],          // 약→강: 앞으로 넘어감
    prev:   [11, 24, 7, 24, 4],          // 강→약: 뒤로
    ok:     [9, 55, 14],                 // 톡-톡(뒤가 조금 셈)
    no:     [14, 45, 10, 45, 7],         // 셋, 점점 약하게
    win:    [6, 35, 8, 35, 11, 35, 16],  // 점점 세게 축하
  };
  // 테마마다 손맛을 조금씩: 배수(길이)와 간격 배수. 어떤 경우도 한 번에 18ms 를 넘지 않는다.
  const FEEL = { dear: [1, 1.2], mac: [.9, .8], win: [1, 1], nature: [.9, 1.3], coast: [.8, 1.5], ios: [.9, 1.1], reel: [1.2, .7], matrix: [.75, .6] };
  function vibPattern(th, ev) {
    const [k, g] = FEEL[th] || [1, 1], b = BASE[ev] || BASE.tap;
    const h = num('hap', 100) / 100, cap = Math.round(18 * Math.max(1, h));      // 설정 '진동 세기'(20~200%)
    return b.map((v, i) => (i % 2 ? Math.round(v * g) : Math.min(cap, Math.max(2, Math.round(v * k * h)))));
  }
  const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  let ticking = false;
  function iosTick() {                   // 사용자 터치 핸들러 안에서 동기로 불러야 한다
    if (ticking) return;                 // 숨긴 스위치 클릭이 다시 click 으로 잡혀 무한 반복되지 않게
    ticking = true;
    try {
      const lb = document.createElement('label');
      lb.setAttribute('aria-hidden', 'true');
      lb.style.cssText = 'position:fixed;left:-99px;top:0;width:1px;height:1px;opacity:0;pointer-events:none';
      const sw = document.createElement('input');
      sw.type = 'checkbox'; sw.setAttribute('switch', ''); sw.tabIndex = -1;
      lb.appendChild(sw); document.body.appendChild(lb);
      lb.dataset.fbTick = '1';
      lb.click(); lb.remove();
    } catch (e) { /* 무시 */ }
    ticking = false;
  }
  let lastBuzz = 0;
  function buzz(ev) {
    if (!opt('haptic')) return;
    const now = performance.now();
    if (now - lastBuzz < 35 && (ev === 'tap' || ev === 'select')) return;   // 연타 시 겹치지 않게
    lastBuzz = now;
    const th = theme();
    if (navigator.vibrate) { try { navigator.vibrate(vibPattern(th, ev)); } catch (e) { /* 무시 */ } }
    else if (isIOS) iosTick();
  }

  /* ---------- 조작 소리: 아이폰 키보드처럼 작고 짧은 '틱' ---------- */
  const TICK_F = { dear: 2600, mac: 3400, win: 2200, nature: 1900, coast: 2400, ios: 3200, reel: 3000, matrix: 4200 };
  function tick(a, { at = 0, f = 3000, dur = 0.006, vol = 0.14 } = {}) {
    const t = a.currentTime + at, n = Math.max(1, Math.floor(a.sampleRate * dur));
    const buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
    const s = a.createBufferSource(), hp = a.createBiquadFilter(), g = a.createGain();
    hp.type = 'highpass'; hp.frequency.value = f; g.gain.value = vol;
    s.buffer = buf; s.connect(hp); hp.connect(g); g.connect(a.__out || a.destination); s.start(t);
  }
  const UI_SOUND = {
    tap: (a, f) => tick(a, { f, vol: 0.10 }),
    select: (a, f) => { tick(a, { f: f * .9, vol: 0.14 }); tone(a, { f: f * .7, dur: 0.03, vol: 0.018 }); },
    toggle: (a, f) => tick(a, { f, vol: 0.12 }),
    // 다음: 짧은 바람 + 올라가는 두 번의 '또록' → 앞으로 넘어간 느낌
    next: (a, f) => { noise(a, { dur: 0.07, vol: 0.018, filter: 'highpass', f: 1500, f2: 4500 }); tick(a, { f: f * .8, vol: 0.12 }); tick(a, { at: 0.045, f: f * 1.1, vol: 0.10 });
      tone(a, { f: N(84), dur: 0.05, vol: 0.022 }); tone(a, { f: N(88), at: 0.045, dur: 0.07, vol: 0.022 }); },
    // 이전: 내려가는 두 번 → 뒤로
    prev: (a, f) => { noise(a, { dur: 0.07, vol: 0.016, filter: 'highpass', f: 4500, f2: 1500 }); tick(a, { f: f * 1.1, vol: 0.10 }); tick(a, { at: 0.045, f: f * .8, vol: 0.12 });
      tone(a, { f: N(88), dur: 0.05, vol: 0.02 }); tone(a, { f: N(84), at: 0.045, dur: 0.07, vol: 0.02 }); },
  };
  function ui(ev) {
    buzz(ev);
    if (!opt('sound') || !UI_SOUND[ev]) return;
    const a = ctx(); if (!a) return;
    try { UI_SOUND[ev](a, TICK_F[theme()] || 3000); } catch (e) { /* 무시 */ }
  }
  function play(ev) {
    const th = SOUNDS[theme()] ? theme() : 'dear';
    if (opt('sound')) { const a = ctx(); if (a) try { SOUNDS[th][ev](a); } catch (e) { /* 소리 실패는 무시 */ } }
    buzz(ev);
  }

  /* 화면 어디서든: 눌린 것의 종류를 보고 알맞은 손맛을 준다 (채점은 grade 가 따로 낸다) */
  document.addEventListener('click', (e) => {
    if (ticking || (e.target.closest && e.target.closest('[data-fb-tick]'))) return;
    const t = e.target.closest && e.target.closest('button, [role="button"], a.btn, input[type="checkbox"], input[type="radio"], .dm-ctx-item');
    if (!t || t.disabled) return;
    const d = t.dataset || {};
    if (d.next || d.pnext) ui('next');
    else if (d.prev || d.pprev) ui('prev');
    else if (d.choice || d.pick || t.classList.contains('choice')) ui('select');
    else if (t.type === 'checkbox' || t.type === 'radio' || t.getAttribute('aria-pressed') != null) ui('toggle');
    else ui('tap');
  }, true);
  // 설정에서 소리 크기·진동 세기를 움직이면 바로 맛보기
  let lastPrev = 0;
  document.addEventListener('input', (e) => {
    const k = e.target.dataset && e.target.dataset.k;
    if (k !== 'vol' && k !== 'hap') return;
    const now = performance.now(); if (now - lastPrev < 220) return; lastPrev = now;
    if (k === 'vol') { const a = opt('sound') && ctx(); if (a) tick(a, { f: TICK_F[theme()] || 3000, vol: 0.16 }); }
    else buzz('next');
  });
  // 키보드 ← → 로 문제를 넘길 때도 같은 손맛
  document.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (!document.querySelector('[data-pnext]')) return;   // 연습 화면만 ← → 로 넘긴다
    if (e.key === 'ArrowRight') ui('next'); else if (e.key === 'ArrowLeft') ui('prev');
  }, true);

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
  /* 총소리 진동(누아르 테마 전환): 발마다 길고 세게, 유리가 깨질 때 우르르. 안드로이드는 한 번에 패턴으로, 아이폰은 첫 발 '톡' 1번 */
  function shots(times, shatter) {
    if (!opt('haptic')) return;
    const h = Math.max(.5, num('hap', 100) / 100);
    if (navigator.vibrate) {
      const pat = [0]; let t = 0;
      times.forEach((at, i) => { const gap = i + 1 < times.length ? times[i + 1] - at : 1e9, d = Math.round(Math.min(110 * h, gap - 30)); pat.push(Math.max(0, at - t), d); t = at + d; });
      if (shatter) pat.push(Math.max(0, shatter - t), Math.round(70 * h), 40, Math.round(50 * h), 40, Math.round(30 * h));
      try { navigator.vibrate(pat); } catch (e) { /* 무시 */ }
    } else if (isIOS) iosTick();
  }
  window.FEEDBACK = { grade, play, ui, buzz, shots };
})();
