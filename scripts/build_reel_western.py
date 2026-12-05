"""킬빌 노랑 바탕: 사용자가 준 서부극 그림(assets/reel/western.webp)을 벽 대신 깔고, 기존 3D 일본도는 그대로 앞에 세운다.
입력 assets/reel/wall-katana.svg(칼 이미지 포함) → 출력 assets/reel/wall-western.svg
실행: python3 scripts/build_reel_western.py"""
import base64, re
src = open('assets/reel/wall-katana.svg').read()
img = base64.b64encode(open('assets/reel/western.webp', 'rb').read()).decode()
start = src.index('<rect width="1600" height="1000" fill="url(#bg)"/>')
end = src.index('<g transform="translate(1185 500)')
bg = (f'<image width="1600" height="1000" preserveAspectRatio="xMidYMid slice" href="data:image/webp;base64,{img}"/>'
      '<rect width="1600" height="1000" fill="#F2B900" opacity=".16" style="mix-blend-mode:multiply"/>'   # 노란 테마 톤으로 살짝 데움
      )
kv = '<linearGradient id="kv" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset=".3" stop-color="#000" stop-opacity=".22"/><stop offset=".55" stop-color="#000" stop-opacity=".22"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient>'
out = src[:start] + bg + '\n' + src[end:]
open('assets/reel/wall-western.svg', 'w').write(out)
print(len(out))
