/* 데스크탑 모드 위젯: 시계·날씨(부산, Open-Meteo), 공식 한 줄, 한 문제 카드.
 * 바탕화면 오른쪽에 쌓이고, 머리줄을 끌어 옮길 수 있다(자리 저장). 우클릭 메뉴 "위젯 보이기/숨기기".
 * 모양은 styles-desktop.css 의 "위젯" 블록이 테마마다 다르게 입힌다. 폰 화면(760px 이하)에서는 숨긴다.
 */
(function () {
  const KEY = 'study-desk-widgets-v1';
  const W = 268, GAP = 12, M = 16;
  const desk = document.querySelector('.dm-desk');
  if (!desk) return;

  const load = () => { try { return Object.assign({ on: true, pos: {} }, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { return { on: true, pos: {} }; } };
  let st = load();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* 저장 불가 */ } };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const layer = document.createElement('div');
  layer.className = 'dm-widgets';
  desk.insertBefore(layer, desk.firstChild);

  function make(id, title, body) {
    const el = document.createElement('section');
    el.className = 'dm-wg dm-wg-' + id;
    el.dataset.wg = id;
    el.innerHTML = '<header class="dm-wg-h"><span class="dm-wg-t">' + title + '</span><span class="dm-wg-ctl"><button type="button" class="dm-wg-m" data-wact="min" aria-label="최소화" title="최소화 (제목줄만 남김)">_</button><button type="button" class="dm-wg-m" data-wact="max" aria-label="최대화" title="최대화 (제목줄 더블클릭)">□</button><button type="button" class="dm-wg-x" aria-label="이 위젯 끄기" title="이 위젯 끄기 (바탕화면 우클릭 메뉴에서 다시 켬)">×</button></span></header><div class="dm-wg-b">' + body + '</div>';
    el.insertAdjacentHTML('beforeend', ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'].map((d) => '<span class="dm-wg-rz dm-wg-rz-' + d + '" data-d="' + d + '" aria-hidden="true" title="끌어서 크기 조절 · 두 번 눌러 원래 크기"></span>').join(''));
    layer.appendChild(el);
    return el;
  }

  /* ---------- 1. 시계·날씨 ---------- */
  const clock = make('clock', '시계 · 날씨', '<div class="wg-time"></div><div class="wg-date"></div>'
    + '<div class="wg-wx"><span class="wg-wx-ico"></span><span class="wg-wx-t">--°</span><span class="wg-wx-d">날씨 불러오는 중…</span></div>');
  const WX = { 0: ['맑음', 'sun'], 1: ['대체로 맑음', 'sun'], 2: ['구름 조금', 'part'], 3: ['흐림', 'cloud'], 45: ['안개', 'fog'], 48: ['안개', 'fog'],
    51: ['이슬비', 'rain'], 53: ['이슬비', 'rain'], 55: ['이슬비', 'rain'], 61: ['비', 'rain'], 63: ['비', 'rain'], 65: ['강한 비', 'rain'],
    66: ['어는 비', 'rain'], 67: ['어는 비', 'rain'], 71: ['눈', 'snow'], 73: ['눈', 'snow'], 75: ['많은 눈', 'snow'], 77: ['싸락눈', 'snow'],
    80: ['소나기', 'rain'], 81: ['소나기', 'rain'], 82: ['강한 소나기', 'rain'], 85: ['눈보라', 'snow'], 86: ['눈보라', 'snow'], 95: ['뇌우', 'storm'], 96: ['뇌우', 'storm'], 99: ['뇌우', 'storm'] };
  const ICO = {
    sun: '<circle cx="12" cy="12" r="4.5" fill="currentColor"/><g stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/></g>',
    moon: '<path d="M15.5 3a8.5 8.5 0 1 0 5.5 14.5A7 7 0 0 1 15.5 3z" fill="currentColor"/>',
    cloud: '<path d="M7 19a4.5 4.5 0 0 1-.6-9A6 6 0 0 1 18 9.5 4.8 4.8 0 0 1 17.5 19z" fill="currentColor"/>',
    part: '<circle cx="8" cy="8" r="3.6" fill="currentColor" opacity=".75"/><path d="M8.5 20a4 4 0 0 1-.5-8 5.4 5.4 0 0 1 10.4-.8A4.3 4.3 0 0 1 18 20z" fill="currentColor"/>',
    rain: '<path d="M7 15a4.5 4.5 0 0 1-.6-9A6 6 0 0 1 18 5.5 4.8 4.8 0 0 1 17.5 15z" fill="currentColor"/><g stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M8 18l-1 3M12.5 18l-1 3M17 18l-1 3"/></g>',
    snow: '<path d="M7 15a4.5 4.5 0 0 1-.6-9A6 6 0 0 1 18 5.5 4.8 4.8 0 0 1 17.5 15z" fill="currentColor"/><g fill="currentColor"><circle cx="8" cy="19" r="1.3"/><circle cx="12.5" cy="21" r="1.3"/><circle cx="17" cy="19" r="1.3"/></g>',
    storm: '<path d="M7 14a4.5 4.5 0 0 1-.6-9A6 6 0 0 1 18 4.5 4.8 4.8 0 0 1 17.5 14z" fill="currentColor"/><path d="M13 13l-3 5h3l-2 5 5-7h-3l2-3z" fill="currentColor"/>',
    fog: '<g stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M3 8h18M5 12h14M3 16h18M7 20h10"/></g>'
  };
  const svg = (k) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + (ICO[k] || ICO.cloud) + '</svg>';
  function tickClock() {
    const d = new Date();
    clock.querySelector('.wg-time').textContent = (d.getHours() < 12 ? '오전 ' : '오후 ') + (d.getHours() % 12 || 12) + ':' + String(d.getMinutes()).padStart(2, '0');
    clock.querySelector('.wg-date').textContent = d.toLocaleDateString('ko-KR', { month: 'long', day: 'numeric', weekday: 'long' });
  }
  function showWx(w) {
    const [txt, ico] = WX[w.code] || ['날씨', 'cloud'];
    clock.querySelector('.wg-wx-ico').innerHTML = svg(!w.day && (ico === 'sun') ? 'moon' : ico);
    clock.querySelector('.wg-wx-ico').dataset.k = ico;
    clock.querySelector('.wg-wx-t').textContent = Math.round(w.t) + '°';
    clock.querySelector('.wg-wx-d').textContent = '부산 · ' + txt + ' · 최고 ' + Math.round(w.hi) + '° / 최저 ' + Math.round(w.lo) + '°';
  }
  async function loadWx() {
    const WK = 'study-desk-wx-v1';
    try { const c = JSON.parse(localStorage.getItem(WK)); if (c && Date.now() - c.at < 30 * 60 * 1000) { showWx(c.w); return; } } catch (e) { /* 캐시 없음 */ }
    try {
      const r = await fetch('https://api.open-meteo.com/v1/forecast?latitude=35.1796&longitude=129.0756&current=temperature_2m,weather_code,is_day&daily=temperature_2m_max,temperature_2m_min&timezone=Asia%2FSeoul&forecast_days=1');
      const j = await r.json();
      const w = { t: j.current.temperature_2m, code: j.current.weather_code, day: j.current.is_day === 1, hi: j.daily.temperature_2m_max[0], lo: j.daily.temperature_2m_min[0] };
      localStorage.setItem(WK, JSON.stringify({ at: Date.now(), w }));
      showWx(w);
    } catch (e) { clock.querySelector('.wg-wx-d').textContent = '날씨를 불러오지 못했어요'; }
  }

  /* ---------- 2. 공식 한 줄 ---------- */
  const FORMULAS = [
    ['전력', 'P = V × I', '전력(W) = 전압(V) × 전류(A)'],
    ['옴의 법칙', 'V = I × R', '전압 = 전류 × 저항'],
    ['직렬 저항', 'R = R₁ + R₂ + …', '직렬은 저항을 그대로 더한다'],
    ['병렬 저항', '1/R = 1/R₁ + 1/R₂', '병렬 합성저항은 가장 작은 저항보다 작다'],
    ['압축비', 'ε = (Vc + Vs) / Vc', 'Vc 연소실 체적, Vs 행정 체적'],
    ['배기량', 'V = π/4 × D² × L × N', 'D 실린더 지름, L 행정, N 실린더 수'],
    ['제동마력', 'PS = 2πTN / (60 × 75)', 'T 토크(kgf·m), N 회전수(rpm)'],
    ['축출력', 'kW = T × N / 9549', 'T 토크(N·m), N 회전수(rpm)'],
    ['피스톤 평균속도', 'Vp = 2LN / 60', 'L 행정(m), N 회전수(rpm) → m/s'],
    ['체적효율', 'ηv = 실제 흡입량 / 이론 흡입량', '과급하면 100%를 넘을 수 있다'],
    ['기어비(변속비)', 'i = 피동 잇수 / 구동 잇수', '감속하면 토크가 기어비만큼 커진다'],
    ['총감속비', 'i = 변속비 × 종감속비', '바퀴 회전수 = 엔진 회전수 / 총감속비'],
    ['차속', 'V = πDN × 60 / (i × 1000)', 'D 바퀴 지름(m), N 엔진 rpm → km/h'],
    ['구동력', 'F = T × i × η / r', 'r 바퀴 유효 반지름'],
    ['구름저항', 'Rr = μr × W', 'μr 구름저항계수, W 차량 중량'],
    ['공기저항', 'Ra = μa × A × V²', 'A 앞면 투영면적, V 속도'],
    ['구배저항', 'Rg = W × sinθ', '언덕 경사각 θ'],
    ['제동거리', 'S = V² / (2μg)', '속도의 제곱에 비례한다'],
    ['정지거리', '정지거리 = 공주거리 + 제동거리', '공주거리 = 속도 × 반응시간'],
    ['최소회전반경', 'R = L / sinα + r', 'L 축간거리, α 바깥 바퀴 조향각, r 킹핀 오프셋'],
    ['파스칼 원리', 'F₂ = F₁ × A₂ / A₁', '면적비만큼 힘이 커진다'],
    ['축전지 용량', 'Ah = A × h', '20시간율 용량이 기준'],
    ['축전지 직렬', '전압 합, 용량 같음', '12V 2개 직렬 = 24V'],
    ['축전지 병렬', '전압 같음, 용량 합', '12V 60Ah 2개 병렬 = 12V 120Ah'],
    ['발열량', 'H = 0.24 I²Rt (cal)', '줄의 법칙'],
    ['점화 1차', 'L × di/dt = 자기유도 전압', '1차 전류 차단 순간 고전압 유도'],
    ['캠각(드웰각)', '드웰 % = 드웰각 / (360/실린더수) × 100', '점화코일 통전 시간 비율'],
    ['열효율(오토)', 'η = 1 − (1/ε)^(k−1)', '압축비가 클수록 효율이 높다'],
    ['공연비', '이론 공연비 14.7 : 1', '람다(λ) = 실제 공연비 / 14.7'],
    ['연료소비율', 'be = 연료량(g/h) / 출력(kW)', '작을수록 연비가 좋다'],
    ['타이어 호칭', '205/55 R16', '폭 205mm, 편평비 55%, 레이디얼, 림 16인치'],
    ['토크 환산', '1 kgf·m = 9.8 N·m', '1 PS = 0.7355 kW']
  ];
  const fwg = make('formula', '공식 한 줄', '<div class="wg-f-name"></div><div class="wg-f-eq"></div><div class="wg-f-note"></div>'
    + '<div class="wg-row"><span class="wg-f-n"></span><button type="button" class="wg-btn" data-act="fprev" aria-label="이전 공식">◀</button><button type="button" class="wg-btn" data-act="fnext" aria-label="다음 공식">▶</button></div>');
  const dayNo = Math.floor((Date.now() + 9 * 3600e3) / 864e5);
  let fi = dayNo % FORMULAS.length;
  function showF() {
    const f = FORMULAS[(fi + FORMULAS.length) % FORMULAS.length];
    fwg.querySelector('.wg-f-name').textContent = f[0];
    fwg.querySelector('.wg-f-eq').textContent = f[1];
    fwg.querySelector('.wg-f-note').textContent = f[2];
    fwg.querySelector('.wg-f-n').textContent = ((fi % FORMULAS.length + FORMULAS.length) % FORMULAS.length + 1) + ' / ' + FORMULAS.length;
  }

  /* ---------- 3. 한 문제 카드 (오답·북마크 먼저, 없으면 무작위) ---------- */
  const qwg = make('quiz', '한 문제 카드', '<div class="wg-q-meta"></div><div class="wg-q-text">문제 불러오는 중…</div><ol class="wg-q-ch"></ol><div class="wg-q-ex" hidden></div>'
    + '<div class="wg-row"><span class="wg-q-res"></span><button type="button" class="wg-btn" data-act="qnext">다음 문제 ▶</button></div>');
  let QS = null, cur = null;
  async function ensureQs() {
    if (QS) return QS;
    try { QS = await (await fetch('data/questions.json')).json(); } catch (e) { QS = []; }
    return QS;
  }
  async function nextQ() {
    const qs = await ensureQs();
    if (!qs.length) { qwg.querySelector('.wg-q-text').textContent = '문제를 불러오지 못했어요'; return; }
    let pool = [], src = '무작위';
    try {
      const cbt = window.STUDY.load().cbt;
      const ids = new Set(Object.keys(cbt.wrongIds || {}));
      pool = qs.filter((q) => ids.has(q.id)); src = '오답';
      if (!pool.length) { const b = new Set(Object.keys(cbt.bookmarks || {})); pool = qs.filter((q) => b.has(q.id)); src = '북마크'; }
    } catch (e) { /* 기록 없음 */ }
    if (!pool.length) { pool = qs; src = '무작위'; }
    let q = pool[Math.floor(Math.random() * pool.length)];
    if (cur && pool.length > 1 && q.id === cur.id) q = pool[(pool.indexOf(q) + 1) % pool.length];
    cur = q;
    qwg.querySelector('.wg-q-meta').textContent = src + ' · ' + q.exam_no + '회 ' + q.q_no + '번';
    qwg.querySelector('.wg-q-text').textContent = q.question;
    qwg.querySelector('.wg-q-ch').innerHTML = q.choices.map((c, i) => '<li><button type="button" class="wg-ch" data-i="' + (i + 1) + '"><b>' + (i + 1) + '</b><span>' + esc(c) + '</span></button></li>').join('');
    const ex = qwg.querySelector('.wg-q-ex'); ex.hidden = true; ex.textContent = '';
    qwg.querySelector('.wg-q-res').textContent = '';
    qwg.classList.remove('done');
  }
  function pick(n) {
    if (!cur || qwg.classList.contains('done')) return;
    qwg.classList.add('done');
    const ok = n === cur.answer;
    try {   // 단원·오답 풀이와 같은 기록(attempts·wrongIds)에 남겨서 풀이 수·오답·정답 집계에 함께 센다
      const S = window.STUDY, c = S.load().cbt, prev = c.attempts[cur.id] || {};
      c.attempts[cur.id] = { selected: n, correct: ok, ts: Date.now(), srs: S.normSrs(prev.srs) };
      if (ok) delete c.wrongIds[cur.id]; else c.wrongIds[cur.id] = true;
      S.save();
    } catch (e) { /* 기록 저장 불가 */ }
    qwg.querySelectorAll('.wg-ch').forEach((b) => {
      const i = Number(b.dataset.i);
      b.disabled = true;
      if (i === cur.answer) b.classList.add('ok');
      else if (i === n) b.classList.add('no');
    });
    qwg.querySelector('.wg-q-res').textContent = ok ? '✓ 맞았어요' : '✗ 정답 ' + cur.answer + '번';
    qwg.querySelector('.wg-q-res').dataset.ok = ok ? '1' : '0';
    const ex = qwg.querySelector('.wg-q-ex'); ex.textContent = cur.explanation || ''; ex.hidden = !cur.explanation;
    try { if (window.FEEDBACK && window.FEEDBACK.play) window.FEEDBACK.play(ok ? 'ok' : 'no'); } catch (e) { /* 피드백 없음 */ }
  }

  /* ---------- 4. 엔진 3D (three.js, 처음 보일 때 불러옴) ---------- */
  const ewg = make('engine', '엔진 3D', '<div class="wg-e-tabs">' + ['I2', 'I3', 'I4', 'VT', 'I5', 'I6', 'BM6', 'I8', 'V2', 'V4', 'DV4', 'DV4R', 'V4T', 'V4N', 'VR6', 'V6', 'MB6', 'AU6', 'LX6', 'NV6', 'NV25', 'V8', 'V10', 'V12', 'B4', 'B6', 'W12', 'W16', 'R2', 'FP8', 'P2', 'D4', 'PD20', 'PD16', 'RD15', 'RD20', 'HY4', 'S2', 'RAD', 'OP'].map((n) => { const T = { V4: ['V4', '포르쉐 919식 90° V4 · DOHC · 터보 · MGU-K'], V4T: ['60°V4', '포드 타우누스식 60° V4 · 밸런스 샤프트'], V4N: ['협각V4', '란치아 풀비아식 협각 V4'], VR6: ['VR6', '폭스바겐식 협각 V6'], B4: ['수평4', '수평대향(박서) 4기통'], B6: ['수평6', '포르쉐 911식 수평대향 6기통'], W12: ['W12', '폭스바겐 W12 (VR6 × 2)'], W16: ['W16', '부가티 W16 (VR8 × 2)'], R2: ['로터리', '마쓰다 13B 2로터 방켈'], FP8: ['플랫V8', '페라리 458·GT350식 플랫플레인 V8 (크랭크 0·180·180·0°)'], P2: ['270°I2', '야마하 CP2식 270° 크랭크 병렬2기통'], D4: ['디젤I4', '커먼레일 터보 디젤 직렬4 (압축 착화)'], PD20: ['푸조DW10', '푸조·시트로엥 DW10 2.0 HDi 직렬4 디젤 (85×88mm)'], PD16: ['푸조DV6', '푸조·시트로엥 DV6 1.6 HDi 직렬4 디젤 (75×88.3mm)'], RD15: ['르노K9K', '르노 K9K 1.5 dCi 직렬4 디젤 (76×80.5mm) · 르노삼성 QM3'], RD20: ['르노M9R', '르노 M9R 2.0 dCi 직렬4 디젤 (84×90mm) · 르노삼성 QM5'], HY4: ['하이브리드', '프리우스식 애트킨슨 사이클 하이브리드 직렬4'], S2: ['2행정', '2행정 단기통 (스쿠터·예초기) · 크랭크 1회전에 1폭발'], RAD: ['성형9', '9기통 성형(레이디얼) 항공기 엔진'], OP: ['대향피스톤', '융커스식 대향 피스톤 2행정 디젤'], VT: ['VTEC', '혼다 B16B 직렬4 DOHC VTEC (시빅 타입R EK9)'], BM6: ['BMW6', 'BMW B58 직렬6 (BMW는 양산 V6 없음)'], MB6: ['벤츠V6', '메르세데스-벤츠 M276 60° V6'], AU6: ['아우디V6', '아우디 EA839 3.0 TFSI 90° V6'], LX6: ['렉서스V6', '렉서스 2GR-FSE 60° V6'], NV25: ['G25', '인피니티 G25 · 닛산 VQ25HR 60° V6 (2.5L) — 4,500rpm부터 듀얼 흡기·가변밸브'], NV6: ['닛산VQ', '닛산 VQ35DE 60° V6 (SM7 노바 3.5)'], I2: ['I2', '피아트 트윈에어식 병렬 2기통'], I8: ['I8', '직렬 8기통'], DV4: ['두카티V4', '두카티 파니갈레 V4 1,103cc'], DV4R: ['V4R', '두카티 파니갈레 V4R 998cc'] }[n] || [n, '']; return '<button type="button" class="wg-btn wg-e-tab' + (n === 'V8' ? ' on' : '') + '" data-eng="' + n + '" aria-pressed="' + (n === 'V8') + '"' + (T[1] ? ' title="' + T[1] + '"' : '') + '>' + T[0] + '</button>'; }).join('') + '</div>'
    + '<div class="wg-e-view"><span class="wg-e-hint">끌어서 돌리기 · 휠로 확대</span></div>'
    + '<div class="wg-e-info"></div><a class="wg-e-wiki" href="#/carwiki/e/V8" title="Car Wiki에서 이 엔진을 쓴 차량 보기">📖 Car Wiki: 이 엔진 차량</a><div class="wg-e-order"></div><div class="wg-e-leg"></div><p class="wg-e-note"></p><details class="wg-e-more wg-e-vq" hidden><summary>VQ25·VQ35 가이드 · SM7 노바 2.5 vs 3.5 정비 팩트체크</summary><div class="vq-body">' + (window.VQ_GUIDE_HTML || '') + '</div></details><details class="wg-e-more"><summary>더보기 · 스로틀을 끝까지 열어도 최대 마력이 안 나오는 이유</summary>'
    + '<p>이 위젯의 엔진은 차에 연결되지 않은 채 중립으로 공회전하는 엔진과 같아요.</p><ol>'
    + '<li><b>버티는 짐이 없어요.</b> 출력은 엔진이 바퀴 같은 무게를 이겨낼 때 나와요. 짐이 없으면 회전이 올라가는 동안만 힘을 쓰고, 목표 회전수에 닿으면 그 회전을 유지할 만큼만 연료를 써요. 실제 차도 주차한 채 가속 페달을 밟으면 최대 마력이 나오지 않아요. 최대 마력은 다이노(차대 동력계)에서 짐을 걸고 재야 나와요.</li>'
    + '<li><b>최대 마력은 정해진 회전수에서만 나와요.</b> 예를 들어 B16B는 8,200rpm에서 182마력이에요. 그보다 낮거나 높으면 출력이 줄어들어요.</li>'
    + '<li><b>위젯은 이렇게 계산해요.</b><ul><li>회전이 올라가는 동안: 그 회전수에서 낼 수 있는 최대치(풀 출력)</li><li>목표 회전수에 도달한 뒤: 스로틀 개도에 따라 최대치의 6~56%</li><li>리미터에 닿으면: 연료가 끊겨 0마력</li></ul>그래서 스로틀을 끝까지 열면 오르는 순간에는 최대 마력 근처까지 갔다가, 리미터에 닿으면 0과 그 사이를 오가요.</li></ol></details>'
    + '<div class="wg-e-gauge"><svg class="wg-e-tacho" viewBox="0 0 120 120" role="img" aria-label="회전계"></svg><div class="wg-e-gi"><b class="wg-e-gr">0</b><span>r/min</span><span class="wg-e-hp"><b class="wg-e-hpn">0</b> 마력 <i class="wg-e-hpm"></i></span><small class="wg-e-cmp"></small><em class="wg-e-tl"></em></div></div>'
    + '<div class="wg-row wg-e-ctl"><label title="스로틀: 목표 회전수">스로틀 <input type="range" class="wg-e-rpm" min="650" max="6800" step="50" value="650" aria-label="엔진 회전수"></label><span class="wg-e-rv">650</span>'
    + '<button type="button" class="wg-btn" data-act="epause" aria-label="멈춤/재생">❚❚</button><button type="button" class="wg-btn" data-act="estep" aria-label="30도 돌리기">▶|</button></div>'
    + '<div class="wg-row wg-e-ctl"><label title="화면 속 엔진이 실제 회전 속도의 몇 %로 도는지">속도 <input type="range" class="wg-e-spd" min="0" max="100" step="1" value="100" aria-label="화면 속도 비율"></label><span class="wg-e-rv wg-e-sv">100%</span></div>'
    + '<div class="wg-row wg-e-ctl"><label>단면 <input type="range" class="wg-e-cut" min="0" max="100" step="1" value="0" aria-label="단면 깊이"></label><span class="wg-e-rv wg-e-cv">0</span><button type="button" class="wg-btn wg-e-shell" data-act="esnd" aria-pressed="false" title="엔진 소리 켜기/끄기 (설정의 소리 크기를 따름)"><i class="wg-snd-i" aria-hidden="true"></i><span class="wg-snd-t">소리 OFF</span></button><button type="button" class="wg-btn wg-e-shell" data-act="eshell" aria-pressed="false" title="실린더 블록·크랭크케이스 외피를 반투명으로 보기">외피</button></div>'
    + '<div class="wg-row wg-e-ctl"><button type="button" class="wg-btn wg-e-shell" data-act="eexp" aria-pressed="false" title="헤드·피스톤·로드·크랭크가 떠올라 펼쳐지고 이름표가 붙어요. 부품을 누르면 역할과 정비 기준이 나와요">분해</button>'
    + '<button type="button" class="wg-btn wg-e-shell on" data-act="edamp" aria-pressed="true" title="크랭크 풀리의 고무 댐퍼 켜기/끄기: 긴 크랭크(I8 등)는 댐퍼가 없으면 높은 회전에서 비틀림 공진이 커져요">댐퍼 ON</button>'
    + '<label class="wg-e-cmpl" title="같은 회전수에서 두 엔진의 진동과 소리를 나란히 비교">비교 <select class="wg-e-cmpsel" aria-label="비교할 엔진"><option value="">끄기</option></select></label>'
    + '<button type="button" class="wg-btn wg-e-shell" data-act="eab" aria-pressed="false" hidden title="소리를 어느 쪽 엔진에서 낼지 바꿔요">소리 A</button></div>'
    + '<div class="wg-row wg-e-ctl"><button type="button" class="wg-btn wg-e-shell" data-act="edyno" aria-pressed="false" title="다이노(차대 동력계): 브레이크로 부하를 걸고 스로틀을 끝까지 연 상태">다이노 모드</button><span class="wg-e-dyst">켜면 다이노 창이 따로 열려요</span></div>');
  /* ---------- 5. 다이노 측정 창 (다이노 모드일 때만 보임) ---------- */
  const dwg = make('dyno', '다이노 측정', '<div class="wg-d-live"><span><small>회전수</small><b class="wg-d-r">0</b><i>rpm</i></span><span class="dl-hp"><small>출력</small><b class="wg-d-h">0</b><i>마력</i></span><span class="dl-nm"><small>토크</small><b class="wg-d-n">0</b><i>N·m</i></span><span><small>출력</small><b class="wg-d-k">0</b><i>kW</i></span></div>'
    + '<div class="wg-d-gw"><svg class="wg-e-dg" viewBox="0 0 480 260" role="img" aria-label="다이노 출력·토크 그래프"></svg><div class="wg-d-tip" hidden></div></div>'
    + '<p class="wg-e-ds">측정을 누르면 풀 스로틀 출력 곡선을 그려요.</p>'
    + '<div class="wg-d-acc"><p class="wg-d-veh"></p><div class="wg-d-run"><span><small>속도</small><b class="da-v">0</b><i>km/h</i></span><span><small>시간</small><b class="da-t">0.00</b><i>초</i></span><span><small>단수</small><b class="da-g">-</b></span><span><small>회전수</small><b class="da-r">-</b><i>rpm</i></span></div>'
    + '<div class="wg-row"><button type="button" class="wg-btn" data-act="e100" title="정지에서 풀 스로틀로 0→100 km/h">제로백 0→100</button><button type="button" class="wg-btn" data-act="e200" title="정지에서 풀 스로틀로 0→200 km/h">제로이백 0→200</button></div><p class="wg-d-accres">버튼을 누르면 정지에서 풀 스로틀로 가속해요.</p></div>'
    + '<div class="wg-row wg-d-ctl"><span class="wg-d-eng"></span><button type="button" class="wg-btn" data-act="erun" title="풀 스로틀로 낮은 회전부터 리미터까지 올리며 출력 측정">측정</button><button type="button" class="wg-btn" data-act="epdf" disabled title="그래프와 수치를 PDF로 저장">PDF</button></div>');
  dwg.hidden = true;
  // 저장된 크기: 엔진은 [너비, 3D 화면 높이], 나머지는 [너비, 위젯 높이]
  const ENG_VIEW_DEF = 250, ENG_VIEW_MAX = 300;   // 3D 화면 기본·최대 높이(px)
  const sizeOne = (el) => {
    const z = (st.size || {})[el.dataset.wg];
    el.style.width = z ? z[0] + 'px' : '';
    if (el === ewg) engView.style.height = (z ? Math.min(z[1], ENG_VIEW_MAX) : ENG_VIEW_DEF) + 'px';   // 3D 화면은 밑의 조작창이 함께 보이도록 낮게 둔다
    else { el.style.height = z ? z[1] + 'px' : ''; el.classList.toggle('dm-wg-sized', !!z); }
  };
  const sizeEng = () => document.querySelectorAll('.dm-widgets .dm-wg').forEach(sizeOne);
  let eng = null, engLoading = false, eng2 = null, view2 = null, engM = null, abSnd = 'A';
  let ENG = null;
  const rpmEl = ewg.querySelector('.wg-e-rpm');
  // 원형 타코미터: 240° 눈금(1,000rpm 큰 눈금·숫자, 500 작은 눈금), 레드존 호, 바늘은 실제 rpm
  const tacho = ewg.querySelector('.wg-e-tacho');
  let gMax = 8000, lastTxt = '', lastHp = -1, dial = null, veh = null, vehName = '';
  import(new URL('js/cluster.js?v=3', document.baseURI).href).then((c) => { dial = c.needle(tacho); });
  import(new URL('js/vehicle.js?v=8', document.baseURI).href).then((m) => { veh = m.cluster(ewg.querySelector('.wg-e-gauge'), tacho); if (ENG) veh.engine(vehName, ENG); accVeh(); });
  const ang = (v) => (150 + 240 * Math.min(1.02, v / gMax)) * Math.PI / 180;
  const pt = (v, r) => [60 + r * Math.cos(ang(v)), 60 + r * Math.sin(ang(v))].map((x) => x.toFixed(2));
  function drawTacho(e) {
    gMax = Math.ceil(e.lim / 1000) * 1000;
    const big = gMax > 10000 ? 2000 : 1000, arc = (a, b, r) => { const [x1, y1] = pt(a, r), [x2, y2] = pt(b, r); return 'M' + x1 + ' ' + y1 + 'A' + r + ' ' + r + ' 0 ' + (240 * (b - a) / gMax > 180 ? 1 : 0) + ' 1 ' + x2 + ' ' + y2; };
    let h = '<circle class="tc-face" cx="60" cy="60" r="57"/><path class="tc-red" d="' + arc(e.red, gMax, 47) + '"/>';
    for (let i = 1; i < gMax / big * 10; i++) {   // 잔눈금
      if (i % 5) { const v = i * big / 10, [x1, y1] = pt(v, 47), [x2, y2] = pt(v, 50); h += '<line class="tc-fn' + (v >= e.red ? ' tc-rd' : '') + '" x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '"/>'; }
    }
    for (let v = 0; v <= gMax; v += big / 2) {
      const major = v % big === 0, [x1, y1] = pt(v, major ? 40 : 44), [x2, y2] = pt(v, 50);
      h += '<line class="' + (major ? 'tc-mj' : 'tc-mn') + (v >= e.red ? ' tc-rd' : '') + '" x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '"/>';
      if (major) { const [tx, ty] = pt(v, 31); h += '<text class="tc-n' + (v >= e.red ? ' tc-rd' : '') + '" x="' + tx + '" y="' + ty + '">' + v / 1000 + '</text>'; }
    }
    h += '<text class="tc-u" x="60" y="84">×1000</text><g class="tc-nd"><path class="tc-pin" d="M47 57.9L60 57.6L105 59.5L105 60.5L60 62.4L47 62.1Z"/><circle class="tc-cap" cx="60" cy="60" r="7.5"/><circle class="tc-dot" cx="60" cy="60" r="2.6"/></g><path class="tc-glass" d="M13 47A49 49 0 0 1 107 47Q86 33 60 36Q32 39 13 47Z"/>';
    tacho.innerHTML = h;
  }
  let dLive = 0;
  function onRpm(r, cut, x) {   // 엔진 loop 가 매 프레임 실제 rpm 을 알려 준다
    if (!ENG) return;
    if (!dwg.hidden && x) { const t = performance.now(); if (t - dLive > 90) { dLive = t; const f = (v) => Math.round(v).toLocaleString('ko-KR');
      dwg.querySelector('.wg-d-r').textContent = f(r); dwg.querySelector('.wg-d-h').textContent = f(x.hp); dwg.querySelector('.wg-d-n').textContent = (r > 1 ? x.hp * 7023.5 / r : 0).toFixed(1); dwg.querySelector('.wg-d-k').textContent = (x.hp * 0.7355).toFixed(1); } }
    if (veh && eng) eng.setDrive(veh.update(r, ewg.classList, +rpmEl.value, x && x.k) ?? null);
    if (dial) dial.set(150 + 240 * Math.min(1.02, r / gMax));
    if (x) { const h = Math.round(x.hp); if (h !== lastHp) { lastHp = h; ewg.querySelector('.wg-e-hpn').textContent = h.toLocaleString('ko-KR'); ewg.querySelector('.wg-e-hpm').textContent = '/ 최대 ' + x.max.toLocaleString('ko-KR') + (x.vtec === null ? '' : x.vtec ? ' · ' + (x.vtecName || 'VTEC') + ' 작동' : x.vtecName ? ' · 저속 영역' : ' · 저속 캠'); ewg.classList.toggle('e-vtec', !!x.vtec); } }
    const red = r >= ENG.red, txt = Math.round(r / 10) * 10;
    if (txt + '' + red + cut !== lastTxt) {
      lastTxt = txt + '' + red + cut;
      const rs = r / 60, vs = rs * spdPct / 100;   // 실제·화면 회전수(초당)
      ewg.querySelector('.wg-e-cmp').textContent = '실제 ' + rs.toFixed(rs < 100 ? 1 : 0) + '회전/초 · 화면 ' + vs.toFixed(vs < 10 ? 1 : 0) + ' (' + spdPct + '%)';
      ewg.querySelector('.wg-e-gr').textContent = txt.toLocaleString('ko-KR');
      ewg.querySelector('.wg-e-tl').textContent = cut ? '리미터 · 연료 차단' : red ? '레드존' : '레드 ' + ENG.red.toLocaleString('ko-KR');
      ewg.classList.toggle('e-red', red); ewg.classList.toggle('e-lim', cut);
    }
  }
  // 화면 속도 비율: 슬라이더 0~100 을 1%~100% 로그 눈금으로(기본 4% = 실제의 1/25)
  const spdEl = ewg.querySelector('.wg-e-spd');
  let spdPct = 4;
  function spd() {
    const v = Number(spdEl.value);
    spdPct = v <= 0 ? 1 : Math.round(Math.pow(10, v / 50) * 10) / 10;
    if (spdPct >= 10) spdPct = Math.round(spdPct);
    ewg.querySelector('.wg-e-sv').textContent = spdPct + '%';
    spdEl.title = '화면 = 실제의 ' + spdPct + '%' + (spdPct < 100 ? ' (1/' + Math.round(100 / spdPct) + ' 슬로모션)' : ' (실제 속도)');
    lastTxt = '';
    if (eng && eng.setSpeed) eng.setSpeed(spdPct);
    if (eng2) eng2.setSpeed(spdPct);
  }
  spdEl.addEventListener('input', spd);
  function tach() {   // 스로틀 슬라이더
    const v = Number(rpmEl.value);
    ewg.querySelector('.wg-e-rv').textContent = v.toLocaleString('ko-KR');
    if (eng) eng.setRpm(v);
    if (eng2) eng2.setRpm(v);
  }
  // ── 다이노: 측정점 받아 그래프 그리기 · PDF 내보내기
  let dyPts = [], dyDone = false, dyMeta = null, dyGeo = null;
  const dyPeak = () => { let ph = dyPts[0], pt = dyPts[0]; dyPts.forEach((p) => { if (p.hp > ph.hp) ph = p; if (p.nm > pt.nm) pt = p; }); return { ph, pt }; };
  const nice = (v) => { const e = Math.pow(10, Math.floor(Math.log10(v))), f = v / e; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * e; };
  function dyScale() {
    const xMax = Math.ceil(ENG.lim / 1000) * 1000, hMax = nice((ENG.hp || 100) * 1.15 / 5) * 5;
    const nMaxRaw = Math.max(1, ...dyPts.map((p) => p.nm), (ENG.hp || 100) * 7023.5 / (ENG.hpAt || 6000) * 1.4);
    return { xMax, hMax, nMax: nice(nMaxRaw * 1.1 / 5) * 5 };
  }
  function drawDyno() {
    const g = dwg.querySelector('.wg-e-dg'); if (!g || !ENG) return;
    const W = 480, H = 260, L = 36, R = 36, T = 12, B = 26, { xMax, hMax, nMax } = dyScale();
    dyGeo = { W, L, R, xMax, X: (r) => L + (W - L - R) * r / xMax };
    const X = (r) => L + (W - L - R) * r / xMax, Yh = (h) => H - B - (H - T - B) * h / hMax, Yn = (n) => H - B - (H - T - B) * n / nMax;
    let h = '';
    for (let i = 0; i <= 5; i++) { const y = T + (H - T - B) * i / 5; h += '<line class="dg-grid" x1="' + L + '" x2="' + (W - R) + '" y1="' + y + '" y2="' + y + '"/><text class="dg-l" x="' + (L - 3) + '" y="' + (y + 3) + '" text-anchor="end">' + Math.round(hMax * (5 - i) / 5) + '</text><text class="dg-r" x="' + (W - R + 3) + '" y="' + (y + 3) + '">' + Math.round(nMax * (5 - i) / 5) + '</text>'; }
    const st = xMax > 10000 ? 2000 : 1000;
    for (let r = 0; r <= xMax; r += st) h += '<text class="dg-x" x="' + X(r) + '" y="' + (H - 7) + '" text-anchor="middle">' + r / 1000 + '</text>';
    for (let r = st; r < xMax; r += st) h += '<line class="dg-grid" x1="' + X(r) + '" x2="' + X(r) + '" y1="' + T + '" y2="' + (H - B) + '"/>';
    if (ENG.vtec) h += '<line class="dg-vt" x1="' + X(ENG.vtec) + '" x2="' + X(ENG.vtec) + '" y1="' + T + '" y2="' + (H - B) + '"/><text class="dg-x" x="' + (X(ENG.vtec) + 3) + '" y="' + (T + 9) + '">' + (ENG.vtecName || 'VTEC') + '</text>';
    h += '<text class="dg-x" x="' + (W - R) + '" y="' + (H - 0.5) + '" text-anchor="end">×1000 rpm</text><text class="dg-l" x="2" y="9">마력</text><text class="dg-r" x="' + (W - 2) + '" y="9" text-anchor="end">N·m</text>';
    if (dyPts.length > 1) {
      h += '<polyline class="dg-hp" points="' + dyPts.map((p) => X(p.rpm).toFixed(1) + ',' + Yh(p.hp).toFixed(1)).join(' ') + '"/>';
      h += '<polyline class="dg-nm" points="' + dyPts.map((p) => X(p.rpm).toFixed(1) + ',' + Yn(p.nm).toFixed(1)).join(' ') + '"/>';
      if (dyDone) { const { ph, pt } = dyPeak(); h += '<circle class="dg-pk" cx="' + X(ph.rpm) + '" cy="' + Yh(ph.hp) + '" r="3.5"/><circle class="dg-pk dg-pkn" cx="' + X(pt.rpm) + '" cy="' + Yn(pt.nm) + '" r="3.5"/>'; }
    }
    h += '<line class="dg-cur" x1="0" x2="0" y1="' + T + '" y2="' + (H - B) + '" visibility="hidden"/>';
    g.innerHTML = h;
  }
  function onDyno(pt, all) {
    if (pt) { dyPts.push(pt); if (dyPts.length % 4 === 0) drawDyno(); return; }
    dyPts = all || dyPts; dyDone = true; dyMeta = { ...eng.dynoInfo(), label: (ewg.querySelector('.wg-e-tab.on') || {}).textContent || '', at: new Date() };
    const { ph, pt: tq } = dyPeak(), f = (v) => Math.round(v).toLocaleString('ko-KR');
    dwg.querySelector('.wg-e-ds').innerHTML = '<b>최대 출력</b> ' + f(ph.hp) + '마력 @ ' + f(ph.rpm) + 'rpm · <b>최대 토크</b> ' + tq.nm.toFixed(1) + ' N·m @ ' + f(tq.rpm) + 'rpm';
    dwg.querySelector('[data-act="erun"]').disabled = false; dwg.querySelector('[data-act="epdf"]').disabled = false;
    drawDyno();
  }
  function dynoPdf() {
    if (!dyDone || dyPts.length < 2) return;
    const W = 1240, H = 1754, c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d'), F = (sz, w) => (w || 400) + ' ' + sz + 'px "Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",sans-serif';
    const fm = (v) => Math.round(v).toLocaleString('ko-KR'), m = dyMeta, { ph, pt } = dyPeak(), { xMax, hMax, nMax } = dyScale();
    x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.fillStyle = '#111';
    x.font = F(46, 700); x.fillText('엔진 다이노 측정 결과', 90, 130);
    x.font = F(24); x.fillStyle = '#444';
    x.fillText(m.label + ' (' + m.name + ')' + (m.info ? ' · ' + m.info : ''), 90, 180, W - 180);
    x.fillText('측정 ' + m.at.toLocaleString('ko-KR') + ' · 풀 스로틀 스윕 ' + fm(dyPts[0].rpm) + '→' + fm(dyPts[dyPts.length - 1].rpm) + 'rpm · 시뮬레이션 값', 90, 218, W - 180);
    // 그래프
    const gL = 150, gR = W - 150, gT = 290, gB = 900, X = (r) => gL + (gR - gL) * r / xMax, Yh = (h) => gB - (gB - gT) * h / hMax, Yn = (n) => gB - (gB - gT) * n / nMax;
    x.strokeStyle = '#ddd'; x.lineWidth = 1.5; x.font = F(20); x.fillStyle = '#555';
    for (let i = 0; i <= 5; i++) { const y = gT + (gB - gT) * i / 5; x.beginPath(); x.moveTo(gL, y); x.lineTo(gR, y); x.stroke(); x.textAlign = 'right'; x.fillStyle = '#C8102E'; x.fillText(fm(hMax * (5 - i) / 5), gL - 12, y + 7); x.textAlign = 'left'; x.fillStyle = '#1F5FBF'; x.fillText(fm(nMax * (5 - i) / 5), gR + 12, y + 7); }
    const st = xMax > 10000 ? 2000 : 1000; x.fillStyle = '#555'; x.textAlign = 'center';
    for (let r = 0; r <= xMax; r += st) { x.beginPath(); x.moveTo(X(r), gT); x.lineTo(X(r), gB); x.stroke(); x.fillText(fm(r), X(r), gB + 32); }
    x.fillText('회전수 (rpm)', (gL + gR) / 2, gB + 70);
    x.save(); x.translate(70, (gT + gB) / 2); x.rotate(-Math.PI / 2); x.fillStyle = '#C8102E'; x.fillText('출력 (마력)', 0, 0); x.restore();
    x.save(); x.translate(W - 60, (gT + gB) / 2); x.rotate(Math.PI / 2); x.fillStyle = '#1F5FBF'; x.fillText('토크 (N·m)', 0, 0); x.restore();
    const line = (col, Y, k, dash) => { x.strokeStyle = col; x.lineWidth = 4; x.setLineDash(dash); x.beginPath(); dyPts.forEach((p, i) => { const yy = Y(p[k]); if (i) x.lineTo(X(p.rpm), yy); else x.moveTo(X(p.rpm), yy); }); x.stroke(); x.setLineDash([]); };
    line('#C8102E', Yh, 'hp', []); line('#1F5FBF', Yn, 'nm', [14, 9]);
    x.fillStyle = '#C8102E'; x.beginPath(); x.arc(X(ph.rpm), Yh(ph.hp), 9, 0, 7); x.fill(); x.fillStyle = '#1F5FBF'; x.beginPath(); x.arc(X(pt.rpm), Yn(pt.nm), 9, 0, 7); x.fill();
    if (m.vtec) { x.strokeStyle = '#999'; x.setLineDash([6, 6]); x.lineWidth = 2; x.beginPath(); x.moveTo(X(m.vtec), gT); x.lineTo(X(m.vtec), gB); x.stroke(); x.setLineDash([]); x.fillStyle = '#666'; x.fillText((m.vtecName || 'VTEC') + ' ' + fm(m.vtec), X(m.vtec), gT - 12); }
    x.textAlign = 'left'; x.font = F(22); x.fillStyle = '#C8102E'; x.fillRect(gL, 960, 40, 5); x.fillStyle = '#333'; x.fillText('출력(마력)', gL + 52, 970);
    x.fillStyle = '#1F5FBF'; x.fillRect(gL + 220, 960, 14, 5); x.fillRect(gL + 246, 960, 14, 5); x.fillStyle = '#333'; x.fillText('토크(N·m)', gL + 272, 970);
    // 수치
    x.font = F(30, 700); x.fillStyle = '#111';
    x.fillText('최대 출력  ' + fm(ph.hp) + ' 마력 @ ' + fm(ph.rpm) + ' rpm', 90, 1040);
    x.fillText('최대 토크  ' + pt.nm.toFixed(1) + ' N·m @ ' + fm(pt.rpm) + ' rpm', 90, 1088);
    x.font = F(21); x.fillStyle = '#555'; x.fillText('제원 최대 출력 ' + fm(m.hp) + '마력 @ ' + fm(m.hpAt) + 'rpm · 레드존 ' + fm(m.red) + ' · 리미터 ' + fm(m.lim) + 'rpm', 90, 1128);
    const rows = []; const step = xMax > 10000 ? 1000 : 500;
    for (let r = Math.ceil(dyPts[0].rpm / step) * step; r <= dyPts[dyPts.length - 1].rpm; r += step) { const p = dyPts.reduce((a, b) => Math.abs(b.rpm - r) < Math.abs(a.rpm - r) ? b : a); rows.push([fm(r), fm(p.hp), p.nm.toFixed(1), (p.hp * 0.7355).toFixed(1)]); }
    const cols = Math.min(2, Math.ceil(rows.length / 18)), per = Math.ceil(rows.length / cols), cw = (W - 180) / cols, rh = Math.min(30, 480 / (per + 1));
    x.font = F(Math.min(20, rh * 0.7));
    for (let ci = 0; ci < cols; ci++) {
      const x0 = 90 + ci * cw, hd = ['rpm', '마력', 'N·m', 'kW'];
      x.fillStyle = '#111'; x.font = F(Math.min(20, rh * 0.7), 700); hd.forEach((t, j) => { x.textAlign = 'right'; x.fillText(t, x0 + 110 + j * 120, 1185); });
      x.font = F(Math.min(20, rh * 0.7)); x.fillStyle = '#333';
      rows.slice(ci * per, ci * per + per).forEach((rw, i) => rw.forEach((t, j) => x.fillText(t, x0 + 110 + j * 120, 1185 + rh * (i + 1))));
    }
    x.textAlign = 'left'; x.font = F(17); x.fillStyle = '#888';
    x.fillText('엔진 3D 위젯 다이노 모드 · 대표 제원으로 만든 출력 곡선 근사치이며 실측값이 아닙니다. 1마력(PS) = 0.7355 kW, 토크 = 마력 × 7023.5 ÷ rpm', 90, H - 60, W - 180);
    // JPEG 한 장을 담은 A4 PDF 직접 조립
    const jpg = atob(c.toDataURL('image/jpeg', 0.92).split(',')[1]);
    const enc = (t) => Uint8Array.from(t, (ch) => ch.charCodeAt(0)), parts = [], offs = []; let len = 0;
    const add = (u) => { parts.push(u); len += u.length; };
    add(enc('%PDF-1.4\n'));
    const cont = 'q 595.28 0 0 841.89 0 0 cm /Im0 Do Q';
    const objs = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>', null, '<< /Length ' + cont.length + ' >>\nstream\n' + cont + '\nendstream'];
    objs.forEach((o, i) => {
      offs.push(len);
      if (o) add(enc((i + 1) + ' 0 obj\n' + o + '\nendobj\n'));
      else { add(enc('4 0 obj\n<< /Type /XObject /Subtype /Image /Width ' + W + ' /Height ' + H + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jpg.length + ' >>\nstream\n')); add(enc(jpg)); add(enc('\nendstream\nendobj\n')); }
    });
    const xref = len; add(enc('xref\n0 6\n0000000000 65535 f \n' + offs.map((o) => String(o).padStart(10, '0') + ' 00000 n \n').join('') + 'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF'));
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(parts, { type: 'application/pdf' }));
    a.download = '다이노_' + (m.label || m.name).replace(/[\\/:*?"<>| ]/g, '') + '_' + m.at.toISOString().slice(0, 10) + '.pdf';
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }
  function rpmFor(n) {   // 엔진을 바꾸면 공회전~리미터로 범위를 다시 잡고 공회전부터
    const e = ENG = (window.__ENGS || {})[n]; if (!e) return;
    rpmEl.min = e.idle; rpmEl.max = e.lim; rpmEl.step = e.lim > 10000 ? 100 : 50; rpmEl.value = e.idle;
    drawTacho(e); vehName = n; if (veh) veh.engine(n, e); lastTxt = ''; lastHp = -1; if (ewg.classList.contains('e-dyno')) rpmEl.max = e.lim - 50; dyPts = []; dyDone = false; dwg.querySelector('.wg-e-ds').textContent = '측정을 누르면 풀 스로틀 출력 곡선을 그려요.'; dwg.querySelector('[data-act="epdf"]').disabled = true; dwg.querySelector('.wg-d-eng').textContent = (ewg.querySelector('[data-eng="' + n + '"]') || {}).title || n; if (veh) veh.stopLaunch(); delete accRes[100]; delete accRes[200]; dwg.querySelector('.da-v').textContent = '0'; dwg.querySelector('.da-t').textContent = '0.00'; dwg.querySelectorAll('[data-act="e100"],[data-act="e200"]').forEach((x) => { x.disabled = false; }); accShow(); accVeh(); drawDyno(); tach(); if (eng && eng.resetRpm) eng.resetRpm(); if (eng2) eng2.resetRpm();
  }
  const engView = ewg.querySelector('.wg-e-view');
  new IntersectionObserver((es) => {
    if (!es[0].isIntersecting || eng || engLoading) return;
    engLoading = true;
    import(new URL('js/engine3d.js?v=20261215d', document.baseURI).href).then((m) => {
      window.__ENGS = m.ENGS; engM = m;
      eng = m.mount(engView, { gauge: ewg.querySelector('.wg-e-gauge'), onDyno, info: ewg.querySelector('.wg-e-info'), order: ewg.querySelector('.wg-e-order'), legend: ewg.querySelector('.wg-e-leg'), note: ewg.querySelector('.wg-e-note'), onRpm });
      rpmFor((ewg.querySelector('.wg-e-tab.on') || {}).dataset ? ewg.querySelector('.wg-e-tab.on').dataset.eng : 'V8');
      spd();
      if (eng && eng.isPaused()) ewg.querySelector('[data-act="epause"]').textContent = '▶';
    }).catch(() => { engView.insertAdjacentHTML('beforeend', '<p class="wg-e-err">3D 엔진을 불러오지 못했어요</p>'); });
  }).observe(engView);
  ewg.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b || !eng) return;
    if (b.dataset.eng) { const vq = ewg.querySelector('.wg-e-vq'); if (vq) vq.hidden = b.dataset.eng !== 'NV6'; const wk = ewg.querySelector('.wg-e-wiki'); if (wk) wk.href = '#/carwiki/e/' + b.dataset.eng; eng.setEngine(b.dataset.eng); rpmFor(b.dataset.eng); if (eng2) eng.setLabel('A · ' + b.dataset.eng); ewg.querySelectorAll('.wg-e-tab').forEach((t) => { const on = t === b; t.classList.toggle('on', on); t.setAttribute('aria-pressed', String(on)); }); }
    else if (b.dataset.act === 'esnd') { const want = b.getAttribute('aria-pressed') !== 'true'; sndApply(want); const on = want && (abSnd === 'A' ? eng.snOn() : eng2 && eng2.snOn()); b.setAttribute('aria-pressed', String(!!on)); b.classList.toggle('on', !!on); b.querySelector('.wg-snd-t').textContent = on ? '소리 ON' : '소리 OFF'; ewg.classList.toggle('e-snd', !!on); }
    else if (b.dataset.act === 'eshell') { const on = eng.setShell(b.getAttribute('aria-pressed') !== 'true'); if (eng2) eng2.setShell(on); b.setAttribute('aria-pressed', String(on)); b.classList.toggle('on', on); }
    else if (b.dataset.act === 'edyno') setDyno(b.getAttribute('aria-pressed') !== 'true');
    else if (b.dataset.act === 'epause') { const p = eng.togglePause(); if (eng2 && eng2.isPaused() !== p) eng2.togglePause(); b.textContent = p ? '▶' : '❚❚'; }
    else if (b.dataset.act === 'estep') { eng.step(); if (eng2) eng2.step(); ewg.querySelector('[data-act="epause"]').textContent = '▶'; }
    else if (b.dataset.act === 'eexp') {   // 분해 보기
      const want = b.getAttribute('aria-pressed') !== 'true', on = eng.setExplode(want); if (eng2) eng2.setExplode(want);
      b.setAttribute('aria-pressed', String(!!on)); b.classList.toggle('on', !!on); b.textContent = on ? '조립' : '분해';
      if (want && !on) { b.title = '이 엔진(로터리)은 분해 보기를 지원하지 않아요'; }
    }
    else if (b.dataset.act === 'edamp') { const on = b.getAttribute('aria-pressed') !== 'true'; eng.setDamper(on); if (eng2) eng2.setDamper(on); b.setAttribute('aria-pressed', String(on)); b.classList.toggle('on', on); b.textContent = on ? '댐퍼 ON' : '댐퍼 OFF'; }
    else if (b.dataset.act === 'eab') { abSnd = abSnd === 'A' ? 'B' : 'A'; b.textContent = '소리 ' + abSnd; const s = ewg.querySelector('[data-act="esnd"]'); if (s.getAttribute('aria-pressed') === 'true') sndApply(true); }
  });
  const sndApply = (want) => { eng.setSound(want && abSnd === 'A'); if (eng2) eng2.setSound(want && abSnd === 'B'); };
  // ── 두 엔진 나란히 비교: 같은 스로틀(회전수)·속도·단면·분해 상태로 B 엔진을 옆에 하나 더 돌린다
  const cmpSel = ewg.querySelector('.wg-e-cmpsel'), abBtn = ewg.querySelector('[data-act="eab"]');
  ewg.addEventListener('click', (e) => { const a = e.target.closest('.wg-e-wiki'); if (!a) return; e.preventDefault(); if (window.DESKTOP) window.DESKTOP.openRoute(a.getAttribute('href'), 'Car Wiki'); else location.hash = a.getAttribute('href'); });   // Car Wiki 창을 바탕화면에 연다
  ewg.querySelectorAll('.wg-e-tab').forEach((t) => cmpSel.add(new Option(t.textContent + (t.title ? ' · ' + t.title.split(' ')[0] : ''), t.dataset.eng)));
  const engLabel = (n) => ((ewg.querySelector('[data-eng="' + n + '"]') || {}).title || n);
  function cmpOff() {
    if (!eng2) return;
    sndApply(false); const w = view2.parentNode; eng2 = null; if (w && w.classList.contains('wg-e-views')) { w.parentNode.insertBefore(engView, w); w.remove(); } view2 = null;
    if (eng) { eng.setCompare(false); eng.setLabel(''); }
    abBtn.hidden = true; abSnd = 'A'; abBtn.textContent = '소리 A'; ewg.classList.remove('e-cmp');
    const s = ewg.querySelector('[data-act="esnd"]'); if (s.getAttribute('aria-pressed') === 'true') eng.setSound(true);
  }
  cmpSel.addEventListener('change', () => {
    if (!eng || !engM) { cmpSel.value = ''; return; }
    const n = cmpSel.value;
    if (!n) { cmpOff(); return; }
    const a = (ewg.querySelector('.wg-e-tab.on') || {}).dataset.eng;
    if (!eng2) {
      const wrap = document.createElement('div'); wrap.className = 'wg-e-views'; engView.parentNode.insertBefore(wrap, engView); wrap.appendChild(engView);
      view2 = document.createElement('div'); view2.className = 'wg-e-view wg-e-view2'; view2.style.height = engView.offsetHeight + 'px'; wrap.appendChild(view2);
      new ResizeObserver(() => { if (view2) view2.style.height = engView.offsetHeight + 'px'; }).observe(engView);
      eng2 = engM.mount(view2, {});
      if (!eng2) { wrap.parentNode.insertBefore(engView, wrap); wrap.remove(); view2 = null; cmpSel.value = ''; return; }
      eng2.setRpm(Number(rpmEl.value)); eng2.setSpeed(spdPct); eng2.setCut(Number(ewg.querySelector('.wg-e-cut').value));
      eng2.setShell(ewg.querySelector('[data-act="eshell"]').getAttribute('aria-pressed') === 'true');
      eng2.setDamper(ewg.querySelector('[data-act="edamp"]').getAttribute('aria-pressed') === 'true');
      if (eng.isExploded()) eng2.setExplode(true);
      if (eng.isPaused() !== eng2.isPaused()) eng2.togglePause();
      eng.setCompare(true); eng2.setCompare(true); abBtn.hidden = false; ewg.classList.add('e-cmp');
    }
    eng2.setEngine(n); eng2.resetRpm(); eng2.setRpm(Number(rpmEl.value));
    eng.setLabel('A · ' + a); eng2.setLabel('B · ' + n);
  });
  function setDyno(v) {   // 다이노 모드: 엔진 창은 부하를 걸고, 측정은 따로 뜬 다이노 창에서
    const on = eng ? eng.setDyno(v) : false, b = ewg.querySelector('[data-act="edyno"]');
    b.setAttribute('aria-pressed', String(on)); b.classList.toggle('on', on);
    ewg.classList.toggle('e-dyno', on);
    ewg.querySelector('.wg-e-dyst').textContent = on ? '다이노 창에서 측정 · 창을 닫으면 꺼져요' : '켜면 다이노 창이 따로 열려요';
    ewg.querySelector('.wg-e-ctl label').firstChild.textContent = on ? '다이노 회전수 ' : '스로틀 ';
    if (ENG) { rpmEl.max = on ? ENG.lim - 50 : ENG.lim; tach(); }
    dwg.hidden = !on; if (!on && veh) veh.stopLaunch(); if (on) accVeh();
    if (on && !isPhone()) {   // 저장된 자리 없으면 엔진 창 왼쪽(모자라면 오른쪽)에
      const p = st.pos.dyno, w = dwg.offsetWidth || 500, er = ewg.getBoundingClientRect();
      let x = p ? p[0] : er.left - w - GAP; if (!p && x < 0) x = Math.min(er.right + GAP, window.innerWidth - w - 4);
      dwg.style.left = Math.max(0, Math.min(x, window.innerWidth - 80)) + 'px'; dwg.style.top = Math.max(0, Math.min(p ? p[1] : Math.max(8, er.top), window.innerHeight - 90)) + 'px';
      layer.appendChild(dwg); dwg.classList.add('dm-wg-flash'); setTimeout(() => dwg.classList.remove('dm-wg-flash'), 700);
    }
    if (on) drawDyno();
  }
  const accRes = {};   // 엔진을 바꿀 때까지 이번 측정 기록(0→100, 0→200)
  function accVeh() {   // 다이노 창: 이 엔진을 단 기준 실차와 무게
    const i = veh && veh.info(), el = dwg.querySelector('.wg-d-veh'); if (!el) return;
    el.textContent = i ? '차량 ' + i.ref + ' · 무게 ' + i.mass.toLocaleString('ko-KR') + ' kg · 최고 약 ' + i.top + ' km/h' + (ENG && ENG.hp ? ' · 무게당 출력 ' + (ENG.hp / i.mass * 1000).toFixed(0) + ' 마력/톤' : '') : '';
  }
  function accShow() {
    const r = dwg.querySelector('.wg-d-accres'), p = [];
    if (accRes[100]) p.push('제로백 ' + accRes[100].toFixed(2) + '초'); if (accRes[200]) p.push('제로이백 ' + accRes[200].toFixed(2) + '초');
    r.textContent = p.length ? '측정 기록: ' + p.join(' · ') : '버튼을 누르면 정지에서 풀 스로틀로 가속해요.';
  }
  function accRun(goal) {
    if (!veh) return;
    const q = (c) => dwg.querySelector(c), btns = dwg.querySelectorAll('[data-act="e100"],[data-act="e200"]');
    btns.forEach((x) => { x.disabled = true; });
    q('.da-v').textContent = '0'; q('.da-t').textContent = '0.00';
    const ok = veh.launch(goal, (o) => {
      if (o.fail) { q('.wg-d-accres').textContent = '이 차는 최고속도가 약 ' + o.top + ' km/h 라 0→' + goal + ' 을 잴 수 없어요.'; btns.forEach((x) => { x.disabled = false; }); return; }
      q('.da-v').textContent = Math.round(o.v); q('.da-t').textContent = o.t.toFixed(2); q('.da-g').textContent = o.g || '-'; q('.da-r').textContent = Math.round(o.rpm).toLocaleString('ko-KR');
      q('.wg-d-accres').textContent = o.done ? '' : '측정 중…' + (o.sp > 1.05 ? ' (' + o.sp.toFixed(1) + '배속)' : '');
      if (o.done) { accRes[goal] = o.t; accShow(); btns.forEach((x) => { x.disabled = false; }); q('.wg-d-accres').textContent += ' · 0→' + goal + ' ' + o.t.toFixed(2) + '초'; }
    });
    if (!ok) return;
  }
  dwg.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.classList.contains('dm-wg-x')) { e.stopPropagation(); setDyno(false); return; }
    if (b.dataset.act === 'e100') { accRun(100); return; } if (b.dataset.act === 'e200') { accRun(200); return; }
    if (!eng) return;
    if (b.dataset.act === 'erun') { if (eng.dynoRun()) { dyPts = []; dyDone = false; b.disabled = true; dwg.querySelector('[data-act="epdf"]').disabled = true; dwg.querySelector('.wg-e-ds').textContent = '측정 중… (풀 스로틀)'; drawDyno(); } }
    else if (b.dataset.act === 'epdf') dynoPdf();
  });
  // 그래프 위에 마우스를 올리면 그 회전수의 출력·토크를 읽어 줌
  const dSvg = dwg.querySelector('.wg-e-dg'), dTip = dwg.querySelector('.wg-d-tip');
  dSvg.addEventListener('pointermove', (e) => {
    const cur = dSvg.querySelector('.dg-cur'); if (!dyGeo || dyPts.length < 2 || !cur) return;
    const rc = dSvg.getBoundingClientRect(), vx = (e.clientX - rc.left) * dyGeo.W / rc.width, rpm = (vx - dyGeo.L) * dyGeo.xMax / (dyGeo.W - dyGeo.L - dyGeo.R);
    if (rpm < dyPts[0].rpm || rpm > dyPts[dyPts.length - 1].rpm) { cur.setAttribute('visibility', 'hidden'); dTip.hidden = true; return; }
    const p = dyPts.reduce((a, q) => Math.abs(q.rpm - rpm) < Math.abs(a.rpm - rpm) ? q : a);
    cur.setAttribute('x1', dyGeo.X(p.rpm)); cur.setAttribute('x2', dyGeo.X(p.rpm)); cur.setAttribute('visibility', 'visible');
    dTip.hidden = false; dTip.innerHTML = Math.round(p.rpm).toLocaleString('ko-KR') + ' rpm<br><b class="dl-hp">' + Math.round(p.hp) + ' 마력</b> · <b class="dl-nm">' + p.nm.toFixed(1) + ' N·m</b>';
    const tx = e.clientX - rc.left; dTip.style.left = (tx > rc.width / 2 ? tx - dTip.offsetWidth - 10 : tx + 10) + 'px';
  });
  dSvg.addEventListener('pointerleave', () => { const cur = dSvg.querySelector('.dg-cur'); if (cur) cur.setAttribute('visibility', 'hidden'); dTip.hidden = true; });
  ewg.querySelector('.wg-e-cut').addEventListener('input', (e) => { ewg.querySelector('.wg-e-cv').textContent = e.target.value; if (eng) eng.setCut(Number(e.target.value)); });
  rpmEl.addEventListener('input', tach);

  /* ---------- 6. 정비 계산기 (배기량·압축비·차속·옴의 법칙·출력) ---------- */
  const CALC = {
    disp: { t: '배기량', f: [['d', '실린더 지름(보어)', 'mm', 86], ['l', '행정(스트로크)', 'mm', 86], ['n', '실린더 수', '개', 4]],
      run: (v) => { const one = Math.PI / 4 * v.d * v.d * v.l / 1000; return ['총배기량 <b>' + fx(one * v.n, 0) + ' cc</b>', '1실린더 ' + fx(one, 1) + ' cc', 'V = π/4 × D² × L × N'] } },
    comp: { t: '압축비', f: [['vs', '행정 체적(1실린더)', 'cc', 500], ['vc', '연소실 체적', 'cc', 50]],
      run: (v) => [ '압축비 ε = <b>' + fx(1 + v.vs / v.vc, 2) + ' : 1</b>', '오토 이론 열효율 ' + fx((1 - Math.pow(1 / (1 + v.vs / v.vc), 0.4)) * 100, 1) + ' % (k=1.4)', 'ε = (Vs + Vc) / Vc = 1 + Vs / Vc'] },
    speed: { t: '차속', f: [['rpm', '엔진 회전수', 'rpm', 3000], ['tm', '변속비', '', 1], ['tf', '종감속비', '', 4.1], ['w', '타이어 폭', 'mm', 205], ['a', '편평비', '%', 55], ['r', '림 지름', '인치', 16]],
      run: (v) => { const D = v.r * 25.4 + 2 * v.w * v.a / 100, kmh = Math.PI * D / 1000 * v.rpm * 60 / (v.tm * v.tf * 1000); return ['차속 <b>' + fx(kmh, 1) + ' km/h</b>', '타이어 지름 ' + fx(D, 0) + ' mm · 총감속비 ' + fx(v.tm * v.tf, 2) + ' · 바퀴 ' + fx(v.rpm / (v.tm * v.tf), 0) + ' rpm', 'V = π·D·N·60 / (변속비 × 종감속비 × 1000)'] } },
    ohm: { t: '옴의 법칙', f: [['V', '전압 V', 'V', 12], ['I', '전류 I', 'A', ''], ['R', '저항 R', 'Ω', 4]], opt: true,
      run: (v) => { let { V, I, R } = v; const k = ['V', 'I', 'R'].filter((x) => isFinite(v[x])).length; if (k < 2) return ['두 칸을 채우면 나머지를 구해요', '', 'V = I × R · P = V × I'];
        if (!isFinite(V)) V = I * R; else if (!isFinite(I)) I = V / R; else if (!isFinite(R)) R = V / I;
        return ['V <b>' + fx(V, 2) + ' V</b> · I <b>' + fx(I, 3) + ' A</b> · R <b>' + fx(R, 2) + ' Ω</b>', '소비 전력 P = ' + fx(V * I, 2) + ' W', 'V = I × R · P = V × I = I²R'] } },
    res: { t: '합성저항', f: [['r1', 'R1', 'Ω', 4], ['r2', 'R2', 'Ω', 8], ['r3', 'R3 (없으면 비움)', 'Ω', '']], opt: true,
      run: (v) => { const rs = [v.r1, v.r2, v.r3].filter((x) => isFinite(x) && x > 0); if (rs.length < 2) return ['저항을 두 개 이상 넣어 주세요', '', '']; return ['직렬 <b>' + fx(rs.reduce((a, b) => a + b, 0), 2) + ' Ω</b> · 병렬 <b>' + fx(1 / rs.reduce((a, b) => a + 1 / b, 0), 3) + ' Ω</b>', rs.length === 2 ? '병렬 두 개 = R1·R2 / (R1 + R2)' : '', '직렬 R = R1 + R2 + … · 병렬 1/R = 1/R1 + 1/R2 + …'] } },
    pow: { t: '출력', f: [['tq', '토크', 'kgf·m', 25], ['rpm', '회전수', 'rpm', 4000]],
      run: (v) => [ '출력 <b>' + fx(v.tq * v.rpm / 716, 1) + ' PS</b> · ' + fx(v.tq * 9.8 * v.rpm / 9549, 1) + ' kW', '토크 ' + fx(v.tq * 9.8, 1) + ' N·m', 'PS = T(kgf·m) × N / 716 · kW = T(N·m) × N / 9549'] }
  };
  function fx(v, d) { return isFinite(v) ? Number(v).toLocaleString('ko-KR', { maximumFractionDigits: d, minimumFractionDigits: 0 }) : '–'; }
  const cwg = make('calc', '정비 계산기', '<div class="wg-c-tabs">' + Object.keys(CALC).map((k, i) => '<button type="button" class="wg-btn wg-c-tab' + (i ? '' : ' on') + '" data-ct="' + k + '" aria-pressed="' + !i + '">' + CALC[k].t + '</button>').join('') + '</div><div class="wg-c-form"></div><div class="wg-c-out" aria-live="polite"></div>');
  let ct = 'disp';
  function calcForm() {
    const c = CALC[ct];
    cwg.querySelector('.wg-c-form').innerHTML = c.f.map((f) => '<label><span>' + f[1] + (f[2] ? ' (' + f[2] + ')' : '') + '</span><input type="number" inputmode="decimal" step="any" data-k="' + f[0] + '" value="' + f[3] + '"><i>' + f[2] + '</i></label>').join('');
    calcRun();
  }
  function calcRun() {
    const v = {}; cwg.querySelectorAll('.wg-c-form input').forEach((i) => { v[i.dataset.k] = i.value === '' ? NaN : Number(i.value); });
    let o; try { o = CALC[ct].run(v); } catch (e) { o = ['값을 확인해 주세요', '', '']; }
    cwg.querySelector('.wg-c-out').innerHTML = '<div class="wg-c-res">' + o[0] + '</div>' + (o[1] ? '<div class="wg-c-sub">' + o[1] + '</div>' : '') + (o[2] ? '<div class="wg-c-eq">' + o[2] + '</div>' : '');
  }
  cwg.addEventListener('input', (e) => { if (e.target.matches('.wg-c-form input')) calcRun(); });
  cwg.addEventListener('click', (e) => { const b = e.target.closest('[data-ct]'); if (!b) return; ct = b.dataset.ct; cwg.querySelectorAll('.wg-c-tab').forEach((t) => { t.classList.toggle('on', t === b); t.setAttribute('aria-pressed', String(t === b)); }); calcForm(); });
  calcForm();

  /* ---------- 7. 용어 카드 (summary.json 용어집, 눌러서 뒤집기 · 외운 카드는 건너뜀) ---------- */
  const TKEY = 'study-desk-terms-v1';
  const twg = make('terms', '용어 카드', '<button type="button" class="wg-t-card" aria-live="polite"><span class="wg-t-face">불러오는 중…</span><small class="wg-t-hint">눌러서 뒤집기</small></button>'
    + '<div class="wg-row"><span class="wg-t-n"></span><button type="button" class="wg-btn" data-tact="prev" aria-label="이전 용어">◀</button><button type="button" class="wg-btn" data-tact="know" title="외웠어요 — 다음부터 건너뜀">✓ 외움</button><button type="button" class="wg-btn" data-tact="shuf" title="섞기">섞기</button><button type="button" class="wg-btn" data-tact="next" aria-label="다음 용어">▶</button></div>');
  let TERMS = [], tOrd = [], ti = 0, tBack = false, tKnown = {}, TX = {};
  try { tKnown = JSON.parse(localStorage.getItem(TKEY)) || {}; } catch (e) { tKnown = {}; }
  const tDeck = () => { const d = tOrd.filter((i) => !tKnown[TERMS[i].term]); return d.length ? d : tOrd; };
  function showT() {
    const d = tDeck(); if (!d.length) return;
    ti = (ti + d.length) % d.length; const t = TERMS[d[ti]];
    const face = twg.querySelector('.wg-t-face');
    const x = TX[t.term] || {}, abbr = /^[A-Z]/.test(t.term);   // 영어 약자 용어는 앞면에 풀네임
    face.innerHTML = tBack
      ? '<span class="wg-t-def">' + esc(t.definition) + '</span>' + (x.full ? '<span class="wg-t-full">' + esc(x.full) + '</span>' : '')
        + (x.use ? '<span class="wg-t-x"><b>용도</b> ' + esc(x.use) + '</span>' : '') + (x.why ? '<span class="wg-t-x"><b>왜 있나</b> ' + esc(x.why) + '</span>' : '')
      : '<b>' + esc(t.term) + '</b>' + (abbr && x.full ? '<span class="wg-t-full">' + esc(x.full) + '</span>' : '');
    twg.querySelector('.wg-t-card').classList.toggle('back', tBack);
    twg.querySelector('.wg-t-hint').textContent = tBack ? (t.section_ids || []).map((x) => '§' + x).join(' · ') + '  · 다시 누르면 앞면' : '눌러서 뜻 보기';
    const k = Object.keys(tKnown).length;
    twg.querySelector('.wg-t-n').textContent = (ti + 1) + ' / ' + d.length + (k ? ' · 외움 ' + k : '');
    twg.querySelector('[data-tact="know"]').textContent = tKnown[t.term] ? '↺ 다시' : '✓ 외움';
  }
  fetch('data/terms-extra.json?v=1').then((r) => r.json()).then((j) => { TX = j || {}; if (TERMS.length) showT(); }).catch(() => { /* 보충 자료 없음 */ });
  fetch('data/summary.json').then((r) => r.json()).then((j) => { TERMS = (j.glossary || []).filter((t) => t.term !== '마지막 점검'); tOrd = TERMS.map((_, i) => i); ti = dayNo % Math.max(1, TERMS.length); showT(); }).catch(() => { twg.querySelector('.wg-t-face').textContent = '용어를 불러오지 못했어요'; });
  twg.addEventListener('click', (e) => {
    if (!TERMS.length) return;
    if (e.target.closest('.wg-t-card')) { tBack = !tBack; showT(); return; }
    const b = e.target.closest('[data-tact]'); if (!b) return;
    const a = b.dataset.tact, t = TERMS[tDeck()[ti]];
    if (a === 'next') ti++; else if (a === 'prev') ti--;
    else if (a === 'shuf') { for (let i = tOrd.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [tOrd[i], tOrd[j]] = [tOrd[j], tOrd[i]]; } ti = 0; }
    else if (a === 'know') { if (tKnown[t.term]) delete tKnown[t.term]; else tKnown[t.term] = 1; try { localStorage.setItem(TKEY, JSON.stringify(tKnown)); } catch (er) { /* 저장 불가 */ } }
    tBack = false; showT();
  });

  /* ---------- 8. 그림 카드 (교재 그림 보고 이름 맞히기, 같은 단원 이름으로 보기 4개) ---------- */
  const gwg = make('figs', '그림 카드', '<div class="wg-g-pic" style="height:150px;overflow:hidden"><img alt="" decoding="async" style="display:block;max-width:100%;max-height:100%;width:auto;height:auto;object-fit:contain"></div><div class="wg-g-q">이 그림은 무엇일까요?</div><ol class="wg-g-ch"></ol><div class="wg-g-ex" hidden></div>'
    + '<div class="wg-row"><span class="wg-g-sc"></span><button type="button" class="wg-btn" data-gact="next">다음 그림 ▶</button></div>');
  let FIGS = null, gCur = null, gRight = 0, gTot = 0;
  async function nextG() {
    if (!FIGS) { try { FIGS = await (await fetch('data/figcards.json')).json(); } catch (e) { FIGS = []; } }
    if (!FIGS.length) { gwg.querySelector('.wg-g-q').textContent = '그림을 불러오지 못했어요'; return; }
    gCur = FIGS[Math.floor(Math.random() * FIGS.length)];
    const ch = gCur.sec.split('-')[0], same = FIGS.filter((f) => f.name !== gCur.name && f.sec.split('-')[0] === ch), other = FIGS.filter((f) => f.name !== gCur.name);
    const pool = (same.length >= 3 ? same : other).slice(), opts = [gCur.name];
    while (opts.length < 4 && pool.length) { const f = pool.splice(Math.floor(Math.random() * pool.length), 1)[0]; if (!opts.includes(f.name)) opts.push(f.name); }
    opts.sort(() => Math.random() - 0.5);
    const img = gwg.querySelector('.wg-g-pic img'); img.src = gCur.img; img.alt = '교재 그림 — ' + gCur.title;
    gwg.querySelector('.wg-g-q').textContent = '이 그림은 무엇일까요? · ' + gCur.title;
    gwg.querySelector('.wg-g-ch').innerHTML = opts.map((o) => '<li><button type="button" class="wg-ch" data-gn="' + esc(o) + '">' + esc(o) + '</button></li>').join('');
    gwg.querySelector('.wg-g-ex').hidden = true;
  }
  gwg.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.gact === 'next') { nextG(); return; }
    if (b.dataset.gn !== undefined && gCur && gwg.querySelector('.wg-g-ex').hidden) {
      const ok = b.dataset.gn === gCur.name; gTot++; if (ok) gRight++;
      try {   // 그림 카드 답도 단원·오답 풀이 집계에 들어가도록 'fig:' 키로 같은 기록에 남긴다
        const S = window.STUDY, c = S.load().cbt, key = 'fig:' + gCur.img, prev = c.attempts[key] || {};
        c.attempts[key] = { selected: b.dataset.gn, correct: ok, ts: Date.now(), srs: S.normSrs(prev.srs) };
        if (ok) delete c.wrongIds[key]; else c.wrongIds[key] = true;
        S.save();
      } catch (e) { /* 기록 저장 불가 */ }
      gwg.querySelectorAll('.wg-g-ch button').forEach((x) => { x.disabled = true; if (x.dataset.gn === gCur.name) x.classList.add('ok'); else if (x === b) x.classList.add('no'); });
      const ex = gwg.querySelector('.wg-g-ex'); ex.hidden = false; ex.innerHTML = (ok ? '<b class="ok">정답!</b> ' : '<b class="no">아쉬워요.</b> ') + esc(gCur.cap) + ' <small>§' + esc(gCur.sec) + '</small>';
      gwg.querySelector('.wg-g-sc').textContent = gRight + ' / ' + gTot + ' 맞힘';
    }
  });
  gwg.querySelector('.wg-g-pic').addEventListener('click', () => { const i = gwg.querySelector('.wg-g-pic img'); if (i.src) window.open(i.src, '_blank', 'noopener'); });
  nextG();

  /* ---------- 터보 3D: 트윈 스크롤·VGT (처음 보일 때 불러옴, 기본은 꺼짐 — 바탕화면 아이콘으로 켠다) ---------- */
  const tbw = make('turbo', '터보 3D', '<div class="wg-t-root">3D 터보를 불러오는 중…</div>');
  if ((st.hide || {}).turbo === undefined) st.hide = Object.assign(st.hide || {}, { turbo: true });
  const tRoot = tbw.querySelector('.wg-t-root');
  let tLoading = false, tView = null;
  const tOv = document.createElement('button'); tOv.type = 'button'; tOv.className = 'wg-e-pop-ov'; tOv.textContent = '⧉ 크게 보기'; tOv.title = '3D 화면만 큰 별도 창으로 분리해요';
  new IntersectionObserver((es) => {
    if (!es[0].isIntersecting || tLoading) return;
    tLoading = true;
    import(new URL('js/turbo3d.js?v=27', document.baseURI).href).then((m) => { m.mount(tRoot); tView = tRoot.querySelector('.wg-e-view'); tView.appendChild(tOv); })
      .catch(() => { tLoading = false; tRoot.textContent = '3D 터보를 불러오지 못했어요'; });
  }).observe(tRoot);

  /* 분리 창 아래 슬라이더: 원래 위젯의 슬라이더를 비춰서 양쪽이 같이 움직인다(0→100 같은 자동 조작도 따라온다). */
  function mirrorBar(host, src) {
    const bar = document.createElement('div'); bar.className = 'wg-v-bar'; host.after(bar);
    bar.addEventListener('pointerdown', (e) => e.stopPropagation());
    let pairs = [], timer = 0;
    const sync = () => pairs.forEach(([a, b, row, v, rv]) => {
      row.hidden = !!a.closest('[hidden]') || a.disabled;
      if (document.activeElement !== b) { b.min = a.min; b.max = a.max; b.step = a.step; if (b.value !== a.value) b.value = a.value; }
      v.textContent = rv ? rv.textContent : '';
    });
    return (on) => {
      clearInterval(timer); bar.textContent = ''; pairs = []; bar.hidden = !on;
      if (!on) return;
      src.querySelectorAll('.wg-e-ctl input[type="range"]').forEach((a) => {
        const row = document.createElement('label'), name = document.createElement('span'), b = document.createElement('input'), v = document.createElement('b');
        name.textContent = (a.closest('label') || a.parentNode).textContent.trim() || a.getAttribute('aria-label') || '';
        b.type = 'range'; b.setAttribute('aria-label', name.textContent); b.min = a.min; b.max = a.max; b.step = a.step; b.value = a.value;
        b.addEventListener('input', () => { a.value = b.value; a.dispatchEvent(new Event('input', { bubbles: true })); sync(); });
        b.addEventListener('change', () => { a.dispatchEvent(new Event('change', { bubbles: true })); b.blur(); });
        row.append(name, b, v); bar.appendChild(row);
        pairs.push([a, b, row, v, a.closest('.wg-e-ctl').querySelector('.wg-e-rv')]);
      });
      sync(); timer = setInterval(sync, 200);
    };
  }

  /* ---------- 엔진 3D 화면 분리 창: 3D 캔버스만 큰 창으로 꺼낸다(같은 엔진 그대로 — 소리·회전수·비교 모드 유지) ---------- */
  const vwg = make('engview', '엔진 3D 화면', '<div class="wg-v-host"></div>');
  vwg.hidden = true;
  const vHost = vwg.querySelector('.wg-v-host');
  let vMark = null, vUnit = null;
  const vBar = mirrorBar(vHost, ewg);
  function popOut(on) {
    if (on === !!vUnit) return;
    if (on) {
      vUnit = engView.parentNode.classList.contains('wg-e-views') ? engView.parentNode : engView;
      vMark = document.createComment('eng-view'); vUnit.parentNode.insertBefore(vMark, vUnit); vHost.appendChild(vUnit);
      vwg.classList.add('on'); vwg.hidden = false; layer.appendChild(vwg);
      const w = Math.min(window.innerWidth - 40, 980), h = Math.min(window.innerHeight - 40, 720), er = ewg.getBoundingClientRect();
      vwg.style.width = w + 'px'; vwg.style.height = h + 'px';
      vwg.style.left = Math.max(0, Math.min(isPhone() ? 0 : er.left - w - GAP < 0 ? 20 : er.left - w - GAP, window.innerWidth - w)) + 'px'; vwg.style.top = Math.max(0, (window.innerHeight - h) / 2) + 'px';
      vwg.classList.add('dm-wg-flash'); setTimeout(() => vwg.classList.remove('dm-wg-flash'), 700);
      ewg.classList.add('e-popped');
    } else {
      vMark.parentNode.insertBefore(vUnit, vMark); vMark.remove(); vMark = vUnit = null;
      vwg.hidden = true; ewg.classList.remove('e-popped');
    }
    vBar(on);
    ewg.querySelector('[data-act="epop2"]').textContent = on ? '⧉ 합치기' : '⧉ 화면 분리';
    popTip();
    window.dispatchEvent(new Event('resize'));
  }
  ewg.querySelector('.dm-wg-ctl').insertAdjacentHTML('afterbegin', '<button type="button" class="dm-wg-m dm-wg-pop" data-act="epop2" aria-label="3D 화면 분리" title="3D 화면만 큰 별도 창으로 분리 / 다시 합치기">⧉ 화면 분리</button>');   // 제목줄에도 둬서 늘 보이게
  ewg.querySelector('[data-act="epop2"]').addEventListener('click', (e) => { e.stopPropagation(); popOut(!vUnit); });
  // ① 3D 화면 모서리 '크게 보기' 단추  ② 화면이 작으면 아래에 안내 띠(×로 닫으면 기억)
  const ov = document.createElement('button'); ov.type = 'button'; ov.className = 'wg-e-pop-ov'; ov.textContent = '⧉ 크게 보기'; ov.title = '3D 화면만 큰 별도 창으로 분리해요';
  ov.addEventListener('click', (e) => { e.stopPropagation(); popOut(true); }); engView.appendChild(ov);
  const tip = document.createElement('div'); tip.className = 'wg-e-pop-tip'; tip.hidden = true;
  tip.innerHTML = '<span>3D 화면이 작아요 — <b>⧉ 별도 창으로 분리</b>하면 크게 볼 수 있어요</span><button type="button" data-t="go">분리하기</button><button type="button" data-t="x" aria-label="안내 닫기">×</button>';
  engView.parentNode.insertBefore(tip, engView.nextSibling);
  let tipOff = false; try { tipOff = localStorage.getItem('wg-pop-tip-off') === '1'; } catch (e) { /* 저장 불가 */ }
  function popTip() { tip.hidden = tipOff || !!vUnit || engView.offsetHeight >= 300 || !engView.offsetHeight; }
  tip.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; e.stopPropagation(); if (b.dataset.t === 'go') popOut(true); else { tipOff = true; try { localStorage.setItem('wg-pop-tip-off', '1'); } catch (e2) { /* 저장 불가 */ } popTip(); } });
  new ResizeObserver(popTip).observe(engView);
  vwg.addEventListener('click', (e) => { const x = e.target.closest('.dm-wg-x'); if (x) { e.stopPropagation(); e.preventDefault(); popOut(false); } }, true);

  /* ---------- 터보 3D 화면 분리 창: 엔진 3D 처럼 3D 화면만 큰 창으로 꺼낸다 ---------- */
  const uwg = make('turboview', '터보 3D 화면', '<div class="wg-v-host"></div>');
  uwg.classList.add('dm-wg-engview'); uwg.hidden = true;
  let uMark = null;
  const uBar = mirrorBar(uwg.querySelector('.wg-v-host'), tbw);
  tbw.querySelector('.dm-wg-ctl').insertAdjacentHTML('afterbegin', '<button type="button" class="dm-wg-m dm-wg-pop" data-act="tpop" aria-label="3D 화면 분리" title="3D 화면만 큰 별도 창으로 분리 / 다시 합치기">⧉ 화면 분리</button>');
  const tPopBtn = tbw.querySelector('[data-act="tpop"]');
  function turboPop(on) {
    if (on === !!uMark || !tView) return;
    if (on) {
      uMark = document.createComment('turbo-view'); tView.parentNode.insertBefore(uMark, tView); uwg.querySelector('.wg-v-host').appendChild(tView);
      uwg.classList.add('on'); uwg.hidden = false; layer.appendChild(uwg);
      const w = Math.min(window.innerWidth - 40, 980), h = Math.min(window.innerHeight - 40, 720), r = tbw.getBoundingClientRect();
      uwg.style.width = w + 'px'; uwg.style.height = h + 'px';
      uwg.style.left = Math.max(0, Math.min(isPhone() ? 0 : r.right + GAP, window.innerWidth - w)) + 'px'; uwg.style.top = Math.max(0, (window.innerHeight - h) / 2) + 'px';
    } else {
      uMark.parentNode.insertBefore(tView, uMark); uMark.remove(); uMark = null; uwg.hidden = true;
    }
    uBar(on);
    tPopBtn.textContent = on ? '⧉ 합치기' : '⧉ 화면 분리';
    window.dispatchEvent(new Event('resize'));
  }
  tPopBtn.addEventListener('click', (e) => { e.stopPropagation(); turboPop(!uMark); });
  tOv.addEventListener('click', (e) => { e.stopPropagation(); turboPop(true); });
  uwg.addEventListener('click', (e) => { const x = e.target.closest('.dm-wg-x'); if (x) { e.stopPropagation(); e.preventDefault(); turboPop(false); } }, true);

  /* ---------- 배치·끌기·숨기기 ---------- */
  const all = [clock, fwg, qwg, ewg, tbw, cwg, twg, gwg];
  sizeEng();
  function place() {
    let y = M, cx = window.innerWidth - W - M;   // 오른쪽에 쌓다가 화면 아래를 넘으면 왼쪽 줄로
    all.forEach((el) => {
      const inSide = !isPhone() && !!(st.side || {})[el.dataset.wg];
      if (inSide) { if (el.parentNode !== sideWgs) sideWgs.appendChild(el); el.hidden = !!(st.hide || {})[el.dataset.wg]; return; }
      if (el.parentNode !== layer) layer.appendChild(el);
      el.hidden = !!(st.hide || {})[el.dataset.wg] && !isPhone();
      if (el.hidden) return;
      const p = st.pos[el.dataset.wg];
      if (!p && y > M && y + el.offsetHeight > window.innerHeight - 60) { y = M; cx -= W + GAP; }
      const x = p ? p[0] : cx + W - el.offsetWidth;   // 넓힌 위젯도 오른쪽 끝을 맞춘다
      const yy = p ? p[1] : y;
      el.style.left = Math.max(0, Math.min(x, window.innerWidth - 80)) + 'px';
      el.style.top = Math.max(0, Math.min(yy, window.innerHeight - 90)) + 'px';
      if (!p) y += el.offsetHeight + GAP;
    });
    dwg.hidden = ewg.hidden || !ewg.classList.contains('e-dyno');
    fitEng();
  }
  // 엔진 창이 화면보다 길면 잘리지 않게 창 안에서 스크롤: 창 아래쪽을 화면 끝에 맞춘다
  function fitEng() {
    if (isPhone() || ewg.parentNode !== layer || ewg.classList.contains('dm-wg-maxi')) { ewg.style.maxHeight = ''; ewg.classList.remove('e-scroll'); return; }
    const top = ewg.offsetTop, mh = Math.max(220, (layer.clientHeight || window.innerHeight) - top - 8);   // 아래 작업표시줄 위까지만
    ewg.style.maxHeight = mh + 'px'; ewg.classList.toggle('e-scroll', ewg.scrollHeight > mh + 1 || ewg.querySelector('.dm-wg-b').scrollHeight > ewg.querySelector('.dm-wg-b').clientHeight + 1);
  }
  layer.addEventListener('pointerup', () => requestAnimationFrame(fitEng));
  new ResizeObserver(() => fitEng()).observe(ewg);
  const barBtn = document.getElementById('dmWidgets');   // 아래 작업표시줄의 켜고 끄기 단추
  const isPhone = () => document.documentElement.classList.contains('dm-phone') || window.innerWidth <= 760;
  // 폰 화면: 위젯은 위에서 내려오는 판(알림 센터처럼)으로 연다. 단추·바깥 빈 곳·×로 닫는다
  const sheet = (open) => {
    const r = document.documentElement, v = open === undefined ? !r.classList.contains('dm-wg-sheet') : open;
    r.classList.toggle('dm-wg-sheet', v);
    if (barBtn) { barBtn.setAttribute('aria-pressed', String(v)); barBtn.classList.toggle('on', v); }
    if (v) { layer.scrollTop = 0; if (!cur) nextQ(); }
  };
  if (barBtn) barBtn.addEventListener('click', (e) => { e.stopPropagation(); if (isPhone()) { sheet(); return; } sideOpen(); });
  function apply() {
    document.documentElement.classList.toggle('dm-wg-off', !st.on);
    if (barBtn && !isPhone()) { const o = document.documentElement.classList.contains('dm-side-open'); barBtn.setAttribute('aria-pressed', String(o)); barBtn.classList.toggle('on', o); }
    renderSide();
    requestAnimationFrame(place);
  }
  // 맨 위로 올리기는 z-index 로만 한다. 끄는 중인 요소를 DOM 에 다시 끼우면 아이패드 사파리가 터치를 놓친다
  let wz = 10;
  const raise = (wg) => { wg.style.zIndex = ++wz; };
  // 정리노트 사이트와 같은 방식: 누른 손잡이가 포인터를 붙잡고 그 손잡이에서 이동을 받는다
  const track = (h, id, mv, up) => {
    const end = () => { h.removeEventListener('pointermove', mv); h.removeEventListener('pointerup', end); h.removeEventListener('pointercancel', end); up(); };
    try { h.setPointerCapture(id); } catch (err) {}
    h.addEventListener('pointermove', mv); h.addEventListener('pointerup', end); h.addEventListener('pointercancel', end);
  };
  layer.addEventListener('pointerdown', (e) => {
    const wg = e.target.closest('.dm-wg');
    if (!wg) return;
    e.stopPropagation();
    if (wg.closest('.dm-side')) return;   // 사이드바 안 위젯은 제자리
    const rz = e.target.closest('.dm-wg-rz');
    if (wg.classList.contains('dm-wg-maxi') && !e.target.closest('button')) return;
    if (!isPhone() && e.button === 0 && rz) {   // 네 모서리·네 변을 끌어 크기 조절(왼쪽·위쪽은 자리도 함께 옮김)
      e.preventDefault();
      const d = rz.dataset.d, isE = wg === ewg, v = isE ? engView : null;
      const x0 = e.clientX, y0 = e.clientY, L0 = wg.offsetLeft, T0 = wg.offsetTop, w0 = wg.offsetWidth, h0 = wg.offsetHeight, vh0 = v ? v.offsetHeight : 0;
      const minW = 220, minH = isE ? 150 : 90;
      wg.classList.add('drag'); raise(wg);
      const mv = (ev) => {
        const dx = ev.clientX - x0, dy = ev.clientY - y0;
        if (d.includes('e')) wg.style.width = Math.max(minW, Math.min(window.innerWidth - L0 - 4, 900, w0 + dx)) + 'px';
        if (d.includes('w')) { const w = Math.max(minW, Math.min(900, w0 - dx, L0 + w0)); wg.style.width = w + 'px'; wg.style.left = (L0 + w0 - w) + 'px'; }
        let dh = 0;
        if (d.includes('s')) dh = dy;
        if (d.includes('n')) dh = -Math.min(dy, T0);
        if (d.includes('n') || d.includes('s')) {
          if (isE) { const vh = Math.max(minH, Math.min(window.innerHeight - 160, ENG_VIEW_MAX, vh0 + dh)); v.style.height = vh + 'px'; if (d.includes('n')) wg.style.top = (T0 - (vh - vh0)) + 'px'; }
          else { const h = Math.max(minH, Math.min(window.innerHeight - 8, h0 + dh)); wg.style.height = h + 'px'; wg.classList.add('dm-wg-sized'); if (d.includes('n')) wg.style.top = (T0 - (h - h0)) + 'px'; }
        }
      };
      const up = () => {
        wg.classList.remove('drag');
        st.size = Object.assign(st.size || {}, { [wg.dataset.wg]: [wg.offsetWidth, isE ? v.offsetHeight : wg.offsetHeight] });
        st.pos[wg.dataset.wg] = [wg.offsetLeft, wg.offsetTop]; save();
      };
      track(rz, e.pointerId, mv, up);
      return;
    }
    if (isPhone() || e.button !== 0 || !e.target.closest('.dm-wg-h') || e.target.closest('button')) return;
    e.preventDefault();
    const r = wg.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
    wg.classList.add('drag');
    raise(wg);   // 집은 위젯을 맨 위로
    const mv = (ev) => { wg.style.left = Math.max(0, Math.min(ev.clientX - dx, window.innerWidth - 60)) + 'px'; wg.style.top = Math.max(0, Math.min(ev.clientY - dy, window.innerHeight - 80)) + 'px'; };
    const up = () => {
      wg.classList.remove('drag');
      st.pos[wg.dataset.wg] = [parseInt(wg.style.left, 10), parseInt(wg.style.top, 10)]; save();
    };
    track(e.target.closest('.dm-wg-h'), e.pointerId, mv, up);
  });
  layer.addEventListener('contextmenu', (e) => { if (e.target.closest('.dm-wg')) e.stopPropagation(); });
  function maxi(wg) {
    const on = !wg.classList.contains('dm-wg-maxi');
    wg.classList.remove('dm-wg-mini'); wg.classList.toggle('dm-wg-maxi', on); raise(wg);
    const mb = wg.querySelector('[data-wact="max"]'); mb.textContent = on ? '❐' : '□'; mb.title = on ? '이전 크기로' : '최대화 (제목줄 더블클릭)';
    const nb = wg.querySelector('[data-wact="min"]'); nb.textContent = '_';
  }
  layer.addEventListener('dblclick', (e) => {
    if (!e.target.closest('.dm-wg')) return;
    e.stopPropagation();
    if (e.target.closest('.dm-side')) return;
    if (!isPhone() && e.target.closest('.dm-wg-h') && !e.target.closest('button')) { maxi(e.target.closest('.dm-wg')); return; }
    const rz = e.target.closest('.dm-wg-rz'), wg = e.target.closest('.dm-wg');
    if (rz && st.size) { delete st.size[wg.dataset.wg]; save(); sizeOne(wg); place(); }
  });
  layer.addEventListener('click', (e) => {
    if (!e.target.closest('.dm-wg')) return;
    e.stopPropagation();
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.wact) {   // 다른 창처럼 최소화(제목줄만) · 최대화(바탕화면 가득)
      const wg = b.closest('.dm-wg');
      if (b.dataset.wact === 'min') { const on = !wg.classList.contains('dm-wg-mini'); wg.classList.remove('dm-wg-maxi'); wg.classList.toggle('dm-wg-mini', on); b.textContent = on ? '▭' : '_'; b.title = on ? '다시 펼치기' : '최소화 (제목줄만 남김)'; }
      else maxi(wg);
      return;
    }
    if (b.classList.contains('dm-wg-x')) { if (isPhone()) sheet(false); else { const id = b.closest('.dm-wg').dataset.wg; st.hide = Object.assign(st.hide || {}, { [id]: true }); save(); apply(); } return; }
    if (b.dataset.act === 'fnext') { fi++; showF(); }
    else if (b.dataset.act === 'fprev') { fi--; showF(); }
    else if (b.dataset.act === 'qnext') nextQ();
    else if (b.classList.contains('wg-ch') && b.closest('.dm-wg') === qwg) pick(Number(b.dataset.i));   // 그림 카드도 .wg-ch를 쓰므로 한 문제 카드 것만
  });
  window.addEventListener('resize', () => {
    if (!isPhone()) document.documentElement.classList.remove('dm-wg-sheet'); else sideOpen(false);
    place();
  });
  layer.addEventListener('click', (e) => { if (isPhone() && e.target === layer) sheet(false); });   // 판 바깥 빈 곳을 누르면 닫힘

  /* ---------- 위젯 사이드바 (맥 알림 센터처럼 오른쪽에서) ---------- */
  const side = document.createElement('aside');
  side.className = 'dm-side'; side.setAttribute('aria-label', '위젯 사이드바');
  side.innerHTML = '<header class="dm-side-h"><b>위젯</b><small class="dm-side-sub" aria-hidden="true"></small><button type="button" class="dm-side-x" aria-label="사이드바 닫기" title="닫기 (Esc)">×</button></header>'
    + '<label class="dm-side-all"><span>바탕화면 위젯 보이기</span><button type="button" class="dm-side-sw" role="switch" data-sact="all"></button></label>'
    + '<ul class="dm-side-list"></ul><div class="dm-side-wgs"></div><p class="dm-side-empty">사이드바에 둔 위젯이 여기에 보여요</p>';
  layer.appendChild(side);
  const sideWgs = side.querySelector('.dm-side-wgs');
  function renderSide() {
    const sw = side.querySelector('[data-sact="all"]'); sw.setAttribute('aria-checked', String(st.on));
    side.querySelector('.dm-side-list').innerHTML = all.map((w) => {
      const id = w.dataset.wg, on = !(st.hide || {})[id], inS = !!(st.side || {})[id];
      return '<li data-id="' + id + '"' + (on ? '' : ' class="off"') + '><span class="dm-side-n">' + esc(w.querySelector('.dm-wg-t').textContent) + '</span>'
        + '<span class="dm-side-seg" role="group" aria-label="놓을 곳"><button type="button" data-where="desk" aria-pressed="' + !inS + '"' + (on ? '' : ' disabled') + ' title="바탕화면에 놓기">바탕화면</button><button type="button" data-where="side" aria-pressed="' + inS + '"' + (on ? '' : ' disabled') + ' title="바탕화면에 놓지 않고 사이드바에만">사이드바</button></span>'
        + '<button type="button" class="dm-side-sw" role="switch" aria-checked="' + on + '" aria-label="' + esc(w.querySelector('.dm-wg-t').textContent) + ' 켜기/끄기"></button></li>';
    }).join('');
    side.classList.toggle('has-wgs', all.some((w) => (st.side || {})[w.dataset.wg] && !(st.hide || {})[w.dataset.wg]));
  }
  function sideOpen(v) {
    const r = document.documentElement, o = v === undefined ? !r.classList.contains('dm-side-open') : v;
    r.classList.toggle('dm-side-open', o);
    if (barBtn && !isPhone()) { barBtn.setAttribute('aria-pressed', String(o)); barBtn.classList.toggle('on', o); }
    if (o) { renderSide(); place(); }
  }
  ['pointerdown', 'click', 'dblclick', 'contextmenu'].forEach((t) => side.addEventListener(t, (e) => { if (!e.target.closest('.dm-wg')) e.stopPropagation(); }));
  side.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b || e.target.closest('.dm-wg')) return;
    if (b.classList.contains('dm-side-x')) { sideOpen(false); return; }
    if (b.dataset.sact === 'all') { st.on = !st.on; save(); apply(); return; }
    const li = b.closest('li'); if (!li) return;
    const id = li.dataset.id;
    if (b.classList.contains('dm-side-sw')) { const on = !!(st.hide || {})[id]; st.hide = Object.assign(st.hide || {}, { [id]: !on }); if (on && !(st.side || {})[id]) st.on = true; }
    else if (b.dataset.where) st.side = Object.assign(st.side || {}, { [id]: b.dataset.where === 'side' });
    save(); apply();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.documentElement.classList.contains('dm-side-open')) sideOpen(false); });
  document.addEventListener('pointerdown', (e) => { if (document.documentElement.classList.contains('dm-side-open') && !e.target.closest('.dm-side') && !e.target.closest('#dmWidgets') && !e.target.closest('.dm-wg')) sideOpen(false); });

  window.DESK_WIDGETS = {
    side: sideOpen,
    isOn: () => st.on,
    toggle() { st.on = !st.on; save(); apply(); },
    reset() { st.pos = {}; st.size = {}; st.hide = {}; st.side = {}; st.on = true; save(); sizeEng(); apply(); },
    list: () => all.map((w) => ({ id: w.dataset.wg, title: w.querySelector('.dm-wg-t').textContent, on: !(st.hide || {})[w.dataset.wg] })),
    setOne(id, on) { st.hide = Object.assign(st.hide || {}, { [id]: !on }); if (on) st.on = true; save(); apply(); },
    show(id) {   // 바탕화면 아이콘(엔진 3D 등)으로 위젯 하나를 켜고 맨 앞으로
      if (isPhone()) { sheet(true); const el = all.find((w) => w.dataset.wg === id); if (el) el.scrollIntoView({ block: 'start' }); return; }
      st.hide = Object.assign(st.hide || {}, { [id]: false }); st.on = true; save(); apply();
      if ((st.side || {})[id]) sideOpen(true);
      const el = all.find((w) => w.dataset.wg === id); if (el) { layer.appendChild(el); el.classList.add('dm-wg-flash'); setTimeout(() => el.classList.remove('dm-wg-flash'), 700); }
    }
  };

  tickClock(); setInterval(tickClock, 15000);
  showF(); loadWx(); setInterval(loadWx, 30 * 60 * 1000);
  nextQ().then(() => apply());
  apply();
})();
