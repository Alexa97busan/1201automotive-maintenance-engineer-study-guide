"""외부평가 모의고사(ext1) 그림 문항 4개를 SVG로 그려 JPG로 저장 (원본 PDF에 그림이 없어 직접 작도)."""
import math, os, subprocess, tempfile
from PIL import Image
OUT = 'assets/exam/ext1'
CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
FONT = "font-family='Apple SD Gothic Neo, Malgun Gothic, sans-serif'"
INK, MUTE = '#1F2328', '#6B7280'

def svg(w, h, body):
    return f"<svg xmlns='http://www.w3.org/2000/svg' width='{w}' height='{h}' viewBox='0 0 {w} {h}' {FONT}><rect width='100%' height='100%' fill='#FFFFFF'/>{body}</svg>"

def arrow(x1, y1, x2, y2, c, w=3):
    a = math.atan2(y2 - y1, x2 - x1); L = 12
    p = f'{x2},{y2} {x2 - L*math.cos(a-.4):.1f},{y2 - L*math.sin(a-.4):.1f} {x2 - L*math.cos(a+.4):.1f},{y2 - L*math.sin(a+.4):.1f}'
    return f"<line x1='{x1}' y1='{y1}' x2='{x2}' y2='{y2}' stroke='{c}' stroke-width='{w}' stroke-linecap='round'/><polygon points='{p}' fill='{c}'/>"

def rot_arc(cx, cy, rx, ry, c, lab, lx, ly):
    return (f"<path d='M{cx-rx},{cy} A{rx},{ry} 0 1,0 {cx+rx*.7},{cy-ry*.7}' fill='none' stroke='{c}' stroke-width='2.4' stroke-dasharray='6 4'/>"
            + arrow(cx+rx*.55, cy-ry*.85, cx+rx*.72, cy-ry*.68, c, 2.4)
            + f"<text x='{lx}' y='{ly}' font-size='17' font-weight='700' fill='{c}'>{lab}</text>")

def fig_axes():
    w, h = 720, 400
    b = "<defs><linearGradient id='car' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#E9EEF3'/><stop offset='1' stop-color='#AEB9C4'/></linearGradient></defs>"
    # 차체(3/4 측면 단순화)
    b += "<ellipse cx='360' cy='300' rx='230' ry='26' fill='#000' opacity='.10'/>"
    b += "<path d='M170,270 L190,220 L280,200 L330,150 L470,150 L540,205 L585,220 L590,270 Z' fill='url(#car)' stroke='#4B5563' stroke-width='2.5' stroke-linejoin='round'/>"
    b += "<path d='M345,160 L460,160 L515,205 L300,205 Z' fill='#CFE3F3' stroke='#4B5563' stroke-width='2'/><line x1='405' y1='160' x2='405' y2='205' stroke='#4B5563' stroke-width='2'/>"
    for x in (245, 515): b += f"<circle cx='{x}' cy='272' r='30' fill='#2B2F33'/><circle cx='{x}' cy='272' r='13' fill='#C7CDD3'/>"
    cx, cy = 380, 215
    # 축
    b += arrow(cx, cy, 650, cy + 40, '#C0392B') + "<text x='655' y='268' font-size='20' font-weight='800' fill='#C0392B'>X</text><text x='600' y='290' font-size='13' fill='#C0392B'>(전후축)</text>"
    b += arrow(cx, cy, 250, 120, '#1D6FB8') + "<text x='225' y='112' font-size='20' font-weight='800' fill='#1D6FB8'>Y</text><text x='170' y='132' font-size='13' fill='#1D6FB8'>(좌우축)</text>"
    b += arrow(cx, cy, cx, 45, '#1E8449') + "<text x='390' y='50' font-size='20' font-weight='800' fill='#1E8449'>Z</text><text x='390' y='70' font-size='13' fill='#1E8449'>(수직축)</text>"
    b += f"<circle cx='{cx}' cy='{cy}' r='5' fill='{INK}'/>"
    # 회전 표시
    b += rot_arc(560, 236, 34, 16, '#C0392B', '롤링', 590, 210)
    b += rot_arc(292, 148, 30, 14, '#1D6FB8', '피칭', 150, 175)
    b += rot_arc(cx, 95, 38, 12, '#1E8449', '요잉', 425, 100)
    b += arrow(110, 250, 110, 190, '#7D3C98', 2.4) + arrow(110, 250, 110, 310, '#7D3C98', 2.4) + "<text x='80' y='335' font-size='15' font-weight='700' fill='#7D3C98'>바운싱</text>"
    return w, h, b

