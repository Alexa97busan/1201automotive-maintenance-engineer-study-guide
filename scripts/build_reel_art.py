"""복수극 필름 테마용 벡터 그림 (assets/reel/*.svg) — python3 scripts/build_reel_art.py
- katana.svg      : 일본도 (강철 반사광·그라데이션, 물결 무늬, 칼끝 빛, 하바키, 투각 코등이, 마름모 감은 손잡이, 술)
- splat-a/b/c.svg : 핏자국 (어두운 바깥층 · 밝은 속층 · 젖은 반사광 · 비말 · 흘러내림)
- garden.svg      : 눈 내리는 밤의 일본 정원 (붉은 달, 소나무, 석등, 얼어붙은 연못, 눈 쌓인 담)
- paper.svg       : 종이 결 (섬유 노이즈) 타일
- wall-katana.svg : 기본 바탕 — 얼룩진 노란 벽 앞에 세로로 선 일본도 (직접 그림)
"""
import math, os, random
OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'reel')
P = lambda pts: 'M' + ' L'.join(f'{x:.1f},{y:.1f}' for x, y in pts)


def katana():
    W, H, cy = 1000, 70, 35
    N = 60
    top, bot = [], []
    for i in range(N + 1):
        t = i / N
        x = 282 + t * 650
        lift = t * t * 12
        top.append((x, cy - 6.5 + t * 1.2 - lift))      # 칼등(무네)
        bot.append((x, cy + 6.5 - t * 1.6 - lift))      # 날(하)
    tip = (988, cy - 17)
    blade = P(top + [tip] + bot[::-1]) + 'Z'
    # 신기(시노기) 선: 칼등 쪽 1/3 지점
    shinogi = P([(x, y1 + (y2 - y1) * 0.36) for (x, y1), (_, y2) in zip(top, bot)] + [(tip[0] - 6, tip[1] + 1)])
    # 칼등 쪽 면 (어두운 반사)
    mune = P(top + [tip] + [(x, y1 + (y2 - y1) * 0.36) for (x, y1), (_, y2) in zip(top, bot)][::-1]) + 'Z'
    # 하몬: 칼날 쪽 물결 (흰 서리 같은 띠)
    rnd = random.Random(5)
    ham = []
    for i in range(N + 1):
        (x, y1), (_, y2) = top[i], bot[i]
        w = 0.66 + 0.07 * math.sin(i * 1.3) + 0.04 * math.sin(i * 3.1) + rnd.uniform(-.02, .02)
        ham.append((x, y1 + (y2 - y1) * w))
    hamon = P(ham + [(tip[0] - 14, tip[1] + 4)] + [(tip[0] - 14, tip[1] + 8)] + bot[::-1]) + 'Z'
    # 반사광: 칼 길이를 따라 몇 줄
    glints = ''.join(f'<rect x="{x0}" y="0" width="{w}" height="{H}" fill="#fff" opacity="{o}"/>' for x0, w, o in [(330, 40, .55), (520, 90, .35), (760, 30, .6), (900, 60, .4)])
    # 손잡이 감기
    wraps = ''
    for k in range(10):
        x = 46 + k * 19.6
        wraps += f'<path d="M{x},{cy} L{x + 9.8},{cy - 9} L{x + 19.6},{cy} L{x + 9.8},{cy + 9}Z" fill="url(#ito)" stroke="#0B0906" stroke-width=".8"/>'
        wraps += f'<path d="M{x + 4},{cy} L{x + 9.8},{cy - 4.5} L{x + 15.6},{cy} L{x + 9.8},{cy + 4.5}Z" fill="url(#same)"/>'
    menuki = f'<path d="M120,{cy - 2} q8,-6 16,0 q8,6 16,0" fill="none" stroke="url(#gold)" stroke-width="3" stroke-linecap="round"/>'
    # 코등이(쓰바): 투각 문양 원판
    tsuba = f'''<g transform="translate(262 {cy})">
<ellipse rx="9" ry="27" fill="url(#iron)" stroke="url(#gold)" stroke-width="2.4"/>
<ellipse rx="5.5" ry="20" fill="none" stroke="#3A2A0C" stroke-width="1"/>
<path d="M-3,-17 q5,5 0,10 M-3,7 q5,5 0,10" fill="none" stroke="url(#gold)" stroke-width="1.6"/>
<ellipse cx="-2" cy="-9" rx="2" ry="5" fill="#FFF3C4" opacity=".55"/></g>'''
    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}">
