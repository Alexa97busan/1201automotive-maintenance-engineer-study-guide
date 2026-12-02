/* 직전 요약·암기: 장별 요약 / 핵심 숫자 / 용어집 */
(function () {
  let summary = null;
  let tab = 'chapters';
  let q = '';
  let cat = 'all';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  async function ensureData() {
    if (summary) return summary;
    summary = await (await fetch('data/summary.json')).json();
    return summary;
  }

  function hit(text) {
    return !q || String(text).toLowerCase().indexOf(q.toLowerCase()) !== -1;
  }

  function chaptersHtml() {
    const items = summary.chapter_summaries.map((c) => {
      const rows = c.items.filter((it) => hit(it.text)).map((it) => `
        <li>${esc(it.text)}
          ${it.section_id ? ` <a class="chip" href="#/theory/${esc(it.section_id)}" style="margin-left:6px">${esc(it.section_id)}</a>` : ''}
        </li>`).join('');
      if (!rows) return '';
      return `<div class="card"><h3>${esc(c.chapter_id)}장 · ${esc(c.title)}</h3><ul class="list">${rows}</ul></div>`;
    }).join('');
    return items || '<div class="card"><p class="muted">검색 결과가 없습니다.</p></div>';
  }

  function numbersHtml() {
    const cats = ['all'].concat([...new Set(summary.key_numbers.map((k) => k.category))]);
    const rows = summary.key_numbers.filter((k) => (cat === 'all' || k.category === cat) && (hit(k.item) || hit(k.value) || hit(k.category)));
    return `
      <div class="row" style="margin-bottom:10px">
        <select id="sum-cat">${cats.map((c) => `<option value="${esc(c)}" ${c === cat ? 'selected' : ''}>${c === 'all' ? '전체 분류' : esc(c)}</option>`).join('')}</select>
      </div>
      <div class="card" style="overflow-x:auto">
        <table>
          <thead><tr><th>분류</th><th>항목</th><th>값</th></tr></thead>
          <tbody>${rows.map((k) => `<tr><td>${esc(k.category)}</td><td>${esc(k.item)}</td><td class="mono">${esc(k.value)}</td></tr>`).join('') || '<tr><td colspan="3">검색 결과가 없습니다.</td></tr>'}</tbody>
        </table>
      </div>`;
  }

  function glossaryHtml() {
    const rows = summary.glossary.filter((g) => hit(g.term) || hit(g.definition));
    return `<div class="card"><p class="stat-sub">${rows.length}개 용어</p><ul class="list">
      ${rows.map((g) => `<li><strong>${esc(g.term)}</strong> — ${esc(g.definition)}
        ${(g.section_ids || []).map((s) => ` <a class="chip" href="#/theory/${esc(s)}">${esc(s)}</a>`).join('')}</li>`).join('')
      || '<li class="muted">검색 결과가 없습니다.</li>'}
    </ul></div>`;
  }

  function draw() {
    const view = document.getElementById('view');
    const tabs = [['chapters', '장별 요약'], ['numbers', '핵심 숫자'], ['glossary', '용어집']];
    const body = tab === 'chapters' ? chaptersHtml() : tab === 'numbers' ? numbersHtml() : glossaryHtml();
    view.innerHTML = `
      <div class="page-title"><span class="label">시험 직전 암기용</span>직전 요약 · 암기</div>
      <div class="row" style="margin-bottom:12px;justify-content:space-between">
        <div class="row">${tabs.map(([k, l]) => `<button class="btn sm ${tab === k ? 'on' : ''}" data-stab="${k}">${l}</button>`).join('')}</div>
        <input type="search" id="sum-q" placeholder="검색" value="${esc(q)}" />
      </div>
      ${body}`;
  }

  function bind() {
    if (bind.done) return;
    bind.done = true;
    document.addEventListener('click', (e) => {
      if (location.hash.indexOf('#/summary') !== 0) return;
      const t = e.target.closest('[data-stab]');
      if (!t) return;
      tab = t.dataset.stab; draw();
    });
    document.addEventListener('input', (e) => {
      if (location.hash.indexOf('#/summary') !== 0) return;
      if (e.target.id === 'sum-q') {
        q = e.target.value;
        draw();
        const el = document.getElementById('sum-q');
        if (el) { el.focus(); el.setSelectionRange(q.length, q.length); }
      }
    });
    document.addEventListener('change', (e) => {
      if (location.hash.indexOf('#/summary') !== 0) return;
      if (e.target.id === 'sum-cat') { cat = e.target.value; draw(); }
    });
  }

  window.SUMMARY = {
    render: async () => {
      document.getElementById('view').innerHTML = '<div class="card"><p class="muted">요약을 불러오는 중...</p></div>';
      await ensureData();
      bind();
      draw();
    },
  };
})();
