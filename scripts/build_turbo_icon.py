"""터보 3D 바탕화면 아이콘(24번). python3 scripts/build_turbo_icon.py
64×64 좌표의 터보 도면 하나(shapes)를 만들고, 테마마다 화풍을 따로 입힌다(PNG, noir/veil 은 SVG)."""
import math, random
from PIL import Image, ImageChops, ImageDraw, ImageFilter

TAU = 2 * math.pi
OUT = 'assets/desk-icons'


def circle(cx, cy, r, n=72, a0=0.0, a1=TAU):
    return [(cx + r * math.cos(a0 + (a1 - a0) * i / n), cy + r * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]


def rrect(x0, y0, x1, y1, r=2, n=6):
    pts = []
    for cx, cy, a in ((x1 - r, y0 + r, -math.pi / 2), (x1 - r, y1 - r, 0), (x0 + r, y1 - r, math.pi / 2), (x0 + r, y0 + r, math.pi)):
        pts += circle(cx, cy, r, n, a, a + math.pi / 2)
    return pts


def shapes():
    """(점들, 역할, 외곽선 두께) — 뒤에서 앞 순서. 역할이 색을 정한다."""
    s = []
    add = lambda pts, role, w=1.4: s.append((pts, role, w))
    # 뒤: 터빈 하우징(주철)과 배기 입구 플랜지
    add(rrect(9, 40, 21, 57, 1.5), 'hot')
    add(rrect(6, 54.5, 24, 60.5, 1.5), 'hot')
    for x in (9.5, 20.5):
        add(circle(x, 57.5, 1.6, 6), 'bolt', .8)
    add(circle(22, 37, 18.5), 'hot')
    add(circle(22, 37, 14, 40, 1.6, 4.4) + circle(22, 37, 11, 40, 4.4, 1.6), 'hotlight', 0)
    # 컴프레서 출구관 + 플랜지 + V밴드
    add(rrect(33, 6.5, 55, 21, 2), 'body')
    add(rrect(36, 8.5, 52, 11.5, 1.4), 'light', 0)
    add(rrect(44.5, 5.5, 48.5, 22, 1), 'band', 1)
    add(rrect(54, 3.5, 60.5, 24, 1.6), 'rim')
    for y in (7, 20.5):
        add(circle(57.2, y, 1.5, 6), 'bolt', .8)
    # 컴프레서 볼류트(달팽이)
    cx, cy = 33, 34
    vol = [(cx + (25.5 - 6.5 * i / 110) * math.cos(-math.pi / 2 + i / 110 * TAU), cy + (25.5 - 6.5 * i / 110) * math.sin(-math.pi / 2 + i / 110 * TAU)) for i in range(111)]
    add(vol + [(cx, cy - 25.5)], 'body')
    add(circle(cx, cy, 22.4, 50, math.pi * .62, math.pi * 1.45) + circle(cx, cy, 19.6, 50, math.pi * 1.45, math.pi * .62), 'light', 0)
    add(circle(cx, cy, 21.4, 50, -.35, math.pi * .45) + circle(cx, cy, 19.2, 50, math.pi * .45, -.35), 'shade', 0)
    # 흡입구 테두리 + 볼트 + 안쪽
    add(circle(cx, cy, 17.6), 'rim')
    for i in range(6):
        a = i / 6 * TAU + .35
        add(circle(cx + 15.9 * math.cos(a), cy + 15.9 * math.sin(a), 1.25, 6), 'bolt', .7)
    add(circle(cx, cy, 14.2), 'hole')
    # 날개: 긴 날 7장 + 보조날 7장, 뒤로 휜 곡선
    def blade(a0, r0, r1, wid, role):
        lead, trail = [], []
        for i in range(13):
            t = i / 12
            r = r0 + (r1 - r0) * t
            a = a0 + 1.15 * t ** 1.5
            lead.append((cx + r * math.cos(a), cy + r * math.sin(a)))
            a2 = a + wid * (0.35 + 0.65 * t)
            trail.append((cx + r * math.cos(a2), cy + r * math.sin(a2)))
        add(lead + trail[::-1], role, .6)
    for i in range(7):
        blade(i / 7 * TAU + .45, 7.5, 13.2, .22, 'splitter')
    for i in range(7):
        blade(i / 7 * TAU, 3.6, 13.2, .36, 'blade')
    add(circle(cx, cy, 5.2), 'rim', 1)
    add(circle(cx, cy, 3.2, 6, .3, .3 + TAU), 'bolt', .9)
    add(circle(cx, cy, 1.1), 'hole', 0)
    # 웨이스트게이트 액추에이터: 압력 캔 + 로드 + 레버 + 호스
    hose = [(51, 22), (57, 28), (58.5, 36), (56.5, 41)]
    add(hose + [(x - 2, y) for x, y in hose[::-1]], 'hose', .8)
    add([(47.5, 50), (50, 52), (38, 59.5), (36.3, 57.3)], 'bolt', .8)
    add(circle(37, 58.5, 2.6), 'band', 1)
    add(circle(52.5, 47, 8.2), 'can')
    add(circle(52.5, 47, 6, 40), 'can2', .9)
    add(circle(52.5, 47, 5, 30, math.pi * .9, math.pi * 1.6) + circle(52.5, 47, 3.4, 30, math.pi * 1.6, math.pi * .9), 'light', 0)
    add(circle(52.5, 47, 1.6, 6), 'bolt', .8)
    # 반짝임
    add(circle(cx, cy, 24, 30, math.pi * 1.08, math.pi * 1.35) + circle(cx, cy, 23, 30, math.pi * 1.35, math.pi * 1.08), 'shine', 0)
    return s


SHAPES, NUM, TAG = [], '24', ''
COVER = {}                                                     # 테마별 'cover' 색(엔진 로커 커버)


def rgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


def mix(c, o, t):
    return tuple(round(c[i] + (o[i] - c[i]) * t) for i in range(3))


def render(pal, n=512, line='#000000', grad=0.0, lw=1.0):
    """pal: 역할→색. grad>0 이면 위는 밝고 아래는 어두운 광택."""
    k = n / 64
    im = Image.new('RGBA', (n, n))
    for pts, role, w in SHAPES:
        p = [(x * k, y * k) for x, y in pts]
        mask = Image.new('L', (n, n))
        ImageDraw.Draw(mask).polygon(p, fill=255)
        c = rgb(pal.get(role) or COVER[pal['name']])
        if grad:
            ys = [q[1] for q in p]
            y0, y1 = int(min(ys)), max(int(max(ys)), int(min(ys)) + 1)
            fill = Image.new('RGB', (1, n))
            for y in range(n):
                t = min(1, max(0, (y - y0) / (y1 - y0)))
                fill.putpixel((0, y), mix(c, (255, 255, 255), (0.42 - t) * grad / 0.42) if t < .42 else mix(c, (0, 0, 0), (t - .42) * grad / .8))
            fill = fill.resize((n, n))
        else:
            fill = Image.new('RGB', (n, n), c)
        im.paste(fill, (0, 0), mask)
        if w:
            ImageDraw.Draw(im).line(p + [p[0]], fill=rgb(line) + (255,), width=max(1, round(w * lw * k)), joint='curve')
    return im


def silhouette(im, color):
    flat = Image.new('RGBA', im.size, rgb(color) + (255,))
    flat.putalpha(im.getchannel('A'))
    return flat


def outline(im, px, color):
    a = im.getchannel('A').filter(ImageFilter.MaxFilter(px * 2 + 1))
    base = Image.new('RGBA', im.size, rgb(color) + (255,))
    base.putalpha(a)
    base.alpha_composite(im)
    return base


def place(im, size, scale=1.0, dx=0, dy=0, base=None):
    m = round(size * scale)
    out = base or Image.new('RGBA', (size, size))
    out.alpha_composite(im.resize((m, m), Image.LANCZOS), (round((size - m) / 2 + dx * size / 64), round((size - m) / 2 + dy * size / 64)))
    return out


def pixelate(im, n, colors):
    """n×n 도트: 지정 색에 맞춰 붙이고 알파는 딱 잘라 64px 로 키운다."""
    small = im.resize((n, n), Image.LANCZOS)
    out = Image.new('RGBA', (n, n))
    cols = [rgb(c) for c in colors]
    for y in range(n):
        for x in range(n):
            r, g, b, a = small.getpixel((x, y))
            if a > 110:
                out.putpixel((x, y), min(cols, key=lambda c: (c[0] - r) ** 2 + (c[1] - g) ** 2 + (c[2] - b) ** 2) + (255,))
    return out


def roles(hot, hotlight, body, light, shade, rim, band, bolt, hole, blade, splitter, can, can2, hose, shine):
    return dict(hot=hot, hotlight=hotlight, body=body, light=light, shade=shade, rim=rim, band=band, bolt=bolt, hole=hole, blade=blade, splitter=splitter, can=can, can2=can2, hose=hose, shine=shine)


def heart(d, x, y, r, c):
    d.ellipse([x - r, y - r, x, y], fill=c)
    d.ellipse([x, y - r, x + r, y], fill=c)
    d.polygon([(x - r, y - r / 2), (x + r, y - r / 2), (x, y + r)], fill=c)


def star(d, x, y, r0, r1, n, c, line, w):
    pts = [(x + (r0 if i % 2 else r1) * math.cos(i * math.pi / n - math.pi / 2), y + (r0 if i % 2 else r1) * math.sin(i * math.pi / n - math.pi / 2)) for i in range(2 * n)]
    d.polygon(pts, fill=c, outline=line, width=w)


def gloss(im, strength=95):
    n = im.width
    g = Image.new('L', (n, n))
    ImageDraw.Draw(g).ellipse([-n * .35, -n * .75, n * 1.35, n * .47], fill=strength)
    white = Image.new('RGBA', (n, n), (255, 255, 255, 0))
    white.putalpha(ImageChops.multiply(g, im.getchannel('A')))
    im.alpha_composite(white)


def save(im, name):
    if TAG and name == 'ios':                                   # ios 는 움직임 프레임이 없다
        return
    im.save(f'{OUT}/{name}-{NUM}{TAG}.png')


def build(num, shp, tag='', cover=None):
    global SHAPES, NUM, TAG, COVER
    SHAPES, NUM, TAG, COVER = shp, num, tag, cover or {}
    # ── win: 95년대 16색 도트 + 검은 그림자
    c = roles('#808080', '#c0c0c0', '#c0c0c0', '#ffffff', '#808080', '#dfdfdf', '#ffff00', '#808080', '#000000', '#ffffff', '#000080', '#c0c0c0', '#ffff00', '#ff0000', '#ffffff'); c['name'] = 'win'
    art = render(c, lw=1.15)
    im = place(silhouette(art, '#000000'), 512, .93, 2.2, 2.2)
    im = place(art, 512, .93, -1, -1, im)
    save(pixelate(im, 64, ['#000000', '#808080', '#c0c0c0', '#dfdfdf', '#ffffff', '#000080', '#ffff00', '#ff0000']), 'win')

    # ── new(옛 맥): 흑백 1비트, 회색은 망점
    c = roles('#808080', '#b0b0b0', '#ffffff', '#ffffff', '#909090', '#ffffff', '#000000', '#ffffff', '#000000', '#ffffff', '#909090', '#ffffff', '#b0b0b0', '#000000', '#ffffff'); c['name'] = 'new'
    art = render(c, lw=1.35)
    im = place(silhouette(art, '#000000'), 512, .93, 2, 2)
    im = place(art, 512, .93, -1, -1, im).resize((64, 64), Image.LANCZOS)
    bayer = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]
    out = Image.new('RGBA', (64, 64))
    for y in range(64):
        for x in range(64):
            r, g, b, a = im.getpixel((x, y))
            if a > 110:
                v = r / 255
                on = v > .8 or (v > .25 and v > (bayer[y % 4][x % 4] + .5) / 16)
                out.putpixel((x, y), (255, 255, 255, 255) if on else (0, 0, 0, 255))
    save(out, 'new')

    # ── matrix: 어두운 판 + 회색 도트 + 주사선 + 숫자
    c = roles('#4a4a4a', '#6a6a6a', '#9a9a9a', '#d8d8d8', '#6e6e6e', '#c4c4c4', '#ffffff', '#e8e8e8', '#0a0a0a', '#f4f4f4', '#8a8a8a', '#a8a8a8', '#d0d0d0', '#e0e0e0', '#ffffff'); c['name'] = 'matrix'
    tile = Image.new('RGBA', (512, 512), (14, 14, 14, 255))
    ImageDraw.Draw(tile).rectangle([8, 8, 503, 503], outline=(150, 150, 150, 255), width=8)
    tile = place(render(c, line='#050505', grad=.3, lw=.8), 512, .84, -2, 1, tile).resize((64, 64), Image.LANCZOS)
    d = ImageDraw.Draw(tile)
    random.seed(24)
    for y in range(5, 60, 6):                                  # 오른쪽 가장자리의 0·1 흐름
        for i, row in enumerate(('11', '101') if random.random() < .5 else ('010', '111')):
            for x, ch in enumerate(row):
                if ch == '1' and y + i < 24 + 40:
                    d.point((58 + x, y + i), fill=(200, 200, 200, 255)) if y < 26 else None
    for y in range(0, 64, 2):
        for x in range(64):
            r, g, b, a = tile.getpixel((x, y))
            tile.putpixel((x, y), (min(255, int(r * 1.12)), min(255, int(g * 1.12)), min(255, int(b * 1.12)), a) if y % 4 == 0 else (min(255, int(r * 1.35)), min(255, int(g * 1.35)), min(255, int(b * 1.35)), a))
    for y in range(64):
        for x in range(64):
            v = tile.getpixel((x, y))[0]
            v = min((0, 40, 72, 110, 150, 190, 225, 255), key=lambda s: abs(s - v))
            tile.putpixel((x, y), (v, v, v, 255))
    save(tile, 'matrix')

    # ── dear: 파스텔 스티커(남색 선, 흰 테두리, 하트·반짝이)
    c = roles('#f6a9bd', '#ffd3e0', '#d9e4ff', '#ffffff', '#aebdee', '#ffffff', '#ffe27a', '#fff3c4', '#26305c', '#ffffff', '#9fb4ff', '#ffd3e2', '#ffeef4', '#f2839f', '#ffffff'); c['name'] = 'dear'
    art = place(render(c, line='#26305c', grad=.18, lw=.95), 512, .86, -1, 1)
    art = outline(art, 11, '#ffffff')
    shadow = silhouette(art, '#7a86b8').filter(ImageFilter.GaussianBlur(7))
    shadow.putalpha(shadow.getchannel('A').point(lambda a: a * 100 // 255))
    im = place(shadow, 512, 1, 0, 1.3)
    im.alpha_composite(art)
    d = ImageDraw.Draw(im)
    heart(d, 58, 112, 34, '#ff8fab')
    star(d, 462, 270, 11, 36, 4, '#ffd76a', '#26305c', 5)
    save(im.resize((128, 128), Image.LANCZOS), 'dear')


    def trinket_shadow(art, color):
        sh = silhouette(art, color).filter(ImageFilter.GaussianBlur(8))
        sh.putalpha(sh.getchannel('A').point(lambda a: a * 140 // 255))
        return sh


    # ── nature: 나무·황동 광택 + 잎사귀
    c = roles('#6b4228', '#9a6a43', '#d8b470', '#f6e2ac', '#a9823f', '#efd9a0', '#7d5a2c', '#c9a45a', '#2c3a1e', '#a9cf6a', '#6f9a3e', '#c08a4a', '#e2bb78', '#4f6b2a', '#fff6d6'); c['name'] = 'nature'
    art = place(render(c, line='#3a2712', grad=.42), 512, .9, -1, -1)
    im = place(trinket_shadow(art, '#2a1c0c'), 512, 1, 1, 1.8)
    im.alpha_composite(art)
    d = ImageDraw.Draw(im)
    leaf = [(20 + 95 * t, 150 - 105 * t - 42 * math.sin(math.pi * t)) for t in [i / 20 for i in range(21)]]
    leaf += [(115 - 95 * t, 45 + 105 * t + 30 * math.sin(math.pi * t)) for t in [i / 20 for i in range(21)]]
    d.polygon(leaf, fill='#7fa83f', outline='#33461a', width=6)
    d.line([(20, 150), (100, 62)], fill='#33461a', width=5)
    gloss(im, 55)
    save(im.resize((128, 128), Image.LANCZOS), 'nature')

    # ── coast: 바다유리 광택 + 불가사리
    c = roles('#2f6d86', '#5a9bb0', '#bfe6e4', '#f2fffd', '#7fbfc4', '#f6f1e2', '#f39a6b', '#fbd9a6', '#123246', '#ffffff', '#8fd0cf', '#f7a98a', '#ffd0ba', '#2f8f9c', '#ffffff'); c['name'] = 'coast'
    art = place(render(c, line='#14394a', grad=.4), 512, .9, -1, -1)
    im = place(trinket_shadow(art, '#0e2c3a'), 512, 1, 1, 1.8)
    im.alpha_composite(art)
    d = ImageDraw.Draw(im)
    star(d, 442, 440, 28, 66, 5, '#f58a5c', '#7a3418', 6)
    for x, y in ((442, 440), (442, 408), (470, 432), (414, 432), (460, 466), (424, 466)):
        d.ellipse([x - 5, y - 5, x + 5, y + 5], fill='#ffd9c2')
    for x, y, r in ((62, 108, 17), (40, 156, 9)):
        d.ellipse([x - r, y - r, x + r, y + r], outline='#e8ffff', width=6)
    gloss(im, 80)
    save(im.resize((128, 128), Image.LANCZOS), 'coast')

    # ── ios: 광택 앱 아이콘(푸른 금속 판, 위쪽 유리 반사)
    c = roles('#59403a', '#8a675c', '#d4dae2', '#ffffff', '#98a3b2', '#eef1f5', '#d9a441', '#aab3bf', '#141c28', '#f4f7fb', '#9aa8bb', '#c7a65c', '#e6cd8c', '#2b2f36', '#ffffff'); c['name'] = 'ios'
    n = 512
    bg = Image.new('RGB', (1, n))
    for y in range(n):
        bg.putpixel((0, y), mix(rgb('#6f9fd8'), rgb('#123a6e'), y / n))
    bg = bg.resize((n, n)).convert('RGBA')
    hair = Image.new('RGBA', (n, n))
    d = ImageDraw.Draw(hair)
    for x in range(-n, n, 14):                                    # 헤어라인 결
        d.line([(x, 0), (x + n, n)], fill=(255, 255, 255, 14), width=3)
    bg = Image.alpha_composite(bg, hair)
    art = place(render(c, line='#1c2533', grad=.5, lw=.8), n, .84, -.5, .5)
    bg.alpha_composite(place(trinket_shadow(art, '#04142e'), n, 1, 0, 2.2))
    bg.alpha_composite(art)
    gloss(bg, 90)
    mask = Image.new('L', (n, n))
    ImageDraw.Draw(mask).rounded_rectangle([6, 6, n - 7, n - 7], 100, fill=255)
    bg.putalpha(mask)
    ImageDraw.Draw(bg).rounded_rectangle([6, 6, n - 7, n - 7], 100, outline=(8, 26, 54, 255), width=6)
    save(bg.resize((256, 256), Image.LANCZOS), 'ios')

    # ── reel: 노랑·검정·빨강 영화 포스터(굵은 선, 필름 띠, 피 튄 자국)
    c = roles('#1a1a1a', '#4a4a4a', '#f2c200', '#ffe680', '#c99a00', '#ffffff', '#c8101c', '#e8e8e8', '#0a0a0a', '#c8101c', '#7a0a12', '#2a2a2a', '#f2c200', '#c8101c', '#ffffff'); c['name'] = 'reel'
    art = place(render(c, line='#0a0a0a', lw=1.35), 512, .86, -1, 2)
    im = place(silhouette(art, '#0a0a0a'), 512, 1, 2, 2)
    im.alpha_composite(art)
    d = ImageDraw.Draw(im)
    d.rectangle([8, 14, 220, 66], fill='#0a0a0a')
    for x in range(18, 214, 28):
        d.rectangle([x, 22, x + 14, 34], fill='#ffffff')
        d.rectangle([x, 46, x + 14, 58], fill='#ffffff')
    random.seed(7)
    for x, y, r in [(468, 262, 17), (492, 296, 8), (446, 238, 6), (482, 232, 5), (500, 262, 4)]:
        d.ellipse([x - r, y - r, x + r, y + r], fill='#c8101c')
    save(im.resize((128, 128), Image.LANCZOS), 'reel')


    # ── noir/veil: 선화 SVG
    def svg(name, pal, line, glow):
        body = ''
        for pts, role, w in SHAPES:
            p = ' '.join(f'{x:.2f},{y:.2f}' for x, y in pts)
            stroke = f' stroke="{line}" stroke-width="{w * .62:.2f}" stroke-linejoin="round"' if w else ''
            body += f'<polygon fill="{pal.get(role) or COVER[pal["name"]]}"{stroke} points="{p}"/>'
        with open(f'{OUT}/{name}-{NUM}.svg', 'w') as f:
            f.write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><g style="filter:drop-shadow(0 1px 1.2px {glow})">{body}</g></svg>')


    if not TAG:
        svg('noir', dict(name='noir', **roles('#0d0d10', '#2b2a28', '#1b1b20', '#4a4538', '#101013', '#232228', '#c9b27c', '#c9b27c', '#050506', '#ede3cc', '#8f8265', '#26242a', '#141317', '#c8102e', '#f6ecd2')), '#c9b27c', 'rgba(0,0,0,.7)')
        svg('veil', dict(name='veil', **roles('#cfc6ba', '#e6dfd5', '#f6f3ee', '#ffffff', '#e0dad0', '#ffffff', '#c8102e', '#d9d1c4', '#5a5148', '#ffffff', '#d5cdc0', '#efeae2', '#ffffff', '#c8102e', '#ffffff')), '#8d8478', 'rgba(80,70,60,.35)')


if __name__ == '__main__':
    build('24', shapes())