<defs>
<linearGradient id="steel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F7FAFC"/><stop offset=".3" stop-color="#C9D1D8"/><stop offset=".5" stop-color="#8C969F"/><stop offset=".72" stop-color="#DDE3E8"/><stop offset="1" stop-color="#FFFFFF"/></linearGradient>
<linearGradient id="muneG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5D6770"/><stop offset="1" stop-color="#AEB7BF"/></linearGradient>
<linearGradient id="along" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".25"/><stop offset=".3" stop-color="#000" stop-opacity="0"/><stop offset=".85" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".2"/></linearGradient>
<linearGradient id="hamonG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF" stop-opacity=".2"/><stop offset=".35" stop-color="#FFFFFF" stop-opacity=".95"/><stop offset="1" stop-color="#E9EEF2"/></linearGradient>
<linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFF0B0"/><stop offset=".35" stop-color="#E0B040"/><stop offset=".7" stop-color="#9A6A14"/><stop offset="1" stop-color="#5E3F08"/></linearGradient>
<radialGradient id="iron" cx=".35" cy=".3" r=".9"><stop offset="0" stop-color="#4A3F33"/><stop offset=".6" stop-color="#1C1712"/><stop offset="1" stop-color="#090705"/></radialGradient>
<linearGradient id="ito" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2B2520"/><stop offset=".5" stop-color="#0E0B08"/><stop offset="1" stop-color="#1E1915"/></linearGradient>
<linearGradient id="same" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFBEF"/><stop offset="1" stop-color="#CFC4A6"/></linearGradient>
<linearGradient id="habaki" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFE7A0"/><stop offset=".5" stop-color="#C08A28"/><stop offset="1" stop-color="#6E4A0C"/></linearGradient>
<clipPath id="bc"><path d="{blade}"/></clipPath>
<linearGradient id="gl" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity="1"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<filter id="soft"><feGaussianBlur stdDeviation="2.2"/></filter>
</defs>
<path d="{blade}" fill="url(#steel)"/>
<g clip-path="url(#bc)">
 <path d="{mune}" fill="url(#muneG)" opacity=".85"/>
 <path d="{hamon}" fill="url(#hamonG)"/>
 <g filter="url(#soft)">{glints}</g>
 <rect x="282" y="0" width="720" height="{H}" fill="url(#along)"/>
 <circle cx="{tip[0] - 10}" cy="{tip[1] + 4}" r="9" fill="#fff" filter="url(#soft)"/>
