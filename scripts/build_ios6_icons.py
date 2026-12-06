"""iOS 6 스타일 아이폰 테마 아이콘 (DESIGN.md 4.3): 57px당 10px 원호 모서리 판 + 판 위 그림 + 위 절반 반원 광택 덮개 + 아래 그림자.
애플 아이콘을 베끼지 않고 CBT 기능(시험지·오답·검색 등)을 그린다.
사용: python3 scripts/build_ios6_icons.py OUTDIR  → OUTDIR/ios-NN.svg, 그다음 크롬 헤드리스로 256px 투명 PNG.
"""
import sys, os, math

OUT = sys.argv[1] if len(sys.argv) > 1 else 'out'
os.makedirs(OUT, exist_ok=True)
S = 256
X0, Y0, T = 12, 8, 232          # 판 위치·크기 (아래 그림자 자리 남김)
R = round(T * 10 / 57)          # 17.54% 원호 모서리
FONT = "'Helvetica Neue', Helvetica, 'Apple SD Gothic Neo', sans-serif"


def lg(id_, stops, x1=0, y1=0, x2=0, y2=1):
    s = ''.join(f'<stop offset="{o}" stop-color="{c}"{"" if len(rest) == 0 else f" stop-opacity={chr(34)}{rest[0]}{chr(34)}"}/>' for o, c, *rest in stops)
    return f'<linearGradient id="{id_}" x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}">{s}</linearGradient>'


def rg(id_, stops, cx=.5, cy=.5, r=.5, fx=None, fy=None):
    s = ''.join(f'<stop offset="{o}" stop-color="{c}"{"" if len(rest) == 0 else f" stop-opacity={chr(34)}{rest[0]}{chr(34)}"}/>' for o, c, *rest in stops)
    f = '' if fx is None else f' fx="{fx}" fy="{fy}"'
    return f'<radialGradient id="{id_}" cx="{cx}" cy="{cy}" r="{r}"{f}>{s}</radialGradient>'


def icon(bg_stops, art, defs='', gloss=1.0):
    """bg_stops: 판 바탕 세로 그라데이션. art: 판 좌표(0..T) 안 그림."""
    return f'''<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="{S//2}" height="{S//2}" viewBox="0 0 {S} {S}">
<defs>
{lg('bg', bg_stops)}
{lg('gl', [(0, '#fff', .62 * gloss), (1, '#fff', .12 * gloss)])}
<clipPath id="tile"><rect x="0" y="0" width="{T}" height="{T}" rx="{R}"/></clipPath>
<filter id="sh" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur in="SourceAlpha" stdDeviation="4"/><feOffset dy="4"/><feComponentTransfer><feFuncA type="linear" slope=".55"/></feComponentTransfer><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>
<filter id="soft" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur in="SourceAlpha" stdDeviation="2.5"/><feOffset dy="3"/><feComponentTransfer><feFuncA type="linear" slope=".45"/></feComponentTransfer><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>
{defs}
</defs>
<g transform="translate({X0},{Y0})" filter="url(#sh)">
<g clip-path="url(#tile)">
<rect width="{T}" height="{T}" fill="url(#bg)"/>
{art}
<ellipse cx="{T/2}" cy="{-T*0.30}" rx="{T*0.86}" ry="{T*0.78}" fill="url(#gl)"/>
</g>
<rect x=".75" y=".75" width="{T-1.5}" height="{T-1.5}" rx="{R-.75}" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="1.5"/>
<rect x="0" y="0" width="{T}" height="{T}" rx="{R}" fill="none" stroke="#000" stroke-opacity=".28" stroke-width="1"/>
</g></svg>'''


def rr(x, y, w, h, r, fill, extra=''):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill}" {extra}/>'


def txt(x, y, s, size, fill, weight=700, anchor='middle', extra=''):
    return f'<text x="{x}" y="{y}" font-family="{FONT}" font-size="{size}" font-weight="{weight}" fill="{fill}" text-anchor="{anchor}" {extra}>{s}</text>'


ICONS = {}