def fig_afr():
    w, h = 720, 420; L, R, T, B = 80, 660, 40, 350
    X = lambda v: L + (v - 9) / (19 - 9) * (R - L)
    b = f"<rect x='{X(14.2)}' y='{T}' width='{X(15.2)-X(14.2)}' height='{B-T}' fill='#F1C40F' opacity='.18'/>"
    for v in range(10, 20): b += f"<line x1='{X(v)}' y1='{B}' x2='{X(v)}' y2='{B+6}' stroke='{INK}'/><text x='{X(v)}' y='{B+24}' font-size='14' text-anchor='middle' fill='{INK}'>{v}</text>"
    b += f"<line x1='{L}' y1='{B}' x2='{R}' y2='{B}' stroke='{INK}' stroke-width='2'/><line x1='{L}' y1='{T}' x2='{L}' y2='{B}' stroke='{INK}' stroke-width='2'/>"
    b += f"<text x='{(L+R)/2}' y='{B+50}' font-size='15' text-anchor='middle' fill='{INK}'>공연비 (공기 : 연료)</text><text x='{X(14.7)}' y='{T-10}' font-size='13' text-anchor='middle' fill='#9A7D0A'>이론공연비 14.7</text>"
    b += f"<text x='30' y='{(T+B)/2}' font-size='15' fill='{INK}' transform='rotate(-90 30 {(T+B)/2})' text-anchor='middle'>배출량</text>"
    def curve(f, c, lab, lv):
        pts = ' '.join(f'{X(v):.1f},{B - f(v)*(B-T):.1f}' for v in [9 + i*0.05 for i in range(201)])
        y = B - f(lv) * (B - T)
        return f"<polyline points='{pts}' fill='none' stroke='{c}' stroke-width='3.2' stroke-linejoin='round'/><text x='{X(lv)+8}' y='{y-8:.0f}' font-size='17' font-weight='800' fill='{c}'>{lab}</text>"
    co = lambda v: max(.03, .92 / (1 + math.exp((v - 13.3) * 1.5)) + .03)
    hc = lambda v: .55 / (1 + math.exp((v - 12.2) * 1.2)) + .14 + .55 / (1 + math.exp(-(v - 17.6) * 2.2))
    nox = lambda v: .06 + .78 * math.exp(-((v - 15.6) / 1.35) ** 2)
    b += curve(co, '#2E86C1', 'CO', 10.2) + curve(hc, '#239B56', 'HC', 18.2) + curve(nox, '#C0392B', 'NOx', 15.8)
    b += f"<text x='{X(10.5)}' y='{B-12}' font-size='13' fill='{MUTE}'>← 농후</text><text x='{X(17.6)}' y='{B-12}' font-size='13' fill='{MUTE}'>희박 →</text>"
    return w, h, b

