/* Car Wiki: 엔진 → 차량 백과. 위키백과 같은 화면(검색·정보상자·본문).
 * 주소: #/carwiki · #/carwiki/s/<검색어> · #/carwiki/e/<엔진키> · #/carwiki/c/<차량번호>
 * 엔진 3D 위젯과 연결: "엔진 3D 위젯으로 보기"는 위젯을 켜고 그 엔진 탭을 누른다(데스크탑 모드의 창 안 앱은 parent 의 위젯을 쓴다). */
(function () {
  const D = window.CARWIKI;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const norm = (s) => String(s || '').toLowerCase().replace(/[\s\-_/·.,()]/g, '');
  const carsOf = (k) => D.cars.filter((c) => c.e === k);
  const eLink = (k) => `<a href="#/carwiki/e/${k}">${esc(D.E[k].n)}</a>`;
  const cLink = (c) => `<a href="#/carwiki/c/${c.id}">${esc(c.b)} ${esc(c.m)}</a>`;
  const wgOwner = () => window.DESK_WIDGETS ? window : (window.parent !== window && window.parent.DESK_WIDGETS ? window.parent : null);

  /* 엔진 3D 위젯 열기 + 그 엔진 탭 선택 (위젯의 3D 엔진이 불러와진 뒤에야 탭이 먹으므로 잠깐 반복) */
  function openInWidget(key, note) {
    const w = wgOwner(), msg = document.getElementById('cw-wgmsg');
    if (!w) { if (msg) msg.textContent = '엔진 3D 위젯은 데스크탑 모드(가상 PC)에서 열려요. 화면 설정에서 데스크탑 모드를 켜 보세요.'; return; }
    w.DESK_WIDGETS.show('engine');
    const doc = w.document; let n = 0;
    const t = setInterval(() => {
      const tab = doc.querySelector('.wg-e-tab[data-eng="' + key + '"]');
      if (tab) tab.click();
      if ((tab && tab.classList.contains('on') && ++n > 1) || ++n > 40) clearInterval(t);
    }, 120);
    if (msg) msg.textContent = '엔진 3D 위젯에서 ' + D.E[key].n + '을(를) 열었어요.' + (note ? ' ' + note : '');
  }

  const head = (q) => `
    <div class="cw-top">
      <a class="cw-logo" href="#/carwiki"><span class="cw-globe">⚙</span><span><b>CAR WIKI</b><i>엔진으로 보는 자동차 백과</i></span></a>
      <form class="cw-search" role="search" onsubmit="return false">
        <input id="cw-q" type="search" value="${esc(q || '')}" placeholder="차량·브랜드·엔진 검색 (예: GT3, 수프라, V8, 로터리)" autocomplete="off" />
        <button type="button" id="cw-go">검색</button>
      </form>
    </div>`;

  function match(q) {
    const toks = q.trim().split(/\s+/).map(norm).filter(Boolean);
    if (!toks.length) return { es: [], cs: [] };
    const hay = (x) => norm(x);
    const es = Object.keys(D.E).filter((k) => toks.every((t) => hay(k + D.E[k].n + D.E[k].d + D.G[D.E[k].g]).includes(t)));
    const cs = D.cars.filter((c) => toks.every((t) => hay(c.b + c.m + c.y + c.s + c.d + c.e + D.E[c.e].n).includes(t)));
    return { es, cs };
  }
  function results(q) {
    const { es, cs } = match(q);
    if (!q.trim()) return '';
    if (!es.length && !cs.length) return `<p class="cw-none">"${esc(q)}"에 맞는 문서가 없어요. 브랜드·모델·엔진 이름(예: 직6, 박서, 터보)으로 찾아 보세요.</p>`;
    return `<p class="cw-count">엔진 ${es.length}건 · 차량 ${cs.length}건</p>`
      + (es.length ? `<h2>엔진</h2><ul class="cw-list">${es.map((k) => `<li>${eLink(k)} <span class="cw-sub">· ${esc(D.G[D.E[k].g])} · 대표 차량 ${carsOf(k).length}대</span></li>`).join('')}</ul>` : '')
      + (cs.length ? `<h2>차량</h2><ul class="cw-list">${cs.map((c) => `<li>${cLink(c)} <span class="cw-sub">· ${esc(c.y)} · ${eLink(c.e)}</span><div class="cw-s">${esc(c.s)}</div></li>`).join('')}</ul>` : '');
  }

  function bindSearch(root, q0) {
    const inp = root.querySelector('#cw-q'), out = root.querySelector('#cw-out'), go = root.querySelector('#cw-go');
    let t = null;
    const run = () => {
      const q = inp.value;
      if (out) out.innerHTML = results(q) || out.dataset.home || '';
      history.replaceState(null, '', '#/carwiki' + (q.trim() ? '/s/' + encodeURIComponent(q.trim()) : ''));
    };
    inp.addEventListener('input', () => { clearTimeout(t); t = setTimeout(run, 120); });
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') run(); });
    if (go) go.addEventListener('click', run);
    if (q0) { inp.value = q0; }
  }
  const wire = (root) => root.querySelectorAll('[data-wg]').forEach((b) => b.addEventListener('click', () => openInWidget(b.dataset.wg)));

  function homeBody() {
    const groups = Object.keys(D.G).map((g) => {
      const ks = Object.keys(D.E).filter((k) => D.E[k].g === g);
      return `<section class="cw-grp"><h3>${esc(D.G[g])} <small>${ks.length}종</small></h3><ul>${ks.map((k) => `<li>${eLink(k)} <span class="cw-sub">${carsOf(k).length}</span></li>`).join('')}</ul></section>`;
    }).join('');
    const keys = Object.keys(D.E), day = Math.floor(Date.now() / 864e5), tk = keys[day % keys.length], tc = carsOf(tk)[0];
    const pop = ['GT3', '수프라', 'V8', '로터리', 'VTEC', '박서', 'W16', '터보', '디젤', '두카티'];
    return `
      <div class="cw-welcome"><b>Car Wiki</b>에 오신 것을 환영합니다. 엔진 <b>${keys.length}</b>종과 그 엔진을 쓴 대표 차량 <b>${D.cars.length}</b>대를 정리했어요. 엔진을 고르고 <b>엔진 3D 위젯</b>으로 바로 돌려 볼 수 있어요.</div>
      <div class="cw-pop">${pop.map((p) => `<a href="#/carwiki/s/${encodeURIComponent(p)}">${esc(p)}</a>`).join('')}</div>
      <div class="cw-today"><h2>오늘의 엔진</h2><p>${eLink(tk)} — ${esc(D.E[tk].d)}</p>${tc ? `<p class="cw-sub">대표 차량: ${cLink(tc)} (${esc(tc.y)})</p>` : ''}</div>
      <h2>엔진 종류별로 찾기</h2><div class="cw-grid">${groups}</div>`;
  }

  function engineBody(k) {
    const E = D.E[k], cs = carsOf(k), same = Object.keys(D.E).filter((x) => x !== k && D.E[x].g === E.g);
    return `
      <h1>${esc(E.n)}</h1><p class="cw-sub">엔진 · ${esc(D.G[E.g])}</p>
      <table class="cw-info"><caption>${esc(E.n)}</caption>
        <tr><th>묶음</th><td>${esc(D.G[E.g])}</td></tr><tr><th>위젯 키</th><td>${esc(k)}</td></tr><tr><th>대표 차량</th><td>${cs.length}대</td></tr></table>
      <p>${esc(E.d)}</p>
      <div class="cw-act"><button type="button" class="cw-btn" data-wg="${k}">⚙ 엔진 3D 위젯으로 보기</button><span id="cw-wgmsg" class="cw-sub"></span></div>
      <h2>이 엔진을 쓴 대표 차량</h2>
      <table class="cw-tbl"><tr><th>차량</th><th>연식</th><th>제원</th><th>설명</th></tr>${cs.map((c) => `<tr><td>${cLink(c)}</td><td>${esc(c.y)}</td><td>${esc(c.s)}</td><td>${esc(c.d)}</td></tr>`).join('')}</table>
      <h2>같은 묶음의 엔진</h2><p class="cw-chips">${same.map((x) => eLink(x)).join(' · ')}</p>
      <p class="cw-foot">출력·배기량은 시장·연식·튜닝에 따라 달라 "약" 값입니다.</p>`;
  }
  function carBody(c) {
    const E = D.E[c.e], more = carsOf(c.e).filter((x) => x.id !== c.id);
    return `
      <h1>${esc(c.b)} ${esc(c.m)}</h1><p class="cw-sub">차량 · ${esc(c.y)}</p>
      <table class="cw-info"><caption>${esc(c.b)} ${esc(c.m)}</caption>
        <tr><th>브랜드</th><td>${esc(c.b)}</td></tr><tr><th>연식</th><td>${esc(c.y)}</td></tr><tr><th>엔진</th><td>${eLink(c.e)}</td></tr><tr><th>제원</th><td>${esc(c.s)}</td></tr></table>
      <p><b>${esc(c.b)} ${esc(c.m)}</b>은(는) ${esc(c.d)}. ${esc(c.s)} 사양이 대표적이에요.</p>
      <h2>엔진: ${esc(E.n)}</h2><p>${esc(E.d)}</p>
      <div class="cw-act"><button type="button" class="cw-btn" data-wg="${c.e}">⚙ 이 엔진을 3D 위젯으로 보기</button><span id="cw-wgmsg" class="cw-sub"></span></div>
      ${more.length ? `<h2>같은 엔진을 쓴 다른 차량</h2><ul class="cw-list">${more.map((x) => `<li>${cLink(x)} <span class="cw-sub">· ${esc(x.y)} · ${esc(x.s)}</span></li>`).join('')}</ul>` : ''}`;
  }

  async function render(a, b) {
    const view = document.getElementById('view');
    let body, q = '', home = '';
    if (a === 's') { q = decodeURIComponent(b || ''); body = results(q); }
    else if (a === 'e' && D.E[b]) body = engineBody(b);
    else if (a === 'c' && D.cars[+b]) body = carBody(D.cars[+b]);
    else { home = homeBody(); body = home; }
    view.innerHTML = `<div class="cw">${head(q)}<div class="cw-page" id="cw-out" data-home="${esc(home || homeBody())}">${body}</div></div>`;
    const root = view.querySelector('.cw');
    bindSearch(root, q); wire(root);
    // 위젯 쪽에서 들어온 경우를 위해 문서 제목 비슷하게 맨 위로
    window.scrollTo(0, 0);
  }
  window.CARWIKI_UI = { render, openInWidget };
})();
