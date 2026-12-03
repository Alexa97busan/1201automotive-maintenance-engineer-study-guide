"""복수극 필름(reel) 테마 바탕화면 아이콘 — 정교한 SVG (assets/desk-icons/reel-XX.svg)
python3 scripts/build_reel_icons.py
그리는 방식: 면마다 그라데이션, 그림자층→본체→밝은 속층→반사광, 검은 외곽선, seed 고정 핏자국
"""
import math, os, random
OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'desk-icons')
INK = '#0E0B08'

DEFS = '''<defs>
<linearGradient id="paper" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFF8E4"/><stop offset=".6" stop-color="#F2E6C9"/><stop offset="1" stop-color="#D9C79E"/></linearGradient>
<linearGradient id="yel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFE66B"/><stop offset=".5" stop-color="#F4C20D"/><stop offset="1" stop-color="#C99300"/></linearGradient>
<linearGradient id="yelS" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#C99300"/><stop offset=".35" stop-color="#FFE14A"/><stop offset="1" stop-color="#D9A400"/></linearGradient>
<linearGradient id="blk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3D352C"/><stop offset=".5" stop-color="#17120D"/><stop offset="1" stop-color="#050403"/></linearGradient>
<linearGradient id="steel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".35" stop-color="#C9D1D8"/><stop offset=".55" stop-color="#7F8993"/><stop offset=".8" stop-color="#DDE3E8"/><stop offset="1" stop-color="#F7FAFC"/></linearGradient>
<linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFF0B0"/><stop offset=".4" stop-color="#E0B040"/><stop offset=".75" stop-color="#9A6A14"/><stop offset="1" stop-color="#5E3F08"/></linearGradient>
<radialGradient id="iron" cx=".35" cy=".3" r=".85"><stop offset="0" stop-color="#5A4E40"/><stop offset=".6" stop-color="#211B15"/><stop offset="1" stop-color="#090705"/></radialGradient>
<radialGradient id="red" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="#FF4A4F"/><stop offset=".55" stop-color="#C1121F"/><stop offset="1" stop-color="#7A0812"/></radialGradient>
<linearGradient id="redL" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E8303A"/><stop offset="1" stop-color="#8E0A16"/></linearGradient>
<linearGradient id="glass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<filter id="sh" x="-20%" y="-20%" width="150%" height="150%"><feDropShadow dx="2" dy="5" stdDeviation="3.2" flood-color="#2A0A00" flood-opacity=".55"/></filter>
<filter id="bl"><feGaussianBlur stdDeviation="1.6"/></filter>
</defs>'''


def blob(rnd, cx, cy, R, n=22):
    pts = []
    for i in range(n):
        a = i / n * math.tau
        r = R * (0.8 + rnd.random() * 0.4) * (1.5 if rnd.random() < .2 else 1)
        pts.append(f'{cx + math.cos(a) * r:.1f},{cy + math.sin(a) * r:.1f}')
    return 'M' + ' L'.join(pts) + 'Z'


def blood(seed, cx, cy, R=7, ang=-30):
    rnd = random.Random(seed)
    s = f'<path d="{blob(rnd, cx, cy, R)}" fill="url(#red)" stroke="#5E0610" stroke-width=".8"/>'
    a0 = math.radians(ang)
    for _ in range(9):
        a = a0 + rnd.gauss(0, .55); d = R * rnd.uniform(1.3, 2.8)
        s += f'<circle cx="{cx + math.cos(a) * d:.1f}" cy="{cy + math.sin(a) * d:.1f}" r="{rnd.uniform(.7, 2.2):.1f}" fill="#A30D1A"/>'
    s += f'<path d="M{cx - 1.6},{cy + R * .6} L{cx - 1},{cy + R * 1.9} A1.6,1.6 0 1 0 {cx + 1.4},{cy + R * 1.9} L{cx + 1.8},{cy + R * .6}Z" fill="#A30D1A"/>'
    s += f'<ellipse cx="{cx - R * .3}" cy="{cy - R * .35}" rx="{R * .32}" ry="{R * .16}" fill="#fff" opacity=".55" transform="rotate(-30 {cx - R * .3} {cy - R * .35})"/>'
    return s