# 01 모의고사: 흰 시험지 판 + 빨간 머리띠 "CBT" + OMR 동그라미 + 연필
def exam():
    a = rr(0, 0, T, 64, 0, 'url(#red)') + txt(T/2, 46, 'CBT', 34, '#fff', extra='letter-spacing="3" style="text-shadow:none"')
    a += '<rect y="63" width="232" height="2" fill="#7E1010" opacity=".5"/>'
    for r in range(4):
        for c in range(4):
            cx, cy = 52 + c * 42, 92 + r * 34
            fill = '#2B2B2B' if (r, c) in [(0, 1), (1, 3), (2, 0), (3, 2)] else 'none'
            a += f'<circle cx="{cx}" cy="{cy}" r="11" fill="{fill}" stroke="#8B8F96" stroke-width="3"/>'
    a += '<g transform="translate(150 150) rotate(-40)" filter="url(#soft)"><rect x="-8" y="-60" width="22" height="104" fill="url(#pen)"/><rect x="-8" y="-72" width="22" height="14" fill="#E58A9A"/><rect x="-8" y="-60" width="22" height="7" fill="#C9CCD1"/><path d="M-8 44 L14 44 L3 70 Z" fill="#F2D3A8"/><path d="M-1 60 L7 60 L3 70Z" fill="#333"/></g>'
    d = lg('red', [(0, '#F36B6B'), (.5, '#DC2E2E'), (.51, '#C41F1F'), (1, '#A81616')]) + lg('pen', [(0, '#F7C84A'), (.5, '#F2B024'), (1, '#D9901A')], 0, 0, 1, 0)
    return icon([(0, '#FFFFFF'), (1, '#E4E6EA')], a, d)
ICONS['01'] = exam

# 07 단원·오답: 줄 친 목록 종이 + 체크 동그라미 + 빨간 X
def practice():
    a = ''
    for i in range(5):
        y = 52 + i * 38
        a += f'<line x1="22" y1="{y+16}" x2="210" y2="{y+16}" stroke="#C9D3E0" stroke-width="2"/>'
        a += f'<circle cx="40" cy="{y}" r="11" fill="none" stroke="#9AA3AE" stroke-width="3"/>'
        a += rr(62, y - 5, 120 - (i * 17) % 50, 10, 5, '#B9C2CC')
    a += '<path d="M33 52 l6 7 l12 -14" fill="none" stroke="#3BAA35" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>'
    a += '<path d="M33 128 l6 7 l12 -14" fill="none" stroke="#3BAA35" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>'
    a += '<g filter="url(#soft)" stroke="url(#xr)" stroke-width="26" stroke-linecap="round"><line x1="110" y1="96" x2="196" y2="182"/><line x1="196" y1="96" x2="110" y2="182"/></g>'
    d = lg('xr', [(0, '#F36262'), (.5, '#D71818'), (1, '#A80C0C')])
    return icon([(0, '#FFFFFF'), (1, '#E7EBF0')], a, d)
ICONS['07'] = practice

# 09 설정: 회색 금속 판 + 톱니바퀴
def gear_path(cx, cy, ro, ri, n, tw=0.42):
    pts = []
    for k in range(n):
        a0 = 2 * math.pi * k / n
        for da, r in [(-tw / 2 * 2 * math.pi / n * 1.25, ri), (-tw / 2 * 2 * math.pi / n * .8, ro), (tw / 2 * 2 * math.pi / n * .8, ro), (tw / 2 * 2 * math.pi / n * 1.25, ri)]:
            pts.append((cx + r * math.cos(a0 + da), cy + r * math.sin(a0 + da)))
    return 'M' + ' L'.join(f'{x:.1f} {y:.1f}' for x, y in pts) + 'Z'
def settings():
    a = f'<circle cx="116" cy="116" r="96" fill="url(#ring)"/>'
    a += f'<g filter="url(#soft)"><path d="{gear_path(116,116,84,66,12)}" fill="url(#gear)" stroke="#4B5159" stroke-width="2"/>'
    a += '<circle cx="116" cy="116" r="40" fill="url(#hub)" stroke="#4B5159" stroke-width="2"/><circle cx="116" cy="116" r="17" fill="#3E434A"/></g>'
    for k in range(6):
        ang = math.pi / 3 * k
        a += f'<line x1="{116+22*math.cos(ang):.1f}" y1="{116+22*math.sin(ang):.1f}" x2="{116+38*math.cos(ang):.1f}" y2="{116+38*math.sin(ang):.1f}" stroke="#6B717A" stroke-width="4"/>'
    d = rg('ring', [(0, '#5C626B'), (.85, '#40454C'), (1, '#2E3238')]) + lg('gear', [(0, '#F2F4F6'), (.5, '#B9BFC6'), (1, '#7D848D')]) + lg('hub', [(0, '#7D848D'), (1, '#D7DBE0')])
    return icon([(0, '#A7ADB5'), (.5, '#878D96'), (1, '#686E77')], a, d)
