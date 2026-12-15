/* 3D 위젯의 GPU 부담 줄이기: 초당 60번까지만 그리고, 가려졌거나 마지막에 만진 위젯이 아니면 멈춘다.
   일시정지·30초 무조작이면 실제 엔진처럼 서서히 멈춘 뒤 완전히 쉰다. */
export const PIXEL_RATIO = 0.75;
const STEP = 1000 / 60 - 3;   // 60Hz 화면은 매 프레임, 120Hz 화면은 2프레임마다 한 번
const items = [];
let owner = null;             // 마지막에 만진 위젯
let checked = -1e9;
const IDLE = 30000, COAST = 2.5, SPIN = 0.8, REST = 3000;   // 무조작 정지(ms) · 멈추는 시간(초) · 다시 도는 시간(초) · 멈춘 뒤 갱신을 끊기까지(ms)

const touch = (e) => {
  const hit = items.find((it) => [it.home, it.view.closest('.dm-wg')].some((n) => n && n.contains(e.target)));
  if (!hit) return;
  owner = hit.home;
  const now = performance.now();
  for (const o of items) if (o.home === hit.home) o.active = now;
};
document.addEventListener('pointerdown', touch, true);
document.addEventListener('wheel', touch, { capture: true, passive: true });
for (const t of ['input', 'change', 'keydown']) document.addEventListener(t, touch, true);
document.addEventListener('pointermove', (e) => { if (e.buttons) touch(e); }, { capture: true, passive: true });

/* 가운데와 네 귀퉁이 근처 중 한 곳이라도 맨 위에 보이면 보이는 것으로 친다 */
function shows(el) {
  if (!el || !el.offsetWidth || !el.offsetHeight) return false;
  const r = el.getBoundingClientRect(), box = el.closest('.dm-wg') || el;
  return [[.5, .5], [.15, .15], [.85, .15], [.15, .85], [.85, .85]].some(([x, y]) => {
    const hit = document.elementFromPoint(r.left + r.width * x, r.top + r.height * y);
    return !!hit && box.contains(hit);
  });
}

/* gate(t, 일시정지, 쓰는중) → { tick: 처리할 차례, on: 그려야 함, k: 회전 배율 1→0, stop: 멈추는 중, sleep: 완전히 쉼 }
   쓰는중(소리·다이노·측정·분해 동작)이면 30초가 지나도 멈추지 않는다. */
export function createGate(view, extra) {
  const it = { view, extra, home: view.closest('.dm-wg') || view, seen: false, active: performance.now() };
  items.push(it); owner = it.home; checked = -1e9;
  let last = -1e9, k = 1;
  const gate = (t, paused, busy) => {
    if (t - last < STEP) return { tick: false, on: false };
    const dt = Math.min(0.05, (t - last) / 1000); last = t;
    const stop = !!paused || (!busy && t - it.active > IDLE);
    k = stop ? Math.max(0, k - dt / COAST) : Math.min(1, k + dt / SPIN);
    const sleep = stop && k === 0 && t - it.active > REST;
    if (t - checked > 300) { checked = t; for (const o of items) o.seen = shows(o.view) || shows(o.extra); }   // 가림 검사는 가끔만, 모두 같은 때에
    if (it.seen && owner !== it.home && !items.some((o) => o.home === owner && o.seen)) owner = it.home;
    return { tick: true, on: it.seen && owner === it.home, k, stop, sleep };
  };
  gate.halt = () => { k = 0; };   // 한 칸씩 넘기기: 관성 없이 바로 멈춤
  return gate;
}
