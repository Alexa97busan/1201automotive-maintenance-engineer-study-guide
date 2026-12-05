"""엔진 3D 아이콘(22번) 공통 그림 — 128 좌표의 V8 정면. 아이폰·누아르/베일 아이콘 스크립트가 색만 바꿔 쓴다.
c: dict(line, metal, metalR, cover, plenum, pan, hub, sw)"""


def v8(c):
    L, sw = c['line'], c.get('sw', 1.6)
    st = f' stroke="{L}" stroke-width="{sw}" stroke-linejoin="round"'
    o = ''
    for k in (-1, 1):   # 배기 매니폴드
        o += f'<path d="M{64+k*22},70 q{k*16},2 {k*20},20 l{-k*4},6" fill="none" stroke="{L}" stroke-width="{sw+5}" stroke-linecap="round"/>'
        o += f'<path d="M{64+k*22},70 q{k*16},2 {k*20},20 l{-k*4},6" fill="none" stroke="{c["metal"]}" stroke-width="{sw+2.2}" stroke-linecap="round"/>'
    for k in (-1, 1):
        o += f'<g transform="rotate({k*32} 64 82)"><rect x="51" y="34" width="26" height="40" rx="2" fill="{c["metal"]}"{st}/>'
        o += ''.join(f'<path d="M55,{y} H73" stroke="{L}" stroke-width="{sw*.9}" opacity=".7"/>' for y in (44, 52, 60))
        o += f'<rect x="46" y="20" width="36" height="16" rx="4" fill="{c["cover"]}"{st}/>'
        o += f'<path d="M52,25 H76" stroke="#fff" stroke-width="1.4" opacity=".55"/><path d="M52,30 H76" stroke="{L}" stroke-width="1" opacity=".5"/>'
        o += f'<circle cx="50" cy="28" r="1.8" fill="{c["metalR"]}"{st.replace(str(sw), ".6")}/><circle cx="78" cy="28" r="1.8" fill="{c["metalR"]}"{st.replace(str(sw), ".6")}/></g>'
    o += f'<rect x="49" y="46" width="30" height="24" rx="3" fill="{c["plenum"]}"{st}/>'
    o += ''.join(f'<path d="M{x},52 V66" stroke="{L}" stroke-width="1.2" opacity=".6"/>' for x in (54, 64, 74))
    o += f'<circle cx="64" cy="44" r="9" fill="{c["metalR"]}"{st}/><circle cx="64" cy="44" r="4" fill="{L}"/>'
    o += f'<path d="M30,68 L98,68 L91,100 L37,100 Z" fill="{c["metal"]}"{st}/>'
    o += f'<path d="M40,100 L88,100 L84,116 L44,116 Z" fill="{c["pan"]}"{st}/>'
    o += f'<path d="M54,81 L86,66 A8,8 0 0 1 96,78 L74,101" fill="none" stroke="{L}" stroke-width="{sw+1.6}" stroke-linejoin="round"/>'
    o += f'<circle cx="91" cy="72" r="8" fill="{c["metalR"]}"{st}/><circle cx="91" cy="72" r="3" fill="{L}"/>'
    o += f'<circle cx="64" cy="90" r="14" fill="{c["metalR"]}"{st}/><circle cx="64" cy="90" r="9" fill="none" stroke="{L}" stroke-width="1.2" opacity=".7"/><circle cx="64" cy="90" r="4" fill="{c["hub"]}"{st}/>'
    o += '<ellipse cx="58" cy="84" rx="5" ry="3" fill="#fff" opacity=".45" transform="rotate(-30 58 84)"/>'
    return o