def pencil(x, y, L, ang):
    """노랑+검은 옆줄 연필 (트레이닝복 무늬), x,y = 끝점"""
    return f'''<g transform="translate({x} {y}) rotate({ang})">
<path d="M0,0 L12,-6 L12,6Z" fill="#F2D2A0" stroke="{INK}" stroke-width="2.4" stroke-linejoin="round"/><path d="M0,0 L4.5,-2.2 L4.5,2.2Z" fill="{INK}"/>
<rect x="12" y="-6" width="{L}" height="12" fill="url(#yel)" stroke="{INK}" stroke-width="2.4"/>
<rect x="12" y="-1.6" width="{L}" height="3.2" fill="{INK}"/>
<rect x="{12 + L}" y="-6" width="7" height="12" fill="url(#gold)" stroke="{INK}" stroke-width="2.4"/>
<rect x="{19 + L}" y="-6" width="8" height="12" rx="3" fill="url(#redL)" stroke="{INK}" stroke-width="2.4"/>
<rect x="14" y="-4.6" width="{L - 4}" height="2" fill="#fff" opacity=".55"/></g>'''


def katana(x, y, L, ang, s=1.0):
    return f'''<g transform="translate({x} {y}) rotate({ang}) scale({s})">
<rect x="-30" y="-4" width="30" height="8" rx="2.5" fill="url(#blk)" stroke="{INK}" stroke-width="1.5"/>
{''.join(f'<path d="M{-28 + k * 6},0 l3,-3 l3,3 l-3,3Z" fill="#F2E6C9"/>' for k in range(4))}
<ellipse cx="2" cy="0" rx="3" ry="9" fill="url(#iron)" stroke="url(#gold)" stroke-width="1.8"/>
<path d="M5,-3.6 L{L},-3 Q{L + 9},-2 {L + 12},-6 Q{L + 6},2.6 {L},3 L5,3.4Z" fill="url(#steel)" stroke="#20262C" stroke-width="1.2"/>
<path d="M8,1 Q{L * .3},-.5 {L * .6},1.2 T{L + 4},.4" fill="none" stroke="#fff" stroke-width="1.2" opacity=".9"/></g>'''