ICONS['09'] = settings

# 10 이론·PDF: 주황 가죽 판 + 펼친 책
def theory():
    a = '<g filter="url(#soft)"><path d="M24 70 Q70 52 116 72 L116 192 Q70 172 24 190 Z" fill="url(#pg)" stroke="#9C7A4C" stroke-width="2"/>'
    a += '<path d="M208 70 Q162 52 116 72 L116 192 Q162 172 208 190 Z" fill="url(#pg2)" stroke="#9C7A4C" stroke-width="2"/></g>'
    for i in range(6):
        y = 92 + i * 15
        a += f'<path d="M38 {y} Q70 {y-10} 104 {y+2}" fill="none" stroke="#B8A88E" stroke-width="3"/>'
        a += f'<path d="M128 {y+2} Q162 {y-10} 194 {y}" fill="none" stroke="#B8A88E" stroke-width="3"/>'
    a += '<line x1="116" y1="72" x2="116" y2="192" stroke="#8D6B3F" stroke-width="3"/>'
    a += '<path d="M160 60 L160 118 L170 108 L180 118 L180 58" fill="#D12A2A" stroke="#8E1515" stroke-width="1.5"/>'
    d = lg('pg', [(0, '#FFFDF6'), (1, '#E9E0CB')], 0, 0, 1, 0) + lg('pg2', [(0, '#E9E0CB'), (1, '#FFFDF6')], 0, 0, 1, 0)
    return icon([(0, '#F5A646'), (.5, '#E5832A'), (.51, '#D9741F'), (1, '#B85C14')], a, d)
ICONS['10'] = theory

# 11 정리노트: 노란 리걸 패드 + 갈색 가죽 머리띠(바늘땀)
def notes():
    a = rr(0, 0, T, T, 0, '#FDF6C5')
    for i in range(7):
        y = 86 + i * 22
        a += f'<line x1="0" y1="{y}" x2="{T}" y2="{y}" stroke="#D9CFA0" stroke-width="2"/>'
    a += '<line x1="36" y1="56" x2="36" y2="232" stroke="#DF8D8D" stroke-width="2"/><line x1="41" y1="56" x2="41" y2="232" stroke="#DF8D8D" stroke-width="2"/>'
    a += f'<text x="52" y="105" font-family="Noteworthy, \'Marker Felt\', cursive" font-size="24" fill="#5A4A3A">공식 정리</text>'
    a += f'<text x="52" y="149" font-family="Noteworthy, \'Marker Felt\', cursive" font-size="22" fill="#5A4A3A">P = V × I</text>'
    a += '<rect width="232" height="58" fill="url(#lth)"/><rect y="56" width="232" height="4" fill="#3A2010" opacity=".45"/>'
    a += '<line x1="10" y1="48" x2="222" y2="48" stroke="#E7C9A0" stroke-width="2" stroke-dasharray="7 5" opacity=".8"/>'
    d = lg('lth', [(0, '#9A6A3E'), (.5, '#7A4C26'), (1, '#5A3418')])
    return icon([(0, '#FDF6C5'), (1, '#F4E9A8')], a, d)
ICONS['11'] = notes

