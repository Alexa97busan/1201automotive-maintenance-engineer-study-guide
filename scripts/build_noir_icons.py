"""신부 누아르(noir)·화이트 베일(veil) 바탕화면 아이콘 — 정교한 SVG (assets/desk-icons/noir-XX.svg, veil-XX.svg)
python3 scripts/build_noir_icons.py

같은 그림을 팔레트만 바꿔 두 벌 만든다.
- 누아르: 칠흑 옻칠 면 + 샴페인 골드 1px 실선·금속 + 크림슨 한 점, 골드 망점
- 베일: 순백 도자기·종이 면 + 먹색 실선 + 은염 은빛 금속 + 혈흔색 한 점, 먹 망점
공통: LIGHT(왼쪽 위)에서 오는 빛 → 면은 위가 밝고 아래가 어둡게, 반사광은 왼쪽 위, 그림자는 오른쪽 아래.
레퍼런스 디자인의 1px 헤어라인·◆ 마름모·레이스 구분선·스워시 세리프를 아이콘 디테일로 옮겼다.
"""
import math, os

OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'desk-icons')
LIGHT = (-0.6, -0.8)  # 왼쪽 위
SERIF = "Didot, 'Bodoni 72', 'Bodoni Moda', Georgia, serif"
COND = "'Avenir Next Condensed', 'Arial Narrow', 'Helvetica Neue', Arial, sans-serif"

PALETTES = {
    'noir': dict(
        body=('#2B2924', '#141412', '#050505'), paper=('#2E2B25', '#1A1915', '#0E0D0B'),
        outline='url(#mt)', line='#E8CA48', soft='#B59B38', faint='rgba(232,202,72,.38)', text='#F3F1EC',
        metal=('#FFF6C4', '#E8CA48', '#C9A630', '#6E5410', '#D9B843'),
        acc=('#FF4A4F', '#B80F14', '#5C0609'), dot='rgba(232,202,72,.09)',
        ito='#0B0B0A', itoD='#E8CA48', shadow=('#000000', .85), glint='#FFF3B0', paperLine='rgba(243,241,236,.30)',
        seal='#F3F1EC'),
    'veil': dict(
        body=('#FFFFFF', '#F1F1EF', '#D6D6D4'), paper=('#FFFFFF', '#F6F6F4', '#E2E2E0'),
        outline='#0A0A0A', line='#0A0A0A', soft='#6A6A6A', faint='rgba(10,10,10,.30)', text='#0A0A0A',
        metal=('#FFFFFF', '#DCDCDC', '#9A9A9A', '#3A3A3A', '#EDEDED'),
        acc=('#5B8CFF', '#1D4ED8', '#0F2A7A'), dot='rgba(10,10,10,.085)',
        ito='#0A0A0A', itoD='#FFFFFF', shadow=('#000000', .26), glint='#FFFFFF', paperLine='rgba(10,10,10,.22)',
        seal='#FFFFFF'),
}


def defs(P):
    b, p, m, a = P['body'], P['paper'], P['metal'], P['acc']
    return f'''<defs>
<linearGradient id="bd" x1="0" y1="0" x2=".35" y2="1"><stop offset="0" stop-color="{b[0]}"/><stop offset=".55" stop-color="{b[1]}"/><stop offset="1" stop-color="{b[2]}"/></linearGradient>
<linearGradient id="pp" x1="0" y1="0" x2=".8" y2="1"><stop offset="0" stop-color="{p[0]}"/><stop offset=".6" stop-color="{p[1]}"/><stop offset="1" stop-color="{p[2]}"/></linearGradient>
<linearGradient id="mt" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="{m[0]}"/><stop offset=".3" stop-color="{m[1]}"/><stop offset=".62" stop-color="{m[2]}"/><stop offset=".85" stop-color="{m[3]}"/><stop offset="1" stop-color="{m[4]}"/></linearGradient>
<linearGradient id="mtH" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="{m[3]}"/><stop offset=".3" stop-color="{m[0]}"/><stop offset=".6" stop-color="{m[1]}"/><stop offset="1" stop-color="{m[3]}"/></linearGradient>
<radialGradient id="mtR" cx=".36" cy=".3" r=".8"><stop offset="0" stop-color="{m[0]}"/><stop offset=".45" stop-color="{m[1]}"/><stop offset=".8" stop-color="{m[2]}"/><stop offset="1" stop-color="{m[3]}"/></radialGradient>
<radialGradient id="ac" cx=".36" cy=".3" r=".8"><stop offset="0" stop-color="{a[0]}"/><stop offset=".55" stop-color="{a[1]}"/><stop offset="1" stop-color="{a[2]}"/></radialGradient>
<linearGradient id="acL" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{a[0]}"/><stop offset=".5" stop-color="{a[1]}"/><stop offset="1" stop-color="{a[2]}"/></linearGradient>
<linearGradient id="st" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".38" stop-color="#C9D0D6"/><stop offset=".55" stop-color="#6F7880"/><stop offset=".8" stop-color="#E3E7EA"/><stop offset="1" stop-color="#FFFFFF"/></linearGradient>
<linearGradient id="gl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF" stop-opacity=".55"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></linearGradient>
<pattern id="dt" width="4" height="4" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r=".85" fill="{P['dot']}"/></pattern>
<filter id="sh" x="-25%" y="-25%" width="160%" height="160%"><feDropShadow dx="2" dy="5" stdDeviation="3.6" flood-color="{P['shadow'][0]}" flood-opacity="{P['shadow'][1]}"/></filter>
<filter id="soft"><feGaussianBlur stdDeviation="1.4"/></filter>
</defs>'''


