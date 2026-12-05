"""엔진 3D 위젯 아이콘(22번): V형 엔진 정면(좌우 실린더 뱅크·헤드 커버·블록·크랭크 풀리) + '3D' 배지.
테마마다 색만 바꿔 PIL 로 그린다. 픽셀 테마(new·matrix·win)는 32칸 격자로 그려 64px 로 키운다.
noir·veil 은 같은 모양을 SVG 로 쓴다. 실행 뒤 scripts/build_win_shadows.py 로 win-sh-22 를 만든다."""
from PIL import Image, ImageDraw
import math
OUT = 'assets/desk-icons/'

def rot(pts, cx, cy, a):
    c, s = math.cos(a), math.sin(a)
    return [(cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c) for x, y in pts]

def shapes():
    """0~1 좌표의 (이름, 다각형 또는 원) 목록. 뒤에 있는 것부터."""
    L = []
    for side in (-1, 1):
        a = side * math.radians(30)
        bank = [(.5 - .13, .18), (.5 + .13, .18), (.5 + .13, .56), (.5 - .13, .56)]
        head = [(.5 - .16, .08), (.5 + .16, .08), (.5 + .16, .2), (.5 - .16, .2)]
        L.append(('bank', rot(bank, .5, .62, a)))
        L.append(('head', rot(head, .5, .62, a)))
        fins = [rot([(.5 - .1, y), (.5 + .1, y), (.5 + .1, y + .025), (.5 - .1, y + .025)], .5, .62, a) for y in (.27, .34, .41)]
        for f in fins: L.append(('fin', f))
    L.append(('block', [(.27, .5), (.73, .5), (.68, .84), (.32, .84)]))
    L.append(('pan', [(.32, .84), (.68, .84), (.64, .93), (.36, .93)]))
    L.append(('pulley', ('c', .5, .72, .12)))
    L.append(('hub', ('c', .5, .72, .045)))
    L.append(('badge', [(.66, .02), (.98, .02), (.98, .2), (.66, .2)]))
    return L

def draw(size, pal, pixel=False, board=None):
    g = 32 if pixel else size * 4
    im = Image.new('RGBA', (g, g), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    if board:   # iOS 앱 판: 둥근 사각 + 세로 그라데이션 + 위쪽 광택
        top, bot = board
        mask = Image.new('L', (g, g), 0); ImageDraw.Draw(mask).rounded_rectangle([g*.04, g*.04, g*.96, g*.96], radius=g*.2, fill=255)
        grad = Image.new('RGBA', (g, g))
        for y in range(g):
            t = y / g; grad.paste(tuple(int(top[i] + (bot[i] - top[i]) * t) for i in range(3)) + (255,), (0, y, g, y + 1))
        im.paste(grad, (0, 0), mask)
    sc = g * (.72 if board else 1); off = g * (.14 if board else 0)
    P = lambda pts: [(off + x * sc, off + y * sc) for x, y in pts]
    lw = 1 if pixel else max(2, int(g * .018))
    for name, sh in shapes():
        if pixel and name == 'badge': continue   # 32칸에선 글자가 안 읽혀 배지를 뺀다
        fill, line = pal[name]
        if sh[0] == 'c':
            _, cx, cy, r = sh; cx, cy, r = off + cx * sc, off + cy * sc, r * sc
            d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=fill, outline=line, width=lw)
        else:
            d.polygon(P(sh), fill=fill, outline=line)
            if not pixel: d.line(P(sh) + [P(sh)[0]], fill=line, width=lw)
    # 벨트 홈 + 3D 글자(간단 픽셀 글꼴)
    fill, line = pal['badge']
    bx, by = off + .69 * sc, off + .045 * sc; u = .025 * sc
    font = {'3': ['111', '001', '011', '001', '111'], 'D': ['110', '101', '101', '101', '110']}
    for k, ch in enumerate('' if pixel else '3D'):
        for r, row in enumerate(font[ch]):
            for c, v in enumerate(row):
                if v == '1': d.rectangle([bx + (k * 4.2 + c) * u, by + r * u, bx + (k * 4.2 + c + 1) * u - (0 if pixel else 1), by + (r + 1) * u - (0 if pixel else 1)], fill=line)
    if board:   # 광택
        gl = Image.new('RGBA', (g, g), (0, 0, 0, 0)); ImageDraw.Draw(gl).ellipse([-g*.2, -g*.55, g*1.2, g*.5], fill=(255, 255, 255, 60))
        m = Image.new('L', (g, g), 0); ImageDraw.Draw(m).rounded_rectangle([g*.04, g*.04, g*.96, g*.96], radius=g*.2, fill=255)
        im.paste(Image.alpha_composite(im, gl), (0, 0), m)
    return im.resize((size, size), Image.NEAREST if pixel else Image.LANCZOS)