# 12 another COM: 파란 판 + 위경선 지구본
def net():
    a = '<g filter="url(#soft)"><circle cx="116" cy="118" r="82" fill="url(#globe)" stroke="#1B4F96" stroke-width="3"/>'
    a += '<g fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="3"><ellipse cx="116" cy="118" rx="36" ry="82"/><line x1="116" y1="36" x2="116" y2="200"/>'
    a += '<line x1="34" y1="118" x2="198" y2="118"/><path d="M46 78 Q116 96 186 78"/><path d="M46 158 Q116 140 186 158"/></g>'
    a += '<path d="M70 70 q20 -8 34 6 q-6 18 -24 18 q-4 14 -18 10 q-6 -20 8 -34z M132 128 q22 -4 30 12 q-6 22 -26 30 q-10 -16 -4 -42z" fill="#6CCB5F" opacity=".9"/></g>'
    d = rg('globe', [(0, '#8CCBFF'), (.7, '#2F82E0'), (1, '#1B59B0')], .4, .35, .75)
    return icon([(0, '#E9F2FC'), (1, '#B7CBE3')], a, d)
ICONS['12'] = net

# 13 화면 설정(테마): 하늘·해·언덕 그림 액자
def theme():
    a = '<g filter="url(#soft)"><rect x="30" y="40" width="172" height="152" rx="6" fill="#FDFDFD" stroke="#B5BAC2" stroke-width="2"/>'
    a += '<rect x="42" y="52" width="148" height="128" fill="url(#sky)"/><circle cx="150" cy="88" r="17" fill="#FFD84A"/>'
    a += '<path d="M42 150 Q90 112 130 146 Q160 124 190 140 L190 180 L42 180Z" fill="url(#hill)"/></g>'
    d = lg('sky', [(0, '#5AA9F0'), (1, '#BFE3FF')]) + lg('hill', [(0, '#7CD35A'), (1, '#3C9A2A')])
    return icon([(0, '#4A5568'), (.5, '#2E3644'), (.51, '#252C38'), (1, '#1A1F28')], a, d)
ICONS['13'] = theme

# 14 글꼴: 흰 판 + 큰 "가" + 작은 "Aa"
def font():
    a = txt(104, 168, '가', 140, 'url(#ink)', 700, extra='filter="url(#soft)"') + txt(192, 206, 'Aa', 40, '#1B59B0', 700)
    d = lg('ink', [(0, '#3A3F47'), (1, '#0E1014')])
    return icon([(0, '#FFFFFF'), (1, '#DDE1E6')], a, d)
ICONS['14'] = font

# 16 메모: 코르크 판 + 노란 접착 메모 + 빨간 압정
def memo():
    a = '<rect width="232" height="232" fill="url(#cork)"/>'
    import random; random.seed(3)
    for _ in range(140):
        a += f'<circle cx="{random.uniform(0,232):.0f}" cy="{random.uniform(0,232):.0f}" r="{random.uniform(1,2.6):.1f}" fill="#7A5228" opacity="{random.uniform(.25,.55):.2f}"/>'
    a += '<g filter="url(#soft)" transform="rotate(-6 116 120)"><path d="M48 52 H184 V170 L160 194 H48Z" fill="url(#sticky)"/><path d="M160 194 L160 170 L184 170Z" fill="#D9C24A"/>'
    for i in range(4):
        a += f'<line x1="64" y1="{92+i*22}" x2="{168-(i%2)*30}" y2="{92+i*22}" stroke="#8A7A2A" stroke-width="4" stroke-linecap="round" opacity=".55"/>'
    a += '</g><g filter="url(#soft)"><circle cx="116" cy="50" r="14" fill="url(#pin)"/><circle cx="111" cy="45" r="4" fill="#fff" opacity=".7"/></g>'
    d = lg('cork', [(0, '#C99A62'), (1, '#A87A44')]) + lg('sticky', [(0, '#FFF59A'), (1, '#F5E25C')]) + rg('pin', [(0, '#FF7A7A'), (1, '#B31212')], .4, .35, .7)
    return icon([(0, '#C99A62'), (1, '#A87A44')], a, d)
ICONS['16'] = memo