</g>
<path d="{shinogi}" fill="none" stroke="#5B656E" stroke-width=".9"/>
<path d="{blade}" fill="none" stroke="#1E242A" stroke-width="1.1"/>
<path d="M272,{cy - 8} L296,{cy - 7} L296,{cy + 7} L272,{cy + 8}Z" fill="url(#habaki)" stroke="#3B2A08" stroke-width=".8"/>
<path d="M276,{cy - 6} L292,{cy - 5}" stroke="#FFF6CF" stroke-width="1.2" opacity=".8"/>
<rect x="248" y="{cy - 13}" width="8" height="26" rx="2" fill="url(#gold)"/>
{tsuba}
<rect x="40" y="{cy - 11}" width="206" height="22" rx="7" fill="url(#ito)"/>
{wraps}
{menuki}
<rect x="236" y="{cy - 12}" width="10" height="24" rx="2.5" fill="url(#gold)"/>
<rect x="24" y="{cy - 12}" width="20" height="24" rx="6" fill="url(#iron)" stroke="url(#gold)" stroke-width="2"/>
<path d="M26,{cy + 10} q-14,12 -18,30" fill="none" stroke="#C99A0A" stroke-width="5" stroke-linecap="round"/>
<path d="M26,{cy + 10} q-14,12 -18,30" fill="none" stroke="#FFD84A" stroke-width="2.2" stroke-linecap="round"/>
</svg>'''
    open(os.path.join(OUT, 'katana.svg'), 'w').write(svg)


def blob(rnd, cx, cy, R, n=30, spike=.18):
    pts = []
    for i in range(n):
        a = i / n * math.tau
        r = R * (0.82 + rnd.random() * 0.36) * (1.45 if rnd.random() < spike else 1)
        pts.append((cx + math.cos(a) * r, cy + math.sin(a) * r))
    return P(pts) + 'Z'


def splat(name, seed, w=400, h=300, ang=-25):
    rnd = random.Random(seed)
    cx, cy = w * 0.42, h * 0.5
    R = min(w, h) * 0.15
    a0 = math.radians(ang)
    outer, inner, flecks = [], [], []
    outer.append(f'<path d="{blob(rnd, cx, cy, R * 1.08)}"/>')
    for k in range(10):
        a = a0 + rnd.uniform(-0.4, 0.4); L = R * rnd.uniform(1.4, 3.8); tw = rnd.uniform(2, 7.5)
        ex, ey = cx + math.cos(a) * L, cy + math.sin(a) * L
        nx, ny = -math.sin(a) * tw, math.cos(a) * tw
        outer.append(f'<path d="M{cx + nx:.1f},{cy + ny:.1f} Q{(cx + ex) / 2 + nx * .3:.1f},{(cy + ey) / 2 + ny * .3:.1f} {ex:.1f},{ey:.1f} Q{(cx + ex) / 2 - nx * .3:.1f},{(cy + ey) / 2 - ny * .3:.1f} {cx - nx:.1f},{cy - ny:.1f}Z"/>')
        r = rnd.uniform(2.5, 7); outer.append(f'<circle cx="{ex:.1f}" cy="{ey:.1f}" r="{r:.1f}"/>')
        inner.append(f'<circle cx="{ex - r * .2:.1f}" cy="{ey - r * .2:.1f}" r="{r * .55:.1f}"/>')
    for k in range(3):
        x = cx + rnd.uniform(-R * .6, R * .6); L = rnd.uniform(R * .7, R * 2.3)
        outer.append(f'<path d="M{x - 3.2:.1f},{cy:.1f} C{x - 2.6:.1f},{cy + L * .5:.1f} {x - 1.8:.1f},{cy + L * .8:.1f} {x - 2:.1f},{cy + L:.1f} A3.4,3.4 0 1 0 {x + 2.2:.1f},{cy + L:.1f} C{x + 2:.1f},{cy + L * .7:.1f} {x + 3:.1f},{cy + L * .4:.1f} {x + 3.2:.1f},{cy:.1f}Z"/>')
        inner.append(f'<ellipse cx="{x - .8:.1f}" cy="{cy + L - 1:.1f}" rx="1.3" ry="2"/>')
    inner.insert(0, f'<path d="{blob(rnd, cx - R * .08, cy - R * .08, R * .72, spike=.1)}"/>')
    for k in range(70):
        a = a0 + rnd.gauss(0, 0.7); d = R * rnd.uniform(1.1, 4.8)
        r = max(.5, rnd.uniform(.7, 4.2) * (1.7 - d / (R * 4.8)))
        flecks.append(f'<circle cx="{cx + math.cos(a) * d:.1f}" cy="{cy + math.sin(a) * d * .8:.1f}" r="{r:.1f}"/>')
    shine = f'<ellipse cx="{cx - R * .35:.1f}" cy="{cy - R * .4:.1f}" rx="{R * .28:.1f}" ry="{R * .12:.1f}" transform="rotate(-30 {cx - R * .35:.1f} {cy - R * .4:.1f})" fill="#fff" opacity=".45"/>'
    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}">
<defs><radialGradient id="core" cx=".4" cy=".38" r=".7"><stop offset="0" stop-color="#E2202E"/><stop offset=".6" stop-color="#B5101D"/><stop offset="1" stop-color="#7A0812"/></radialGradient></defs>
<g fill="#6E0710" opacity=".55" transform="translate(2.5 3)">{"".join(outer)}</g>
<g fill="#A30D1A">{"".join(outer)}</g>
<g fill="#8E0A16">{"".join(flecks)}</g>
<g fill="url(#core)">{"".join(inner)}</g>
{shine}
</svg>'''
    open(os.path.join(OUT, name), 'w').write(svg)


