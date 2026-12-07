#!/usr/bin/env python3
"""PS2 게임 서버 켜기·끄기 도우미 (본인 PC 전용, 127.0.0.1:8621).

사이트의 'PS2 게임' 창 버튼이 이 도우미에 요청해 게임 서버(ps2-web-recomp의 serve.py, 포트 8620)를 켜고 끈다.
게임 파일·변환 결과물은 이 저장소에 없다. 실행 예:

  python3 scripts/game_ctl.py --repo ~/ps2-web-recomp --web build/web-mygame --disc games/mygame/disc.iso

허용 출처(ALLOWED)에서 온 요청만 받는다. 명령은 이 도우미에 적힌 고정 경로만 쓴다.
"""
import argparse, json, os, signal, subprocess, sys, urllib.request
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler

CTL_PORT = 8621
GAME_PORT = 8620
ALLOWED = {'https://alexa97busan.github.io', 'http://localhost:8765', 'http://127.0.0.1:8765'}

ap = argparse.ArgumentParser()
ap.add_argument('--repo', required=True, help='ps2-web-recomp 클론 경로')
ap.add_argument('--web', required=True, help='repo 안의 웹 빌드 폴더 (예: build/web-mygame)')
ap.add_argument('--disc', required=True, help='repo 안의 디스크 이미지 (예: games/mygame/disc.iso)')
args = ap.parse_args()
REPO = os.path.abspath(os.path.expanduser(args.repo))
proc = None

def game_up():
    try:
        urllib.request.urlopen(f'http://127.0.0.1:{GAME_PORT}/', timeout=1)
        return True
    except Exception:
        return False

def start():
    global proc
    if proc and proc.poll() is None:
        return 'already'
    if game_up():
        return 'already'
    cmd = [sys.executable, os.path.join(REPO, 'scripts', 'serve.py'), args.web, args.disc]
    proc = subprocess.Popen(cmd, cwd=REPO, start_new_session=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    return 'started'

def stop():
    global proc
    if proc and proc.poll() is None:
        os.killpg(proc.pid, signal.SIGTERM)
        proc.wait(timeout=5)
        proc = None
        return 'stopped'
    proc = None
    return 'not-running'

class H(BaseHTTPRequestHandler):
    def _cors(self):
        o = self.headers.get('Origin', '')
        if o in ALLOWED:
            self.send_header('Access-Control-Allow-Origin', o)
            self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
            self.send_header('Access-Control-Allow-Headers', 'Content-Type')
            self.send_header('Vary', 'Origin')
            return True
        return False

    def _send(self, code, body):
        data = json.dumps(body).encode()
        self.send_response(code)
        self._cors()
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_OPTIONS(self):
        self.send_response(204 if self._cors() else 403)
        self.end_headers()

    def do_GET(self):
        if self.path.rstrip('/') == '/status':
            return self._send(200, {'game': game_up(), 'managed': bool(proc and proc.poll() is None)})
        self._send(404, {'error': 'not found'})

    def do_POST(self):
        if self.headers.get('Origin', '') not in ALLOWED:
            return self._send(403, {'error': 'origin not allowed'})
        if self.path.rstrip('/') == '/start':
            r = start()
        elif self.path.rstrip('/') == '/stop':
            r = stop()
        else:
            return self._send(404, {'error': 'not found'})
        self._send(200, {'result': r, 'game': game_up()})

    def log_message(self, *a):
        pass

if __name__ == '__main__':
    print(f'게임 제어 도우미: http://127.0.0.1:{CTL_PORT}  (종료: Ctrl+C)')
    try:
        ThreadingHTTPServer(('127.0.0.1', CTL_PORT), H).serve_forever()
    except KeyboardInterrupt:
        stop()