def svg(P, body):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">{defs(P)}<g filter="url(#sh)">{body}</g></svg>'


def dia(cx, cy, r, fill, stroke=None, sw=1):
    s = f' stroke="{stroke}" stroke-width="{sw}"' if stroke else ''
    return f'<path d="M{cx},{cy - r} L{cx + r},{cy} L{cx},{cy + r} L{cx - r},{cy}Z" fill="{fill}"{s}/>'


def panel(P, x, y, w, h, fill='url(#bd)', rx=3, inset=4, dots=True):
    """면 + 망점 + 안쪽 1px 헤어라인 + 바깥 실선 + 왼쪽 위 반사광"""
    o = f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{fill}"/>'
    if dots: o += f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="url(#dt)"/>'
    if inset: o += f'<rect x="{x + inset}" y="{y + inset}" width="{w - 2 * inset}" height="{h - 2 * inset}" rx="{max(0, rx - 1)}" fill="none" stroke="{P["faint"]}" stroke-width=".8"/>'
    o += f'<rect x="{x + 1.5}" y="{y + 1.5}" width="{w * .55}" height="{h * .18}" rx="{rx}" fill="url(#gl)" opacity=".35"/>'
    o += f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="none" stroke="{P["outline"]}" stroke-width="1.6"/>'
    return o


def lace(P, x0, x1, y):
    """레이스 헤어라인 구분선: 실선 + 가운데 ◆"""
    c = (x0 + x1) / 2
    return (f'<path d="M{x0},{y} H{c - 5} M{c + 5},{y} H{x1}" stroke="{P["line"]}" stroke-width=".9"/>'
            + dia(c, y, 2.6, P['acc'][1]))


def seal(P, cx, cy, r=8):
    """크림슨 밀랍 인장 + ◆"""
    pts = ' '.join(f'{cx + (r + (1.2 if k % 2 else 0)) * math.cos(k * math.pi / 9):.1f},{cy + (r + (1.2 if k % 2 else 0)) * math.sin(k * math.pi / 9):.1f}' for k in range(18))
    return (f'<polygon points="{pts}" fill="url(#ac)"/>'
            + f'<circle cx="{cx}" cy="{cy}" r="{r - 2.6}" fill="none" stroke="{P["seal"]}" stroke-opacity=".55" stroke-width=".8"/>'
            + dia(cx, cy, r * .38, P['seal']) + f'<ellipse cx="{cx - r * .35}" cy="{cy - r * .4}" rx="{r * .3}" ry="{r * .18}" fill="#fff" opacity=".45"/>')


def katana(P, x, y, L, ang, s=1.0):
    """작은 일본도: 감은 손잡이(마름모 무늬) + 금속 코등이 + 강철 칼날(하몬 반사선)"""
    ito = ''.join(dia(-27 + k * 6.2, 0, 2.6, P['itoD']) for k in range(4))
    return f'''<g transform="translate({x} {y}) rotate({ang}) scale({s})">
<rect x="-31" y="-4" width="31" height="8" rx="2.5" fill="{P['ito']}" stroke="{P['outline']}" stroke-width="1"/>{ito}
<rect x="-34" y="-3.4" width="4" height="6.8" rx="1.5" fill="url(#mt)"/>
<ellipse cx="2" cy="0" rx="3.2" ry="9.5" fill="url(#mtR)" stroke="{P['outline']}" stroke-width=".8"/>
<rect x="4.5" y="-3.8" width="4" height="7.6" fill="url(#mt)"/>
<path d="M8.5,-3.6 L{L},-3 Q{L + 9},-2.2 {L + 12.5},-6.2 Q{L + 6},2.8 {L},3 L8.5,3.4Z" fill="url(#st)" stroke="#2A3036" stroke-width=".8"/>
<path d="M11,1.2 Q{L * .3},-.4 {L * .6},1.3 T{L + 5},.5" fill="none" stroke="#fff" stroke-width="1" opacity=".95"/></g>'''


def text(x, y, s, size, fill, fam=COND, weight=600, ls=1.2, anchor='start', italic=False):
    st = ' font-style="italic"' if italic else ''
    return f'<text x="{x}" y="{y}" font-family="{fam}" font-weight="{weight}" font-size="{size}" letter-spacing="{ls}" fill="{fill}" text-anchor="{anchor}"{st}>{s}</text>'


def gear_path(cx, cy, R, r, n, tw=.42):
    pts = []
    for k in range(n):
        a0 = 2 * math.pi * k / n
        for t, rad in ((-.5, r), (-tw / 2, R), (tw / 2, R), (.5, r)):
            a = a0 + t * 2 * math.pi / n
            pts.append(f'{cx + rad * math.cos(a):.2f},{cy + rad * math.sin(a):.2f}')
    return 'M' + ' L'.join(pts) + 'Z'


def build(P):
    I = {}
    L, S, F, A = P['line'], P['soft'], P['faint'], P['acc']

    # 01 모의고사: OMR 답안지(머리띠·마킹 원) + 크림슨 인장 + 작은 일본도
    b = panel(P, 24, 12, 68, 96, 'url(#pp)', 3, 0)
    b += f'<rect x="24" y="12" width="68" height="13" rx="3" fill="{L}"/><rect x="24" y="22" width="68" height="3" fill="{L}"/>'
    b += text(30, 21.5, 'EXAM', 7, P['body'][2] if P is PALETTES['noir'] else '#FFFFFF', ls=2.2) + text(86, 21.5, '01', 7, P['body'][2] if P is PALETTES['noir'] else '#FFFFFF', anchor='end', ls=1)
    pick = [2, 0, 3, 1, 2, 0]
    for r in range(6):
        yy = 36 + r * 10.5
        b += text(31, yy + 2.6, str(r + 1), 7, S, SERIF, 400, 0)
        for c in range(4):
            cx = 44 + c * 10.5
            if c == pick[r]:
                b += f'<circle cx="{cx}" cy="{yy}" r="3.6" fill="{L}"/><circle cx="{cx - 1.1}" cy="{yy - 1.2}" r=".9" fill="#fff" opacity=".6"/>'
            else:
                b += f'<circle cx="{cx}" cy="{yy}" r="3.4" fill="none" stroke="{F}" stroke-width=".9"/>'
    b += lace(P, 30, 86, 98)
    b += seal(P, 82, 30 + 70, 8.5)
    b += katana(P, 40, 112, 58, -30, .95)
    I['01'] = b

    # 07 단원·오답: 겹친 두 장 + 칼자국(크림슨 사선 + 빛나는 단면) + X 표시
    b = f'<g transform="rotate(8 64 64)">' + panel(P, 34, 16, 62, 88, 'url(#bd)', 3) + '</g>'
    b += f'<g transform="rotate(-6 60 64)">' + panel(P, 24, 18, 64, 90, 'url(#pp)', 3, 0)
    for k in range(7):
        b += f'<rect x="31" y="{34 + k * 9}" width="{44 - (k % 3) * 9}" height="1.6" fill="{P["paperLine"]}"/>'
    b += text(31, 28, 'REVIEW', 6.5, L, ls=2.4) + f'<path d="M31,30.5 H58" stroke="{L}" stroke-width=".7"/>'
    b += '</g>'
    b += f'<path d="M22,92 L98,34" stroke="{A[2]}" stroke-width="7" stroke-linecap="round" opacity=".45" filter="url(#soft)"/>'
    b += f'<path d="M22,92 L98,34" stroke="url(#acL)" stroke-width="4.2" stroke-linecap="round"/>'
    b += f'<path d="M24,90.2 L96,35.2" stroke="{P["glint"]}" stroke-width=".9" stroke-linecap="round" opacity=".9"/>'
    b += f'<circle cx="92" cy="92" r="11" fill="url(#bd)" stroke="{P["outline"]}" stroke-width="1.4"/><path d="M87,87 L97,97 M97,87 L87,97" stroke="url(#acL)" stroke-width="3.2" stroke-linecap="round"/>'
    I['07'] = b

    # 09 화면 설정: 톱니 코등이(츠바) — 금속 톱니 + 망점 옻칠 안쪽 + 쐐기 구멍 + 반달 구멍 2개
    b = f'<path d="{gear_path(62, 62, 46, 38, 14)}" fill="url(#mtR)" stroke="{P["outline"]}" stroke-width="1.2" stroke-linejoin="round"/>'
    b += f'<circle cx="62" cy="62" r="33" fill="url(#bd)" stroke="url(#mt)" stroke-width="2.4"/><circle cx="62" cy="62" r="33" fill="url(#dt)"/>'
    b += f'<circle cx="62" cy="62" r="28" fill="none" stroke="{F}" stroke-width=".8" stroke-dasharray="1.5 2.2"/>'
    b += f'<path d="M58,47 L66,47 L64.5,77 L59.5,77Z" fill="{P["body"][2]}" stroke="url(#mt)" stroke-width="1.2"/>'
    b += f'<path d="M44,56 a7,7 0 0 0 0,12 a4,6 0 0 1 0,-12Z" fill="{P["body"][2]}" stroke="url(#mt)" stroke-width="1"/><path d="M80,56 a7,7 0 0 1 0,12 a4,6 0 0 0 0,-12Z" fill="{P["body"][2]}" stroke="url(#mt)" stroke-width="1"/>'
    b += dia(62, 88, 3, A[1]) + f'<ellipse cx="42" cy="32" rx="10" ry="4" transform="rotate(-38 42 32)" fill="#fff" opacity=".35"/>'
    I['09'] = b

    # 10 이론 PDF: 펼친 책 — 왼쪽 쪽에 스워시 대문자, 오른쪽 쪽에 본문 줄, 크림슨 책갈피 끈, PDF 꼬리표
    b = f'<path d="M10,40 L10,104 Q36,96 64,106 Q92,96 118,104 L118,40 Q92,32 64,42 Q36,32 10,40Z" fill="url(#bd)" stroke="{P["outline"]}" stroke-width="1.6" stroke-linejoin="round"/>'
    b += f'<path d="M15,38 L15,98 Q38,90 62,99 L62,40 Q38,30 15,38Z" fill="url(#pp)" stroke="{F}" stroke-width=".8"/>'
    b += f'<path d="M113,38 L113,98 Q90,90 66,99 L66,40 Q90,30 113,38Z" fill="url(#pp)" stroke="{F}" stroke-width=".8"/>'
    b += f'<path d="M62,40 Q64,38 66,40 L66,99 Q64,101 62,99Z" fill="{P["body"][2]}" opacity=".55"/>'
    b += text(37, 78, 'K', 38, L, SERIF, 400, 0, 'middle', True)
    b += f'<path d="M22,86 H52" stroke="{F}" stroke-width=".8"/>'
    for k in range(6):
        b += f'<path d="M72,{50 + k * 7} Q88,{47 + k * 7} {106 - (k % 2) * 8},{50 + k * 7}" fill="none" stroke="{P["paperLine"]}" stroke-width="1.5"/>'
    b += f'<path d="M84,36 L84,64 L88,59 L92,64 L92,34" fill="url(#acL)" stroke="{A[2]}" stroke-width=".6"/>'
    b += f'<rect x="88" y="104" width="26" height="12" rx="2" fill="url(#acL)"/>' + text(101, 113, 'PDF', 7.5, '#FFFFFF', anchor='middle', ls=1.4)
    I['10'] = b

    # 11 정리노트: 옻칠 표지 + 금속 스프링 + 이중 실선 라벨판(세리프 'Notes') + 크림슨 고무줄
    b = panel(P, 28, 14, 74, 96, 'url(#bd)', 4)
    for k in range(8):
        yy = 22 + k * 11
        b += f'<rect x="21" y="{yy}" width="14" height="4.6" rx="2.3" fill="url(#mtH)" stroke="{P["outline"]}" stroke-width=".7"/>'
    b += f'<rect x="42" y="38" width="48" height="30" fill="url(#pp)" stroke="{L}" stroke-width="1"/><rect x="45" y="41" width="42" height="24" fill="none" stroke="{F}" stroke-width=".7"/>'
    b += text(66, 56, 'Notes', 13, L, SERIF, 400, .3, 'middle', True) + dia(66, 62, 1.8, A[1])
    b += lace(P, 42, 90, 84)
    b += f'<rect x="88" y="14" width="5" height="96" fill="url(#acL)"/><rect x="88" y="14" width="1.4" height="96" fill="#fff" opacity=".35"/>'
    I['11'] = b

    # 12 회로·전장 노트(외부): 금속 테 메달 + 망점 안쪽 + 헤어라인으로 이은 회로 노드 + 크림슨 중심
    b = f'<circle cx="64" cy="62" r="46" fill="url(#mtR)" stroke="{P["outline"]}" stroke-width="1"/>'
    b += f'<circle cx="64" cy="62" r="40" fill="url(#bd)"/><circle cx="64" cy="62" r="40" fill="url(#dt)"/><circle cx="64" cy="62" r="36" fill="none" stroke="{F}" stroke-width=".8"/>'
    nodes = [(64 + 24 * math.cos(math.radians(a)), 62 + 24 * math.sin(math.radians(a))) for a in range(-90, 270, 60)]
    for i, (nx, ny) in enumerate(nodes):
        mx, my = nodes[(i + 1) % 6]
        b += f'<path d="M{nx:.1f},{ny:.1f} L{mx:.1f},{my:.1f}" stroke="{F}" stroke-width=".8"/>'
        b += f'<path d="M64,62 L{nx:.1f},{ny:.1f}" stroke="{L}" stroke-width="1.1"/>'
    for nx, ny in nodes:
        b += f'<circle cx="{nx:.1f}" cy="{ny:.1f}" r="4.4" fill="url(#mtR)" stroke="{P["outline"]}" stroke-width=".6"/>'
    b += f'<circle cx="64" cy="62" r="7" fill="url(#ac)" stroke="url(#mt)" stroke-width="1.2"/>' + dia(64, 62, 2.4, P['seal'])
    b += f'<ellipse cx="44" cy="32" rx="11" ry="4" transform="rotate(-38 44 32)" fill="#fff" opacity=".3"/>'
    I['12'] = b

    # 13 테마 바꾸기: 클래퍼보드 — 사선 줄무늬 막대(위로 열림) + 금속 경첩 + SCENE/TAKE 칸 + 스워시 ◆
    stripes = lambda y0: ''.join(f'<path d="M{18 + k * 16},{y0} l10,0 l-6,11 l-10,0Z" fill="{L}"/>' for k in range(6))
    b = f'<g transform="rotate(-14 16 46)"><rect x="12" y="34" width="100" height="11" fill="url(#bd)" stroke="{P["outline"]}" stroke-width="1.2"/>{stripes(34)}</g>'
    b += f'<rect x="12" y="48" width="100" height="11" fill="url(#bd)" stroke="{P["outline"]}" stroke-width="1.2"/>{stripes(48)}'
    b += f'<circle cx="16" cy="47" r="4" fill="url(#mtR)" stroke="{P["outline"]}" stroke-width=".7"/>'
    b += panel(P, 12, 60, 100, 52, 'url(#bd)', 2, 0)
    b += f'<path d="M18,74 H106 M18,90 H106 M62,74 V106" stroke="{F}" stroke-width=".8"/>'
    b += text(20, 70, 'CHAPTER', 6, S, ls=2) + text(104, 70, 'THE EXAM', 6, L, ls=1.6, anchor='end')
    b += text(20, 86, 'SCENE', 5.5, S, ls=1.8) + text(58, 87, '02', 10, L, SERIF, 400, 0, 'end')
    b += text(66, 86, 'TAKE', 5.5, S, ls=1.8) + text(104, 87, '◆', 9, A[1], SERIF, 400, 0, 'end')
    b += text(62, 104, 'Theme', 12, L, SERIF, 400, .2, 'middle', True)
    I['13'] = b

    # 14 글자 크기: 종이 카드 + 큰 디도 'A' 와 작은 'a' + 크림슨 밑줄 + 눈금자
    b = panel(P, 18, 14, 92, 96, 'url(#pp)', 4)
    b += text(52, 82, 'A', 62, L, SERIF, 400, 0, 'middle') + text(90, 82, 'a', 30, S, SERIF, 400, 0, 'middle', True)
    b += f'<rect x="30" y="88" width="44" height="3.4" fill="url(#acL)"/>'
    b += f'<path d="M26,100 H102" stroke="{L}" stroke-width=".9"/>' + ''.join(f'<path d="M{26 + k * 6.5},100 v{-4 if k % 4 == 0 else -2}" stroke="{L}" stroke-width=".8"/>' for k in range(13))
    b += text(26, 26, 'SIZE', 6, S, ls=2.2) + dia(98, 24, 2.2, A[1])
    I['14'] = b

    # 15 폴더: 뒤판(탭) + 비져 나온 종이 두 장(한 장은 크림슨 가장자리) + 앞판 망점 + 금속 테 + ◆ 잠금쇠
    b = f'<path d="M10,30 Q10,26 14,26 L46,26 L54,35 L114,35 Q118,35 118,39 L118,104 L10,104Z" fill="{P["body"][2]}" stroke="{P["outline"]}" stroke-width="1.4" stroke-linejoin="round"/>'
    b += f'<rect x="22" y="31" width="76" height="50" fill="url(#pp)" stroke="{F}" stroke-width=".8" transform="rotate(-4 60 56)"/>'
    b += f'<rect x="30" y="34" width="76" height="48" fill="url(#pp)" stroke="{F}" stroke-width=".8" transform="rotate(3 68 58)"/><rect x="30" y="34" width="76" height="3" fill="url(#acL)" transform="rotate(3 68 58)"/>'
    b += f'<path d="M8,50 L120,50 L114,106 Q113,110 109,110 L19,110 Q15,110 14,106Z" fill="url(#bd)" stroke="{P["outline"]}" stroke-width="1.6" stroke-linejoin="round"/>'
    b += f'<path d="M8,50 L120,50 L114,106 Q113,110 109,110 L19,110 Q15,110 14,106Z" fill="url(#dt)"/>'
    b += f'<path d="M10.5,52.5 H117.5" stroke="url(#mtH)" stroke-width="1.6"/><path d="M18,58 H110" stroke="{F}" stroke-width=".7"/>'
    b += f'<rect x="56" y="74" width="16" height="12" rx="2" fill="url(#mt)" stroke="{P["outline"]}" stroke-width=".7"/>' + dia(64, 80, 3, A[1])
    I['15'] = b

    # 16 메모: 비스듬한 카드 + 접힌 모서리 + 줄 + 크림슨 밀랍 인장 + 먹/골드 서명 획
    b = f'<g transform="rotate(5 64 64)"><path d="M20,24 L104,24 L104,90 L84,110 L20,110Z" fill="url(#pp)" stroke="{P["outline"]}" stroke-width="1.6" stroke-linejoin="round"/>'
    b += f'<path d="M20,24 L104,24 L104,90 L84,110 L20,110Z" fill="url(#dt)"/>'
    b += f'<path d="M104,90 L86,92 Q84,92 84,94 L84,110Z" fill="{P["body"][1]}" stroke="{P["outline"]}" stroke-width="1.2" stroke-linejoin="round"/>'
    for k in range(5):
        b += f'<rect x="30" y="{46 + k * 9}" width="{60 - (k % 2) * 16}" height="1.4" fill="{P["paperLine"]}"/>'
    b += f'<path d="M32,98 q6,-10 12,-2 t12,-3 q4,-6 10,2" fill="none" stroke="{L}" stroke-width="1.4" stroke-linecap="round"/>'
    b += text(30, 37, 'MEMO', 6.5, S, ls=2.4) + '</g>'
    b += seal(P, 86, 30, 10)
    I['16'] = b

    # 17 다른 컴퓨터(계기판): 금속 베젤 + 망점 다이얼 + 눈금(굵은/가는) + 레드존 호 + 크림슨 바늘 + 금속 축
    cx, cy, R = 64, 64, 46
    b = f'<circle cx="{cx}" cy="{cy}" r="{R}" fill="url(#mtR)" stroke="{P["outline"]}" stroke-width="1"/>'
    b += f'<circle cx="{cx}" cy="{cy}" r="{R - 6}" fill="url(#bd)"/><circle cx="{cx}" cy="{cy}" r="{R - 6}" fill="url(#dt)"/>'
    for k in range(25):
        a = math.radians(135 + k * 11.25)
        big = k % 4 == 0
        r0, r1 = R - 10, R - (17 if big else 13)
        col = A[1] if k >= 20 else L
        b += f'<path d="M{cx + r0 * math.cos(a):.1f},{cy + r0 * math.sin(a):.1f} L{cx + r1 * math.cos(a):.1f},{cy + r1 * math.sin(a):.1f}" stroke="{col}" stroke-width="{1.6 if big else .8}"/>'
        if big:
            rr = R - 24
            b += text(f'{cx + rr * math.cos(a):.1f}', f'{cy + rr * math.sin(a) + 2.4:.1f}', str(k // 4), 6.5, S, SERIF, 400, 0, 'middle')
    a0, a1, rr = math.radians(360), math.radians(405), R - 8
    b += f'<path d="M{cx + rr * math.cos(a0):.1f},{cy + rr * math.sin(a0):.1f} A{rr},{rr} 0 0 1 {cx + rr * math.cos(a1):.1f},{cy + rr * math.sin(a1):.1f}" fill="none" stroke="url(#acL)" stroke-width="2.6"/>'
    na = math.radians(300)
    b += f'<path d="M{cx - 3 * math.sin(na):.1f},{cy + 3 * math.cos(na):.1f} L{cx + 34 * math.cos(na):.1f},{cy + 34 * math.sin(na):.1f} L{cx + 3 * math.sin(na):.1f},{cy - 3 * math.cos(na):.1f}Z" fill="url(#acL)"/>'
    b += f'<circle cx="{cx}" cy="{cy}" r="6" fill="url(#mtR)" stroke="{P["outline"]}" stroke-width=".7"/>'
    b += text(cx, cy + 31, 'RPM ×1000', 5.5, S, ls=1.2, anchor='middle')
    b += f'<ellipse cx="44" cy="34" rx="13" ry="4.5" transform="rotate(-38 44 34)" fill="#fff" opacity=".28"/>'
    I['17'] = b

    # 18 문제 검색: 옻칠 문제지(세리프 'Q.' + 헤어라인 줄) + 금속 테 돋보기(망점 렌즈 속 확대된 줄) + 크림슨 손잡이 + ◆
    b = panel(P, 16, 14, 60, 82, fill='url(#pp)')
    b += text(24, 30, 'Q.', 11, L, SERIF, 400, 0) + lace(P, 24, 68, 36)
    for k in range(5):
        b += f'<rect x="24" y="{44 + k * 9}" width="{42 - (k % 2) * 12}" height="1.3" fill="{P["paperLine"]}"/>'
    b += f'<path d="M86,86 L112,112" stroke="{P["outline"]}" stroke-width="12" stroke-linecap="round"/><path d="M87,87 L111,111" stroke="url(#acL)" stroke-width="8" stroke-linecap="round"/>'
    b += f'<circle cx="68" cy="68" r="25" fill="url(#mtR)" stroke="{P["outline"]}" stroke-width="1"/>'
    b += f'<circle cx="68" cy="68" r="19" fill="url(#bd)"/><circle cx="68" cy="68" r="19" fill="url(#dt)"/>'
    b += f'<rect x="56" y="63" width="24" height="2" fill="{L}"/><rect x="56" y="71" width="16" height="2" fill="{P["paperLine"]}"/>'
    b += dia(68, 52, 2.8, A[1]) + f'<path d="M55,60 Q57,53 64,51" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" opacity=".55"/>'
    I['18'] = b

    # 19 정비 기출 노트(외부): 옻칠 노트(이중 실선 라벨 'Garage') + 금속 렌치 + 금속 테 바깥 화살표 + 크림슨 인장
    b = panel(P, 18, 12, 66, 92)
    b += f'<rect x="18" y="12" width="10" height="92" fill="{P["body"][2]}" stroke="{P["outline"]}" stroke-width="1"/>'
    b += f'<rect x="36" y="24" width="40" height="20" fill="none" stroke="{L}" stroke-width="1.2"/><rect x="38.5" y="26.5" width="35" height="15" fill="none" stroke="{P["faint"]}" stroke-width=".8"/>'
    b += text(56, 38, 'Garage', 9, S, SERIF, 400, 0, 'middle', True)
    b += ('<g transform="rotate(-40 56 74)"><rect x="52" y="60" width="8" height="34" rx="3" fill="url(#mtH)" stroke="' + P['outline'] + '" stroke-width=".8"/>'
          '<path d="M46,62 a11,11 0 1 1 20,0 l-4,-1 l0,-8 l-8,0 l0,8Z" fill="url(#mtR)" stroke="' + P['outline'] + '" stroke-width=".8" stroke-linejoin="round"/></g>')
    b += panel(P, 82, 82, 34, 34, rx=2, inset=3) + f'<path d="M91,107 L107,91 M96,91 L107,91 L107,102" fill="none" stroke="{L}" stroke-width="2.2" stroke-linecap="round"/>'
    b += seal(P, 28, 98, 8)
    I['19'] = b

    # 20 계산기: 옻칠 몸체 + 금속 테 표시창 + 단추, '=' 크림슨
    b = panel(P, 24, 8, 80, 112)
    b += f'<rect x="33" y="17" width="62" height="24" fill="{P["paper"][1]}" stroke="{L}" stroke-width="1.2"/>' + text(90, 35, '123', 14, S, SERIF, 400, 0, 'end', True)
    for r in range(4):
        for c in range(4):
            x, y = 33 + c * 16.5, 49 + r * 17
            fill = 'url(#ac)' if (r, c) == (3, 3) else ('url(#mtR)' if c == 3 else 'url(#pp)')
            b += f'<rect x="{x}" y="{y}" width="12.5" height="13" rx="1.5" fill="{fill}" stroke="{P["outline"]}" stroke-width=".8"/>'
    I['20'] = b

    # 21 CarLab(외부): 금속 테 플라스크(망점 액체) + 옻칠 자동차 + 금속 테 바깥 화살표 + 인장
    fl = 'M46,12 L74,12 L74,18 L70,18 L70,42 L94,88 Q98,100 86,100 L34,100 Q22,100 26,88 L50,42 L50,18 L46,18 Z'
    b = f'<path d="{fl}" fill="url(#pp)" stroke="{P["outline"]}" stroke-width="1"/>'
    b += f'<path d="M39,66 L81,66 L94,90 Q97,98 86,98 L34,98 Q23,98 26,90 Z" fill="url(#ac)"/><path d="M39,66 L81,66 L94,90 Q97,98 86,98 L34,98 Q23,98 26,90 Z" fill="url(#dt)" opacity=".5"/>'
    b += f'<path d="{fl}" fill="none" stroke="{L}" stroke-width="1.4"/>'
    b += f'<circle cx="52" cy="82" r="3" fill="none" stroke="#fff" stroke-width="1" opacity=".7"/><circle cx="66" cy="88" r="2" fill="#fff" opacity=".6"/>'
    b += f'<path d="M55,22 L55,40" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".5"/>'
    b += f'<path d="M10,108 L14,96 Q16,90 24,90 L44,90 Q50,90 54,96 L60,100 Q66,102 66,108 L66,112 L10,112 Z" fill="url(#mtH)" stroke="{P["outline"]}" stroke-width="1"/>'
    b += f'<path d="M20,96 L24,92 L42,92 L48,98 L20,98 Z" fill="{P["paper"][1]}" stroke="{L}" stroke-width=".8"/>'
    b += f'<circle cx="22" cy="113" r="6" fill="url(#mtR)" stroke="{P["outline"]}" stroke-width="1"/><circle cx="54" cy="113" r="6" fill="url(#mtR)" stroke="{P["outline"]}" stroke-width="1"/>'
    b += panel(P, 84, 8, 32, 32, rx=2, inset=3) + f'<path d="M92,32 L108,16 M97,16 L108,16 L108,27" fill="none" stroke="{L}" stroke-width="2.2" stroke-linecap="round"/>'
    I['21'] = b

    # 22 엔진 3D: 옻칠 블록 + 금속(골드/은) V8 + 크림슨 헤드 커버 + 세리프 '3D' + 레이스 구분선
    from engine_art import v8
    b = '<g transform="translate(2 4) scale(.94)">' + v8(dict(line=P['outline'] if not P['outline'].startswith('url') else P['line'], metal='url(#mt)', metalR='url(#mtR)', cover='url(#acL)', plenum='url(#bd)', pan='url(#bd)', hub='url(#ac)', sw=1.1)) + '</g>'
    b += text(108, 20, '3D', 15, P['line'], SERIF, 400, 0, 'middle', True) + lace(P, 94, 122, 26)
    I['22'] = b

    # 23 Car Wiki: 펼친 책(두 쪽 + 금 줄) + 옆모습 자동차(금속 테) + 지구본(크림슨 점) + 상단 세리프 배너
    b = panel(P, 14, 40, 50, 76, 'url(#pp)', 3, 3) + panel(P, 64, 40, 50, 76, 'url(#pp)', 3, 3)
    for i in range(4):
        b += f'<path d="M22,{60 + i * 9} H{54 - (i % 2) * 6} M72,{60 + i * 9} H{104 - (i % 2) * 6}" stroke="{L}" stroke-width=".9" opacity=".7"/>'
    b += f'<path d="M14,116 Q39,108 64,116 Q89,108 114,116" fill="none" stroke="{L}" stroke-width="1.4"/>'
    b += f'<path d="M20,94 L20,88 Q20,84 25,83 L31,82 L37,72 Q39,68 44,68 L53,68 Q57,68 59,72 L64,82 Q66,84 66,88 L66,94 Z" fill="url(#mt)" stroke="{P["outline"]}" stroke-width="1.2"/>'
    b += f'<path d="M36,82 L40,74 L46,74 L46,82 Z M49,82 L49,74 L55,74 L59,82 Z" fill="{P["paper"][2]}" stroke="{L}" stroke-width=".8"/>'
    for cx in (30, 56):
        b += f'<circle cx="{cx}" cy="95" r="6" fill="{P["ito"]}" stroke="{L}" stroke-width="1"/><circle cx="{cx}" cy="95" r="2.6" fill="url(#mtR)"/>'
    b += f'<circle cx="92" cy="78" r="15" fill="url(#mtR)" stroke="{P["outline"]}" stroke-width="1"/>'
    b += f'<path d="M77,78 H107 M92,63 V93 M92,63 Q84,78 92,93 M92,63 Q100,78 92,93" fill="none" stroke="{L}" stroke-width=".7"/>'
    b += f'<circle cx="87" cy="72" r="3.4" fill="{A[0]}"/><circle cx="97" cy="86" r="2.6" fill="{A[0]}"/>'
    b += f'<path d="M64,40 V116" stroke="{L}" stroke-width="1.2"/>'
    b += f'<path d="M96,28 L96,46 L100,42 L104,46 L104,28 Z" fill="url(#ac)" stroke="{P["outline"]}" stroke-width=".8"/>'
    b += panel(P, 14, 6, 100, 24, 'url(#bd)', 3, 2) + text(64, 23, 'CAR WIKI', 12.5, P['line'], SERIF, 400, 1.2, 'middle', False)
    I['23'] = b
    return I


if __name__ == '__main__':
    n = 0
    for name, P in PALETTES.items():
        for k, body in build(P).items():
            open(os.path.join(OUT, f'{name}-{k}.svg'), 'w').write(svg(P, body)); n += 1
    print(n, 'icons')
