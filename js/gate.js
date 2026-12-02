/* 관리자 비밀번호 확인: 맞으면 이 탭(세션) 동안 통과한다.
 * 주의: 정적 사이트라 화면만 막는 장치다. 서버가 막는 것이 아니므로 보안 용도로는 부족하다. */
(function () {
  var KEY = 'study-admin-ok';
  var HASH = '156caaf4ed607688d7abcb0f1bbd2a254c56c74000a3ddae3dffa6a9ab3bc794';
  try { if (sessionStorage.getItem(KEY) === '1') return; } catch (e) {}

  var style = document.createElement('style');
  style.textContent = '#gate{position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;background:#000;color:#fff;font:16px/1.5 "Noto Sans KR",sans-serif}'
    + '#gate form{display:flex;flex-direction:column;gap:12px;width:min(320px,86vw);padding:24px;border:1px solid currentColor}'
    + '#gate h1{margin:0;font-size:18px}'
    + '#gate input{font:inherit;padding:10px;color:inherit;background:transparent;border:1px solid currentColor;text-align:center;letter-spacing:.3em}'
    + '#gate button{font:inherit;padding:10px;color:#000;background:#fff;border:0;cursor:pointer}'
    + '#gate p{margin:0;min-height:1.5em;font-size:13px;color:#ff6b6b}';
  document.head.appendChild(style);

  function build() {
    var g = document.createElement('div');
    g.id = 'gate';
    g.innerHTML = '<form><h1>관리자 확인</h1><input type="password" inputmode="numeric" autocomplete="off" placeholder="비밀번호" aria-label="관리자 비밀번호" /><button type="submit">입장</button><p role="alert"></p></form>';
    document.body.appendChild(g);
    var input = g.querySelector('input');
    var msg = g.querySelector('p');
    input.focus();
    g.querySelector('form').addEventListener('submit', function (e) {
      e.preventDefault();
      var data = new TextEncoder().encode('study-gate:' + input.value);
      crypto.subtle.digest('SHA-256', data).then(function (buf) {
        var hex = Array.prototype.map.call(new Uint8Array(buf), function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
        if (hex === HASH) {
          try { sessionStorage.setItem(KEY, '1'); } catch (err) {}
          g.remove();
          style.remove();
        } else {
          msg.textContent = '비밀번호가 맞지 않습니다.';
          input.value = '';
          input.focus();
        }
      });
    });
  }
  if (document.body) build(); else document.addEventListener('DOMContentLoaded', build);
})();