def fig_wave():
    w, h = 760, 380; L = 150
    rows = [('IG2', 80), ('와셔 S/W', 170), ('와이퍼 로우 출력', 260)]
    b = ''
    for lab, y in rows:
        b += f"<text x='{L-14}' y='{y+5}' font-size='15' text-anchor='end' font-weight='700' fill='{INK}'>{lab}</text><text x='{L+2}' y='{y-30}' font-size='11' fill='{MUTE}'>ON</text><text x='{L+2}' y='{y+16}' font-size='11' fill='{MUTE}'>OFF</text>"
    hi = lambda y: y - 26
    b += f"<polyline points='{L},{rows[0][1]} {L+20},{rows[0][1]} {L+20},{hi(rows[0][1])} 740,{hi(rows[0][1])}' fill='none' stroke='{INK}' stroke-width='2.6'/>"
    a, a2, c = 230, 340, 560   # 와셔 ON, (ON+0.56s), 와셔 OFF
    y = rows[1][1]
    b += f"<polyline points='{L},{y} {a},{y} {a},{hi(y)} {c},{hi(y)} {c},{y} 740,{y}' fill='none' stroke='#1D6FB8' stroke-width='2.6'/>"
    t3, t4 = a2 + 55, c + 150
    y = rows[2][1]
    b += f"<polyline points='{L},{y} {t3},{y} {t3},{hi(y)} {t4},{hi(y)} {t4},{y} 740,{y}' fill='none' stroke='#C0392B' stroke-width='2.6'/>"
    def dim(x1, x2, yy, lab):
        return (f"<line x1='{x1}' y1='{yy}' x2='{x2}' y2='{yy}' stroke='{MUTE}' stroke-width='1.4' marker-start='url(#m)' marker-end='url(#m)'/>"
                f"<text x='{(x1+x2)/2}' y='{yy-6}' font-size='14' font-weight='700' text-anchor='middle' fill='{INK}'>{lab}</text>")
    b = "<defs><marker id='m' viewBox='0 0 10 10' refX='5' refY='5' markerWidth='6' markerHeight='6' orient='auto-start-reverse'><path d='M0,0 L10,5 L0,10 Z' fill='#6B7280'/></marker></defs>" + b
    for x in (a, a2, t3, c, t4): b += f"<line x1='{x}' y1='40' x2='{x}' y2='300' stroke='#9CA3AF' stroke-width='1' stroke-dasharray='4 4'/>"
    b += dim(a, a + 55, 125, 'T1') + dim(a, a2, 205, 'T2') + dim(a2, t3, 300, 'T3') + dim(c, t4, 300, 'T4')
    b += f"<text x='{L}' y='350' font-size='14' fill='{INK}'>T1: 0.16초 &#160; T2: 0.56초 &#160; T3: 0.3초 &#160; T4: 3±0.3초</text>"
    return w, h, b