def garden():
    W, H = 300, 420
    rnd = random.Random(9)
    stars = ''.join(f'<circle cx="{rnd.uniform(0, W):.0f}" cy="{rnd.uniform(0, 200):.0f}" r="{rnd.uniform(.4, 1.1):.1f}" fill="#fff" opacity="{rnd.uniform(.3, .8):.2f}"/>' for _ in range(40))
    # 소나무: 층층이 뻗은 가지 덩어리
    pine = '<path d="M206,318 C204,270 214,240 200,200 C196,180 206,160 202,140" fill="none" stroke="#1A120C" stroke-width="7" stroke-linecap="round"/>'
    for (x, y, w) in [(170, 150, 70), (226, 184, 80), (176, 222, 90), (232, 258, 74), (150, 196, 50)]:
        pine += f'<ellipse cx="{x}" cy="{y}" rx="{w / 2}" ry="13" fill="#0F2A24"/><ellipse cx="{x}" cy="{y - 7}" rx="{w / 2 - 4}" ry="6" fill="#F4F8FC"/>'
        pine += f'<path d="M{x - w / 2 + 6},{y - 4} q{w / 4},-6 {w / 2},-2 q{w / 4},4 {w / 2 - 12},0" fill="none" stroke="#fff" stroke-width="1" opacity=".8"/>'
    lantern = '''<g transform="translate(78 266)" fill="#2A2C33">
<rect x="-6" y="40" width="12" height="40"/><rect x="-18" y="80" width="36" height="8"/>
<rect x="-14" y="22" width="28" height="20"/><rect x="-7" y="27" width="14" height="11" fill="#FFB347"/>
<path d="M-26,22 L0,2 L26,22Z"/><circle cy="-2" r="5"/>
<path d="M-27,21 L0,0 L27,21" fill="none" stroke="#F4F8FC" stroke-width="4" stroke-linejoin="round"/>
<rect x="-19" y="77" width="38" height="4" fill="#F4F8FC"/></g>
<circle cx="78" cy="299" r="22" fill="#FFB347" opacity=".18"/>'''
    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}">
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#070B1F"/><stop offset=".55" stop-color="#1B2F5E"/><stop offset="1" stop-color="#3D5C93"/></linearGradient>
<radialGradient id="moon" cx=".45" cy=".4" r=".6"><stop offset="0" stop-color="#FF5A4E"/><stop offset=".8" stop-color="#C1121F"/><stop offset="1" stop-color="#8E0A16"/></radialGradient>
<radialGradient id="glow"><stop offset="0" stop-color="#FF5A4E" stop-opacity=".45"/><stop offset="1" stop-color="#FF5A4E" stop-opacity="0"/></radialGradient>
<linearGradient id="snow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#C6D3E6"/></linearGradient>
<linearGradient id="ice" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7FA2CF"/><stop offset=".5" stop-color="#2E4A7A"/><stop offset="1" stop-color="#9DB8DC"/></linearGradient>
</defs>
<rect width="{W}" height="{H}" fill="url(#sky)"/>{stars}
<circle cx="110" cy="120" r="90" fill="url(#glow)"/><circle cx="110" cy="120" r="48" fill="url(#moon)"/>
<path d="M0,250 L0,232 L300,232 L300,250Z" fill="#141826"/><path d="M-4,234 L304,234" stroke="#F4F8FC" stroke-width="6" stroke-linecap="round"/>
<path d="M0,250 L300,250 L300,234 L0,234Z" fill="#1E2333"/>
{"".join(f'<rect x="{x}" y="236" width="3" height="14" fill="#141826"/>' for x in range(10, 300, 22))}
<path d="M0,300 C60,284 140,292 300,280 L300,{H} L0,{H}Z" fill="url(#snow)"/>
<ellipse cx="150" cy="360" rx="110" ry="26" fill="url(#ice)"/><ellipse cx="150" cy="356" rx="108" ry="22" fill="none" stroke="#fff" stroke-width="3" opacity=".9"/>
<path d="M70,362 L120,350 M170,366 L230,354" stroke="#fff" stroke-width="1.2" opacity=".7"/>
<ellipse cx="110" cy="358" rx="34" ry="7" fill="#C1121F" opacity=".35"/>
{pine}{lantern}
<g fill="#4B4F5C"><ellipse cx="248" cy="392" rx="20" ry="9"/><ellipse cx="40" cy="398" rx="14" ry="7"/></g>
<g fill="#fff"><ellipse cx="248" cy="386" rx="18" ry="5"/><ellipse cx="40" cy="393" rx="12" ry="4"/></g>
</svg>'''
    open(os.path.join(OUT, 'garden.svg'), 'w').write(svg)


def paper():
    svg = '''<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300">
