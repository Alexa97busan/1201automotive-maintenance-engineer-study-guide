/* PS2 게임 창: 본인 PC에서 돌리는 게임 서버(scripts/serve.py, 포트 8620)가 열려 있을 때만 게임 화면을 띄운다.
 * 게임 파일·변환 결과물은 이 사이트에 없다. 사이트 링크만 받은 사람은 게임 서버에 접근할 수 없어 화면이 나오지 않는다.
 */
(function () {
  const GAME_URL = 'http://localhost:8620/';
  const ping = () => fetch(GAME_URL, { mode: 'no-cors', cache: 'no-store' }).then(() => true, () => false);

  async function render() {
    const view = document.getElementById('view');
    view.innerHTML = '<div class="page-title"><span class="label">본인 PC 전용 · 로컬 실행</span>PS2 게임</div>'
      + '<div class="card" id="ps2-box"><p class="muted">본인 PC의 게임 서버를 확인하는 중…</p></div>'
      + '<p class="muted" style="font-size:13px"><a href="legal.html">저작권 고지</a> · 게임 파일과 변환 결과물은 이 사이트에 포함되지 않습니다.</p>';
    const on = await ping();
    const box = document.getElementById('ps2-box');
    if (!box) return;
    if (on) {
      box.innerHTML = `<iframe src="${GAME_URL}" title="PS2 게임" allow="cross-origin-isolated; gamepad; fullscreen; autoplay"
        style="display:block;width:100%;height:min(78vh,720px);border:0;background:#000;border-radius:8px"></iframe>
        <p class="muted" style="font-size:13px">화면이 안 나오면 게임 서버 창을 확인하세요.</p>`;
    } else {
      box.innerHTML = `<p><b>본인 PC에서 게임 서버가 실행 중이 아닙니다.</b></p>
        <ol style="font-size:14px;line-height:1.7">
          <li>본인이 가진 디스크 이미지로 게임을 변환합니다(<code>scripts/port.sh</code>, 본인 PC에서만).</li>
          <li>게임 서버를 켭니다: <code>python3 scripts/serve.py build/web-게임이름 games/게임이름/disc.iso</code></li>
          <li>서버가 켜진 뒤 아래 <b>다시 확인</b>을 누르세요.</li>
        </ol>
        <p class="muted" style="font-size:13px">Chrome이 "로컬 네트워크 접근"을 물으면 허용해야 화면이 나옵니다.</p>
        <button type="button" class="btn sm" id="ps2-retry">다시 확인</button>`;
      document.getElementById('ps2-retry').addEventListener('click', render);
    }
  }
  window.PS2_UI = { render };
})();
