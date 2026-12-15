/* 3D 위젯의 GPU 부담 줄이기: 초당 60번까지만 그리고, 가려졌거나 마지막에 만진 위젯이 아니면 멈춘다. */
export const PIXEL_RATIO = Math.min(window.devicePixelRatio || 1, 1);
const STEP = 1000 / 60 - 3;   // 60Hz 화면은 매 프레임, 120Hz 화면은 2프레임마다 한 번
const items = [];
let owner = null;             // 마지막에 만진 위젯
let checked = -1e9;

const touch = (e) => {
  const hit = items.find((it) => [it.home, it.view.closest('.dm-wg')].some((n) => n && n.contains(e.target)));
  if (hit) owner = hit.home;
};
document.addEventListener('pointerdown', touch, true);
document.addEventListener('wheel', touch, { capture: true, passive: true });

/* 가운데와 네 귀퉁이 근처 중 한 곳이라도 맨 위에 보이면 보이는 것으로 친다 */
function shows(el) {
  if (!el || !el.offsetWidth || !el.offsetHeight) return false;
  const r = el.getBoundingClientRect(), box = el.closest('.dm-wg') || el;
  return [[.5, .5], [.15, .15], [.85, .15], [.15, .85], [.85, .85]].some(([x, y]) => {
    const hit = document.elementFromPoint(r.left + r.width * x, r.top + r.height * y);
    return !!hit && box.contains(hit);
  });
}

/* gate(t) → { tick: 이번 프레임을 처리할 차례인지, on: 화면을 그려야 하는지 } */
export function createGate(view, extra) {
  const it = { view, extra, home: view.closest('.dm-wg') || view, seen: false };
  items.push(it); owner = it.home; checked = -1e9;
  let last = -1e9;
  return (t) => {
    if (t - last < STEP) return { tick: false, on: false };
    last = t;
    if (t - checked > 300) { checked = t; for (const o of items) o.seen = shows(o.view) || shows(o.extra); }   // 가림 검사는 가끔만, 모두 같은 때에
    if (it.seen && owner !== it.home && !items.some((o) => o.home === owner && o.seen)) owner = it.home;
    return { tick: true, on: it.seen && owner === it.home };
  };
}