# 17 주관식 풀기: 나무 테두리 칠판 + 분필 글씨
def cockpit():
    a = '<rect width="232" height="232" fill="url(#wood)"/><rect x="20" y="20" width="192" height="192" rx="6" fill="url(#board)" stroke="#3B2410" stroke-width="2"/>'
    a += txt(116, 104, 'Q.', 58, '#F4F4EE', 700, extra='opacity=".92"')
    a += '<path d="M44 146 q20 -10 40 0 t40 0 t40 0" fill="none" stroke="#F4F4EE" stroke-width="5" stroke-linecap="round" opacity=".8"/>'
    a += '<path d="M44 176 q16 -8 32 0 t32 0" fill="none" stroke="#F4F4EE" stroke-width="5" stroke-linecap="round" opacity=".65"/>'
    a += '<rect x="150" y="190" width="44" height="12" rx="3" fill="#FAFAF5" filter="url(#soft)"/>'
    d = lg('wood', [(0, '#B07A44'), (1, '#7A4C22')]) + lg('board', [(0, '#3F6B4A'), (1, '#28472F')])
    return icon([(0, '#B07A44'), (1, '#7A4C22')], a, d)
ICONS['17'] = cockpit

# 18 문제 검색: 파란 광택 판 + 은색 돋보기
def search():
    a = '<g filter="url(#soft)"><line x1="138" y1="138" x2="196" y2="196" stroke="url(#hdl)" stroke-width="30" stroke-linecap="round"/>'
    a += '<circle cx="100" cy="100" r="60" fill="url(#lens)" stroke="url(#rim)" stroke-width="16"/>'
    a += '<ellipse cx="82" cy="78" rx="26" ry="14" fill="#fff" opacity=".55" transform="rotate(-30 82 78)"/></g>'
    d = lg('hdl', [(0, '#3A3F47'), (1, '#16191D')], 0, 0, 1, 1) + rg('lens', [(0, '#E8F4FF', .9), (1, '#9CC8F0', .7)]) + lg('rim', [(0, '#F4F6F8'), (.5, '#AEB5BD'), (1, '#6C737C')])
    return icon([(0, '#6BA5F2'), (.5, '#377FE0'), (.51, '#246BC9'), (1, '#1B59B0')], a, d)
ICONS['18'] = search

# 19 정비 기출 노트: 초록 광택 판 + 은색 스패너
def green():
    a = '<g filter="url(#soft)" transform="rotate(-45 116 116)"><rect x="102" y="60" width="28" height="120" rx="10" fill="url(#steel)"/>'
    a += '<path d="M116 12 a40 40 0 1 1 -0.1 0 Z" fill="url(#steel)" mask="url(#jaw)"/>'
    a += '<circle cx="116" cy="186" r="34" fill="url(#steel)"/><circle cx="116" cy="186" r="15" fill="#3E8F2A" stroke="#6E757E" stroke-width="2"/></g>'
    d = lg('steel', [(0, '#F7F8FA'), (.5, '#BFC5CC'), (1, '#7E858E')], 0, 0, 1, 0) + '<mask id="jaw"><rect x="0" y="0" width="232" height="232" fill="#fff"/><rect x="101" y="0" width="30" height="54" rx="4" fill="#000"/></mask>'
    return icon([(0, '#8FE05A'), (.5, '#5BBF2E'), (.51, '#4CAE22'), (1, '#36901A')], a, d)
ICONS['19'] = green

# 20 계산기: 진회색 판 + 화면 + 단추
def calc():
    a = '<rect x="22" y="22" width="188" height="56" rx="8" fill="url(#lcd)" stroke="#1A1D20" stroke-width="2"/>' + txt(198, 66, '12.5', 36, '#1F2A1F', 400, 'end')
    keys = [('#C8CDD3', '#8E959D'), ('#C8CDD3', '#8E959D'), ('#C8CDD3', '#8E959D'), ('#F7A33A', '#D9741F')]
    for r in range(3):
        for c in range(4):
            x, y = 22 + c * 48, 92 + r * 44
            top, bot = keys[c] if r < 2 or c == 3 else keys[0]
            a += f'<rect x="{x}" y="{y}" width="40" height="36" rx="7" fill="{top}" stroke="#2A2E33" stroke-width="1.5" filter="url(#soft)"/>'
            a += f'<rect x="{x+2}" y="{y+18}" width="36" height="16" rx="6" fill="{bot}" opacity=".45"/>'
    a += txt(42, 118, '+', 26, '#333') + txt(90, 118, '−', 26, '#333') + txt(138, 118, '×', 26, '#333') + txt(186, 118, '÷', 26, '#fff') + txt(186, 206, '=', 28, '#fff')
    d = lg('lcd', [(0, '#D8E3C8'), (1, '#AFC29A')])
    return icon([(0, '#5D636B'), (.5, '#40454C'), (.51, '#34383E'), (1, '#24272B')], a, d)
