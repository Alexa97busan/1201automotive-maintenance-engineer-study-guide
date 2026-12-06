"""테마별 바탕화면 아이콘 (테마마다 재질·장식·마감이 다른 전용 세트)
python3 scripts/build_theme_icons.py   → assets/desk-icons/<세트>-<nn>.png

같은 '물건'(답안지, 책, 돋보기 …)을 그리되 테마마다 재질과 소품, 마감을 다르게 한다.
  dear    파스텔 스티커: 두꺼운 흰 테두리, 둥근 모서리, 반짝이·하트
  coast   바닷가: 모래빛 종이·청록/산호색, 물결 거품 받침, 불가사리·조개·물방울
  nature  숲: 크라프트지·나뭇결, 잎사귀 가지·도토리·무당벌레, 이끼색
  reel    그라인드하우스: 노랑+굵은 검정 외곽, 경고 테이프, 핏자국, 망점
  win     윈도95: 회색 입체 베벨 + VGA 16색, 32px 도트로 줄임
  new     올드맥: 1비트 흑백 32px 도트(디더링)
  matrix  매트릭스: 검은 판 + 흰 선(화면에서 형광색으로 곱해짐), 스캔라인, 글자비, 32px 도트
아이콘 번호: 01 모의고사 07 단원·오답 09 화면설정 10 이론PDF 11 정리노트 12 다른 사이트(회로)
            13 테마 14 글자크기 15 폴더 16 메모 17 계기판(주관식) 18 문제 검색 22 엔진 3D(V8 정면) 23 Car Wiki(펼친 책+자동차+지구본)
렌더: 크롬 헤드리스로 SVG → 투명 PNG (CHROME 경로), 도트 세트는 PIL로 32px 양자화 후 64px 확대.
"""
import math, os, random, subprocess, sys, tempfile
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OUT = os.environ.get('ICON_OUT') or os.path.join(ROOT, 'assets', 'desk-icons')
CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
LIGHT = (-0.6, -0.8)  # 왼쪽 위
NUMS = ['01', '07', '09', '10', '11', '12', '13', '14', '15', '16', '17', '18', '19', '20', '21', '22', '23', '23f0', '23f1', '23f2', '23f3', '23f4'] + [f'{n}f{i}' for n in ('09', '13', '14', '17', '18', '22') for i in range(6)] + [f'{n}f{i}' for n in ('01', '07', '10', '11', '15', '16', '21') for i in range(8)]
PH = None   # 호버 애니메이션 프레임 번호(0~5, 한 바퀴). None이면 정지 그림

# 역할별 색 (모든 세트 공통 이름)
PAL = {
    'dear': dict(paper=('#FFFDF8', '#FFF1DE'), paper2=('#EAF3FF', '#CFE0FA'), ink='#3A4677', line='#9DB9E8', a1='#F4A7BE', a2='#8FB8F0',
                 a3='#F9D978', a4='#BBA8EA', ok='#5FC48B', no='#F07A96', metal=('#FFFFFF', '#DDE3F6', '#A8B2D6'), fold=('#FFD9A8', '#F6B979'),
                 sw=3.2, rx=12, shadow=('#6C7CC0', .28)),
    'coast': dict(paper=('#FFFBF0', '#F2E3C4'), paper2=('#E3F4F2', '#B9E0DC'), ink='#1F4E5F', line='#6FB5C0', a1='#FF8A6B', a2='#2B9AA8',
                  a3='#F5C96A', a4='#7FC8D8', ok='#2BA89A', no='#E8604C', metal=('#FFFFFF', '#CFE3E6', '#86A9B0'), fold=('#E9CFA0', '#C9A46B'),
                  sw=3, rx=6, shadow=('#1F4E5F', .30)),
    'nature': dict(paper=('#F6EBD3', '#DCC59A'), paper2=('#E7EFD6', '#C3D5A2'), ink='#3B2A1A', line='#8C6A43', a1='#C8553D', a2='#5E8C3A',
                   a3='#E0A83A', a4='#8FB56A', ok='#4E8A2E', no='#B8452F', metal=('#F3E6C8', '#B99A63', '#6E5230'), fold=('#C9965A', '#94643A'),
                   sw=3, rx=4, shadow=('#2A1E10', .35)),
    'reel': dict(paper=('#FFF6D0', '#F2DE8A'), paper2=('#FFD400', '#E8B800'), ink='#0E0B08', line='#0E0B08', a1='#C8102E', a2='#0E0B08',
                 a3='#FFD400', a4='#C8102E', ok='#0E0B08', no='#C8102E', metal=('#FFFFFF', '#C9C9C9', '#5A5A5A'), fold=('#FFD400', '#E0B000'),
                 sw=5, rx=0, shadow=('#000000', .55)),
    'win': dict(paper=('#FFFFFF', '#FFFFFF'), paper2=('#C0C0C0', '#C0C0C0'), ink='#000000', line='#000080', a1='#FF0000', a2='#0000FF',
                a3='#FFFF00', a4='#00FFFF', ok='#008000', no='#FF0000', metal=('#FFFFFF', '#C0C0C0', '#808080'), fold=('#FFFF00', '#808000'),
                sw=5, rx=0, shadow=None),
    'new': dict(paper=('#FFFFFF', '#FFFFFF'), paper2=('#FFFFFF', '#FFFFFF'), ink='#000000', line='#000000', a1='#808080', a2='#404040',
                a3='#C0C0C0', a4='#A0A0A0', ok='#000000', no='#000000', metal=('#FFFFFF', '#B0B0B0', '#606060'), fold=('#FFFFFF', '#FFFFFF'),
                sw=5, rx=0, shadow=None),
    'matrix': dict(paper=('#101010', '#050505'), paper2=('#1C1C1C', '#0A0A0A'), ink='#FFFFFF', line='#BDBDBD', a1='#FFFFFF', a2='#9A9A9A',
                   a3='#DADADA', a4='#7A7A7A', ok='#FFFFFF', no='#FFFFFF', metal=('#4A4A4A', '#2A2A2A', '#151515'), fold=('#161616', '#0C0C0C'),
                   sw=4.5, rx=0, shadow=None),
}
PIXEL = {'win', 'new', 'matrix'}


def defs(P, T):
    p, q, m, f = P['paper'], P['paper2'], P['metal'], P['fold']
    sh = ''
    if P['shadow']:
        dx, dy = -LIGHT[0] * 3, -LIGHT[1] * 4
        sh = f'<filter id="sh" x="-30%" y="-30%" width="170%" height="170%"><feDropShadow dx="{dx:.1f}" dy="{dy:.1f}" stdDeviation="3" flood-color="{P["shadow"][0]}" flood-opacity="{P["shadow"][1]}"/></filter>'
    grain = ''
    if T == 'nature':
        grain = ('<filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9 .08" numOctaves="2" seed="7"/>'
                 '<feColorMatrix values="0 0 0 0 .23  0 0 0 0 .16  0 0 0 0 .08  0 0 0 .55 0"/><feComposite in2="SourceGraphic" operator="in"/></filter>')
    glow = '<filter id="glow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1.6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>' if T == 'matrix' else ''
    return f'''<defs>
<linearGradient id="pp" x1="0" y1="0" x2=".4" y2="1"><stop offset="0" stop-color="{p[0]}"/><stop offset="1" stop-color="{p[1]}"/></linearGradient>
<linearGradient id="p2" x1="0" y1="0" x2=".4" y2="1"><stop offset="0" stop-color="{q[0]}"/><stop offset="1" stop-color="{q[1]}"/></linearGradient>
<linearGradient id="mt" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="{m[0]}"/><stop offset=".5" stop-color="{m[1]}"/><stop offset="1" stop-color="{m[2]}"/></linearGradient>
<radialGradient id="mr" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="{m[0]}"/><stop offset=".55" stop-color="{m[1]}"/><stop offset="1" stop-color="{m[2]}"/></radialGradient>
<linearGradient id="fd" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="{f[0]}"/><stop offset="1" stop-color="{f[1]}"/></linearGradient>
<linearGradient id="gl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF" stop-opacity=".6"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></linearGradient>
<pattern id="ht" width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="2.5" cy="2.5" r="1.1" fill="#0E0B08" opacity=".22"/></pattern>
<pattern id="hz" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="14" height="14" fill="#FFD400"/><rect width="7" height="14" fill="#0E0B08"/></pattern>
<pattern id="dith" width="2" height="2" patternUnits="userSpaceOnUse"><rect width="1" height="1" fill="#000"/><rect x="1" y="1" width="1" height="1" fill="#000"/></pattern>
{sh}{grain}{glow}</defs>'''


