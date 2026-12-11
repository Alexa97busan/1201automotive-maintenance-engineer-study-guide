"""터보 3D 바탕화면 아이콘(24번): 테마별 팔레트로 달팽이 하우징+휠을 그린다. python3 scripts/build_turbo_icon.py"""
import math
from PIL import Image, ImageDraw

def draw(body, rim, wheel, blade, line, bg=None, n=256, flat=False):
    im = Image.new('RGBA', (n, n), (0, 0, 0, 0)); d = ImageDraw.Draw(im); k = n / 64
    def P(x, y): return (x * k, y * k)
    def circ(cx, cy, r, **kw): d.ellipse([*P(cx - r, cy - r), *P(cx + r, cy + r)], **kw)
    if bg: d.rounded_rectangle([*P(2, 2), *P(62, 62)], 13 * k, fill=bg)
    cx, cy = 30, 35
    d.rounded_rectangle([*P(36, 9), *P(56, 25)], 2 * k, fill=body, outline=line, width=int(2 * k))     # 출구관
    d.rectangle([*P(54, 7), *P(59, 27)], fill=rim, outline=line, width=int(2 * k))                     # 플랜지
    pts = []
    for i in range(121):                      # 소용돌이 외곽
        a = -math.pi / 2 + i / 120 * 2 * math.pi
        r = 26 - 7 * i / 120
        pts.append(P(cx + r * math.cos(a), cy + r * math.sin(a)))
    pts += [P(cx, cy - 26)]
    d.polygon(pts, fill=body, outline=line, width=int(2 * k))
    if not flat: d.arc([*P(cx - 21, cy - 21), *P(cx + 21, cy + 21)], 150, 260, fill=rim, width=int(3 * k))
    circ(cx, cy, 15, fill=wheel, outline=line, width=int(2 * k))
    for i in range(9):                        # 날개
        a = i / 9 * 2 * math.pi
        q = [(cx + r * math.cos(a + t), cy + r * math.sin(a + t)) for r, t in ((4, 0), (13, .45), (13, .82), (4, .55))]
        d.polygon([P(*p) for p in q], fill=blade)
    circ(cx, cy, 4.5, fill=rim, outline=line, width=int(1.5 * k))
    return im

SETS = {  # body, rim, wheel, blade, line, bg, 픽셀 크기(None=부드럽게)
    'new': ('#8b95a3', '#dfe5ec', '#27303c', '#ff8a3d', '#10151d', None, 32),
    'matrix': ('#063d18', '#00ff41', '#020a05', '#00c433', '#00ff41', None, 32),
    'dear': ('#f2bfce', '#fff8ee', '#26305c', '#d8e3f7', '#26305c', None, 32),
    'win': ('#c0c0c0', '#ffffff', '#000080', '#ffffff', '#000000', None, 32),
    'nature': ('#8a6a45', '#e8d9b8', '#2f4a2c', '#96cd64', '#3a2a18', None, None),
    'coast': ('#7fb6d6', '#f8f5ee', '#1c3550', '#ffffff', '#1c3550', None, None),
    'ios': ('#c9d3df', '#ffffff', '#1d2a3c', '#ff9d4d', '#4a5668', '#2f6fb5', None),
    'reel': ('#f2c200', '#ffffff', '#0a0a0a', '#c8101c', '#0a0a0a', None, None),
}
for name, (*c, bg, px) in SETS.items():
    im = draw(*c, bg=bg)
    if px: im = im.resize((px, px), Image.BOX).resize((64, 64), Image.NEAREST)
    else: im = im.resize((64, 64), Image.LANCZOS)
    im.save(f'assets/desk-icons/{name}-24.png')

def svg(body, rim, wheel, blade):
    spiral = ' '.join(f'{30 + (26 - 7 * i / 60) * math.cos(-math.pi / 2 + i / 60 * 2 * math.pi):.1f},{35 + (26 - 7 * i / 60) * math.sin(-math.pi / 2 + i / 60 * 2 * math.pi):.1f}' for i in range(61))
    blades = ''.join('<polygon fill="%s" points="%s"/>' % (blade, ' '.join(f'{30 + r * math.cos(i / 9 * 2 * math.pi + t):.1f},{35 + r * math.sin(i / 9 * 2 * math.pi + t):.1f}' for r, t in ((4, 0), (13, .45), (13, .82), (4, .55)))) for i in range(9))
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><g stroke="{rim}" stroke-width="1.4" fill="{body}">'
            f'<rect x="36" y="9" width="19" height="16" rx="2"/><rect x="54" y="7" width="5" height="20"/><polygon points="{spiral} 30,9"/>'
            f'<circle cx="30" cy="35" r="15" fill="{wheel}"/></g>{blades}<circle cx="30" cy="35" r="4.5" fill="{rim}"/></svg>')
open('assets/desk-icons/noir-24.svg', 'w').write(svg('#141417', '#c9b27c', '#050506', '#ede3cc'))
open('assets/desk-icons/veil-24.svg', 'w').write(svg('#f4f1ea', '#8d8478', '#ffffff', '#c9bfb0'))