ICONS['20'] = calc

# 21 CarLab: 빨간 광택 판 + 은색 자동차 옆모습
def carlab():
    a = '<g filter="url(#soft)"><path d="M26 150 Q28 122 60 118 L84 90 Q92 82 110 82 L150 82 Q166 82 176 94 L196 118 Q210 122 210 140 L210 156 Q210 162 202 162 L34 162 Q26 162 26 156Z" fill="url(#body)" stroke="#5E6670" stroke-width="2"/>'
    a += '<path d="M90 96 Q96 90 108 90 L124 90 L124 118 L72 118Z M132 90 L150 90 Q160 90 168 98 L184 118 L132 118Z" fill="url(#win)"/>'
    for cx in (70, 168):
        a += f'<circle cx="{cx}" cy="162" r="24" fill="#1E2125"/><circle cx="{cx}" cy="162" r="12" fill="url(#rimc)" stroke="#555" stroke-width="1.5"/>'
    a += '<rect x="196" y="128" width="12" height="8" rx="3" fill="#FFE7A0"/></g>'
    d = lg('body', [(0, '#FFFFFF'), (.5, '#C9CED4'), (1, '#8A9199')]) + lg('win', [(0, '#3C5A80'), (1, '#1A2840')]) + rg('rimc', [(0, '#F2F4F6'), (1, '#8E959D')])
    return icon([(0, '#EC7070'), (.5, '#D83636'), (.51, '#C12020'), (1, '#A41414')], a, d)
ICONS['21'] = carlab

# 22 엔진 3D: 그래파이트 광택 판 + 은색 V8 + 빨간 헤드 커버 + 오른쪽 위 '3D'
def engine():
    from engine_art import v8
    a = '<g filter="url(#soft)" transform="translate(4 18) scale(1.72)">' + v8(dict(line='#23262B', metal='url(#stl)', metalR='url(#stlR)', cover='url(#red)', plenum='url(#pln)', pan='#3A3F46', hub='#E0242B', sw=1.4)) + '</g>'
    a += rr(158, 16, 58, 34, 8, '#E0242B', 'stroke="#7A0E12" stroke-width="1.5"') + txt(187, 42, '3D', 24, '#fff', 800)
    d = (lg('stl', [(0, '#FAFBFC'), (.45, '#C3C9D0'), (1, '#7C848D')]) + rg('stlR', [(0, '#FFFFFF'), (.6, '#BCC3CA'), (1, '#6E757E')], .35, .3, .8)
         + lg('red', [(0, '#FF6B6B'), (.5, '#E0242B'), (1, '#9C1015')]) + lg('pln', [(0, '#8C939C'), (1, '#4E555E')]))
    return icon([(0, '#5D636B'), (.5, '#40454C'), (.51, '#34383E'), (1, '#24272B')], a, d)
ICONS['22'] = engine