def pal(body, dark, light, acc, line, badge_fill, badge_txt):
    return {'bank': (body, line), 'head': (light, line), 'fin': (dark, dark), 'block': (body, line), 'pan': (dark, line),
            'pulley': (light, line), 'hub': (acc, line), 'badge': (badge_fill, badge_txt)}

T = {
    'new':    (64, pal('#FFFFFF', '#000000', '#FFFFFF', '#000000', '#000000', '#000000', '#FFFFFF'), True, None),
    'matrix': (64, pal('#003B12', '#00FF41', '#0A5C22', '#00FF41', '#00FF41', '#00FF41', '#000000'), True, None),
    'win':    (64, pal('#C0C0C0', '#808080', '#DFDFDF', '#000080', '#000000', '#000080', '#FFFFFF'), True, None),
    'dear':   (128, pal('#FFF8EE', '#26305C', '#F6C9B8', '#E86A5A', '#26305C', '#26305C', '#FFF8EE'), False, None),
    'nature': (128, pal('#7A8B5A', '#3E4A2C', '#C9B98A', '#B5652F', '#23301C', '#23301C', '#F3EFD9'), False, None),
    'coast':  (128, pal('#DCEAF4', '#3D6E8F', '#F4E6CC', '#2A9BB8', '#1C3550', '#1C3550', '#FFFFFF'), False, None),
    'reel':   (128, pal('#1A1A1A', '#000000', '#3A3A3A', '#F2C200', '#0A0A0A', '#0A0A0A', '#F2C200'), False, None),
    'ios':    (256, pal('#D9DDE2', '#6B7380', '#F4F6F8', '#E0242B', '#2A2F36', '#2A2F36', '#FFFFFF'), False, ((70, 78, 90), (24, 27, 32))),
}
for k, (size, p, px, board) in T.items():
    p = {n: tuple(None if c is None else c for c in v) for n, v in p.items()}
    draw(size, p, px, board).save(OUT + k + '-22.png')

def svg(body, dark, light, line, bg_badge, txt):
    col = {'bank': body, 'head': light, 'fin': dark, 'block': body, 'pan': dark, 'pulley': light, 'hub': line, 'badge': bg_badge}
    out = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">']
    for name, sh in shapes():
        if sh[0] == 'c':
            _, cx, cy, r = sh; out.append('<circle cx="%.1f" cy="%.1f" r="%.1f" fill="%s" stroke="%s" stroke-width="2.4"/>' % (cx*128, cy*128, r*128, col[name], line))
        else:
            out.append('<polygon points="%s" fill="%s" stroke="%s" stroke-width="2.4" stroke-linejoin="round"/>' % (' '.join('%.1f,%.1f' % (x*128, y*128) for x, y in sh), col[name], line if name != 'fin' else dark))
    out.append('<text x="104" y="21" font-family="Georgia, serif" font-size="17" font-weight="700" text-anchor="middle" fill="%s">3D</text></svg>' % txt)
    return '\n'.join(out)
open(OUT + 'noir-22.svg', 'w').write(svg('#141412', '#C9B27C', '#2B2924', '#C9B27C', '#0B0B0D', '#C9B27C'))
open(OUT + 'veil-22.svg', 'w').write(svg('#FFFFFF', '#0A0A0A', '#F2F2F2', '#0A0A0A', '#FFFFFF', '#0A0A0A'))
print('ok')