<filter id="f" x="0" y="0"><feTurbulence type="fractalNoise" baseFrequency=".012 .9" numOctaves="3" seed="4" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .35  0 0 0 0 .25  0 0 0 0 .05  0 0 0 -1.6 1.1"/></filter>
<filter id="g" x="0" y="0"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="7" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .2  0 0 0 0 .14  0 0 0 0 .05  0 0 0 -2.4 1.4"/></filter>
<rect width="300" height="300" filter="url(#f)" opacity=".5"/><rect width="300" height="300" filter="url(#g)" opacity=".6"/></svg>'''
    open(os.path.join(OUT, 'paper.svg'), 'w').write(svg)


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    katana()
    splat('splat-a.svg', 3, ang=-28)
    splat('splat-b.svg', 11, ang=-150)
    splat('splat-c.svg', 27, w=300, h=220, ang=20)
    garden(); paper()
    print('ok')


def paper_sheet():
    """문제 푸는 창용 종이 결 타일 (투명 바탕 위 섬유·얼룩·티끌, multiply 로 겹쳐 쓴다)"""
    rnd = random.Random(21)
    specks = ''.join(f'<circle cx="{rnd.uniform(3, 397):.0f}" cy="{rnd.uniform(3, 397):.0f}" r="{rnd.uniform(.3, .9):.1f}" fill="#4A3A1E" opacity="{rnd.uniform(.15, .45):.2f}"/>' for _ in range(60))
    fibers = ''.join(f'<path d="M{x:.0f},{y:.0f} q{rnd.uniform(4, 10):.0f},{rnd.uniform(-3, 3):.0f} {rnd.uniform(10, 26):.0f},{rnd.uniform(-2, 2):.0f}" fill="none" stroke="#8C6E3C" stroke-width=".5" opacity="{rnd.uniform(.12, .3):.2f}"/>'
                     for x, y in ((rnd.uniform(10, 360), rnd.uniform(10, 390)) for _ in range(70)))
    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400">
<filter id="mottle" x="0" y="0"><feTurbulence type="fractalNoise" baseFrequency=".006" numOctaves="3" seed="3" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .55  0 0 0 0 .40  0 0 0 0 .15  0 0 0 -2.2 1.25"/></filter>
<filter id="fib" x="0" y="0"><feTurbulence type="fractalNoise" baseFrequency=".025 .5" numOctaves="3" seed="8" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .45  0 0 0 0 .33  0 0 0 0 .12  0 0 0 -1.9 1.05"/></filter>
<filter id="grain" x="0" y="0"><feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="2" seed="12" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .3  0 0 0 0 .22  0 0 0 0 .08  0 0 0 -2.6 1.45"/></filter>
<rect width="400" height="400" filter="url(#fib)" opacity=".45"/>
<rect width="400" height="400" filter="url(#grain)" opacity=".5"/>
{fibers}{specks}</svg>'''
    open(os.path.join(OUT, 'paper-sheet.svg'), 'w').write(svg)