# ---------- 공통 도형 ----------
class D:
    """한 세트의 그리기 도구 (팔레트 P, 세트 이름 T)"""
    def __init__(self, P, T):
        self.P, self.T = P, T
        self.sw = P['sw']

    def S(self, extra=''):
        return f' stroke="{self.P["ink"]}" stroke-width="{self.sw}" stroke-linejoin="round" stroke-linecap="round"{extra}'

    def rect(self, x, y, w, h, fill='url(#pp)', rx=None, sw=None, stroke=None):
        r = self.P['rx'] if rx is None else rx
        s = f' stroke="{stroke or self.P["ink"]}" stroke-width="{self.sw if sw is None else sw}" stroke-linejoin="round"'
        out = f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill}"{s}/>'
        if self.T == 'win':   # 윈도95 입체 베벨: 왼쪽·위 흰 선, 오른쪽·아래 회색 선
            i = (self.sw if sw is None else sw) / 2 + 1.6
            out += (f'<path d="M{x+i},{y+h-i} L{x+i},{y+i} L{x+w-i},{y+i}" fill="none" stroke="#FFFFFF" stroke-width="3"/>'
                    f'<path d="M{x+i},{y+h-i} L{x+w-i},{y+h-i} L{x+w-i},{y+i}" fill="none" stroke="#808080" stroke-width="3"/>')
        elif self.T in ('dear', 'coast') and w > 24 and h > 24:  # 위쪽 광택
            out += f'<rect x="{x+4}" y="{y+3}" width="{w-8}" height="{min(h*.32, 18)}" rx="{max(r-3, 0)}" fill="url(#gl)"/>'
        elif self.T == 'nature' and w > 20 and h > 20:      # 결(섬유) 질감
            out += f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill}" filter="url(#grain)" opacity=".7"/>'
        elif self.T == 'reel' and w > 24 and h > 24:        # 망점
            out += f'<rect x="{x+2}" y="{y+2}" width="{w-4}" height="{h-4}" fill="url(#ht)"/>'
        return out

    def line(self, x1, y1, x2, y2, c=None, w=None):
        return f'<path d="M{x1},{y1} L{x2},{y2}" stroke="{c or self.P["line"]}" stroke-width="{w or max(self.sw*.8, 2.4)}" stroke-linecap="round"/>'

    def path(self, d, fill='none', stroke=None, w=None, extra=''):
        return f'<path d="{d}" fill="{fill}" stroke="{stroke or self.P["ink"]}" stroke-width="{w or self.sw}" stroke-linejoin="round" stroke-linecap="round"{extra}/>'

    def circ(self, cx, cy, r, fill, stroke=None, w=None):
        return f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{fill}" stroke="{stroke or self.P["ink"]}" stroke-width="{self.sw if w is None else w}"/>'

    def text(self, x, y, s, size, fill=None, weight=800, fam=None, anchor='start', ls=0):
        fam = fam or {"dear": "'Arial Rounded MT Bold','Helvetica Neue',sans-serif", "reel": "Impact,'Arial Black',sans-serif",
                      "nature": "Georgia,serif", "coast": "'Avenir Next','Helvetica Neue',sans-serif"}.get(self.T, "'Arial Black',Arial,sans-serif")
        return f'<text x="{x}" y="{y}" font-family="{fam}" font-size="{size}" font-weight="{weight}" fill="{fill or self.P["ink"]}" text-anchor="{anchor}" letter-spacing="{ls}">{s}</text>'

    # ---- 테마 소품 ----
    def sparkle(self, cx, cy, r, c=None):
        c = c or self.P['a3']
        return f'<path d="M{cx},{cy-r} Q{cx+r*.18},{cy-r*.18} {cx+r},{cy} Q{cx+r*.18},{cy+r*.18} {cx},{cy+r} Q{cx-r*.18},{cy+r*.18} {cx-r},{cy} Q{cx-r*.18},{cy-r*.18} {cx},{cy-r}Z" fill="{c}" stroke="#FFFFFF" stroke-width="1.6"/>'

    def heart(self, cx, cy, s, c=None):
        c = c or self.P['a1']
        return f'<path d="M{cx},{cy+s*.9} C{cx-s*1.4},{cy} {cx-s*.9},{cy-s} {cx},{cy-s*.35} C{cx+s*.9},{cy-s} {cx+s*1.4},{cy} {cx},{cy+s*.9}Z" fill="{c}" stroke="#FFFFFF" stroke-width="1.8"/>'

    def starfish(self, cx, cy, r, ang=-90):
        pts = []
        for k in range(10):
            a = math.radians(ang + k * 36)
            rr = r if k % 2 == 0 else r * .45
            pts.append(f'{cx+rr*math.cos(a):.1f},{cy+rr*math.sin(a):.1f}')
        dots = ''.join(f'<circle cx="{cx+r*.55*math.cos(math.radians(ang+k*72)):.1f}" cy="{cy+r*.55*math.sin(math.radians(ang+k*72)):.1f}" r="1.2" fill="#FFF3E0"/>' for k in range(5))
        return f'<path d="M{" L".join(pts)}Z" fill="{self.P["a1"]}" stroke="{self.P["ink"]}" stroke-width="2" stroke-linejoin="round"/>' + dots

    def shell(self, cx, cy, r):
        rays = ''.join(f'<path d="M{cx},{cy+r*.55} L{cx+r*math.cos(math.radians(a)):.1f},{cy-r*math.sin(math.radians(a))*.85+r*.1:.1f}" stroke="{self.P["ink"]}" stroke-width="1.2" opacity=".55"/>' for a in range(30, 160, 25))
        return (f'<path d="M{cx-r},{cy+r*.1} Q{cx},{cy-r*1.25} {cx+r},{cy+r*.1} L{cx+r*.25},{cy+r*.6} L{cx-r*.25},{cy+r*.6}Z" fill="#FFE4D6" stroke="{self.P["ink"]}" stroke-width="2" stroke-linejoin="round"/>' + rays)

    def waves(self, y, x0=10, x1=118):
        d = f'M{x0},{y}'
        x = x0
        while x < x1:
            d += f' q6,-6 12,0'
            x += 12
        foam = ''.join(f'<circle cx="{x0+6+i*12}" cy="{y-5}" r="1.4" fill="#FFFFFF"/>' for i in range(int((x1-x0)/12)))
        return (f'<path d="{d} L{x1},{y+10} L{x0},{y+10}Z" fill="{self.P["a2"]}" opacity=".85"/>'
                f'<path d="{d}" fill="none" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round"/>' + foam)

    def bubbles(self, x, y):
        return ''.join(f'<circle cx="{x+dx}" cy="{y+dy}" r="{r}" fill="#FFFFFF" fill-opacity=".35" stroke="{self.P["a4"]}" stroke-width="1.6"/>' for dx, dy, r in ((0, 0, 4), (7, -9, 2.6), (2, -17, 1.8)))

    def leaf(self, cx, cy, L, ang, c=None):
        c = c or self.P['a2']
        a = math.radians(ang)
        tx, ty = cx + L * math.cos(a), cy + L * math.sin(a)
        nx, ny = -math.sin(a) * L * .38, math.cos(a) * L * .38
        mx, my = (cx + tx) / 2, (cy + ty) / 2
        return (f'<path d="M{cx:.1f},{cy:.1f} Q{mx+nx:.1f},{my+ny:.1f} {tx:.1f},{ty:.1f} Q{mx-nx:.1f},{my-ny:.1f} {cx:.1f},{cy:.1f}Z" fill="{c}" stroke="{self.P["ink"]}" stroke-width="1.8" stroke-linejoin="round"/>'
                f'<path d="M{cx:.1f},{cy:.1f} L{tx:.1f},{ty:.1f}" stroke="#E7EFD6" stroke-width="1.1" opacity=".8"/>')

    def sprig(self, x, y, s=1.0, flip=False):
        k = -1 if flip else 1
        stem = f'<path d="M{x},{y} q{8*k*s},{-10*s} {6*k*s},{-24*s}" fill="none" stroke="{self.P["line"]}" stroke-width="2.4" stroke-linecap="round"/>'
        return stem + self.leaf(x + 3 * k * s, y - 8 * s, 13 * s, -150 if not flip else -30, self.P['a4']) + self.leaf(x + 6 * k * s, y - 18 * s, 15 * s, -40 if not flip else -140)

    def acorn(self, cx, cy):
        return (f'<ellipse cx="{cx}" cy="{cy+4}" rx="5.5" ry="7" fill="#B07A3A" stroke="{self.P["ink"]}" stroke-width="1.8"/>'
                f'<path d="M{cx-7},{cy+1} Q{cx},{cy-8} {cx+7},{cy+1}Z" fill="#6E4A24" stroke="{self.P["ink"]}" stroke-width="1.8"/><path d="M{cx},{cy-5} l1,-4" stroke="{self.P["ink"]}" stroke-width="1.8"/>')

    def ladybug(self, cx, cy):
        return (f'<circle cx="{cx}" cy="{cy}" r="6" fill="#C8302A" stroke="{self.P["ink"]}" stroke-width="1.6"/><path d="M{cx},{cy-6} L{cx},{cy+6}" stroke="{self.P["ink"]}" stroke-width="1.2"/>'
                f'<circle cx="{cx-6}" cy="{cy-3}" r="2.6" fill="{self.P["ink"]}"/><circle cx="{cx-2.6}" cy="{cy+2}" r="1.2" fill="{self.P["ink"]}"/><circle cx="{cx+2.8}" cy="{cy-1.5}" r="1.2" fill="{self.P["ink"]}"/>')

    def tape(self, x, y, w, ang=-24):
        return (f'<g transform="rotate({ang} {x+w/2} {y+6})"><rect x="{x}" y="{y}" width="{w}" height="12" fill="url(#hz)" stroke="#0E0B08" stroke-width="2"/></g>')

    def splat(self, cx, cy, r, seed=1):
        rnd = random.Random(seed)
        pts = []
        for k in range(14):
            a = k / 14 * math.tau
            rr = r * (1.0 if k % 2 else .62) * rnd.uniform(.8, 1.2)
            pts.append(f'{cx+rr*math.cos(a):.1f},{cy+rr*math.sin(a):.1f}')
        drops = ''.join(f'<circle cx="{cx+rnd.uniform(-2.2,2.2)*r:.1f}" cy="{cy+rnd.uniform(-2.2,2.2)*r:.1f}" r="{rnd.uniform(.12,.3)*r:.1f}" fill="#C8102E"/>' for _ in range(4))
        return f'<path d="M{" L".join(pts)}Z" fill="#C8102E"/>' + drops

    def perf(self, x, y, h):   # 필름 구멍 띠
        holes = ''.join(f'<rect x="{x+3}" y="{y+4+i*11}" width="6" height="6" rx="1" fill="#FFF6D0"/>' for i in range(int((h-6)/11)))
        return f'<rect x="{x}" y="{y}" width="12" height="{h}" fill="#0E0B08"/>' + holes


# ---------- 아이콘 본체 (모든 세트 공통 물건) ----------
def gear(cx, cy, R, r, n, tw=.42):
    pts = []
    for k in range(n):
        a0 = k / n * math.tau
        for da, rr in ((-tw / 2 * math.tau / n, r), (-tw / 2 * math.tau / n + .04, R), (tw / 2 * math.tau / n - .04, R), (tw / 2 * math.tau / n, r)):
            pts.append(f'{cx+rr*math.cos(a0+da):.1f},{cy+rr*math.sin(a0+da):.1f}')
    return 'M' + ' L'.join(pts) + 'Z'


def icons(d):
    P, T = d.P, d.T
    I = {}
    ink, ln = P['ink'], P['line']

    # 01 모의고사: 답안지(OMR) + 체크 + 연필
    b = d.rect(24, 12, 66, 92)
    b += d.rect(24, 12, 66, 16, fill=P['a2'] if T != 'matrix' else '#2A2A2A', rx=P['rx'])
    b += d.text(57, 25, 'EXAM', 11, '#FFFFFF' if T not in ('new', 'matrix', 'win') else ('#FFFFFF' if T != 'new' else '#000000'), anchor='middle', ls=1.5)
    FILLS = ((0, 0), (1, 3), (2, 1), (3, 2), (4, 0), (4, 3))
    for r in range(5):
        for c in range(4):
            on = (r * 3 + c) % 4 == 1 or (PH is not None and (r, c) in FILLS[:min(PH, 6)])   # 연필로 OMR 칸을 하나씩 칠한다
            b += d.circ(38 + c * 12, 40 + r * 12, 3.6, (ink if T != 'matrix' else '#FFFFFF') if on else 'none', ln, 1.8)
    b += d.path('M30,94 l7,7 l14,-16', stroke=P['ok'], w=d.sw + 1.5)
    ptx, pty = 0, 0
    if PH is not None and PH < 6:
        ptx, pty = 38 + FILLS[PH][1] * 12 - 81.2, 40 + FILLS[PH][0] * 12 - 92.9 - (4 if PH % 2 else 0)
    b += (f'<g transform="translate({ptx:.1f} {pty:.1f}) rotate(38 96 74)"><rect x="90" y="40" width="12" height="46" fill="{P["a3"]}" stroke="{ink}" stroke-width="{d.sw}"/>'
          f'<path d="M90,86 L96,98 L102,86Z" fill="#F2D4A8" stroke="{ink}" stroke-width="{d.sw*.8}" stroke-linejoin="round"/><path d="M94.3,94 L96,98 L97.7,94Z" fill="{ink}"/>'
          f'<rect x="90" y="36" width="12" height="7" fill="{P["a1"]}" stroke="{ink}" stroke-width="{d.sw*.8}"/></g>')
    I['01'] = b

    # 07 단원·오답: 겹친 두 장 + X + 다시 풀기 화살표
    b = d.rect(36, 10, 62, 80, fill='url(#p2)') + d.rect(22, 22, 62, 84)
    for i in range(4):
        b += d.line(32, 42 + i * 11, 74 - (i % 2) * 12, 42 + i * 11)
    if PH is None:
        b += d.path('M34,82 l16,16 M50,82 l-16,16', stroke=P['no'], w=d.sw + 2)
    else:   # 정답은 동그라미, 오답은 엑스표를 친다
        ang = (0, .4, 1, 1, 1, 1, 1, 1)[PH]
        if ang:
            pts = [(53 + 25 * math.cos(-2.2 + math.tau * ang * k / 24), 42 + 8 * math.sin(-2.2 + math.tau * ang * k / 24)) for k in range(25)]
            b += d.path('M' + ' L'.join(f'{x:.1f},{y:.1f}' for x, y in pts), stroke=P['ok'], w=d.sw + 2)
        if PH >= 4: b += d.path('M45,59 L61,75', stroke=P['no'], w=d.sw + 2)
        if PH >= 5: b += d.path('M61,59 L45,75', stroke=P['no'], w=d.sw + 2)
    b += d.path('M66,98 a16,16 0 1 0 6,-26', stroke=P['ok'], w=d.sw + 2) + d.path('M66,64 l8,8 l-10,4', stroke=P['ok'], w=d.sw + 2)
    I['07'] = b

    # 09 화면 설정: 슬라이더 판 + 톱니
    b = d.rect(14, 18, 74, 74, fill='url(#p2)')
    for i, (y, k) in enumerate(((36, 50), (55, 30), (74, 62))):
        if PH is not None: k = max(24, min(78, k + 20 * math.sin(math.tau * PH / 6 + i * 2.1)))   # 줄칸 손잡이가 이리저리
        b += d.line(26, y, 76, y, ink, 3) + d.rect(k - 5, y - 7, 10, 14, fill=(P['a1'], P['a2'], P['a3'])[i], rx=min(P['rx'], 3), sw=2.4)
    b += f'<g transform="rotate({0 if PH is None else PH * 40 / 6:.1f} 88 84)"><path d="{gear(88, 84, 26, 19, 9)}" fill="url(#mr)" stroke="{ink}" stroke-width="{d.sw}" stroke-linejoin="round"/>' + d.circ(88, 84, 8, P['paper'][0]) + d.line(88, 84, 88, 78, ink, 2.4) + '</g>'   # 나사(톱니)가 돈다
    I['09'] = b

    # 10 이론·PDF: 펼친 책 + PDF 꼬리표
    b = d.path('M64,34 Q40,22 12,28 L12,98 Q40,92 64,104 Q88,92 116,98 L116,28 Q88,22 64,34Z', fill='url(#pp)')
    b += d.path('M64,34 L64,104', w=d.sw * .8)
    for i in range(5):
        b += d.line(22, 44 + i * 10, 54, 41 + i * 10 + (i % 2)) + d.line(74, 41 + i * 10, 106, 44 + i * 10)
    if PH is not None:   # 오른쪽 쪽이 천천히 넘어간다(책등 x=64 축으로 가로 수축 → 반대편)
        th = math.radians((10, 35, 60, 85, 110, 135, 160, 180)[PH]); c_ = math.cos(th)
        pg_ = d.path('M64,34 Q88,22 116,28 L116,98 Q88,92 64,104Z', fill='url(#pp)') + ''.join(d.line(74, 41 + i * 10, 106, 44 + i * 10) for i in range(5))
        b += f'<g transform="translate({64 - 64 * c_:.2f} {-12 * math.sin(th):.1f}) scale({c_:.3f} 1)">{pg_}</g>'
    b += d.rect(80, 10, 34, 18, fill=P['no'] if T != 'matrix' else '#2A2A2A', rx=min(P['rx'], 4)) + d.text(97, 24, 'PDF', 12, '#FFFFFF' if T != 'new' else '#000000', anchor='middle')
    I['10'] = b

    # 11 정리노트: 스프링 노트 + 펜 + 책갈피
    b = d.rect(26, 14, 66, 94) + d.rect(26, 14, 14, 94, fill=P['a2'] if T != 'matrix' else '#2A2A2A', rx=P['rx'])
    for i in range(7):
        b += d.circ(33, 22 + i * 13, 3.2, 'url(#mt)', ink, 1.8)
    wl = 5
    if PH is not None:   # 표지가 열리고(0~2) 펜으로 줄이 하나씩 써진다(3~7)
        wl = max(0.0, (PH - 2) / 5 * 5) if PH >= 3 else 0.0
    for i in range(5):
        fr_ = 1.0 if PH is None else max(0.0, min(1.0, wl - i))
        if fr_ > 0: b += d.line(48, 36 + i * 12, 48 + 34 * fr_, 36 + i * 12)
    if PH is not None and PH < 3:
        sx = (1, .55, .15)[PH]
        b += f'<g transform="translate({26 - 26 * sx:.1f} 0) scale({sx} 1)">' + d.rect(26, 14, 66, 94, fill=P['a2'] if T != 'matrix' else '#2A2A2A') + '</g>'
    b += f'<path d="M74,14 L74,36 L80,30 L86,36 L86,14Z" fill="{P["no"]}" stroke="{ink}" stroke-width="{d.sw*.7}" stroke-linejoin="round"/>'
    ntx, nty = 0, 0
    if PH is not None and PH >= 3:
        li = min(4, int(wl)); lx = 48 + 34 * max(0.0, min(1.0, wl - li)); ntx, nty = lx - 87.3, 36 + li * 12 - 90.4
    b += (f'<g transform="translate({ntx:.1f} {nty:.1f}) rotate(32 100 70)"><rect x="95" y="30" width="10" height="52" fill="{P["a4"]}" stroke="{ink}" stroke-width="{d.sw}"/>'
          f'<path d="M95,82 L100,94 L105,82Z" fill="url(#mt)" stroke="{ink}" stroke-width="{d.sw*.8}" stroke-linejoin="round"/></g>')
    I['11'] = b

    # 12 다른 사이트(회로·전장 노트): 회로 기판 지구 + 바깥으로 화살표
    b = d.circ(56, 60, 40, 'url(#p2)')
    b += d.path('M16,60 L96,60 M56,20 L56,100', stroke=ln, w=2.2) + d.path('M24,38 Q56,50 88,38 M24,82 Q56,70 88,82', stroke=ln, w=2.2)
    for x, y in ((40, 46), (72, 46), (56, 60), (40, 74), (72, 74)):
        b += d.circ(x, y, 4.6, P['a3'], ink, 2)
    b += d.path('M40,46 L56,60 L72,46 M40,74 L56,60 L72,74', stroke=P['a1'], w=2.6)
    b += d.rect(78, 78, 38, 38, fill='url(#pp)', rx=min(P['rx'], 6)) + d.path('M88,106 L106,88 M94,88 L106,88 L106,100', stroke=ink, w=d.sw + .5)
    I['12'] = b

    # 13 테마 바꾸기: 팔레트 + 붓
    b = d.path('M64,14 C30,14 10,40 14,68 C18,96 44,112 66,104 C80,99 72,86 84,82 C100,77 118,78 116,58 C112,30 92,14 64,14Z', fill='url(#pp)')
    b += d.circ(76, 90, 0.1, 'none', 'none', 0)
    for (x, y), c in zip(((38, 38), (64, 30), (90, 42), (32, 66), (48, 88)), (P['a1'], P['a3'], P['a2'], P['ok'], P['a4'])):
        b += d.circ(x, y, 8.5, c, ink, 2.4)
    tx, ty, dab, sp = 0, 0, False, ''
    if PH is not None:   # 붓이 물감을 두드린다: 번갈아 들었다(위) → 콕 찍는다(+튀는 물방울)
        tgt = ((38, 38), (90, 42), (48, 88))[PH % 6 // 2]
        dab = PH % 2 == 1
        tx, ty = tgt[0] - 60.4, tgt[1] - 40.7 + (0 if dab else -10)
        cc = (P['a1'], P['a2'], P['a4'])[PH % 6 // 2]
        if dab:
            sp = d.circ(tgt[0], tgt[1], 13, 'none', cc, 2.2) + ''.join(d.circ(tgt[0] + 17 * math.cos(a), tgt[1] + 17 * math.sin(a), 2.4, cc, ink, 1) for a in (0.3, 1.6, 2.9, 4.2, 5.4))
    b += sp
    b += (f'<g transform="translate({tx:.1f} {ty:.1f}) rotate(-38 92 82)"><rect x="88" y="54" width="9" height="40" rx="2" fill="{P["fold"][1]}" stroke="{ink}" stroke-width="{d.sw*.8}"/>'
          f'<rect x="87" y="48" width="11" height="8" fill="url(#mt)" stroke="{ink}" stroke-width="{d.sw*.8}"/><path d="M87,48 Q92.5,30 98,48Z" fill="{P["a1"]}" stroke="{ink}" stroke-width="{d.sw*.8}" stroke-linejoin="round"/></g>')
    I['13'] = b

    # 14 글자 크기: 카드 + 큰 A 작은 a + 위아래 화살표
    b = d.rect(12, 20, 78, 84)
    b += d.text(46, 88, 'A', 62 + (0 if PH is None else 8 * math.sin(math.tau * PH / 6)), ink, anchor='middle') + d.text(76, 92, 'a', 28, P['a2'] if T not in ('new', 'matrix') else ink, anchor='middle')
    b += d.line(22, 96, 82, 96, P['a1'], 3)
    b += d.path('M106,16 L106,56 M96,28 L106,16 L116,28', stroke=P['ok'], w=d.sw + 1.5) + d.path('M106,68 L106,108 M96,96 L106,108 L116,96', stroke=P['no'], w=d.sw + 1.5)
    I['14'] = b

    # 15 폴더: 뒤판 탭 + 종이 + 앞판
    b = d.path('M10,32 L10,104 L118,104 L118,38 L58,38 L50,26 L14,26 Q10,26 10,32Z', fill='url(#fd)')
    py_, fs_ = (30, 1.0) if PH is None else ((-14, 1.0), (-4, .6), (8, .35), (24, .35), (34, .35), (32, .7), (30, 1.0), (30, 1.0))[PH]
    b += f'<g transform="translate(0 {py_ - 30})">' + d.rect(22, 30, 70, 40, fill='url(#pp)', rx=min(P['rx'], 3), sw=2.4) + d.line(30, 42, 80, 42) + d.line(30, 52, 70, 52) + '</g>'
    b += f'<g transform="translate(0 {108 * (1 - fs_):.1f}) scale(1 {fs_})">' + d.path('M6,50 L122,50 L114,108 L14,108Z', fill='url(#fd)') + d.rect(52, 66, 24, 10, fill='url(#mt)', rx=min(P['rx'], 3), sw=2.2) + '</g>'
    I['15'] = b

    # 16 메모: 비스듬한 쪽지 + 접힌 모서리 + 압정
    b = '<g transform="rotate(-6 64 64)">' + d.path('M20,18 L108,18 L108,86 L86,108 L20,108Z', fill='url(#pp)') + d.path('M108,86 L86,86 L86,108Z', fill='url(#p2)', w=d.sw * .8)
    for i in range(4):
        if PH is None:
            b += d.line(32, 44 + i * 13, 94 - (i == 3) * 26, 44 + i * 13)
        else:   # 글자가 적힌다: 줄마다 필기체 물결이 오른쪽으로 자란다
            fr = max(0.0, min(1.0, (PH + 1) / 8 * 4 - i)); n_ = round((62 - (i == 3) * 26) * fr / 6)
            if n_: b += d.path(f'M32,{44 + i * 13} ' + 'q3,-5 6,0 ' + 't6,0 ' * (n_ - 1), stroke=ln, w=2.2)
    b += '</g>' + d.circ(64, 22, 8, P['a1'], ink, d.sw * .8) + d.circ(61.5, 19.5, 2.4, '#FFFFFF', 'none', 0)
    I['16'] = b

    # 17 계기판(주관식 풀기): 베젤 + 눈금 + 레드존 + 바늘
    b = d.circ(64, 66, 50, 'url(#mt)') + d.circ(64, 66, 40, 'url(#p2)', ink, d.sw * .7)
    for k in range(11):
        a = math.radians(150 + k * 24)
        r1 = 30 if k % 2 == 0 else 34
        b += d.line(64 + r1 * math.cos(a), 66 + r1 * math.sin(a), 64 + 38 * math.cos(a), 66 + 38 * math.sin(a), ink, 2.6 if k % 2 == 0 else 1.6)
    a0, a1 = math.radians(342), math.radians(390)
    b += d.path(f'M{64+36*math.cos(a0):.1f},{66+36*math.sin(a0):.1f} A36,36 0 0 1 {64+36*math.cos(a1):.1f},{66+36*math.sin(a1):.1f}', stroke=P['no'], w=6)
    an = math.radians(312 if PH is None else 312 + 55 * math.sin(math.tau * PH / 6))   # 바늘이 오르내린다
    b += d.path(f'M64,66 L{64+32*math.cos(an):.1f},{66+32*math.sin(an):.1f}', stroke=P['a1'] if T != 'reel' else '#C8102E', w=d.sw + 1) + d.circ(64, 66, 6, 'url(#mr)', ink, 2)
    I['17'] = b

    # 18 문제 검색: 문제지 + 돋보기(렌즈 속 확대된 줄·물음표)
    b = d.rect(14, 12, 62, 84)
    for i in range(6):
        b += d.line(24, 28 + i * 11, 66 - (i % 3) * 8, 28 + i * 11)
    b += d.text(26, 24, 'Q.', 11, P['a2'] if T not in ('new', 'matrix') else ink, anchor='start')
    lens_fill = '#FFFFFF' if T not in ('matrix',) else '#0A0A0A'
    mx, my = (0, 0) if PH is None else ((40, 34), (52, 44), (42, 58), (54, 68), (42, 80), (54, 52))[PH % 6]
    mx, my = (mx - 70, my - 70) if PH is not None else (0, 0)   # 돋보기가 문제지 위를 훑는다
    b += f'<g transform="translate({mx} {my})">'
    b += (f'<g><path d="M86,86 L114,114" stroke="{ink}" stroke-width="{d.sw*3.4}" stroke-linecap="round"/>'
          f'<path d="M86,86 L114,114" stroke="{P["a1"] if T not in ("new", "matrix") else "#808080"}" stroke-width="{d.sw*2}" stroke-linecap="round"/></g>')
    b += d.circ(70, 70, 26, 'url(#mt)') + d.circ(70, 70, 19, lens_fill, ink, d.sw * .7)
    b += f'<circle cx="70" cy="70" r="19" fill="{P["a4"]}" fill-opacity="{.18 if T not in ("new", "win", "matrix") else 0}"/>'
    b += d.line(58, 66, 82, 66, ln, 3) + d.line(58, 75, 76, 75, ln, 3)
    b += d.path('M60,60 Q62,54 68,53', stroke='#FFFFFF' if T != 'new' else '#FFFFFF', w=3)
    b += '</g>'
    I['18'] = b

    # 19 정비 기출 노트(외부 사이트): 초록 표지 노트 + 렌치 + 바깥으로 화살표
    green = {'win': '#008000', 'new': '#FFFFFF', 'matrix': '#1C1C1C'}.get(T, '#3E9B5F' if T != 'nature' else '#5E8C3A')
    b = d.rect(18, 12, 70, 92, fill=green) + d.rect(18, 12, 12, 92, fill=P['paper'][1], rx=min(P['rx'], 3))
    b += d.rect(38, 24, 42, 20, fill='url(#pp)', rx=min(P['rx'], 3), sw=2.4) + d.line(44, 31, 74, 31, ink, 2.2) + d.line(44, 37, 66, 37, ink, 2.2)
    b += (f'<g transform="rotate(-40 58 74)"><rect x="54" y="60" width="9" height="34" rx="3" fill="url(#mt)" stroke="{ink}" stroke-width="{d.sw*.8}"/>'
          f'<path d="M48,62 a11,11 0 1 1 20,0 l-4,-1 l0,-8 l-8,0 l0,8Z" fill="url(#mt)" stroke="{ink}" stroke-width="{d.sw*.8}" stroke-linejoin="round"/></g>')
    b += d.rect(80, 80, 36, 36, fill='url(#pp)', rx=min(P['rx'], 6)) + d.path('M90,106 L106,90 M95,90 L106,90 L106,101', stroke=ink, w=d.sw + .5)
    I['19'] = b

    # 20 계산기: 몸체 + 표시창(숫자) + 4x4 단추, '=' 단추는 강조색
    body = {'win': '#C0C0C0', 'new': '#FFFFFF', 'matrix': '#1C1C1C'}.get(T, 'url(#pp)')
    b = d.rect(22, 8, 84, 112, fill=body, rx=min(P['rx'], 10))
    scr = {'new': '#FFFFFF', 'matrix': '#0A0A0A', 'win': '#9CB08A'}.get(T, '#CFE3D0')
    b += d.rect(32, 18, 64, 24, fill=scr, rx=min(P['rx'], 4), sw=2)
    b += d.text(90, 37, '123', 15, ink, anchor='end')
    for r in range(4):
        for c in range(4):
            x, y = 32 + c * 17, 50 + r * 17
            hot = (r, c) == (3, 3)
            op = c == 3 and not hot
            f = P['a1'] if hot and T not in ('new', 'matrix') else (P['a2'] if op and T not in ('new', 'matrix') else ('url(#mt)' if T not in ('new', 'matrix') else ('#000000' if hot else '#FFFFFF')))
            b += d.rect(x, y, 13, 13, fill=f, rx=min(P['rx'], 3), sw=1.6)
    I['20'] = b

    # 21 CarLab(외부 사이트): 실험 플라스크(액체·기포) + 앞에 작은 자동차 + 바깥으로 화살표
    liq = {'win': '#00FFFF', 'new': '#FFFFFF', 'matrix': '#00FF41'}.get(T, P['a2'])
    fl = 'M46,10 L74,10 L74,16 L70,16 L70,40 L96,88 Q100,100 88,100 L32,100 Q20,100 24,88 L50,40 L50,16 L46,16 Z'
    b = d.path(fl, fill='#FFFFFF' if T != 'matrix' else '#0A0A0A', w=d.sw)
    u8 = 0.0 if PH is None else PH / 8
    w1, w2 = 66 + 2.2 * math.sin(math.tau * u8 * 2), 66 - 3 * math.sin(math.tau * u8 * 2)   # 끓는 물 표면
    b += d.path(f'M38,{w1:.1f} Q60,{w2:.1f} 82,{w1:.1f} L96,90 Q99,98 88,98 L32,98 Q21,98 25,90 Z', fill=liq, stroke='none', w=0)
    b += d.path(fl, w=d.sw)
    if PH is None:
        b += d.circ(50, 80, 4, '#FFFFFF', None, 1.6) + d.circ(64, 88, 3, '#FFFFFF', None, 1.4) + d.circ(70, 74, 2.5, '#FFFFFF', None, 1.2)
    else:   # 기포가 끓어오른다
        for bx_, ph_, r_ in ((46, 0.0, 3.6), (58, .33, 3), (68, .6, 4), (77, .15, 2.6), (53, .8, 2.4)):
            yy = 96 - ((u8 + ph_) % 1.0) * 38
            if yy > w1 - 2: b += d.circ(bx_ + 2.5 * math.sin(math.tau * (u8 * 2 + ph_)), yy, r_, '#FFFFFF', None, 1.4)
    b += d.path('M56,20 L56,38', stroke='#FFFFFF', w=3)
    car = {'win': '#FF0000', 'new': '#FFFFFF', 'matrix': '#1C1C1C'}.get(T, P['a1'])
    cdx = 0 if PH is None else 7 * math.sin(math.tau * PH / 8)   # 자동차가 앞뒤로 움직인다
    b += f'<g transform="translate({cdx:.1f} 0)">'
    b += d.path('M10,108 L14,96 Q16,90 24,90 L44,90 Q50,90 54,96 L60,100 Q66,102 66,108 L66,112 L10,112 Z', fill=car)
    b += d.path('M20,96 L24,92 L42,92 L48,98 L20,98 Z', fill='url(#pp)', w=d.sw * .6)
    b += d.circ(22, 113, 6, '#2A2A2A' if T != 'new' else '#FFFFFF') + d.circ(54, 113, 6, '#2A2A2A' if T != 'new' else '#FFFFFF')
    b += '</g>'
    b += d.rect(84, 8, 34, 34, fill='url(#pp)', rx=min(P['rx'], 6)) + d.path('M93,33 L109,17 M98,17 L109,17 L109,28', stroke=ink, w=d.sw + .5)
    I['21'] = b

    # 22 엔진 3D: V8 정면 — 좌우 실린더 뱅크(냉각 핀) + 헤드 커버(볼트) + 가운데 흡기 다기관·스로틀 + 블록·오일팬 + 크랭크 풀리·벨트·발전기 + '3D' 배지
    cover = {'win': '#FF0000', 'new': '#FFFFFF', 'matrix': '#3A3A3A'}.get(T, P['a1'])
    pan = {'win': '#808080', 'new': '#FFFFFF', 'matrix': '#1C1C1C'}.get(T, P['a2'])
    hi = '#FFFFFF' if T not in ('new',) else ink
    px = T in PIXEL   # 32칸 도트 세트는 잔선(배기관·핀·볼트·배지)을 빼고 덩어리만
    mt = '#FFFFFF' if T == 'new' else 'url(#mt)'
    mr = '#FFFFFF' if T == 'new' else 'url(#mr)'
    b = ''
    for k in (() if px else (-1, 1)):   # 배기 매니폴드(뒤)
        b += d.path(f'M{64+k*22},{70} q{k*16},2 {k*20},{20} l{-k*4},{6}', stroke=ink, w=d.sw + 4) + d.path(f'M{64+k*22},{70} q{k*16},2 {k*20},{20} l{-k*4},{6}', stroke='url(#mt)' if T not in ('new', 'matrix') else hi, w=d.sw)
    for k in (-1, 1):
        g = f'<g transform="rotate({k*32} 64 82)">'
        g += d.rect(51, 34, 26, 40, fill=mt, rx=min(P['rx'], 3))
        if not px:   # 실린더 단면 창: 피스톤이 위아래로(좌우 뱅크는 반대 위상)
            yp = 50 + 7 * math.sin(math.tau * (0 if PH is None else PH) / 6 + (0 if k < 0 else math.pi))
            g += d.rect(56, 40, 16, 30, fill=ink, rx=2, sw=0) + d.line(64, yp + 8, 64, 70, '#B8BCC4', 2) + d.rect(57, yp, 14, 9, fill=P['a1'] if T not in ('new', 'matrix') else '#FFFFFF', rx=2, sw=1.4)
        for y in (() if px else (44, 52, 60)): g += d.line(55, y, 73, y, ink, 1.8)
        g += d.rect(46, 20, 36, 16, fill=cover, rx=min(P['rx'], 6))
        if not px:
            g += d.line(52, 28, 76, 28, hi, 1.6)
            for x in (50, 78): g += d.circ(x, 24, 1.9, ink, ink, 0)
        g += '</g>'
        b += g
    b += d.rect(49, 46, 30, 24, fill='url(#p2)', rx=min(P['rx'], 5))
    for x in (() if px else (54, 64, 74)): b += d.line(x, 52, x, 66, ink, 1.6)
    b += d.circ(64, 44, 9, mr) + d.circ(64, 44, 4, ink, ink, 0)
    b += d.path('M30,68 L98,68 L91,100 L37,100 Z', fill=mt)
    b += d.path('M40,100 L88,100 L84,116 L44,116 Z', fill=pan)
    b += f'<path d="M54,81 L86,66 A8,8 0 0 1 96,78 L74,101" fill="none" stroke="{ink}" stroke-width="{d.sw+1.4}" stroke-linejoin="round"/>'
    b += d.circ(91, 72, 8, mr) + d.circ(91, 72, 3, ink, ink, 0)
    b += d.circ(64, 90, 14, mr) + d.circ(64, 90, 9, 'none', ink, 1.6) + d.circ(64, 90, 4, cover, ink, 1.6)
    if not px: b += d.rect(90, 4, 34, 20, fill=ink if T != 'matrix' else '#2A2A2A', rx=min(P['rx'], 6), sw=2) + d.text(107, 19, '3D', 14, '#FFFFFF', anchor='middle')
    I['22'] = b
    # 23 Car Wiki: 펼친 백과사전 — 표지·쪽 가장자리·책갈피 리본, 왼쪽 쪽엔 옆모습 자동차(창·문·헤드램프·바퀴살),
    #    오른쪽 쪽엔 지구본(경위선·대륙)과 엔진 톱니, 위에 CAR WIKI 배너. 도트 세트(win·new·matrix)는 잔선을 빼고 덩어리만.
    #    carwiki(t): t=0 닫힌 책(앞표지) → t=1 펼친 책. 마우스가 가까이 오면 이 프레임들을 이어서 재생해 책이 펼쳐진다
    #    (표지가 책등을 축으로 넘어가며 가로로 줄어든다 → 뒤집힌 뒤엔 왼쪽 쪽 안쪽 면이 늘어난다. 책 전체도 가운데로 이동)
    import math as _m
    px = T in PIXEL
    pg = '#FFFFFF' if T != 'matrix' else '#0A0A0A'
    cover = {'win': '#000080', 'new': '#000000', 'matrix': '#2A2A2A'}.get(T, P['a2'])
    car = {'win': '#FF0000', 'new': '#FFFFFF', 'matrix': '#FFFFFF'}.get(T, P['a1'])   # 올드맥: 흰 자동차 실루엣
    glass = {'win': '#00FFFF', 'new': '#000000', 'matrix': '#0A0A0A'}.get(T, P['a2'])
    tire = {'new': '#000000', 'matrix': '#0A0A0A'}.get(T, '#2A2A2A')
    mr = '#FFFFFF' if T == 'new' else 'url(#mr)'
    coverfg = '#FFFFFF'
    def left_page():   # 펼쳤을 때 왼쪽 쪽(안쪽 면): 최종 좌표(책등 x=64)
        b = d.path('M10,40 Q36,31 62,42 L62,108 Q36,98 10,108 Z', fill=pg)
        if not px:
            b += d.path('M12,111 Q36,102 62,112', stroke=ln, w=2) + d.path('M14,113.5 Q36,105 62,114.5', stroke=ln, w=1.2)
            b += d.line(14, 48, 40, 46.5, ln, 2.2) + d.line(14, 53, 33, 52, ln, 1.8)
        if px:   # 32칸 도트에서도 읽히게: 지붕을 높이고 창을 크게, 바퀴를 크게
            b += d.path('M13,97 L13,85 Q13,81 18,80 L24,79 L30,67 Q32,63 37,63 L49,63 Q54,63 56,67 L61,79 Q62,81 62,85 L62,97 Z', fill=car, w=d.sw + 1.6)
            b += d.path('M30,78 L34,67 L41,67 L41,78 Z', fill=glass, w=d.sw * .5) + d.path('M44,78 L44,67 L50,67 L55,78 Z', fill=glass, w=d.sw * .5)
            for cx in (25, 51):
                b += d.circ(cx, 97, 8.5, tire, ink, 2) + d.circ(cx, 97, 3.6, '#FFFFFF', ink, 1.2)
        else:
            b += d.path('M14,94 L14,86 Q14,82 19,81 L25,80 L30,71 Q32,68 37,68 L48,68 Q53,68 55,72 L60,80 Q61,82 61,86 L61,94 Z', fill=car)
            b += d.path('M31,79 L34,72 L40,72 L40,79 Z', fill=glass, w=d.sw * .5) + d.path('M43,79 L43,72 L49,72 L53,79 Z', fill=glass, w=d.sw * .5)
            b += d.line(41.5, 72, 41.5, 92, ink, 1.4) + d.line(36, 83, 39, 83, ink, 1.8)
            b += d.circ(58.5, 85, 2.3, P['a3'], ink, 1) + d.rect(13, 83, 3.5, 5, fill=P['no'], rx=1, sw=1)
            b += d.path('M20,80 L34,71.5', stroke='#FFFFFF', w=1.4) if T != 'new' else ''
            for cx in (25, 50):
                b += d.circ(cx, 94, 7.2, tire, ink, 1.4) + d.circ(cx, 94, 4.2, mr, ink, 1.2)
                for a in range(5):
                    b += d.line(cx, 94, cx + 4 * _m.cos(_m.radians(a * 72 - 90)), 94 + 4 * _m.sin(_m.radians(a * 72 - 90)), ink, 1.1)
                b += d.circ(cx, 94, 1.2, ink, ink, 0)
        return b + d.line(11, 101, 62, 101, ln, 1.6)
    def right_page():  # 오른쪽 쪽
        b = d.path('M66,42 Q92,31 118,40 L118,108 Q92,98 66,108 Z', fill=pg)
        if not px:
            b += d.path('M66,112 Q92,102 116,111', stroke=ln, w=2) + d.path('M66,114.5 Q92,105 114,113.5', stroke=ln, w=1.2)
            b += d.path('M80,34 L80,70 L85,64 L90,70 L90,34 Z', fill=P['no'], w=d.sw * .7)   # 책갈피 리본
        gx, gy, gr = 92, 58, 16
        b += d.circ(gx, gy, gr, 'url(#p2)' if T not in ('new', 'matrix') else pg, ink, d.sw * .8)
        b += d.path(f'M{gx-gr},{gy} L{gx+gr},{gy} M{gx},{gy-gr} L{gx},{gy+gr}', stroke=ink, w=d.sw * .5)
        if not px:
            b += d.path(f'M{gx},{gy-gr} Q{gx-11},{gy} {gx},{gy+gr} M{gx},{gy-gr} Q{gx+11},{gy} {gx},{gy+gr}', stroke=ink, w=d.sw * .5)
            b += d.path(f'M{gx-14},{gy-7} Q{gx},{gy-10} {gx+14},{gy-7} M{gx-14},{gy+7} Q{gx},{gy+10} {gx+14},{gy+7}', stroke=ink, w=d.sw * .4)
            b += d.path(f'M{gx-10},{gy-6} q4,-5 9,-1 q2,4 -3,6 q-5,2 -6,-5 z M{gx+3},{gy+2} q6,-3 9,2 q0,6 -6,6 q-5,-3 -3,-8 z', fill=P['ok'], stroke=ink, w=d.sw * .4)
        b += f'<path d="{gear(101, 94, 12, 8.6, 8)}" fill="{mr}" stroke="{ink}" stroke-width="{d.sw * .8}" stroke-linejoin="round"/>' + d.circ(101, 94, 3.6, pg, ink, 1.4)
        if not px:
            b += d.line(71, 82, 88, 82, ln, 2) + d.line(71, 88, 84, 88, ln, 2) + d.line(71, 94, 80, 94, ln, 2)
        return b
    def front_cover():  # 닫힌 책 앞표지(책등 x=36.5, 폭 55): 제목·톱니 문장
        b = d.rect(36.5, 38, 55, 76, fill=cover, rx=min(P['rx'], 5))
        b += d.rect(36.5, 38, 8, 76, fill=ink if T not in ('matrix',) else '#FFFFFF', rx=min(P['rx'], 3), sw=1.6)
        b += d.rect(49, 46, 37, 60, fill='none', rx=2, sw=1.4, stroke=coverfg)
        if px:
            b += d.text(67.5, 74, 'W', 30, coverfg, anchor='middle')
        else:
            b += d.text(67.5, 64, 'CAR', 13, coverfg, anchor='middle', ls=1.5) + d.text(67.5, 80, 'WIKI', 15, coverfg, anchor='middle', ls=1.5)
            b += d.line(54, 86, 81, 86, coverfg, 1.2)
        b += f'<path d="{gear(67.5, 96, 7.5, 5.4, 8)}" fill="{coverfg}" stroke="{ink}" stroke-width="1" stroke-linejoin="round"/>'
        return b
    banner = d.rect(16, 2, 96, 24, fill=ink if T != 'matrix' else '#2A2A2A', rx=min(P['rx'], 7), sw=2) + d.text(64, 22 if px else 20, 'CAR WIKI' if not px else 'WIKI', 14 if not px else 21, '#FFFFFF', anchor='middle', ls=1.2 if not px else 3)
    def carwiki(t):
        e = t * t * (3 - 2 * t)
        c = _m.cos(_m.pi * e)                      # 표지 각도: 1(닫힘) → -1(완전히 넘어감)
        xs = 36.5 + (64 - 36.5) * e                # 책등 위치(닫힌 책은 가운데 놓이게 왼쪽, 펼치면 가운데)
        lw = 55 * max(0.0, -c)                     # 넘어가 보이는 왼쪽 쪽의 폭
        b = d.rect(xs - 4 - lw, 36, (xs + 59) - (xs - 4 - lw), 80, fill=cover, rx=min(P['rx'], 8))   # 뒷표지(바닥판)
        if t >= 0.999:
            b += left_page() + right_page()
        else:
            b += f'<g transform="translate({xs - 64:.2f} 0)">{right_page()}</g>'
        b += d.line(xs, 44, xs, 108, ink, 2.6) if t > 0.3 else ''
        if t < 0.999:
            if c >= 0:
                b += f'<g transform="matrix({c:.4f},0,0,1,{xs - 36.5 * c:.3f},0)">{front_cover()}</g>'
            else:
                sc = -c
                b += f'<g transform="matrix({sc:.4f},0,0,1,{xs - 64 * sc:.3f},0)">{left_page()}</g>'
                b += f'<rect x="{xs - lw:.1f}" y="38" width="{lw:.1f}" height="72" fill="#000" opacity="{0.28 * (1 - sc):.2f}"/>'   # 넘어가는 면의 그늘
        return b + banner
    I['23'] = carwiki(1.0)
    for _i, _t in enumerate((0.0, 0.2, 0.4, 0.6, 0.8)):
        I[f'23f{_i}'] = carwiki(_t)
    return I


# ---------- 테마 소품 (아이콘마다 자리를 골라 얹는다) ----------
def deco(d, n):
    T = d.T
    if T == 'dear':
        spots = {'01': d.sparkle(108, 20, 9) + d.heart(16, 108, 6), '07': d.sparkle(112, 16, 8), '09': d.heart(112, 20, 7), '10': d.sparkle(20, 16, 9),
                 '11': d.heart(108, 106, 7), '12': d.sparkle(18, 20, 9), '13': d.sparkle(18, 104, 8), '14': d.heart(22, 14, 6), '15': d.sparkle(110, 20, 9),
                 '16': d.heart(104, 104, 7), '17': d.sparkle(110, 18, 8), '18': d.sparkle(98, 22, 9) + d.heart(14, 108, 5), '19': d.sparkle(104, 18, 9) + d.heart(12, 106, 5), '20': d.sparkle(112, 14, 8) + d.heart(12, 112, 5), '21': d.heart(104, 104, 6), '22': d.sparkle(16, 18, 9) + d.heart(112, 112, 6)}
        return spots.get(n, '')
    if T == 'coast':
        base = ''
        spots = {'01': d.starfish(16, 100, 11), '07': d.shell(108, 100, 11), '09': d.bubbles(12, 30), '10': d.starfish(110, 108, 9, -70),
                 '11': d.shell(14, 100, 10), '12': d.bubbles(112, 30), '13': d.starfish(104, 104, 10), '14': d.shell(106, 106, 9),
                 '15': d.starfish(110, 18, 10), '16': d.shell(106, 104, 10), '17': d.starfish(108, 106, 10), '18': d.bubbles(102, 34) + d.shell(16, 104, 9), '19': d.starfish(14, 104, 10), '20': d.shell(112, 110, 9), '21': d.bubbles(100, 60), '22': d.starfish(16, 108, 10) + d.bubbles(14, 40)}
        return (base, spots.get(n, ''))
    if T == 'nature':
        spots = {'01': d.sprig(18, 112), '07': d.sprig(110, 112, 1, True) + d.ladybug(28, 18), '09': d.acorn(110, 28), '10': d.sprig(64, 116, .9),
                 '11': d.sprig(112, 112, 1, True), '12': d.sprig(16, 112), '13': d.ladybug(104, 108), '14': d.sprig(110, 116, .9, True),
                 '15': d.acorn(110, 20) + d.leaf(20, 24, 16, -150, d.P['a4']), '16': d.sprig(112, 30, .8, True), '17': d.sprig(18, 116, .9) + d.acorn(110, 108),
                 '18': d.sprig(14, 112, .9) + d.ladybug(100, 20), '19': d.sprig(12, 110, .9) + d.acorn(104, 20), '20': d.ladybug(112, 16), '21': d.sprig(100, 112, .8), '22': d.sprig(16, 116, .9) + d.acorn(112, 108)}
        return spots.get(n, '')
    if T == 'reel':
        spots = {'01': d.tape(4, 96, 70, -18) + d.splat(108, 18, 7, 1), '07': d.splat(104, 104, 9, 2), '09': d.tape(0, 6, 60, -16),
                 '10': d.splat(18, 110, 7, 3), '11': d.splat(104, 112, 6, 4), '12': d.tape(64, 4, 64, 14), '13': d.splat(100, 18, 8, 5),
                 '14': d.tape(2, 4, 58, -14), '15': d.splat(28, 18, 7, 6), '16': d.tape(60, 106, 66, -10), '17': d.splat(110, 18, 7, 7),
                 '18': d.splat(108, 22, 7, 8) + d.tape(2, 104, 64, -12), '19': d.tape(60, 2, 66, 12) + d.splat(14, 108, 7, 9), '20': d.splat(112, 110, 7, 8), '21': d.splat(104, 108, 6, 8), '22': d.tape(0, 100, 62, -14) + d.splat(112, 106, 8, 11)}
        return spots.get(n, '')
    if T == 'matrix':
        rnd = random.Random(int(n[:2]))
        rain = ''.join(f'<text x="{8+c*14}" y="{14+rnd.randint(0,90)}" font-family="monospace" font-size="9" fill="#FFFFFF" opacity="{rnd.uniform(.25,.6):.2f}">{rnd.choice("01アイウエオカキクケコｱｲｳ")}</text>' for c in range(8))
        return rain
    return ''


def light3d(T):
    """햇빛(왼쪽 위, LIGHT) 기준 3D 마감. 해안가=모래 알갱이·물빛 일렁임·푸른 그림자, 자연=나뭇결·나뭇잎 사이 햇살·갈색 그림자"""
    az = math.degrees(math.atan2(LIGHT[1], LIGHT[0])) % 360          # 225 = 왼쪽 위
    sx, sy = -LIGHT[0] * 9, -LIGHT[1] * 9                             # 그림자는 빛 반대쪽
    if T == 'coast':
        shc, sho, sun, spec = '#16475A', .42, '#FFF4D6', '#FFFFFF'
        tex = ('<feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="2" seed="3"/>'
               '<feColorMatrix values="0 0 0 0 .55  0 0 0 0 .45  0 0 0 0 .30  0 0 0 1.6 -.85"/>')             # 모래 알갱이
        glow = ('<feTurbulence type="turbulence" baseFrequency=".045 .07" numOctaves="2" seed="11"/>'
                '<feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 .95  0 0 0 -16 2.2"/>')                     # 물빛 일렁임(밝은 실선)
        glow_op = .22
    else:
        shc, sho, sun, spec = '#2A1C0C', .5, '#FFE9B8', '#FFF6D8'
        tex = ('<feTurbulence type="fractalNoise" baseFrequency=".012 .55" numOctaves="3" seed="5"/>'
               '<feColorMatrix values="0 0 0 0 .32  0 0 0 0 .20  0 0 0 0 .08  0 0 0 1.9 -.7"/>')               # 나뭇결
        glow = ('<feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="21"/>'
                '<feColorMatrix values="0 0 0 0 1  0 0 0 0 .93  0 0 0 0 .72  0 0 0 7 -3.6"/>')                   # 잎 사이 햇살 얼룩
        glow_op = .26
    f = f'''<defs>
<filter id="cast" x="-30%" y="-30%" width="170%" height="170%"><feColorMatrix in="SourceAlpha" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="a"/>
 <feOffset dx="{sx:.1f}" dy="{sy:.1f}"/><feGaussianBlur stdDeviation="4.2"/><feFlood flood-color="{shc}" flood-opacity="{sho}"/><feComposite in2="SourceGraphic" operator="in"/></filter>
<filter id="ao" x="-20%" y="-20%" width="140%" height="140%"><feOffset in="SourceAlpha" dx="{sx*.2:.1f}" dy="{sy*.25:.1f}"/><feGaussianBlur stdDeviation="1.3" result="o"/><feFlood flood-color="{shc}" flood-opacity=".55"/><feComposite in2="o" operator="in"/></filter>
<filter id="thick" x="-10%" y="-10%" width="130%" height="130%"><feMorphology in="SourceAlpha" operator="dilate" radius=".6"/><feOffset dx="{sx*.22:.1f}" dy="{sy*.26:.1f}" result="t"/>
 <feFlood flood-color="{shc}" flood-opacity=".75"/><feComposite in2="t" operator="in"/></filter>
<filter id="lit" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB">
 <feGaussianBlur in="SourceAlpha" stdDeviation="2.2" result="bump"/>
 <feDiffuseLighting in="bump" surfaceScale="5" diffuseConstant="1.15" lighting-color="{sun}" result="dif"><feDistantLight azimuth="{az:.0f}" elevation="48"/></feDiffuseLighting>
 <feSpecularLighting in="bump" surfaceScale="5" specularConstant=".75" specularExponent="22" lighting-color="{spec}" result="spc"><feDistantLight azimuth="{az:.0f}" elevation="38"/></feSpecularLighting>
 <feComposite in="SourceGraphic" in2="dif" operator="arithmetic" k1="1.22" k2="0" k3="0" k4="0" result="lit"/>
 <feComposite in="spc" in2="SourceAlpha" operator="in" result="spi"/>
 <feComposite in="lit" in2="spi" operator="arithmetic" k1="0" k2="1" k3=".55" k4="0" result="l2"/>
 <feComposite in="l2" in2="SourceAlpha" operator="in"/></filter>
<filter id="tex" x="0" y="0" width="100%" height="100%">{tex}<feComposite in2="SourceAlpha" operator="in"/></filter>
<filter id="glw" x="0" y="0" width="100%" height="100%">{glow}<feComposite in2="SourceAlpha" operator="in"/></filter>
</defs>'''
    return (f + '<use href="#ic" filter="url(#cast)"/><use href="#ic" filter="url(#thick)"/><use href="#ic" filter="url(#ao)" opacity=".6"/>'
            '<use href="#ic" filter="url(#lit)"/>'
            f'<use href="#ic" filter="url(#tex)" opacity=".55"/><use href="#ic" filter="url(#glw)" opacity="{glow_op}"/>')


def svg_for(T, n):
    P = PAL[T]
    d = D(P, T)
    global PH
    PH = int(n[3:]) if len(n) > 2 and n[:2] != '23' else None
    if PH is not None: n = n[:2]
    body = icons(d)[n]
    dec = deco(d, n)
    under, over = ('', dec) if not isinstance(dec, tuple) else dec
    if T == 'dear':   # 스티커: 같은 그림을 흰색 굵은 테두리로 한 번 더 깐다
        sticker = body.replace(f'stroke="{P["ink"]}"', 'stroke="#FFFFFF"').replace('stroke-width="', 'stroke-width="9" data-w="')
        g = f'<g filter="url(#sh)"><g opacity="1">{sticker}</g>{body}</g>{over}'
    elif T == 'matrix':  # 검은 판 + 흰 선 + 빛 번짐 + 스캔라인
        lines = ''.join(f'<rect x="0" y="{y}" width="128" height="1.4" fill="#000" opacity=".35"/>' for y in range(0, 128, 4))
        g = f'<rect x="2" y="2" width="124" height="124" fill="#000"/>{over}<g filter="url(#glow)">{body}</g>{lines}<rect x="2" y="2" width="124" height="124" fill="none" stroke="#FFFFFF" stroke-width="2.5" opacity=".7"/>'
    elif T in ('coast', 'nature'):
        # 받침(테두리 판) 없이 물건 자체를 입체로: 햇빛 음영(확산+반사광) + 재질 질감 + 두께 + 바닥 그림자
        g = f'<defs><g id="ic"><g transform="translate(62 60) scale(.9) translate(-64 -64)">{body}{over}</g></g></defs>' + light3d(T)
    elif P['shadow']:
        g = f'{under}<g filter="url(#sh)">{body}</g>{over}'
    else:
        g = f'{under}{body}{over}'
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">{defs(P, T)}{g}</svg>'


# ---------- 렌더 + 도트 마감 ----------
VGA = [(0, 0, 0), (128, 0, 0), (0, 128, 0), (128, 128, 0), (0, 0, 128), (128, 0, 128), (0, 128, 128), (192, 192, 192),
       (128, 128, 128), (255, 0, 0), (0, 255, 0), (255, 255, 0), (0, 0, 255), (255, 0, 255), (0, 255, 255), (255, 255, 255)]


def render(svg_text, tmp, name):
    sp = os.path.join(tmp, name + '.svg')
    pp = os.path.join(tmp, name + '.png')
    open(sp, 'w').write(svg_text)
    for attempt in range(3):   # 크롬이 가끔 강제 종료되면 다시 시도
        r = subprocess.run([CHROME, '--headless=new', '--disable-gpu', '--hide-scrollbars', '--default-background-color=00000000',
                    '--window-size=128,128', '--force-device-scale-factor=2', f'--screenshot={pp}', 'file://' + sp],
                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        if r.returncode == 0 and os.path.exists(pp): break
    return Image.open(pp).convert('RGBA')


# 윈95 16색(VGA)에서 같은 색의 어두운 짝·밝은 짝 (픽셀 음영을 16색 안에서만 낸다)
_V = {(255,255,255):'W',(192,192,192):'S',(128,128,128):'G',(0,0,0):'K',(255,0,0):'R',(128,0,0):'r',(0,255,0):'L',(0,128,0):'l',
      (255,255,0):'Y',(128,128,0):'y',(0,0,255):'B',(0,0,128):'b',(255,0,255):'F',(128,0,128):'f',(0,255,255):'A',(0,128,128):'a'}
_C = {v: k for k, v in _V.items()}
_DARK = dict(W='S', S='G', G='K', K='K', R='r', r='K', L='l', l='K', Y='y', y='K', B='b', b='K', F='f', f='K', A='a', a='K')
_LIGHT = dict(W='W', S='W', G='S', K='G', R='W', r='R', L='W', l='L', Y='W', y='Y', B='A', b='B', F='W', f='F', A='W', a='A')


def win_depth(im):
    """윈95 아이콘을 64픽셀 격자에서 입체로: 16색 양자화 → 두께(오른쪽 아래로 2겹 밀어낸 짙은 층) → 테두리 →
    왼쪽 위 빛(밝은 짝 + 체커 디더) / 오른쪽 아래 그늘(어두운 짝 + 체커 디더). 그림자는 화면에서 마우스 따라 CSS로 낸다."""
    N, M = 64, 58                                   # 58픽셀로 그리고 두께·테두리 자리를 남긴다
    small = im.resize((M, M), Image.LANCZOS)
    rgb = Image.new('RGB', small.size, (255, 255, 255)); rgb.paste(small, mask=small.split()[3])
    pal = Image.new('P', (1, 1)); pal.putpalette(sum(VGA, ()) + (0, 0, 0) * (256 - 16))
    q = rgb.quantize(palette=pal, dither=Image.Dither.NONE).convert('RGB')
    a = small.split()[3].point(lambda v: 255 if v > 110 else 0)
    ox, oy = 2, 1
    col = [[None] * N for _ in range(N)]
    for y in range(M):
        for x in range(M):
            if a.getpixel((x, y)): col[y + oy][x + ox] = _V.get(q.getpixel((x, y)), 'K')
    op = lambda x, y: 0 <= x < N and 0 <= y < N and col[y][x] is not None
    out = [[None] * N for _ in range(N)]
    # 1) 두께 층: 오른쪽 아래로 2픽셀, 바로 뒤는 어두운 짝, 그 뒤는 검정
    for d, f in ((2, lambda c: 'K'), (1, lambda c: _DARK[_DARK[c]] if _DARK[c] != 'K' else 'K')):
        for y in range(N):
            for x in range(N):
                if op(x - d, y - d) and not op(x, y): out[y][x] = f(col[y - d][x - d])
    # 2) 본체 + 빛·그늘 (체커 디더로 두 줄 띠)
    for y in range(N):
        for x in range(N):
            c = col[y][x]
            if c is None: continue
            ck = (x + y) % 2 == 0
            if not op(x - 1, y) or not op(x, y - 1): c = _LIGHT[c]
            elif not op(x + 1, y) or not op(x, y + 1): c = _DARK[c]
            elif (not op(x - 2, y - 2)) and ck: c = _LIGHT[c]
            elif (not op(x + 2, y + 2) or not op(x + 3, y + 3)) and ck: c = _DARK[c]
            out[y][x] = c
    # 3) 바깥 테두리: 덩어리 둘레 1픽셀 검정 (왼쪽 위는 빛이 닿아 짙은 회색)
    filled = lambda x, y: 0 <= x < N and 0 <= y < N and out[y][x] is not None
    edge = []
    for y in range(N):
        for x in range(N):
            if out[y][x] is None and any(filled(x + dx, y + dy) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                edge.append((x, y, 'G' if (filled(x + 1, y) or filled(x, y + 1)) and not (filled(x - 1, y) or filled(x, y - 1)) else 'K'))
    for x, y, c in edge: out[y][x] = c
    res = Image.new('RGBA', (N, N), (0, 0, 0, 0))
    for y in range(N):
        for x in range(N):
            if out[y][x]: res.putpixel((x, y), _C[out[y][x]] + (255,))
    return res


def pixelize(im, T, size=32):
    if T == 'win': return win_depth(im)
    small = im.resize((size, size), Image.LANCZOS)
    a = small.split()[3].point(lambda v: 255 if v > 110 else 0)
    rgb = Image.new('RGB', small.size, (255, 255, 255))
    rgb.paste(small, mask=small.split()[3])
    if T == 'win':
        pal = Image.new('P', (1, 1)); pal.putpalette(sum(VGA, ()) + (0, 0, 0) * (256 - 16))
        q = rgb.quantize(palette=pal, dither=Image.Dither.NONE).convert('RGB')
    elif T == 'new':
        q = rgb.convert('L').point(lambda v: 255 if v > 150 else 0).convert('RGB')   # 1비트 (디더 없이 또렷하게)
    else:  # matrix: 밝기 4단계
        q = rgb.convert('L').point(lambda v: min(255, (v // 64) * 85 + (40 if v > 20 else 0))).convert('RGB')
    out = q.convert('RGBA'); out.putalpha(a)
    return out.resize((64, 64), Image.NEAREST)


def main(sets):
    tmp = tempfile.mkdtemp(prefix='icons-')
    for T in sets:
        for n in ([x for x in NUMS if x in os.environ['ONLY'].split(',')] if os.environ.get('ONLY') else NUMS):
            im = render(svg_for(T, n), tmp, f'{T}-{n}')
            if T in PIXEL:
                im = pixelize(im, T)
            else:
                im = im.resize((128, 128), Image.LANCZOS)
            im.save(os.path.join(OUT, f'{T}-{n}.png'))
        print(T, 'ok')


if __name__ == '__main__':
    main(sys.argv[1:] or ['dear', 'coast', 'nature', 'reel', 'win', 'new'])  # 매트릭스는 예전 도트(build_desk_icons.py) 유지
