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


  /* ---------- 위키백과 연동 (CORS 허용 공개 API, 서버 불필요) ---------- */
  const cache = new Map();
  const jget = async (url) => {   // 성공한 응답만 캐시. 너무 자주 부르면(429) 잠깐 쉬었다 다시 시도
    if (cache.has(url)) return cache.get(url);
    for (let i = 0; i < 3; i++) {
      try {
        const r = await fetch(url);
        if (r.status === 429 || r.status >= 500) { await new Promise((ok) => setTimeout(ok, 700 * (i + 1))); continue; }
        const j = r.ok ? await r.json() : null; if (j) cache.set(url, j); return j;
      } catch (e) { await new Promise((ok) => setTimeout(ok, 500)); }
    }
    return null;
  };
  const API = (lang) => 'https://' + lang + '.wikipedia.org/w/api.php?format=json&origin=*&';
  const SUM = (lang, t) => 'https://' + lang + '.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(String(t).replace(/ /g, '_')) + '?redirect=true';
  const strip = (h) => String(h || '').replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&#039;/g, "'");
  async function wsearch(lang, q, n) {
    const j = await jget(API(lang) + 'action=query&list=search&srlimit=' + (n || 6) + '&srsearch=' + encodeURIComponent(q));
    return ((j && j.query && j.query.search) || []).map((x) => ({ lang, title: x.title, snip: strip(x.snippet) }));
  }
  async function wsummary(lang, title) {
    const j = await jget(SUM(lang, title));
    if (!j || j.type === 'https://mediawiki.org/wiki/HyperSwitch/errors/not_found' || !j.extract) return null;
    if (j.type === 'disambiguation') return null;
    return { lang, title: j.title, desc: j.description || '', extract: j.extract, thumb: j.thumbnail && j.thumbnail.source, url: j.content_urls && j.content_urls.desktop.page };
  }
  async function koTitleOf(enTitle) {   // 영어 문서의 한국어 언어 링크
    const j = await jget(API('en') + 'action=query&redirects=1&prop=langlinks&lllang=ko&titles=' + encodeURIComponent(enTitle));
    const pg = j && j.query && j.query.pages && Object.values(j.query.pages)[0];
    return pg && pg.langlinks && pg.langlinks[0] && pg.langlinks[0]['*'];
  }
  /* 영어 제목 → { ko, en }: 한국어 문서가 충분히 길면 한국어를 우선, 없거나 짧으면 영어로 보완 */
  async function wikiDoc(enTitle) {
    let en = await wsummary('en', enTitle);
    if (!en) { const hit = (await wsearch('en', enTitle, 1))[0]; if (hit) en = await wsummary('en', hit.title); }
    if (!en) return null;
    const kt = await koTitleOf(en.title), ko = kt ? await wsummary('ko', kt) : null;
    const useKo = ko && ko.extract.length >= 100;
    return { main: useKo ? ko : en, other: useKo ? en : ko, fallbackEn: !useKo };
  }
  const fileUrl = (src) => {
    const m = /\/wikipedia\/(commons|en|ko)\/(?:thumb\/)?[0-9a-f]\/[0-9a-f]{2}\/([^/]+)/.exec(src || '');
    return m ? (m[1] === 'commons' ? 'https://commons.wikimedia.org/wiki/File:' : 'https://' + m[1] + '.wikipedia.org/wiki/File:') + m[2] : '';
  };
  function cardHtml(d, note) {
    if (!d) return '<div class="cw-wp"><div class="cw-wp-h">위키백과</div><p class="cw-sub">위키백과 문서를 찾지 못했거나 불러오지 못했어요. (인터넷 연결을 확인해 주세요)</p></div>';
    const m = d.main, lang = m.lang === 'ko' ? '한국어 위키백과' : 'English Wikipedia', fu = fileUrl(m.thumb);
    return `<div class="cw-wp"><div class="cw-wp-h">위키백과 · ${lang}${d.fallbackEn ? ' <em>(한국어 문서가 없거나 짧아 영어판으로 보완)</em>' : ''}</div>
      ${m.thumb ? `<figure><img src="${esc(m.thumb)}" alt="${esc(m.title)}" loading="lazy" />${fu ? `<figcaption><a href="${esc(fu)}" target="_blank" rel="noopener">사진 출처·라이선스</a></figcaption>` : ''}</figure>` : ''}
      <p class="cw-wp-t"><b>${esc(m.title)}</b>${m.desc ? ' <span class="cw-sub">— ' + esc(m.desc) + '</span>' : ''}</p>
      <p>${esc(m.extract)}</p>
      <p class="cw-wp-l"><a href="${wpLink(m.lang, m.title)}">위키백과 원문을 이 창에서 보기</a> · <a href="${esc(m.url)}" target="_blank" rel="noopener">새 탭 ↗</a>${d.other && d.other.url ? ` · <a href="${esc(d.other.url)}" target="_blank" rel="noopener">${d.other.lang === 'ko' ? '한국어' : 'English'} 문서 ↗</a>` : ''}</p>
      <p class="cw-wp-c">글: 위키백과 기여자, <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.ko" target="_blank" rel="noopener">CC BY-SA 4.0</a> · 사진은 파일 페이지의 라이선스를 따릅니다.${note ? ' ' + esc(note) : ''}</p><div style="clear:both"></div></div>`;
  }
  async function fillCard(id, load, after, keep) {
    const el = document.getElementById(id); if (!el) return;
    const d = await load().catch(() => null);
    const again = document.getElementById(id); if (!again || again !== el) return;   // 그 사이 다른 화면으로 넘어갔으면 버린다
    if (!keep) {
      el.innerHTML = cardHtml(d);
      if (d) {   // '원문을 이 창에서 보기'를 누를 필요 없이 위키백과 원문을 바로 아래에 보여 준다
        const lk = el.querySelector('.cw-wp-l a'); if (lk) { const t = lk.nextSibling; if (t && t.nodeType === 3) t.textContent = t.textContent.replace(/^\s*·\s*/, ''); lk.remove(); }
        el.insertAdjacentHTML('beforeend', wpFrame(d.main.lang, d.main.title));
      }
    }
    if (after) after(d, el);
  }
  /* 위키백과 글에서 엔진 종류를 대략 짐작(자동 감지, 틀릴 수 있음) */
  const PAT = [
    [/V12|V형 ?12|12기통/i, 'V12'], [/V10|V형 ?10/i, 'V10'], [/V8|V형 ?8/i, 'V8'], [/V6|V형 ?6/i, 'V6'], [/W16/i, 'W16'], [/W12/i, 'W12'],
    [/flat[- ]?six|수평 ?대향 ?6|boxer[- ]?6|플랫 ?6/i, 'B6'], [/flat[- ]?four|수평 ?대향 ?4|boxer|박서/i, 'B4'],
    [/rotary|wankel|로터리|방켈/i, 'R2'], [/straight[- ]?six|inline[- ]?six|직렬 ?6|직6/i, 'I6'], [/straight[- ]?five|inline[- ]?five|직렬 ?5|직5/i, 'I5'],
    [/straight[- ]?four|inline[- ]?four|직렬 ?4|직4/i, 'I4'], [/straight[- ]?three|inline[- ]?three|직렬 ?3|3기통/i, 'I3'], [/two-stroke|2행정/i, 'S2'],
    [/diesel|디젤/i, 'D4'], [/hybrid|하이브리드/i, 'HY4'], [/V-?twin|L-?twin|V형 ?2/i, 'V2'],
  ];
  function guessEngines(text) {
    const hits = [];
    PAT.forEach(([re, k]) => { const m = re.exec(text); if (m) hits.push([m.index, k]); });
    return hits.sort((a, b) => a[0] - b[0]).map((x) => x[1]).filter((k, i, a) => a.indexOf(k) === i).slice(0, 3);
  }
  async function wikiSearchSection(q, token, box) {
    box.innerHTML = '<h2>위키백과 검색 결과</h2><p class="cw-sub">불러오는 중…</p>';
    let r = await wsearch('ko', q, 6);
    if (r.length < 3) r = r.concat((await wsearch('en', q, 6 - r.length)).filter((x) => !r.some((y) => y.title === x.title)));
    if (box.dataset.t !== token) return;
    const mine = new Set(D.cars.map((c) => norm(c.b + c.m)));
    box.innerHTML = '<h2>위키백과 검색 결과</h2>' + (r.length
      ? `<ul class="cw-list">${r.map((x) => `<li><a href="#/carwiki/w/${x.lang}~${encodeURIComponent(x.title)}">${esc(x.title)}</a> <span class="cw-sub">· ${x.lang === 'ko' ? '한국어' : 'English'} 위키백과</span><div class="cw-s">${esc(x.snip)}…</div></li>`).join('')}</ul>`
      : '<p class="cw-sub">위키백과에서도 찾지 못했어요.</p>') + '<p><a href="' + wpLink('ko', '?' + q) + '">🌐 위키백과 사이트에서 "' + esc(q) + '" 검색 결과 직접 보기</a></p><p class="cw-wp-c">위키백과 문서는 CC BY-SA 4.0으로 제공됩니다. 우리 데이터에 없는 차량은 문서를 열어 엔진을 연결해 볼 수 있어요.</p>';
  }
  /* 실제 위키백과 사이트를 창 안에 그대로 보여준다(위키백과는 iframe 삽입을 막지 않는다). title: '' 대문 · '?검색어' 검색 · 그 밖은 문서 제목 */
  function wpUrl(lang, title) {
    const h = 'https://' + lang + '.m.wikipedia.org/';
    if (!title) return h + 'wiki/' + (lang === 'ko' ? encodeURIComponent('위키백과:대문') : 'Main_Page');
    if (title[0] === '?') return h + 'w/index.php?search=' + encodeURIComponent(title.slice(1));
    return h + 'wiki/' + encodeURIComponent(title.replace(/ /g, '_'));
  }
  const wpLink = (lang, title) => '#/carwiki/wp/' + lang + '~' + encodeURIComponent(title || '');
  function wpFrame(lang, title) {
    const u = wpUrl(lang, title), ext = u.replace('.m.', '.');
    const nm = !title ? 'https://namu.wiki/' : (title[0] === '?' || lang !== 'ko') ? 'https://namu.wiki/Search?q=' + encodeURIComponent(title[0] === '?' ? title.slice(1) : title) : 'https://namu.wiki/w/' + encodeURIComponent(title);   // 나무위키는 창 삽입을 막아서 새 탭으로 연다
    return `<div class="cw-wpbar"><b>위키백과</b> ${lang === 'ko' ? '<b>한국어</b>' : `<a href="${wpLink('ko', title)}">한국어</a>`} · ${lang === 'en' ? '<b>English</b>' : `<a href="${wpLink('en', title)}">English</a>`}
        <a href="${esc(nm)}" target="_blank" rel="noopener" class="cw-wpx">나무위키로 보기 ↗</a> <a href="${esc(ext)}" target="_blank" rel="noopener" class="cw-wpx">새 탭에서 열기 ↗</a></div>
      <iframe class="cw-wpframe" src="${esc(u)}" title="위키백과" referrerpolicy="no-referrer" allow="fullscreen" loading="eager"></iframe>
      <p class="cw-wp-c">실제 위키백과 사이트(${esc(new URL(u).host)})를 그대로 보여주는 화면이에요. 안에서 링크를 따라가면 위키백과 안에서 이동하고, 위쪽 ◀ ▶는 Car Wiki 기록을 오가요. 글은 CC BY-SA 4.0.</p>`;
  }
  function wikiPage(lang, title) {
    const id = 'cw-wp';
    return `<h1>${esc(title)}</h1><p class="cw-sub">위키백과 문서 · ${lang === 'ko' ? '한국어' : 'English'}</p>
      <div id="${id}">${wpFrame(lang, title)}</div><div id="cw-guess"></div>`;
  }

  /* 크롬처럼 뒤로·앞으로·홈: 창 안 기록을 따로 들고 있다(검색어를 칠 때 주소만 바꾸는 것도 같은 칸에 덮어쓴다) */
  const nav = { stack: [], idx: -1, pending: false };
  let scope = 'all';   // all 전체 · local 우리 데이터 · wiki 위키백과
  function navTrack() {
    const cur = location.hash || '#/carwiki';
    if (nav.idx < 0) { nav.stack = [cur]; nav.idx = 0; }
    else if (nav.pending) nav.pending = false;
    else if (cur !== nav.stack[nav.idx]) { nav.stack = nav.stack.slice(0, nav.idx + 1); nav.stack.push(cur); nav.idx++; }
  }
  function navGo(d) {
    const i = nav.idx + d; if (i < 0 || i >= nav.stack.length) return;
    nav.idx = i; if (nav.stack[i] !== location.hash) { nav.pending = true; location.hash = nav.stack[i]; }
  }
  function navState(root) {
    const b = root.querySelector('#cw-back'), f = root.querySelector('#cw-fwd');
    if (b) b.disabled = nav.idx <= 0; if (f) f.disabled = nav.idx >= nav.stack.length - 1;
  }

  const head = (q) => `
    <div class="cw-top">
      <div class="cw-nav" role="group" aria-label="이동">
        <button type="button" id="cw-back" title="뒤로 (Alt+←)" aria-label="뒤로">◀</button><button type="button" id="cw-fwd" title="앞으로 (Alt+→)" aria-label="앞으로">▶</button><button type="button" id="cw-home" title="Car Wiki 처음" aria-label="처음">⌂</button>
      </div>
      <a class="cw-logo" href="#/carwiki"><span class="cw-globe">⚙</span><span><b>CAR WIKI</b><i>엔진으로 보는 자동차 백과</i></span></a>
      <form class="cw-search" role="search" onsubmit="return false">
        <input id="cw-q" type="search" value="${esc(q || '')}" placeholder="차량·브랜드·엔진 검색 (예: GT3, 수프라, V8, 로터리)" autocomplete="off" />
        <button type="button" id="cw-go">검색</button>
      </form>
      <a class="cw-wphome" href="#/carwiki/wp/ko~" title="실제 위키백과 대문을 이 화면 안에서 열기">🌐 위키백과 홈</a>
      <div class="cw-scope" role="radiogroup" aria-label="검색 범위">${[['all', '전체'], ['local', '우리 데이터'], ['wiki', '위키백과']].map(([v, l]) => `<button type="button" role="radio" data-scope="${v}" aria-checked="${scope === v}" class="${scope === v ? 'on' : ''}">${l}</button>`).join('')}</div>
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
      if (out) out.innerHTML = scope === 'wiki' && q.trim() ? '' : (results(q) || out.dataset.home || '');
      if (out && scope !== 'local' && q.trim().length >= 2) { const box = document.createElement('div'); box.dataset.t = String(Date.now()); out.appendChild(box); wikiSearchSection(q.trim(), box.dataset.t, box); }
      history.replaceState(null, '', '#/carwiki' + (q.trim() ? '/s/' + encodeURIComponent(q.trim()) : '')); nav.stack[nav.idx] = location.hash;
    };
    inp.addEventListener('input', () => { clearTimeout(t); t = setTimeout(run, 120); });
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') run(); });
    if (go) go.addEventListener('click', run);
    root.querySelectorAll('[data-scope]').forEach((b) => b.addEventListener('click', () => {
      scope = b.dataset.scope;
      root.querySelectorAll('[data-scope]').forEach((x) => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-checked', String(on)); });
      if (inp.value.trim()) run();
    }));
    root.querySelector('#cw-back').addEventListener('click', () => navGo(-1));
    root.querySelector('#cw-fwd').addEventListener('click', () => navGo(1));
    root.querySelector('#cw-home').addEventListener('click', () => { location.hash = '#/carwiki'; });
    root.addEventListener('keydown', (e) => { if (e.altKey && e.key === 'ArrowLeft') { e.preventDefault(); navGo(-1); } else if (e.altKey && e.key === 'ArrowRight') { e.preventDefault(); navGo(1); } });
    if (q0) { inp.value = q0; if (scope !== 'local' && q0.trim().length >= 2 && out) { const box = document.createElement('div'); box.dataset.t = 'init'; out.appendChild(box); wikiSearchSection(q0.trim(), 'init', box); } }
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
      <p><a class="cw-btn cw-btn-a" href="#/carwiki/wp/ko~">🌐 실제 위키백과 홈 열기</a> <span class="cw-sub">한국어 대문을 이 화면 안에서 그대로 봐요</span></p>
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
      <h2>위키백과</h2><div id="cw-wp"><p class="cw-sub">위키백과를 불러오는 중…</p></div>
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
      <h2>위키백과</h2><div id="cw-wp"><p class="cw-sub">위키백과를 불러오는 중…</p></div>
      <h2>엔진: ${esc(E.n)}</h2><p>${esc(E.d)}</p>
      <div class="cw-act"><button type="button" class="cw-btn" data-wg="${c.e}">⚙ 이 엔진을 3D 위젯으로 보기</button><span id="cw-wgmsg" class="cw-sub"></span></div>
      ${more.length ? `<h2>같은 엔진을 쓴 다른 차량</h2><ul class="cw-list">${more.map((x) => `<li>${cLink(x)} <span class="cw-sub">· ${esc(x.y)} · ${esc(x.s)}</span></li>`).join('')}</ul>` : ''}`;
  }

  async function render(a, b) {
    const view = document.getElementById('view');
    let body, q = '', home = '', wlang = '', wtitle = '';
    if (a === 's') { q = decodeURIComponent(b || ''); body = scope === 'wiki' ? '' : results(q); }
    else if (a === 'e' && D.E[b]) body = engineBody(b);
    else if (a === 'c' && D.cars[+b]) body = carBody(D.cars[+b]);
    else if (a === 'wp') { const i = (b || '').indexOf('~'); const l = i < 0 ? 'ko' : b.slice(0, i); body = wpFrame(l === 'en' ? 'en' : 'ko', i < 0 ? '' : decodeURIComponent(b.slice(i + 1))); }
    else if (a === 'w' && b && b.includes('~')) { wlang = b.slice(0, b.indexOf('~')); wtitle = decodeURIComponent(b.slice(b.indexOf('~') + 1)); body = wikiPage(wlang, wtitle); }
    else { home = homeBody(); body = home; }
    view.innerHTML = `<div class="cw">${head(q)}<div class="cw-page" id="cw-out" data-home="${esc(home || homeBody())}">${body}</div></div>`;
    const root = view.querySelector('.cw');
    navTrack(); navState(root);
    bindSearch(root, q); wire(root);
    if (a === 'e' && D.E[b]) fillCard('cw-wp', () => wikiDoc(D.WK.engines[b]));
    else if (a === 'c' && D.cars[+b]) fillCard('cw-wp', () => wikiDoc(D.WK.cars[+b]));
    else if (wlang) fillCard('cw-wp', async () => {
      const m = await wsummary(wlang, wtitle); if (!m) return null;
      const other = wlang === 'en' ? (await koTitleOf(m.title).then((t) => (t ? wsummary('ko', t) : null))) : null;
      return { main: m, other, fallbackEn: false };
    }, async (d) => {
      const g = document.getElementById('cw-guess'); if (!g || !d) return;
      const j = await jget(API(d.main.lang) + 'action=query&redirects=1&prop=extracts&explaintext=1&exchars=6000&titles=' + encodeURIComponent(d.main.title));
      const pg = j && j.query && j.query.pages && Object.values(j.query.pages)[0];
      const ks = guessEngines(((pg && pg.extract) || '') + ' ' + d.main.extract + ' ' + d.main.desc);   // 문서 앞부분(약 6,000자)에서 찾는다
      g.innerHTML = ks.length ? `<h2>이 문서에서 감지한 엔진 (자동 추정)</h2><p class="cw-chips">${ks.map((k) => eLink(k) + ` <button type="button" class="cw-btn cw-btn-s" data-wg="${k}">⚙ 3D로</button>`).join(' &nbsp; ')}</p><div id="cw-wgmsg" class="cw-sub"></div><p class="cw-sub">글에 적힌 엔진 형식을 단어로 짐작한 것이라 틀릴 수 있어요. 정확한 엔진은 위키백과 원문을 확인하세요.</p>` : '<p class="cw-sub">글에서 엔진 형식을 찾지 못했어요. 위 검색창에서 엔진 이름(예: V8, 직6, 박서)으로 찾아 보세요.</p>';
      wire(g);
    }, true);
    // 위젯 쪽에서 들어온 경우를 위해 문서 제목 비슷하게 맨 위로
    window.scrollTo(0, 0);
  }
  window.CARWIKI_UI = { render, openInWidget, wikiDoc, guessEngines };
})();