def wall_katana():
    """기본 바탕화면: 위쪽이 녹슨 듯 얼룩진 노란 벽 + 오른쪽에 세로로 선 일본도 (직접 그림)"""
    W, H = 1600, 1000
    rnd = random.Random(1203)
    tsuka = []
    for i in range(10):
        yc = 175 + i * 96
        w = 30 - i * .4
        d = f'M0,{yc-30} L{w},{yc} L0,{yc+30} L{-w},{yc} Z'
        tsuka.append(f'<path d="{d}" fill="url(#same)"/><path d="{d}" fill="url(#holeSh)"/>'
                     f'<path d="M{-w-24},{yc-44} L0,{yc-30} L{w+24},{yc-44}" fill="none" stroke="#6E6E78" stroke-width="2.2" opacity=".55"/>'
                     f'<path d="M{-w-24},{yc+46} L0,{yc+30} L{w+24},{yc+46}" fill="none" stroke="#121216" stroke-width="3" opacity=".8"/>'
                     f'<path d="M{-w+4},{yc-2} L{-w-26},{yc+40}" stroke="#55555E" stroke-width="1.6" opacity=".5"/>'
                     f'<path d="M{w-4},{yc-2} L{w+26},{yc+40}" stroke="#08080A" stroke-width="2" opacity=".7"/>')
    tsuka_s = ''.join(tsuka)

    def menuki(yc):
        petals = ''.join(f'<ellipse cx="0" cy="-9" rx="5.5" ry="9" transform="rotate({a})" fill="url(#gold)" stroke="#5A3D08" stroke-width=".8"/>' for a in range(0, 360, 72))
        return f'<g transform="translate(0 {yc})" filter="url(#dsh)">{petals}<circle r="5" fill="#FFF1B0" stroke="#7A520C" stroke-width="1"/><circle r="2" fill="#7A520C"/></g>'
    men = menuki(175 + 4 * 96) + menuki(175 + 6 * 96)
    brush = ''.join(f'<line x1="-46" x2="46" y1="{y:.1f}" y2="{y:.1f}" stroke="{c}" stroke-width=".7" opacity="{rnd.uniform(.15, .45):.2f}"/>'
                    for y, c in ((rnd.uniform(-58, 26), rnd.choice(['#FFF4C0', '#6B4A0A'])) for _ in range(60)))
    hamon = 'M-33,-700 ' + ' '.join(f'Q{-18 + rnd.uniform(-6, 6):.1f},{y + 14} {-24 + rnd.uniform(-5, 5):.1f},{y + 28}' for y in range(-700, -88, 28))
    ser = "Hahmlet, Noto Serif KR, serif"
    # 세로 칼은 Blender 3D 렌더(scripts/blender_wall_katana.py → assets/reel/wall-katana-3d.webp)를 SVG에 내장
    import base64
    k3d = base64.b64encode(open(os.path.join(OUT, 'wall-katana-3d.webp'), 'rb').read()).decode()
    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" preserveAspectRatio="xMaxYMid slice">
