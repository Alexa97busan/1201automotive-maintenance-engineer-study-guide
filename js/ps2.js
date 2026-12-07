/* PS2 게임 창: 본인 PC에서만 돈다. 게임 파일·변환 결과물은 이 사이트에 없다.
 * - 게임 서버(localhost:8620)가 켜져 있으면 게임 화면을 띄운다.
 * - 서버 켜기·끄기 버튼은 본인 PC의 제어 도우미(scripts/game_ctl.py, localhost:8621)에 요청한다.
 *   도우미가 꺼져 있으면 실행 명령을 안내한다. 사이트 링크만 받은 사람은 두 곳 모두 없어서 아무것도 실행되지 않는다.
 */
(function () {
  const GAME = 'http://localhost:8620/', CTL = 'http://localhost:8621';
  const up = (u, opt) => fetch(u, Object.assign({ cache: 'no-store' }, opt || {})).then((r) => r.ok ? r : null, () => null);
  const gameUp = () => fetch(GAME, { mode: 'no-cors', cache: 'no-store' }).then(() => true, () => false);
  const ctlStatus = () => up(CTL + '/status').then((r) => (r ? r.json() : null)).catch(() => null);
  const sleep = (ms) => new Promise((s) => setTimeout(s, ms));

  async function render() {
    const view = document.getElementById('view');
    view.innerHTML = '<div class="page-title"><span class="label">본인 PC 전용 · 로컬 실행</span>PS2 게임</div>'
      + '<div class="card" id="ps2-box"><p class="muted">본인 PC의 게임 서버와 제어 도우미를 확인하는 중…</p></div>'
      + '<p class="muted" style="font-size:13px"><a href="legal.html">저작권 고지</a> · 게임 파일과 변환 결과물은 이 사이트에 포함되지 않습니다.</p>';
    const [game, ctl] = await Promise.all([gameUp(), ctlStatus()]);
    const box = document.getElementById('ps2-box');
    if (!box) return;
    const bar = ctl
      ? `<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:10px">
           <button type="button" class="btn sm" id="ps2-on" ${game ? 'disabled' : ''}>▶ 서버 켜기</button>
           <button type="button" class="btn sm" id="ps2-off" ${game ? '' : 'disabled'}>■ 서버 끄기</button>
           <span class="muted" id="ps2-st" style="font-size:13px">${game ? '서버 실행 중' : '서버 꺼짐'}</span>
         </div>`
      : `<p><b>서버 제어 도우미가 꺼져 있어요.</b> 본인 PC 터미널에서 먼저 실행하세요:</p>
         <pre style="font-size:12px;overflow:auto">python3 scripts/game_ctl.py --repo ~/ps2-web-recomp --web build/web-게임이름 --disc games/게임이름/disc.iso</pre>
         <button type="button" class="btn sm" id="ps2-retry">다시 확인</button>`;
    box.innerHTML = bar + (game
      ? `<iframe src="${GAME}" title="PS2 게임" allow="cross-origin-isolated; gamepad; fullscreen; autoplay"
           style="display:block;width:100%;height:min(74vh,700px);border:0;background:#000;border-radius:8px"></iframe>`
      : (ctl ? '<p class="muted" style="font-size:13px">서버를 켜면 이 자리에 게임 화면이 나와요. Chrome이 "로컬 네트워크 접근"을 물으면 허용하세요.</p>' : ''));

    const retry = document.getElementById('ps2-retry'); if (retry) retry.addEventListener('click', render);
    const on = document.getElementById('ps2-on'), off = document.getElementById('ps2-off'), st = document.getElementById('ps2-st');
    const act = async (path, busy) => {
      on.disabled = off.disabled = true; st.textContent = busy;
      await up(CTL + path, { method: 'POST' });
      for (let i = 0; i < 20 && path === '/start' && !(await gameUp()); i++) { await sleep(500); }   // 서버가 뜰 때까지 최대 10초
      render();
    };
    if (on) on.addEventListener('click', () => act('/start', '서버 켜는 중…'));
    if (off) off.addEventListener('click', () => act('/stop', '서버 끄는 중…'));
  }
  window.PS2_UI = { render };
})();
