"""복수극 필름 테마용 벡터 그림 (assets/reel/*.svg)
python3 scripts/build_reel_art.py
- katana.svg  : 가로로 누운 일본도 (강철 칼날·물결 무늬·금 코등이·마름모 감은 검은 손잡이)
- splat-a/b/c.svg : 사선으로 튄 핏자국 (큰 방울 + 꼬리 + 작은 비말)
"""
import math, os, random
OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'reel')


def katana():
    W, H = 1000, 60
    cy = 30
    # 칼날: 손잡이 쪽 → 끝으로 살짝 휘어 올라감
    blade_top = [(268, cy - 7)]
    blade_bot = [(268, cy + 6)]
    for i in range(1, 41):
        x = 268 + i * 17.5
        lift = (i / 40) ** 2 * 10
        w = 7 - i / 40 * 1.5
        blade_top.append((x, cy - w - lift))
        blade_bot.append((x, cy + 6 - lift))
    tip = (985, cy - 13)
    pts = blade_top + [tip] + blade_bot[::-1]
    blade = 'M' + ' L'.join(f'{x:.1f},{y:.1f}' for x, y in pts) + 'Z'
    # 물결 무늬(하몬)
    hamon = 'M' + ' L'.join(f'{268 + i * 6:.1f},{cy + 2 - ((i * 6) / 717) ** 2 * 10 + math.sin(i * 0.9) * 1.6:.1f}' for i in range(0, 118))
    ridge = 'M' + ' L'.join(f'{x:.1f},{y + 3.2:.1f}' for x, y in blade_top[:-1])
    # 손잡이 마름모 감기
    wraps = ''
    for k in range(9):
        x = 48 + k * 21
        wraps += f'<path d="M{x},{cy} L{x + 10.5},{cy - 8} L{x + 21},{cy} L{x + 10.5},{cy + 8}Z" fill="#EFE6CF"/>'
        wraps += f'<path d="M{x + 3},{cy} L{x + 10.5},{cy - 5} L{x + 18},{cy} L{x + 10.5},{cy + 5}Z" fill="#111"/>'
    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}">
<defs>
<linearGradient id="st" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".45" stop-color="#D9DEE3"/><stop offset=".55" stop-color="#9AA3AC"/><stop offset="1" stop-color="#E8ECEF"/></linearGradient>
<linearGradient id="gd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFE38A"/><stop offset=".5" stop-color="#C9962B"/><stop offset="1" stop-color="#7A5512"/></linearGradient>
</defs>
<path d="{blade}" fill="url(#st)" stroke="#2A2F35" stroke-width="1.2"/>
<path d="{hamon}" fill="none" stroke="#FFFFFF" stroke-width="1.4" opacity=".9"/>
<path d="{ridge}" fill="none" stroke="#7E8892" stroke-width=".8" opacity=".8"/>
<rect x="252" y="{cy - 9}" width="18" height="18" rx="2" fill="url(#gd)" stroke="#3B2A08"/>
<ellipse cx="244" cy="{cy}" rx="7" ry="24" fill="#16120C" stroke="url(#gd)" stroke-width="3"/>
<rect x="34" y="{cy - 10}" width="204" height="20" rx="6" fill="#111"/>
{wraps}
<rect x="232" y="{cy - 11}" width="8" height="22" rx="2" fill="url(#gd)"/>
<rect x="22" y="{cy - 11}" width="16" height="22" rx="5" fill="#111" stroke="url(#gd)" stroke-width="2"/>
<path d="M22,{cy + 9} q-16,10 -20,26" fill="none" stroke="#F4C20D" stroke-width="3" stroke-linecap="round"/>
</svg>'''
    open(os.path.join(OUT, 'katana.svg'), 'w').write(svg)


def splat(name, seed, w=400, h=300, ang=-25):
    rnd = random.Random(seed)
    cx, cy = w * 0.42, h * 0.52
    parts = []
    # 본 방울: 울퉁불퉁한 원
    pts = []
    R = min(w, h) * 0.16
    for i in range(28):
        a = i / 28 * math.tau
        r = R * (0.8 + rnd.random() * 0.4)
        if rnd.random() < 0.18: r *= 1.5
        pts.append((cx + math.cos(a) * r, cy + math.sin(a) * r))
    parts.append('<path d="M' + ' L'.join(f'{x:.1f},{y:.1f}' for x, y in pts) + 'Z"/>')
    # 사선 꼬리 + 비말
    a0 = math.radians(ang)
    for k in range(9):
        a = a0 + rnd.uniform(-0.35, 0.35)
        L = R * rnd.uniform(1.4, 3.6)
        tw = rnd.uniform(2, 7)
        ex, ey = cx + math.cos(a) * L, cy + math.sin(a) * L
        nx, ny = -math.sin(a) * tw, math.cos(a) * tw
        parts.append(f'<path d="M{cx + nx:.1f},{cy + ny:.1f} L{ex:.1f},{ey:.1f} L{cx - nx:.1f},{cy - ny:.1f}Z"/>')
        parts.append(f'<circle cx="{ex:.1f}" cy="{ey:.1f}" r="{rnd.uniform(2, 6):.1f}"/>')
    for k in range(46):
        a = a0 + rnd.gauss(0, 0.6)
        d = R * rnd.uniform(1.1, 4.4)
        parts.append(f'<circle cx="{cx + math.cos(a) * d:.1f}" cy="{cy + math.sin(a) * d * 0.8:.1f}" r="{rnd.uniform(0.8, 4.2) * (1.6 - d / (R * 4.4)):.1f}"/>')
    # 아래로 흐르는 줄기
    for k in range(3):
        x = cx + rnd.uniform(-R * 0.6, R * 0.6)
        L = rnd.uniform(R * 0.6, R * 2.2)
        parts.append(f'<path d="M{x - 3:.1f},{cy:.1f} L{x - 1.6:.1f},{cy + L:.1f} A3,3 0 1 0 {x + 2:.1f},{cy + L:.1f} L{x + 3:.1f},{cy:.1f}Z"/>')
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}"><g fill="#B5101D">{"".join(parts)}</g></svg>'
    open(os.path.join(OUT, name), 'w').write(svg)


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    katana()
    splat('splat-a.svg', 3, ang=-28)
    splat('splat-b.svg', 11, ang=-150)
    splat('splat-c.svg', 27, w=300, h=220, ang=20)
    print('ok')