<defs>
<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F6C800"/><stop offset=".42" stop-color="#FFE300"/><stop offset="1" stop-color="#FFEA00"/></linearGradient>
<radialGradient id="glow" cx=".38" cy=".62" r=".6"><stop offset="0" stop-color="#FFF46A" stop-opacity=".75"/><stop offset="1" stop-color="#FFF46A" stop-opacity="0"/></radialGradient>
<linearGradient id="fadeDown" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".22" stop-color="#fff" stop-opacity=".85"/><stop offset=".5" stop-color="#fff" stop-opacity=".25"/><stop offset=".75" stop-color="#fff" stop-opacity="0"/></linearGradient>
<mask id="mTop"><rect width="{W}" height="{H}" fill="url(#fadeDown)"/></mask>
<filter id="rust" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".018 .0045" numOctaves="4" seed="7"/><feColorMatrix values="0 0 0 0 .78  0 0 0 0 .42  0 0 0 0 .02  0 0 0 -3.2 1.9"/></filter>
<filter id="blot" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".006 .012" numOctaves="3" seed="19"/><feColorMatrix values="0 0 0 0 .85  0 0 0 0 .55  0 0 0 0 .0  0 0 0 -4 2.05"/></filter>
<filter id="fine" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4"/><feColorMatrix values="0 0 0 0 .55  0 0 0 0 .38  0 0 0 0 .0  0 0 0 -3 1.6"/></filter>
<filter id="sh" x="-40%" y="-10%" width="180%" height="120%"><feGaussianBlur stdDeviation="16"/></filter>
<filter id="dsh" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="1.5" dy="2" stdDeviation="1.5" flood-color="#000" flood-opacity=".6"/></filter>
<filter id="bl4"><feGaussianBlur stdDeviation="4"/></filter>
<filter id="bl2"><feGaussianBlur stdDeviation="1.6"/></filter>
<linearGradient id="blade" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#B9BCC2"/><stop offset=".06" stop-color="#FFFFFF"/><stop offset=".3" stop-color="#F1F2F4"/><stop offset=".52" stop-color="#C9CCD2"/><stop offset=".6" stop-color="#5D6168"/><stop offset=".75" stop-color="#2A2D33"/><stop offset=".9" stop-color="#4A4E56"/><stop offset="1" stop-color="#1A1C20"/></linearGradient>
<linearGradient id="bladeV" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset=".82" stop-color="#9AA0A8" stop-opacity=".35"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFF3B0"/><stop offset=".35" stop-color="#E2B33A"/><stop offset=".7" stop-color="#9A6A12"/><stop offset="1" stop-color="#F2D06A"/></linearGradient>
<linearGradient id="habaki" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7A5410"/><stop offset=".18" stop-color="#E9C25A"/><stop offset=".4" stop-color="#FFF0B0"/><stop offset=".62" stop-color="#C89A2E"/><stop offset=".85" stop-color="#8A6010"/><stop offset="1" stop-color="#5A3A06"/></linearGradient>
<linearGradient id="lacq" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4A4A52"/><stop offset=".3" stop-color="#16161A"/><stop offset=".7" stop-color="#0A0A0C"/><stop offset="1" stop-color="#2A2A30"/></linearGradient>
<linearGradient id="tsukaG" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0A0A0C"/><stop offset=".22" stop-color="#2C2C33"/><stop offset=".42" stop-color="#5A5A64"/><stop offset=".55" stop-color="#34343C"/><stop offset=".85" stop-color="#121215"/><stop offset="1" stop-color="#050506"/></linearGradient>
<pattern id="same" width="7" height="7" patternUnits="userSpaceOnUse"><rect width="7" height="7" fill="#E4DCC4"/><circle cx="3.5" cy="3.5" r="2.6" fill="#FBF7EA" stroke="#B0A486" stroke-width=".6"/></pattern>
<linearGradient id="holeSh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".55"/><stop offset=".35" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></linearGradient>
<clipPath id="bladeClip"><rect x="-37" y="-700" width="74" height="640"/></clipPath>
</defs>
<rect width="{W}" height="{H}" fill="url(#bg)"/>
<rect width="{W}" height="{H}" fill="url(#glow)"/>
<g mask="url(#mTop)"><rect width="{W}" height="{H}" filter="url(#rust)" opacity=".9"/></g>
<rect width="{W}" height="{H}" filter="url(#blot)" opacity=".35"/>
<rect width="{W}" height="{H}" filter="url(#fine)" opacity=".25"/>
<g transform="translate(1185 500) rotate(-4)">
  <image x="-200" y="-720" width="460" height="1890" preserveAspectRatio="none" href="data:image/webp;base64,{k3d}"/>
