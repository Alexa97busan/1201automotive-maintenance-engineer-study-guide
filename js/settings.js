/* 화면 설정: 테마(올드맥 흑백 / 매트릭스), 매트릭스 색, CRT 스캔라인, 곡률, 디지털 레인
 * 저장 키: study-theme-v1 (학습 기록과 분리). 변경 시 'themechange' 이벤트를 보낸다.
 */
(function () {
  const KEY = 'study-theme-v1';
  const root = document.documentElement;
  const DEFAULTS = { theme: 'win', ver: 2, palette: 'green', crt: true, curve: false, rain: true, decode: true, glitch: true, sound: true, haptic: true, vol: 70, hap: 100, mode: 'desktop', icons: 'auto', fs: 100 };
  /* 데스크탑 창 안에 띄운 앱(?embed=1)은 설정만 따르고 데스크탑 모드·설정 바는 쓰지 않는다 */
  const EMBED = new URLSearchParams(location.search).has('embed');
  root.classList.toggle('embed', EMBED);
  /* 테마 전환 연출용 미리보기(?vtpreview=테마): 칼에 베인 화면 뒤에 보일 '새 테마 데스크탑'을 iframe 으로 띄울 때 쓴다.
   * 그 테마로 보이기만 하고 설정은 저장하지 않으며 소리·진동은 끈다. */
  const PREVIEW = new URLSearchParams(location.search).get('vtpreview');
  root.classList.toggle('vt-preview', !!PREVIEW);

  function load() {
    // 일반 사이트 모드는 없앴으므로, 예전에 저장된 'site' 값도 데스크탑 모드로 본다
    try {
      const saved = JSON.parse(localStorage.getItem(KEY)) || {};
      // 기본 테마를 디어 OS 로 바꾼 버전(ver 2): 예전에 저장된 설정은 테마만 디어 OS 로 한 번 바꾸고 나머지는 유지한다
      if (saved.ver !== 2) { saved.theme = 'win'; saved.ver = 2; }
      return Object.assign({}, DEFAULTS, saved, { mode: 'desktop' }, PREVIEW ? { theme: PREVIEW, sound: false, haptic: false } : {});
    } catch (e) { return Object.assign({}, DEFAULTS); }
  }
  function save(s) {
    if (PREVIEW) return;   // 미리보기는 사용자 설정을 건드리지 않는다
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* 저장 불가 환경 */ }
  }

  /* 곡률 맵: 가장자리가 바깥으로 볼록하게 나오도록 안쪽 픽셀을 끌어오는 변위 이미지 */
  function buildCurveMap() {
    const W = 256, H = 256;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d');
    const img = g.createImageData(W, H);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const u = (x / (W - 1)) * 2 - 1;
        const v = (y / (H - 1)) * 2 - 1;
        const r2 = u * u + v * v;
        const R = Math.max(0, Math.min(1, 0.5 - 0.25 * u * r2));
        const G = Math.max(0, Math.min(1, 0.5 - 0.25 * v * r2));
        const i = (y * W + x) * 4;
        img.data[i] = Math.round(R * 255);
        img.data[i + 1] = Math.round(G * 255);
        img.data[i + 2] = 128;
        img.data[i + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    return c.toDataURL('image/png');
  }

  let mapReady = false;
  function ensureCurveMap() {
    if (mapReady) return;
    const el = document.getElementById('crt-map');
    if (!el) return;
    el.setAttribute('href', buildCurveMap());
    el.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', el.getAttribute('href'));
    mapReady = true;
  }

  function apply(s) {
    const picked = ['mac', 'dear', 'win', 'nature', 'coast', 'ios', 'reel', 'noir', 'veil'].includes(s.theme) ? s.theme : 'matrix';
    // 신부 누아르(noir)는 복수극 필름(reel)의 소리·연출을 물려받고 겉모습(styles-noir.css)만 바꾼다
    const variant = picked === 'noir' ? 'noir' : picked === 'veil' ? 'noir veil' : '';  // 화이트 베일은 누아르 위에 한 겹 더
    const theme = variant ? 'reel' : picked;
    const isMac = theme !== 'matrix';  // 매트릭스가 아닌 테마(올드맥·디어 OS)는 레인·CRT·팔레트를 쓰지 않는다
    root.setAttribute('data-theme', theme);
    if (variant) root.setAttribute('data-variant', variant); else root.removeAttribute('data-variant');
    root.setAttribute('data-palette', s.palette);
    document.getElementById('css-matrix').disabled = theme !== 'matrix';
    document.getElementById('css-mac').disabled = theme !== 'mac';
    document.getElementById('css-dear').disabled = theme !== 'dear';
    document.getElementById('css-win').disabled = theme !== 'win';
    document.getElementById('css-nature').disabled = theme !== 'nature';
    document.getElementById('css-coast').disabled = theme !== 'coast';
    document.getElementById('css-ios').disabled = theme !== 'ios';
    document.getElementById('css-reel').disabled = theme !== 'reel';
    document.getElementById('css-noir').disabled = !variant;
    document.getElementById('css-veil').disabled = picked !== 'veil';
    root.classList.toggle('fx-crt', !isMac && s.crt);
    root.classList.toggle('fx-curve', !isMac && s.curve);
    const desk = !EMBED && s.mode === 'desktop';
    root.classList.toggle('mode-desktop', desk);
    root.setAttribute('data-icons', ['new', 'matrix', 'dear', 'win', 'nature', 'coast', 'ios', 'reel', 'noir', 'veil'].includes(s.icons) ? s.icons : 'auto');
    root.style.setProperty('--ui-scale', String(Math.min(130, Math.max(80, Number(s.fs) || 100)) / 100));
    root.classList.toggle('no-rain', EMBED || isMac || !s.rain);
    if (!isMac && s.curve) ensureCurveMap();

    document.querySelectorAll('[data-matrix-only]').forEach((el) => { el.classList.toggle('hidden', isMac); });
    document.getElementById('set-theme').value = picked;
    document.getElementById('set-palette').value = s.palette;
    document.getElementById('set-mode').value = s.mode === 'desktop' ? 'desktop' : 'site';
    document.getElementById('set-crt').checked = !!s.crt;
    document.getElementById('set-curve').checked = !!s.curve;
    document.getElementById('set-rain').checked = !!s.rain;
    document.dispatchEvent(new CustomEvent('themechange', { detail: s }));
  }

  function bind() {
    const set = (patch) => {
      const s = Object.assign(load(), patch);
      save(s);
      apply(s);
    };
    document.getElementById('set-theme').addEventListener('change', (e) => set({ theme: e.target.value }));
    document.getElementById('set-palette').addEventListener('change', (e) => set({ palette: e.target.value }));
    document.getElementById('set-mode').addEventListener('change', (e) => set({ mode: e.target.value }));
    document.getElementById('set-crt').addEventListener('change', (e) => set({ crt: e.target.checked }));
    document.getElementById('set-curve').addEventListener('change', (e) => set({ curve: e.target.checked }));
    document.getElementById('set-rain').addEventListener('change', (e) => set({ rain: e.target.checked }));
  }

  bind();
  apply(load());
  // 다른 창(바탕화면 속 앱)에서 설정을 바꾸면 이 창도 바로 따라간다
  window.addEventListener('storage', (e) => { if (e.key === KEY) apply(load()); });
  window.THEME = { load, get: load, set: (patch) => { const s = Object.assign(load(), patch); save(s); apply(s); } };
})();