# 23 Car Wiki: 남색 광택 판 위에 펼친 백과사전(쪽 가장자리·책갈피) + 옆모습 자동차 + 지구본.
#   carwiki(t): t=0 닫힌 책(앞표지) → t=1 펼친 책. 마우스가 가까이 오면 프레임(ios-23f0..f4, ios-23)을 이어 재생해 책이 펼쳐진다.
def carwiki(t=1.0):
    e = t * t * (3 - 2 * t)
    c = math.cos(math.pi * e)                  # 표지 각도 1(닫힘) → -1(넘어감)
    xs = 64.5 + (117 - 64.5) * e               # 책등 위치
    lw = 103 * max(0.0, -c)
    left = '<path d="M14,70 Q70,48 116,76 L116,186 Q70,160 14,186 Z" fill="url(#pgL)" stroke="#5A6C8C" stroke-width="2.5"/>'
    left += '<path d="M18,192 Q70,168 116,192" fill="none" stroke="#C9D3E4" stroke-width="5" stroke-linecap="round"/>'
    left += '<path d="M26,162 L26,146 Q26,138 36,136 L50,134 L60,114 Q64,108 74,108 L94,108 Q104,108 108,116 L116,134 Q118,138 118,146 L118,162 Z" fill="url(#car)" stroke="#7A0E12" stroke-width="2"/>'
    left += '<path d="M58,133 L65,115 L78,115 L78,133 Z M84,133 L84,115 L96,115 L106,133 Z" fill="url(#gls)" stroke="#33506E" stroke-width="1.5"/>'
    left += '<line x1="81" y1="115" x2="81" y2="158" stroke="#7A0E12" stroke-width="1.6"/><line x1="68" y1="143" x2="75" y2="143" stroke="#7A0E12" stroke-width="2.4" stroke-linecap="round"/>'
    left += '<circle cx="112" cy="146" r="4.5" fill="#FFE98A" stroke="#7A6A14" stroke-width="1.2"/><rect x="24" y="142" width="6" height="9" rx="2" fill="#B21E24"/>'
    for cx in (50, 98):
        left += f'<circle cx="{cx}" cy="164" r="14" fill="#23262B" stroke="#0E1013" stroke-width="2"/><circle cx="{cx}" cy="164" r="8.5" fill="url(#rim2)" stroke="#5A6068" stroke-width="1.2"/>'
        for k in range(5):
            ang = math.radians(k * 72 - 90)
            left += f'<line x1="{cx}" y1="164" x2="{cx + 8 * math.cos(ang):.1f}" y2="{164 + 8 * math.sin(ang):.1f}" stroke="#5A6068" stroke-width="1.6"/>'
    left += '<line x1="22" y1="179" x2="122" y2="179" stroke="#9FB0CC" stroke-width="3" stroke-linecap="round"/>'
    right = '<path d="M118,76 Q164,48 218,70 L218,186 Q164,160 118,186 Z" fill="url(#pgR)" stroke="#5A6C8C" stroke-width="2.5"/>'
    right += '<path d="M118,192 Q164,168 214,192" fill="none" stroke="#C9D3E4" stroke-width="5" stroke-linecap="round"/>'
    right += '<path d="M150,52 L150,128 L162,114 L174,128 L174,52 Z" fill="url(#rib)" stroke="#7A0E12" stroke-width="1.5"/>'
    right += '<circle cx="176" cy="112" r="30" fill="url(#ocn)" stroke="#2F5C98" stroke-width="3"/>'
    right += '<path d="M146,112 L206,112 M176,82 L176,142 M176,82 Q154,112 176,142 M176,82 Q198,112 176,142 M150,98 Q176,92 202,98 M150,126 Q176,132 202,126" fill="none" stroke="#2F5C98" stroke-width="1.4" opacity=".8"/>'
    right += '<path d="M157,100 q8,-9 18,-2 q3,8 -6,11 q-9,3 -12,-9 z M180,118 q12,-6 19,3 q1,12 -11,12 q-10,-5 -8,-15 z" fill="#4FAE5A" stroke="#2C7A36" stroke-width="1.4"/>'
    right += '<ellipse cx="166" cy="98" rx="11" ry="6" fill="#fff" opacity=".5" transform="rotate(-30 166 98)"/>'
    right += f'<path d="{gear_path(190, 164, 17, 12, 9)}" fill="url(#gr)" stroke="#6A7078" stroke-width="1.6" stroke-linejoin="round"/><circle cx="190" cy="164" r="5" fill="#DDE4EE" stroke="#6A7078" stroke-width="1.4"/>'
    right += '<line x1="130" y1="154" x2="164" y2="154" stroke="#B8C4D8" stroke-width="3.5" stroke-linecap="round"/><line x1="130" y1="164" x2="154" y2="164" stroke="#B8C4D8" stroke-width="3.5" stroke-linecap="round"/>'
    cover = rr(64.5, 52, 103, 140, 10, 'url(#cvr)', 'stroke="#0C1426" stroke-width="1.5"') + rr(64.5, 52, 14, 140, 6, '#14213F')
    cover += rr(88, 70, 70, 104, 4, 'none', 'stroke="#C9D8F2" stroke-width="2"') + txt(123, 108, 'CAR', 24, '#fff', 800, extra='letter-spacing="2"') + txt(123, 136, 'WIKI', 28, '#fff', 800, extra='letter-spacing="2"')
    cover += f'<path d="{gear_path(123, 158, 13, 9.5, 8)}" fill="url(#gr)" stroke="#14213F" stroke-width="1.4" stroke-linejoin="round"/>'
    a = '<g filter="url(#soft)">'
    a += rr(xs - 8 - lw, 62, (xs + 102) - (xs - 8 - lw), 136, 10, '#1F3768', 'stroke="#0C1426" stroke-width="1.5"')   # 뒷표지
    if t >= 0.999:
        a += left + right
    else:
        a += f'<g transform="translate({xs - 117:.2f} 0)">{right}</g>'
    a += f'<line x1="{xs:.1f}" y1="78" x2="{xs:.1f}" y2="186" stroke="#7D8FB0" stroke-width="3"/>' if t > 0.3 else ''
    if t < 0.999:
        if c >= 0:
            a += f'<g transform="matrix({c:.4f},0,0,1,{xs - 64.5 * c:.3f},0)">{cover}</g>'
        else:
            sc = -c
            a += f'<g transform="matrix({sc:.4f},0,0,1,{xs - 117 * sc:.3f},0)">{left}</g>'
            a += f'<rect x="{xs - lw:.1f}" y="66" width="{lw:.1f}" height="124" fill="#000" opacity="{0.28 * (1 - sc):.2f}"/>'
    a += rr(34, 12, 164, 34, 9, '#1F2B45', 'stroke="#0C1426" stroke-width="1.5"') + txt(116, 38, 'CAR WIKI', 25, '#fff', 800, extra='letter-spacing="2"')
    a += '</g>'
    d = (lg('pgL', [(0, '#FFFFFF'), (1, '#E7EDF7')]) + lg('pgR', [(0, '#FFFFFF'), (1, '#E7EDF7')]) + lg('rib', [(0, '#FF6B6B'), (1, '#B21E24')], 0, 0, 1, 0)
         + lg('car', [(0, '#FF8D8D'), (.5, '#E0242B'), (1, '#A8151A')]) + lg('gls', [(0, '#DFF1FF'), (1, '#86B6E4')]) + rg('rim2', [(0, '#FFFFFF'), (1, '#AEB5BD')])
         + rg('ocn', [(0, '#CBE8FF'), (1, '#5E9FE0')], .4, .35, .75) + lg('gr', [(0, '#FAFBFC'), (.5, '#C3C9D0'), (1, '#7C848D')])
         + lg('cvr', [(0, '#7FA2D8'), (.5, '#3F66AE'), (1, '#2A4A8C')], 0, 0, 1, 1))
    return icon([(0, '#4B6EA8'), (.5, '#2E4F8A'), (.51, '#25427A'), (1, '#1A3262')], a, d)