def svg(body):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">{DEFS}<g filter="url(#sh)">{body}</g></svg>'


def sheet(x, y, w, h, rot=0, extra=''):
    return f'''<g transform="rotate({rot} {x + w / 2} {y + h / 2})">
<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="3" fill="url(#paper)" stroke="{INK}" stroke-width="3"/>
<path d="M{x + w - 16},{y} L{x + w},{y + 16} L{x + w - 16},{y + 16}Z" fill="#D9C79E" stroke="{INK}" stroke-width="2.4" stroke-linejoin="round"/>
<rect x="{x + 3}" y="{y + 3}" width="{w - 22}" height="5" fill="#fff" opacity=".6"/>{extra}</g>'''


ICONS = {}

# 01 모의고사: OMR 답안지 + 노란 연필
b = ''
rnd = random.Random(1)
for r in range(6):
    b += f'<text x="27" y="{38 + r * 11}" font-family="Arial Black, Arial" font-weight="900" font-size="8" fill="{INK}">{r + 1}</text>'
    pick = rnd.randrange(4)
    for c in range(4):
        cx, cy = 42 + c * 11, 35 + r * 11
        b += f'<circle cx="{cx}" cy="{cy}" r="3.8" fill="{INK if c == pick else "#FFF8E4"}" stroke="{INK}" stroke-width="1.4"/>'
        if c == pick: b += f'<circle cx="{cx - 1.2}" cy="{cy - 1.2}" r="1" fill="#fff" opacity=".6"/>'
ICONS['01'] = svg(sheet(20, 16, 70, 92, -4, b + f'<rect x="20" y="16" width="70" height="9" fill="{INK}"/><rect x="20" y="22" width="70" height="3" fill="url(#yel)"/>')
                  + f'<path d="M30,96 L40,106 L60,82" fill="none" stroke="#7A0812" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" opacity=".5" transform="translate(2 3)"/>'
                  + f'<path d="M30,96 L40,106 L60,82" fill="none" stroke="url(#redL)" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>'
                  + pencil(70, 100, 34, -50))

# 07 단원·오답: 칼에 베인 종이 + 빨간 X
cut = ''.join(f'<path d="M{34 + k * 13},{44 + k * 14} m-5,-5 l10,10 m0,-10 l-10,10" stroke="url(#redL)" stroke-width="4" stroke-linecap="round"/>' for k in range(3))
lines = ''.join(f'<rect x="30" y="{34 + k * 10}" width="{40 - (k % 3) * 8}" height="3" fill="#8C7B5A"/>' for k in range(7))
ICONS['07'] = svg(f'<g transform="translate(-4 -3) rotate(-6 54 64)">' + sheet(22, 18, 66, 90, 0, lines + cut).replace('<g transform="rotate(0 55.0 63.0)">', '<g>') + '</g>'
                  + f'<path d="M14,98 L108,30" stroke="#5E0610" stroke-width="7" opacity=".4" transform="translate(2 3)"/>'
                  + f'<path d="M14,98 L108,30" stroke="url(#redL)" stroke-width="4.5" stroke-linecap="round"/>'
                  + f'<path d="M20,95 L104,34" stroke="#fff" stroke-width="1" opacity=".7"/>'
                  + katana(18, 112, 92, -36, .95) + blood(7, 96, 44, 6, -40))

# 09 화면 설정: 톱니처럼 생긴 쇠 코등이 + 노란 슬라이더
teeth = 10
g = []
for i in range(teeth * 2):
    a = i / (teeth * 2) * math.tau
    r = 40 if i % 2 == 0 else 32
    for da in (-.12, .12):
        g.append(f'{64 + math.cos(a + da) * r:.1f},{62 + math.sin(a + da) * r:.1f}')
gear = 'M' + ' L'.join(g) + 'Z'
ICONS['09'] = svg(f'<path d="{gear}" fill="url(#iron)" stroke="{INK}" stroke-width="3" stroke-linejoin="round"/>'
                  + f'<circle cx="64" cy="62" r="27" fill="none" stroke="url(#gold)" stroke-width="4"/>'
                  + f'<circle cx="64" cy="62" r="18" fill="url(#yel)" stroke="{INK}" stroke-width="3"/>'
                  + f'<path d="M64,50 Q69,56 67,74 L61,74 Q59,56 64,50Z" fill="{INK}"/>'
                  + f'<path d="M51,56 q-5,6 0,12 q3,-6 0,-12Z M77,56 q5,6 0,12 q-3,-6 0,-12Z" fill="{INK}"/>'
                  + f'<path d="M48,40 q16,-10 32,0" fill="none" stroke="#fff" stroke-width="3" opacity=".35" stroke-linecap="round"/>'
                  + f'<path d="M40,84 q-4,-8 2,-14 M88,84 q4,-8 -2,-14" fill="none" stroke="url(#gold)" stroke-width="2.5"/>'
                  + blood(9, 96, 92, 6, 30))

# 10 이론·PDF: 노란 표지에 검은 옆줄 펼친 책 + 붉은 책갈피
def page(side):
    s = -1 if side == 'L' else 1
    x0 = 64
    p = f'M{x0},40 Q{x0 + s * 22},32 {x0 + s * 46},38 L{x0 + s * 46},96 Q{x0 + s * 22},90 {x0},98Z'
    ln = ''.join(f'<path d="M{x0 + s * 8},{48 + k * 8} Q{x0 + s * 22},{43 + k * 8} {x0 + s * 38},{47 + k * 8}" fill="none" stroke="#8C7B5A" stroke-width="2"/>' for k in range(6))
    return f'<path d="{p}" fill="url(#paper)" stroke="{INK}" stroke-width="3" stroke-linejoin="round"/>{ln}'
ICONS['10'] = svg(f'<path d="M12,44 L12,104 Q38,96 64,106 Q90,96 116,104 L116,44 Q90,36 64,46 Q38,36 12,44Z" fill="url(#yel)" stroke="{INK}" stroke-width="3" stroke-linejoin="round"/>'
                  + f'<path d="M12,96 Q38,88 64,98 Q90,88 116,96" fill="none" stroke="{INK}" stroke-width="5"/>'
                  + page('L') + page('R')
                  + f'<path d="M64,40 L64,98" stroke="{INK}" stroke-width="3"/>'
                  + f'<path d="M80,34 L80,64 L86,58 L92,64 L92,33" fill="url(#redL)" stroke="{INK}" stroke-width="2.4" stroke-linejoin="round"/>'
                  + f'<rect x="72" y="12" width="40" height="18" rx="3" fill="url(#redL)" stroke="{INK}" stroke-width="2.6"/>'
                  + f'<text x="92" y="26" text-anchor="middle" font-family="Arial Black, Arial" font-weight="900" font-size="12" fill="#FFF6DC">PDF</text>'
                  + f'<path d="M24,46 Q40,40 56,46" stroke="#fff" stroke-width="2" opacity=".6" fill="none"/>')

# 11 정리노트: 스프링 노트 (노랑 표지, 검은 옆줄) + 연필
rings = ''.join(f'<rect x="20" y="{26 + k * 12}" width="14" height="5" rx="2.5" fill="url(#steel)" stroke="{INK}" stroke-width="1.6"/>' for k in range(7))
ICONS['11'] = svg(f'<rect x="30" y="18" width="70" height="92" rx="4" fill="url(#yel)" stroke="{INK}" stroke-width="3"/>'
                  + f'<rect x="84" y="18" width="7" height="92" fill="{INK}"/>'
                  + f'<rect x="40" y="34" width="38" height="24" rx="2" fill="url(#paper)" stroke="{INK}" stroke-width="2.4"/>'
                  + f'<rect x="45" y="41" width="28" height="3" fill="{INK}"/><rect x="45" y="48" width="20" height="3" fill="#8C7B5A"/>'
                  + f'<path d="M62,18 L62,40 L67,35 L72,40 L72,18" fill="url(#redL)" stroke="{INK}" stroke-width="2.2" stroke-linejoin="round"/>'
                  + rings + f'<rect x="33" y="21" width="48" height="5" fill="#fff" opacity=".45"/>'
                  + pencil(56, 112, 40, -42) + blood(11, 44, 92, 5, 20))

# 12 외부 사이트: 필름 릴 + 바깥으로 나가는 화살표
holes = ''.join(f'<circle cx="{58 + math.cos(a) * 22:.1f}" cy="{62 + math.sin(a) * 22:.1f}" r="8" fill="#1A140F" stroke="{INK}" stroke-width="2"/>' for a in [i * math.tau / 5 - math.pi / 2 for i in range(5)])
ICONS['12'] = svg(f'<circle cx="58" cy="62" r="42" fill="url(#steel)" stroke="{INK}" stroke-width="3"/>'
                  + f'<circle cx="58" cy="62" r="34" fill="none" stroke="#7F8993" stroke-width="2"/>' + holes
                  + f'<circle cx="58" cy="62" r="7" fill="url(#gold)" stroke="{INK}" stroke-width="2"/>'
                  + f'<path d="M30,34 q20,-16 44,-6" stroke="#fff" stroke-width="4" opacity=".7" fill="none" stroke-linecap="round"/>'
                  + f'<g transform="translate(84 20)"><rect x="0" y="0" width="38" height="38" rx="5" fill="url(#yel)" stroke="{INK}" stroke-width="3"/>'
                  + f'<path d="M11,27 L27,11 M15,10 L28,10 L28,23" fill="none" stroke="{INK}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g>')

# 13 테마 바꾸기: 영화 슬레이트(클래퍼보드)
stripes = ''.join(f'<path d="M{18 + k * 18},{0} l12,0 l-10,14 l-12,0Z" fill="{INK}"/>' for k in range(6))
ICONS['13'] = svg(f'<rect x="14" y="48" width="100" height="64" rx="4" fill="url(#blk)" stroke="{INK}" stroke-width="3"/>'
                  + f'<rect x="20" y="60" width="88" height="2" fill="#F2E6C9" opacity=".7"/><rect x="20" y="80" width="88" height="2" fill="#F2E6C9" opacity=".7"/><rect x="62" y="60" width="2" height="46" fill="#F2E6C9" opacity=".7"/>'
                  + f'<text x="24" y="75" font-family="Arial Black, Arial" font-weight="900" font-size="11" fill="url(#yel)">VOL.1</text>'
                  + f'<text x="70" y="75" font-family="Arial Black, Arial" font-weight="900" font-size="11" fill="#E8303A">REEL</text>'
                  + f'<rect x="24" y="88" width="30" height="5" fill="#F2E6C9" opacity=".8"/><rect x="70" y="88" width="24" height="5" fill="#F2E6C9" opacity=".8"/>'
                  + f'<rect x="14" y="36" width="100" height="14" fill="url(#yelS)" stroke="{INK}" stroke-width="3"/>'
                  + f'<g transform="translate(14 36)"><clipPath id="cb"><rect width="100" height="14"/></clipPath><g clip-path="url(#cb)">{stripes}</g></g>'
                  + f'<g transform="rotate(-20 16 34)"><rect x="14" y="20" width="100" height="14" fill="url(#yelS)" stroke="{INK}" stroke-width="3"/>'
                  + f'<g transform="translate(14 20)"><clipPath id="cb2"><rect width="100" height="14"/></clipPath><g clip-path="url(#cb2)">{stripes}</g></g></g>'
                  + f'<circle cx="18" cy="38" r="5" fill="url(#gold)" stroke="{INK}" stroke-width="2"/>'
                  + f'<rect x="18" y="51" width="92" height="4" fill="#fff" opacity=".18"/>' + blood(13, 100, 100, 6, -150))

# 14 글자 크기: 노란 판 위 굵은 A + 위아래 화살표, 칼 밑줄
ICONS['14'] = svg(f'<rect x="14" y="16" width="78" height="88" rx="6" fill="url(#yel)" stroke="{INK}" stroke-width="3"/>'
                  + f'<rect x="18" y="20" width="70" height="8" fill="#fff" opacity=".45"/>'
                  + f'<path d="M24,86 L45,30 L59,30 L80,86 L66,86 L61,72 L43,72 L38,86Z M47,61 L57,61 L52,45Z" fill="{INK}" fill-rule="evenodd"/>'
                  + f'<path d="M48,32 L56,32" stroke="#5A4E40" stroke-width="2"/>'
                  + katana(30, 96, 54, 0, .9)
                  + f'<g transform="translate(100 18)"><path d="M10,0 L20,14 L13,14 L13,40 L7,40 L7,14 L0,14Z" fill="url(#redL)" stroke="{INK}" stroke-width="2.4" stroke-linejoin="round"/></g>'
                  + f'<g transform="translate(100 66)"><path d="M10,42 L20,28 L13,28 L13,2 L7,2 L7,28 L0,28Z" fill="url(#blk)" stroke="{INK}" stroke-width="2.4" stroke-linejoin="round"/></g>')

# 15 새 폴더: 노란 폴더, 검은 옆줄, 붉은 도장
ICONS['15'] = svg(f'<path d="M10,30 L48,30 L56,40 L116,40 L116,104 L10,104Z" fill="#C99300" stroke="{INK}" stroke-width="3" stroke-linejoin="round"/>'
                  + f'<rect x="20" y="34" width="84" height="54" fill="url(#paper)" stroke="{INK}" stroke-width="2.4" transform="rotate(-4 62 60)"/>'
                  + f'<path d="M10,52 L118,52 L112,108 L14,108Z" fill="url(#yel)" stroke="{INK}" stroke-width="3" stroke-linejoin="round"/>'
                  + f'<path d="M12,72 L116,72" stroke="{INK}" stroke-width="6"/>'
                  + f'<path d="M14,56 L114,56" stroke="#fff" stroke-width="3" opacity=".5"/>'
                  + f'<circle cx="94" cy="90" r="11" fill="none" stroke="#B5101D" stroke-width="3"/><path d="M88,90 L100,90 M94,84 L94,96 M89,85 L99,95" stroke="#B5101D" stroke-width="2.4"/>'
                  + blood(15, 28, 92, 5, -20))

# 16 메모장: 노란 메모지를 단도가 꽂아 고정
lines = ''.join(f'<rect x="28" y="{50 + k * 11}" width="{56 - (k % 2) * 14}" height="3" fill="#8C6A00" opacity=".6"/>' for k in range(5))
ICONS['16'] = svg(f'<g transform="rotate(5 62 68)"><path d="M18,28 L106,28 L106,92 L86,112 L18,112Z" fill="url(#yel)" stroke="{INK}" stroke-width="3" stroke-linejoin="round"/>'
                  + f'<path d="M86,112 L86,92 L106,92Z" fill="#C99300" stroke="{INK}" stroke-width="2.4" stroke-linejoin="round"/>'
                  + f'<rect x="18" y="28" width="88" height="10" fill="{INK}"/>' + lines + '</g>'
                  + f'<g transform="translate(80 34) rotate(118)"><rect x="-26" y="-4" width="20" height="8" rx="2" fill="url(#blk)" stroke="{INK}" stroke-width="1.5"/>'
                  + f'<rect x="-7" y="-7" width="4" height="14" rx="1" fill="url(#gold)" stroke="{INK}" stroke-width="1.2"/>'
                  + f'<path d="M-3,-3.4 L26,-2 L34,0 L26,2 L-3,3.4Z" fill="url(#steel)" stroke="#20262C" stroke-width="1.2"/></g>'
                  + blood(16, 70, 52, 5, 150))

# 17 주관식 풀기: 클립보드 + 붉은 물음표 + 연필
q = 'M50,52 Q50,38 64,38 Q78,38 78,51 Q78,60 68,64 L68,72 L60,72 L60,60 Q70,57 70,51 Q70,46 64,46 Q58,46 58,53Z'
ICONS['17'] = svg(f'<rect x="22" y="22" width="76" height="92" rx="6" fill="url(#blk)" stroke="{INK}" stroke-width="3"/>'
                  + f'<rect x="30" y="32" width="60" height="76" rx="2" fill="url(#paper)" stroke="{INK}" stroke-width="2.4"/>'
                  + f'<rect x="44" y="14" width="32" height="16" rx="4" fill="url(#steel)" stroke="{INK}" stroke-width="2.6"/><rect x="54" y="10" width="12" height="8" rx="4" fill="none" stroke="{INK}" stroke-width="2.4"/>'
                  + f'<path d="{q}" fill="url(#redL)" stroke="{INK}" stroke-width="2.2" stroke-linejoin="round"/><circle cx="64" cy="82" r="5" fill="url(#redL)" stroke="{INK}" stroke-width="2.2"/>'
                  + f'<rect x="38" y="94" width="40" height="3" fill="#8C7B5A"/><rect x="38" y="100" width="28" height="3" fill="#8C7B5A"/>'
                  + f'<rect x="26" y="26" width="6" height="80" fill="#fff" opacity=".18"/>'
                  + pencil(88, 112, 30, -60))

if __name__ == '__main__':
    for k, v in ICONS.items():
        open(os.path.join(OUT, f'reel-{k}.svg'), 'w').write(v)
    print(len(ICONS), 'icons')