def fig_lamps():
    # 계기판 경고등 15개(번호 붙은 아이콘). 2=엔진, 5=ABS, 13=BRAKE 는 정답이므로 모양만 그린다.
    w, h = 760, 400
    b = "<rect x='20' y='20' width='720' height='360' rx='28' fill='#14181C'/>"
    AMB, RED, GRN = '#F5A623', '#E74C3C', '#2ECC71'
    def lamp(i, x, y, icon):
        return f"<g transform='translate({x} {y})'>{icon}</g><text x='{x}' y='{y+52}' font-size='15' font-weight='700' text-anchor='middle' fill='#E5E7EB'>{i}</text>"
    I = {}
    I[1] = f"<circle r='20' fill='none' stroke='{RED}' stroke-width='3'/><text y='7' font-size='20' font-weight='900' text-anchor='middle' fill='{RED}'>!</text>"
    I[2] = f"<path d='M-22,-6 h8 v-6 h14 v4 h8 v-4 h6 v8 h6 v-4 h4 v16 h-4 v-4 h-6 v10 h-26 l-6,-6 h-4 Z' fill='{AMB}'/>"   # 엔진
    I[3] = f"<path d='M-8,-18 h16 v8 h-4 v14 a10,10 0 1,1 -8,0 v-14 h-4 Z' fill='none' stroke='{RED}' stroke-width='3'/><path d='M-20,14 q5,-4 10,0 t10,0 t10,0 t10,0' fill='none' stroke='{RED}' stroke-width='2.4'/>"  # 수온
    I[4] = f"<path d='M-22,4 l10,-8 h22 l4,-6 h6 l-2,8 l-6,8 h-30 Z' fill='{RED}'/><path d='M14,8 q2,6 0,8' stroke='{RED}' stroke-width='3' fill='none'/>"   # 오일
    I[5] = f"<circle r='20' fill='none' stroke='{AMB}' stroke-width='3'/><path d='M-27,-12 a30,30 0 0,0 0,24 M27,-12 a30,30 0 0,1 0,24' fill='none' stroke='{AMB}' stroke-width='3'/><text y='6' font-size='14' font-weight='900' text-anchor='middle' fill='{AMB}'>ABS</text>"
    I[6] = f"<rect x='-20' y='-12' width='40' height='26' rx='3' fill='none' stroke='{RED}' stroke-width='3'/><path d='M-14,-12 v-5 h6 v5 M8,-12 v-5 h6 v5' stroke='{RED}' stroke-width='3' fill='none'/><text x='-10' y='6' font-size='14' font-weight='900' text-anchor='middle' fill='{RED}'>-</text><text x='10' y='7' font-size='14' font-weight='900' text-anchor='middle' fill='{RED}'>+</text>"  # 충전
    I[7] = f"<circle cx='-6' cy='-12' r='5' fill='{RED}'/><path d='M-8,-4 l-6,18 M-2,-2 l14,8 M-10,4 h14 l4,12' stroke='{RED}' stroke-width='4' fill='none' stroke-linecap='round'/>"   # 안전벨트 단순
    I[8] = f"<path d='M-16,10 a16,16 0 1,1 32,0' fill='none' stroke='{AMB}' stroke-width='3'/><path d='M-20,14 h40' stroke='{AMB}' stroke-width='3'/><text y='8' font-size='16' font-weight='900' text-anchor='middle' fill='{AMB}'>!</text>"  # TPMS
    I[9] = f"<path d='M0,-20 l18,10 v14 q0,12 -18,18 q-18,-6 -18,-18 v-14 Z' fill='none' stroke='{AMB}' stroke-width='3'/><text y='8' font-size='14' font-weight='900' text-anchor='middle' fill='{AMB}'>VDC</text>"
    I[10] = f"<path d='M-14,-6 a14,14 0 0,1 28,0 v10 h-28 Z' fill='none' stroke='{GRN}' stroke-width='3'/><path d='M-20,6 l-6,6 M20,6 l6,6 M0,-24 v-6' stroke='{GRN}' stroke-width='3'/>"
    I[11] = f"<path d='M-22,-4 q22,-14 44,0 l-6,14 h-32 Z' fill='none' stroke='{AMB}' stroke-width='3'/><path d='M-12,-10 v-8 M12,-10 v-8' stroke='{AMB}' stroke-width='3'/>"
    I[12] = f"<circle cy='-8' r='7' fill='{RED}'/><path d='M-12,16 q12,-18 24,0' fill='{RED}'/><circle cx='12' cy='-4' r='9' fill='none' stroke='{RED}' stroke-width='3'/>"   # 에어백 단순
    I[13] = f"<circle r='20' fill='none' stroke='{RED}' stroke-width='3'/><path d='M-27,-12 a30,30 0 0,0 0,24 M27,-12 a30,30 0 0,1 0,24' fill='none' stroke='{RED}' stroke-width='3'/><text y='2' font-size='16' font-weight='900' text-anchor='middle' fill='{RED}'>!</text><text y='16' font-size='8' font-weight='800' text-anchor='middle' fill='{RED}'>BRAKE</text>"
    I[14] = f"<path d='M-20,0 q20,-22 40,0 q-20,22 -40,0 Z' fill='none' stroke='{GRN}' stroke-width='3'/><circle r='6' fill='{GRN}'/>"
    I[15] = f"<rect x='-16' y='-12' width='32' height='24' rx='4' fill='none' stroke='{AMB}' stroke-width='3'/><path d='M-8,-4 h16 M-8,4 h10' stroke='{AMB}' stroke-width='3'/>"
    k = 1
    for r in range(3):
        for c in range(5):
            b += lamp(k, 110 + c*135, 85 + r*110, I[k]); k += 1
    return w, h, b

def render(name, f):
    w, h, body = f()
    with tempfile.TemporaryDirectory() as d:
        sp, pp = os.path.join(d, 'a.svg'), os.path.join(d, 'a.png')
        open(sp, 'w').write(svg(w, h, body))
        for _ in range(3):
            r = subprocess.run([CHROME, '--headless=new', '--disable-gpu', '--hide-scrollbars', f'--window-size={w},{h}', '--force-device-scale-factor=2', f'--screenshot={pp}', 'file://' + sp], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            if r.returncode == 0 and os.path.exists(pp): break
        Image.open(pp).convert('RGB').save(f'{OUT}/{name}.jpg', quality=88)

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for n, f in (('q2', fig_axes), ('q10', fig_afr), ('q29', fig_wave), ('q31', fig_lamps)): render(n, f)
    print('ok')