ICONS['23'] = lambda: carwiki(1.0)
for _i, _t in enumerate((0.0, 0.2, 0.4, 0.6, 0.8)):
    ICONS[f'23f{_i}'] = (lambda tt: (lambda: carwiki(tt)))(_t)

# 15 폴더: 반투명 진회색 판 안에 작은 아이콘 3×3 (다른 아이콘 PNG를 그대로 씀 — 마지막에 만든다)
def folder():
    a = '<rect width="232" height="232" fill="url(#lin)"/>'
    a += '<rect width="232" height="232" fill="url(#hatch)" opacity=".5"/>'
    keys = ['01', '07', '18', '10', '20', '11', '09', '12', '21']
    for i, k in enumerate(keys):
        x, y = 22 + (i % 3) * 66, 22 + (i // 3) * 66
        a += f'<image href="ios-{k}.png" x="{x}" y="{y}" width="56" height="56"/>'
    d = lg('lin', [(0, '#5A616C'), (1, '#2F343C')]) + '<pattern id="hatch" width="3" height="3" patternUnits="userSpaceOnUse"><rect width="3" height="1" fill="#fff" opacity=".08"/><rect width="1" height="3" fill="#000" opacity=".3"/></pattern>'
    return icon([(0, '#5A616C'), (1, '#2F343C')], a, d, gloss=.8)

for k, f in ICONS.items():
    open(os.path.join(OUT, f'ios-{k}.svg'), 'w').write(f())
open(os.path.join(OUT, 'ios-15.svg'), 'w').write(folder())
print('svg', len(ICONS) + 1)
