/* 단원 이론: 11장 86절 (블록 + 교재 그림) */
(function () {
  let theory = null;
  let order = [];

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  async function ensureData() {
    if (theory) return theory;
    const res = await fetch('data/theory/theory.json');
    theory = await res.json();
    order = Object.keys(theory.sections).sort((a, b) => {
      const [ca, sa] = a.split('-').map(Number);
      const [cb, sb] = b.split('-').map(Number);
      return ca - cb || sa - sb;
    });
    return theory;
  }

  function chapterList() {
    return theory.chapters.slice().sort((a, b) => Number(a.chapter_id) - Number(b.chapter_id));
  }

  function renderChapters() {
    const view = document.getElementById('view');
    const total = order.length;
    view.innerHTML = `
      <div class="page-title"><span class="label">교재 이론 · ${chapterList().length}장 · ${total}절</span>단원별 이론</div>
      <div class="grid">
        ${chapterList().map((c) => `
          <div class="card">
            <div class="card-title-row"><span class="chip gold">${esc(c.chapter_id)}장</span><span class="mono muted">p.${c.start_page}~</span></div>
            <h3>${esc(c.title)}</h3>
            <div class="stat-sub">${c.section_ids.length}개 절</div>
            <ul class="list" style="margin-top:8px">
              ${c.section_ids.map((sid) => {
                const sec = theory.sections[sid];
                const pdfHref = sec ? `#/pdf/${sec.start_page}` : `#/theory/${esc(sid)}`;
                return `<li><a href="${pdfHref}"${sec ? ` data-theory-win="${esc(sid)} ${esc(sec.title)}"` : ''}>${esc(sid)} ${esc(sec ? sec.title : '')}</a></li>`;
              }).join('')}
            </ul>
          </div>`).join('')}
      </div>`;
  }

  function blockHtml(b) {
    const warn = /주의/.test(b.type) ? ' warn' : '';
    const exam = /시험/.test(b.type) ? ' exam' : '';
    return `<div class="block${warn}${exam}">
      <div class="block-head">${esc(b.type)}</div>
      <ul>${b.lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>
    </div>`;
  }

  function flowHtml(sec) {
    return (sec.flow || []).map((f) => {
      if (f.type === 'block') return blockHtml(sec.blocks[f.block]);
      if (f.type === 'image') {
        return `<figure style="margin:14px 0">
          <img src="${esc(f.path)}" alt="${esc(f.caption || '')}" loading="lazy" style="width:100%;height:auto;border:2px solid var(--ink);background:#fff;display:block" />
          ${f.caption ? `<figcaption class="stat-sub" style="margin-top:4px">${esc(f.caption)}</figcaption>` : ''}
        </figure>`;
      }
      return '';
    }).join('');
  }

  function renderSection(sid) {
    const sec = theory.sections[sid];
    const view = document.getElementById('view');
    if (!sec) { view.innerHTML = `<div class="card"><p class="muted">절을 찾을 수 없습니다: ${esc(sid)}</p></div>`; return; }
    const i = order.indexOf(sid);
    const prev = order[i - 1];
    const next = order[i + 1];
    const chap = theory.chapters.find((c) => String(c.chapter_id) === String(sec.chapter_id));
    view.innerHTML = `
      <div class="row" style="margin-bottom:8px">
        <a class="btn sm" href="#/theory">← 단원 목록</a>
        <span class="chip gold">${esc(sid)}</span>
        <span class="mono muted">p.${sec.start_page}–${sec.end_page}</span>
        <a class="btn sm" href="#/pdf/${sec.start_page}" data-theory-win="원본 PDF p.${sec.start_page}">원본 PDF p.${sec.start_page}</a>
      </div>
      <div class="page-title"><span class="label">${esc(chap ? chap.title : '')}</span>${esc(sec.title)}</div>
      <div class="card">
        <div class="stat-sub" style="margin-bottom:6px">${esc(sec.textbook_ref || '')}</div>
        ${flowHtml(sec)}
      </div>
      <div class="row" style="justify-content:space-between">
        ${prev ? `<a class="btn sm" href="#/theory/${prev}">◀ ${prev}</a>` : '<span></span>'}
        <a class="btn sm primary" href="#/practice/${esc(sec.chapter_id)}">${esc(sec.chapter_id)}장 문제 풀기 ▶</a>
        ${next ? `<a class="btn sm" href="#/theory/${next}">${next} ▶</a>` : '<span></span>'}
      </div>`;
  }

  window.THEORY = {
    ensureData,
    chapters: async () => { await ensureData(); renderChapters(); },
    section: async (sid) => { await ensureData(); renderSection(sid); },
  };
})();