</g>
</svg>'''
    open(os.path.join(OUT, 'wall-katana.svg'), 'w').write(svg)


def wall_noir():
    """신부 누아르 바탕: 칠흑 + 앤티크 골드 비네트 + 골드 조명 3D 일본도(scripts/blender_noir_katana.py). 구도는 wall_katana와 같다."""
    import base64
    W, H = 1600, 1000
    k3d = base64.b64encode(open(os.path.join(OUT, 'noir-katana-3d.webp'), 'rb').read()).decode()
    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" preserveAspectRatio="xMaxYMid slice">
<defs>
<radialGradient id="vig" cx="72%" cy="42%" r="75%"><stop offset="0" stop-color="#1C160A" stop-opacity=".95"/><stop offset=".55" stop-color="#0B0906"/><stop offset="1" stop-color="#050505"/></radialGradient>
<radialGradient id="halo" cx="74%" cy="52%" r="28%"><stop offset="0" stop-color="#E8CA48" stop-opacity=".16"/><stop offset="1" stop-color="#E8CA48" stop-opacity="0"/></radialGradient>
</defs>
<rect width="{W}" height="{H}" fill="url(#vig)"/>
<rect width="{W}" height="{H}" fill="url(#halo)"/>
<g transform="translate(1185 500) rotate(-4)">
  <image x="-200" y="-720" width="460" height="1890" preserveAspectRatio="none" href="data:image/webp;base64,{k3d}"/>
</g>
</svg>'''
    open(os.path.join(OUT, 'wall-noir.svg'), 'w').write(svg)


def wall_veil():
    """화이트 베일 바탕: 순백 스튜디오(가장자리만 아주 옅은 은회색) + 은염 흑백 3D 일본도(scripts/blender_veil_katana.py). 구도는 wall_katana와 같다."""
    import base64
    W, H = 1600, 1000
    k3d = base64.b64encode(open(os.path.join(OUT, 'veil-katana-3d.webp'), 'rb').read()).decode()
    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" preserveAspectRatio="xMaxYMid slice">
<defs><radialGradient id="sw" cx="68%" cy="45%" r="80%"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".6" stop-color="#FAFAF9"/><stop offset="1" stop-color="#E6E6E4"/></radialGradient>
<filter id="sh" x="-30%" y="-10%" width="160%" height="120%"><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .22 0"/><feGaussianBlur stdDeviation="14"/></filter></defs>
<rect width="{W}" height="{H}" fill="url(#sw)"/>
<g transform="translate(1185 500) rotate(-4)">
  <use href="#k" transform="translate(26 22)" filter="url(#sh)"/>
  <image id="k" x="-200" y="-720" width="460" height="1890" preserveAspectRatio="none" href="data:image/webp;base64,{k3d}"/>
</g>
</svg>'''
    open(os.path.join(OUT, 'wall-veil.svg'), 'w').write(svg)


paper_sheet()
wall_katana()
if os.path.exists(os.path.join(OUT, 'noir-katana-3d.webp')):
    wall_noir()
if os.path.exists(os.path.join(OUT, 'veil-katana-3d.webp')):
    wall_veil()
