/* 통합 학습 상태 저장소
 * 저장 키: study-unified-v1  = { version, notes: {...}, cbt: {...} }
 * 기존 키(auto_mech_cbt_v1 = CBT, anq-state-v1 = 정리노트)는 읽기만 하고 지우지 않는다.
 * 첫 실행 시 기존 기록을 옮겨 담는다 (마이그레이션). 자세한 규칙은 PROGRESS_SCHEMA.md 참고.
 */
(function () {
  const KEY = 'study-unified-v1';
  const OLD_NOTES_KEY = 'anq-state-v1';
  const OLD_CBT_KEY = 'auto_mech_cbt_v1';
  const SCHEMA_VERSION = 1;
  const SRS_IV = [1, 3, 7, 14, 30]; // 복습 간격(일), 정리노트와 동일

  function safeParse(text) {
    if (!text) return null;
    try { const v = JSON.parse(text); return v && typeof v === 'object' ? v : null; } catch (e) { return null; }
  }

  function emptyNotes() {
    return { results: {}, srs: {}, legacyPending: false };
  }

  function emptyCbt() {
    return { version: 2, attempts: {}, wrongIds: {}, bookmarks: {}, examHistory: {} };
  }

  function normSrs(s) {
    const o = s && typeof s === 'object' ? s : {};
    return {
      due: Number(o.due) || 0,
      interval: Number(o.interval) || 0,
      ease: Number(o.ease) || 2.5,
      streak: Number(o.streak) || 0,
      lapses: Number(o.lapses) || 0,
    };
  }

  // CBT 진도 정규화 (PROGRESS_SCHEMA.md v2 규칙)
  function normalizeCbt(src) {
    const out = emptyCbt();
    if (!src || typeof src !== 'object') return out;
    const attempts = src.attempts && typeof src.attempts === 'object' ? src.attempts : {};
    Object.keys(attempts).forEach((qid) => {
      const a = attempts[qid];
      if (!a || typeof a !== 'object') return;
      out.attempts[qid] = {
        selected: typeof a.selected === 'string' ? a.selected.slice(0, 200) : Number(a.selected) || 0,  // 단답·계산형(AI 캠퍼스)은 쓴 답 그대로
        correct: !!a.correct,
        ts: Number(a.ts) || 0,
        srs: normSrs(a.srs),
      };
    });
    ['wrongIds', 'bookmarks'].forEach((k) => {
      const m = src[k] && typeof src[k] === 'object' ? src[k] : {};
      Object.keys(m).forEach((id) => { if (m[id]) out[k][id] = true; });
    });
    const eh = src.examHistory && typeof src.examHistory === 'object' ? src.examHistory : {};
    Object.keys(eh).forEach((no) => {
      const h = eh[no];
      if (h && typeof h === 'object') out.examHistory[no] = h;
    });
    return out;
  }

  function migrate() {
    const st = { version: SCHEMA_VERSION, notes: emptyNotes(), cbt: emptyCbt() };
    const oldNotes = safeParse(localStorage.getItem(OLD_NOTES_KEY));
    if (oldNotes) {
      st.notes.results = oldNotes.results && typeof oldNotes.results === 'object' ? oldNotes.results : {};
      st.notes.srs = oldNotes.srs && typeof oldNotes.srs === 'object' ? oldNotes.srs : {};
      st.notes.legacyPending = true; // 옛 qid(숫자/P1-01)를 새 qid로 바꾸는 작업은 notes.js가 데이터 로드 후 수행
    }
    const oldCbt = safeParse(localStorage.getItem(OLD_CBT_KEY));
    if (oldCbt) st.cbt = normalizeCbt(oldCbt.progress || oldCbt);
    return st;
  }

  let state = null;

  function load() {
    if (state) return state;
    const raw = safeParse(localStorage.getItem(KEY));
    if (raw) {
      state = {
        version: SCHEMA_VERSION,
        notes: Object.assign(emptyNotes(), raw.notes || {}),
        cbt: normalizeCbt(raw.cbt),
      };
    } else {
      state = migrate();
      save();
    }
    return state;
  }

  function save() {
    if (!state) return;
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { toast('저장 공간이 부족합니다'); }
  }

  function toast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.remove('show'), 1800);
  }

  function exportBackup() {
    const data = { app: 'auto-mech-unified', version: SCHEMA_VERSION, exportedAt: new Date().toISOString(), state: load() };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'study-backup-' + new Date().toISOString().slice(0, 10) + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function importBackup(file, done) {
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = safeParse(reader.result);
      const src = parsed && (parsed.state || parsed);
      if (!src || (!src.notes && !src.cbt)) { toast('백업 파일 형식이 아닙니다'); return; }
      state = {
        version: SCHEMA_VERSION,
        notes: Object.assign(emptyNotes(), src.notes || {}),
        cbt: normalizeCbt(src.cbt || src.progress || src),
      };
      save();
      toast('백업을 복원했습니다');
      if (done) done();
    };
    reader.readAsText(file);
  }

  function todayEpochDay() {
    return Math.floor(Date.now() / 86400000);
  }

  /* 같은 기기의 다른 창(데스크탑 모드의 iframe)이 저장하면 그 내용을 다시 읽는다 */
  window.addEventListener('storage', (e) => {
    if (e.key === KEY && e.newValue) { state = null; load(); }
  });

  window.STUDY = {
    load, save, toast, normalizeCbt, normSrs, SRS_IV, todayEpochDay,
    exportBackup, importBackup,
    KEY, OLD_NOTES_KEY, OLD_CBT_KEY,
  };
})();
