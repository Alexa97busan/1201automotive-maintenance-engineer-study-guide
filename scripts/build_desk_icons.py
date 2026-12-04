"""바탕화면 도트 아이콘 생성기 (64x64, 테마 6종 x 아이콘 8종)

python3 scripts/build_desk_icons.py  → assets/desk-icons/<theme>-<nn>.png

각 아이콘은 '역할(role)' 이름으로 그린 도형 층을 쌓고, 테마 팔레트가 역할에 색을 입힌다.
층마다 위·왼쪽 안쪽 1px 은 밝게, 아래·오른쪽 안쪽 1px 은 어둡게(입체), 전체 바깥은 1px 외곽선.
테마별 마무리:
  new    올드맥 1비트 — 밝기를 4x4 바이어 디더링으로 흑백 변환
  dear   파스텔 + 반짝이
  win    VGA 16색으로 맞춤 + 오른쪽 아래 그림자
  nature 숲색 + 잎 장식
  coast  바다색 + 물결 장식
  matrix 흑백 밝기 그림(화면에서 테마 형광색으로 곱해짐) + 검은 판, 글자 비, 빛 번짐, 스캔라인
"""
import os
import random
from PIL import Image, ImageDraw, ImageFilter, ImageChops

S = 64
OUT = os.environ.get('ICON_OUT') or os.path.join(os.path.dirname(__file__), '..', 'assets', 'desk-icons')

PAL = {
    'dear': dict(paper='#FFF8EE', line='#9DB9E8', ink='#26305C', ok='#5FBF86', no='#EB7A93', a1='#EBA9BD', a2='#9DB9E8',
                 a3='#F6D776', a4='#B9A6E3', wood='#E8B98A', metal='#C9CFE6', dark='#26305C', glass='#CFE3FF', leaf='#8FD1A8', out='#26305C'),
    'win': dict(paper='#FFFFFF', line='#000080', ink='#000000', ok='#008000', no='#FF0000', a1='#FFFF00', a2='#0000FF',
                a3='#00FFFF', a4='#FF00FF', wood='#808000', metal='#C0C0C0', dark='#000080', glass='#00FFFF', leaf='#00FF00', out='#000000'),
    'nature': dict(paper='#FBF7E6', line='#9CB98A', ink='#2B4A2E', ok='#3F8F3A', no='#C2553D', a1='#E9B949', a2='#6FA35A',
                   a3='#D98E4C', a4='#8A6FB0', wood='#8B5E3C', metal='#B9C2A8', dark='#1F3A24', glass='#BFE3C0', leaf='#5DA34A', out='#1F3A24'),
    'coast': dict(paper='#FFFDF6', line='#8EC5E8', ink='#1C3550', ok='#22A07B', no='#EE5E54', a1='#F4B393', a2='#2D6FA8',
                  a3='#F3D48A', a4='#5EC4C0', wood='#C99A6B', metal='#CBD8E3', dark='#1C3550', glass='#BDE6F5', leaf='#5EC4C0', out='#1C3550'),
}
# 복수극 필름: 노랑·검정·핏빛, 바랜 크림 종이
PAL['reel'] = dict(paper='#F2E6C9', line='#B39A6A', ink='#17110B', ok='#17110B', no='#C1121F', a1='#F4C20D', a2='#17110B',
                   a3='#F4C20D', a4='#C1121F', wood='#7A4A22', metal='#D8C79C', dark='#17110B', glass='#E8D49A', leaf='#F4C20D', out='#000000')
# 흑백 계열은 밝기만 쓰므로 중립 팔레트에서 시작한다
# 올드맥: 밝기 단계로만 구분 (흰 종이, 검은 글자·기호, 중간은 디더 무늬)
PAL['new'] = dict(paper='#FFFFFF', line='#8C8C8C', ink='#000000', ok='#000000', no='#000000', a1='#A0A0A0', a2='#6E6E6E',
                  a3='#C8C8C8', a4='#8C8C8C', wood='#A0A0A0', metal='#D4D4D4', dark='#000000', glass='#FFFFFF', leaf='#6E6E6E', out='#000000')
# 매트릭스: 어두운 몸체에 밝은 선·기호 (화면에서 테마 형광색으로 곱해진다)
PAL['matrix'] = dict(paper='#2E2E2E', line='#8A8A8A', ink='#F0F0F0', ok='#FFFFFF', no='#FFFFFF', a1='#B0B0B0', a2='#5A5A5A',
                     a3='#9A9A9A', a4='#787878', wood='#4A4A4A', metal='#1E1E1E', dark='#C8C8C8', glass='#A0A0A0', leaf='#D0D0D0', out='#000000')


def hx(c):
    c = c.lstrip('#'); return tuple(int(c[i:i + 2], 16) for i in (0, 2, 4))


def mix(c, t, k):
    return tuple(int(round(a + (b - a) * k)) for a, b in zip(c, t))


class Icon:
    def __init__(self):
        self.layers = []  # (mask, role, shade)

    def layer(self, role, shade=True):
        m = Image.new('L', (S, S), 0)
        self.layers.append((m, role, shade))
        return ImageDraw.Draw(m)

    def render(self, pal):
        img = Image.new('RGBA', (S, S), (0, 0, 0, 0))
        union = Image.new('L', (S, S), 0)
        for m, role, shade in self.layers:
            col = hx(pal[role])
            fill = Image.new('RGBA', (S, S), col + (255,))
            img.paste(fill, (0, 0), m)
            if shade:
                # 안쪽 가장자리: 위·왼쪽 밝게, 아래·오른쪽 어둡게
                up = ImageChops.subtract(m, ImageChops.offset(m, 0, 1))
                lf = ImageChops.subtract(m, ImageChops.offset(m, 1, 0))
                dn = ImageChops.subtract(m, ImageChops.offset(m, 0, -1))
                rt = ImageChops.subtract(m, ImageChops.offset(m, -1, 0))
                hi = ImageChops.lighter(up, lf); lo = ImageChops.lighter(dn, rt)
                img.paste(Image.new('RGBA', (S, S), mix(col, (255, 255, 255), 0.45) + (255,)), (0, 0), hi)
                img.paste(Image.new('RGBA', (S, S), mix(col, (0, 0, 0), 0.28) + (255,)), (0, 0), lo)
            union = ImageChops.lighter(union, m)
        ring = ImageChops.subtract(union.filter(ImageFilter.MaxFilter(3)), union)
        img.paste(Image.new('RGBA', (S, S), hx(pal['out']) + (255,)), (0, 0), ring)
        return img, ImageChops.lighter(union, ring)


# ---------------- 아이콘 8종 ----------------
def paper_sheet(ic, x0=12, y0=6, x1=48, y1=56, fold=9):
    d = ic.layer('paper')
    d.polygon([(x0, y0), (x1 - fold, y0), (x1, y0 + fold), (x1, y1), (x0, y1)], fill=255)
    f = ic.layer('metal', shade=False)
    f.polygon([(x1 - fold, y0), (x1 - fold, y0 + fold), (x1, y0 + fold)], fill=255)


def ruled(ic, x0, x1, ys, role='line'):
    d = ic.layer(role, shade=False)
    for y in ys:
        d.line([(x0, y), (x1, y)], fill=255)


def icon_exam(ic, th):
    # 시험지: 제목줄, OMR 동그라미, 큰 체크, 연필
    paper_sheet(ic)
    ruled(ic, 16, 34, [11], 'ink')
    d = ic.layer('ink', shade=False)
    for i in range(4):
        y = 17 + i * 7
        d.text((15, y - 3), str(i + 1), fill=255) if False else None
        d.rectangle([15, y, 16, y + 1], fill=255)
        for j in range(4):
            d.ellipse([20 + j * 6, y - 1, 23 + j * 6, y + 2], outline=255)
    o = ic.layer('a2', shade=False)
    for i, j in [(0, 2), (1, 0), (2, 3), (3, 1)]:
        o.ellipse([20 + j * 6, 16 + i * 7, 23 + j * 6, 19 + i * 7], fill=255)
    c = ic.layer('ok')
    c.line([(18, 46), (25, 53), (42, 34)], fill=255, width=5)
    # 연필
    p = ic.layer('a3')
    p.polygon([(44, 36), (52, 28), (58, 34), (50, 42)], fill=255)
    t = ic.layer('wood')
    t.polygon([(44, 36), (50, 42), (41, 45)], fill=255)
    e = ic.layer('a1')
    e.polygon([(52, 28), (55, 25), (61, 31), (58, 34)], fill=255)


def icon_practice(ic, th):
    # 오답 다시 풀기: 겹친 종이 + 빨간 X + 다시 화살표
    d = ic.layer('metal'); d.rectangle([17, 4, 52, 50], fill=255)
    paper_sheet(ic, 10, 9, 45, 58)
    ruled(ic, 14, 36, [16, 21, 26, 31, 36], 'line')
    x = ic.layer('no')
    x.line([(15, 39), (30, 54)], fill=255, width=5); x.line([(30, 39), (15, 54)], fill=255, width=5)
    a = ic.layer('ok')
    a.arc([33, 33, 59, 59], 200, 470, fill=255, width=5)
    a.polygon([(33, 40), (43, 40), (37, 49)], fill=255)


def icon_notes(ic, th):
    # 스프링 노트 + 책갈피 끈 + 펜
    d = ic.layer('a2'); d.rounded_rectangle([10, 7, 48, 58], 3, fill=255)
    p = ic.layer('paper'); p.rectangle([15, 10, 46, 55], fill=255)
    ruled(ic, 18, 43, range(17, 53, 5), 'line')
    r = ic.layer('no', shade=False); r.rectangle([38, 7, 41, 22], fill=255); r.polygon([(38, 22), (41, 22), (39, 25)], fill=255)
    s = ic.layer('metal')
    for y in range(11, 56, 6):
        s.rounded_rectangle([6, y, 14, y + 3], 1, fill=255)
    hl = ic.layer('a3', shade=False); hl.rectangle([18, 28, 34, 30], fill=255)
    pen = ic.layer('ink'); pen.polygon([(44, 50), (57, 26), (62, 29), (49, 53)], fill=255)
    tip = ic.layer('a3'); tip.polygon([(44, 50), (49, 53), (44, 58)], fill=255)


def icon_theory(ic, th):
    # 펼친 두꺼운 책 + PDF 꼬리표
    c = ic.layer('a2'); c.polygon([(4, 18), (32, 24), (60, 18), (60, 54), (32, 60), (4, 54)], fill=255)
    l = ic.layer('paper'); l.polygon([(7, 14), (31, 20), (31, 55), (7, 49)], fill=255)
    r = ic.layer('paper'); r.polygon([(33, 20), (57, 14), (57, 49), (33, 55)], fill=255)
    ln = ic.layer('line', shade=False)
    for k in range(5):
        ln.line([(10, 21 + k * 6), (28, 26 + k * 6)], fill=255)
        ln.line([(36, 26 + k * 6), (54, 21 + k * 6)], fill=255)
    sp = ic.layer('dark', shade=False); sp.line([(32, 20), (32, 58)], fill=255, width=2)
    t = ic.layer('no'); t.rounded_rectangle([38, 2, 62, 13], 2, fill=255)
    w = ic.layer('paper', shade=False)
    # P D F 3x5 글자
    glyph = {'P': ['111', '101', '111', '100', '100'], 'D': ['110', '101', '101', '101', '110'], 'F': ['111', '100', '110', '100', '100']}
    for n, ch in enumerate('PDF'):
        for yy, row in enumerate(glyph[ch]):
            for xx, v in enumerate(row):
                if v == '1':
                    w.point((41 + n * 7 + xx, 5 + yy), fill=255)


def icon_external(ic, th):
    # 지구본 + 바깥으로 나가는 화살표 창
    g = ic.layer('a2'); g.ellipse([6, 8, 50, 52], fill=255)
    land = ic.layer('leaf')
    land.polygon([(14, 18), (24, 14), (30, 20), (26, 28), (18, 30), (12, 26)], fill=255)
    land.polygon([(30, 32), (40, 28), (46, 36), (40, 46), (32, 44)], fill=255)
    land.polygon([(34, 14), (40, 13), (42, 18), (36, 19)], fill=255)
    m = ic.layer('glass', shade=False)
    m.ellipse([18, 8, 38, 52], outline=255); m.line([(6, 30), (50, 30)], fill=255); m.arc([6, 16, 50, 44], 180, 360, fill=255)
    m.line([(28, 8), (28, 52)], fill=255)
    b = ic.layer('paper'); b.rectangle([36, 36, 60, 60], fill=255)
    tb = ic.layer('a2', shade=False); tb.rectangle([36, 36, 60, 40], fill=255)
    ar = ic.layer('ok')
    ar.line([(42, 56), (54, 44)], fill=255, width=3); ar.polygon([(47, 43), (56, 42), (55, 51)], fill=255)


def icon_settings(ic, th):
    # 슬라이더 3줄 + 톱니바퀴
    pnl = ic.layer('metal'); pnl.rounded_rectangle([4, 6, 46, 50], 3, fill=255)
    tr = ic.layer('dark', shade=False)
    for k, pos in enumerate([14, 30, 22]):
        y = 15 + k * 12
        tr.line([(10, y), (40, y)], fill=255, width=2)
    for k, (pos, role) in enumerate([(14, 'a1'), (30, 'a2'), (22, 'a3')]):
        y = 15 + k * 12
        kn = ic.layer(role); kn.rounded_rectangle([pos - 3, y - 4, pos + 3, y + 4], 1, fill=255)
    import math
    gear = ic.layer('ok')
    cx, cy, R, r = 46, 46, 15, 11
    pts = []
    for i in range(16):
        a = i * math.pi / 8
        rr = R if i % 2 == 0 else r
        for da in (-0.18, 0.18):
            pts.append((cx + rr * math.cos(a + da), cy + rr * math.sin(a + da)))
    gear.polygon(pts, fill=255)
    hole = ic.layer('paper'); hole.ellipse([cx - 5, cy - 5, cx + 5, cy + 5], fill=255)


def icon_theme(ic, th):
    # 팔레트 + 물감 + 붓 + 도는 화살표
    p = ic.layer('wood'); p.ellipse([4, 14, 50, 58], fill=255)
    h = ic.layer('paper'); h.ellipse([30, 38, 40, 48], fill=255)
    for (x, y), role in zip([(12, 26), (22, 19), (34, 19), (12, 39), (20, 48)], ['no', 'a3', 'ok', 'a2', 'a4']):
        b = ic.layer(role); b.ellipse([x - 4, y - 4, x + 4, y + 4], fill=255)
    br = ic.layer('wood'); br.line([(36, 34), (56, 54)], fill=255, width=4)
    bt = ic.layer('a2'); bt.polygon([(32, 30), (38, 32), (36, 38), (30, 34)], fill=255)
    ar = ic.layer('a1')
    ar.arc([34, 2, 62, 30], 260, 520, fill=255, width=4)
    ar.polygon([(40, 1), (49, 6), (40, 11)], fill=255)


def icon_font(ic, th):
    # 'Aa' 큰 글자 + 위아래 화살표
    bg = ic.layer('paper'); bg.rounded_rectangle([4, 8, 50, 58], 3, fill=255)
    a = ic.layer('ink')
    a.polygon([(8, 52), (19, 16), (25, 16), (36, 52), (29, 52), (26, 42), (18, 42), (15, 52)], fill=255)
    hole = ic.layer('paper', shade=False); hole.polygon([(20, 36), (24, 36), (22, 27)], fill=255)
    s = ic.layer('a2')
    s.ellipse([30, 34, 46, 52], fill=255)
    sh = ic.layer('paper', shade=False); sh.ellipse([34, 38, 41, 47], fill=255)
    s2 = ic.layer('a2', shade=False); s2.rectangle([42, 34, 46, 52], fill=255)
    up = ic.layer('ok'); up.polygon([(56, 6), (63, 16), (49, 16)], fill=255); up.rectangle([54, 16, 58, 26], fill=255)
    dn = ic.layer('no'); dn.polygon([(56, 62), (63, 52), (49, 52)], fill=255); dn.rectangle([54, 42, 58, 52], fill=255)


def icon_folder(ic, th):
    # 폴더: 뒤판 + 탭, 안에 꽂힌 종이 두 장, 앞판(살짝 기울어진 입구), 이름표
    back = ic.layer('wood'); back.polygon([(4, 14), (22, 14), (27, 19), (60, 19), (60, 56), (4, 56)], fill=255)
    p1 = ic.layer('paper'); p1.polygon([(12, 12), (46, 9), (49, 40), (14, 42)], fill=255)
    l1 = ic.layer('line', shade=False)
    for k in range(3):
        l1.line([(17, 18 + k * 5), (42, 16 + k * 5)], fill=255)
    p2 = ic.layer('glass'); p2.rectangle([20, 16, 54, 42], fill=255)
    l2 = ic.layer('a2', shade=False)
    for k in range(3):
        l2.line([(24, 22 + k * 5), (48, 22 + k * 5)], fill=255)
    front = ic.layer('folder'); front.polygon([(2, 28), (62, 28), (58, 58), (6, 58)], fill=255)
    lip = ic.layer('a1', shade=False); lip.line([(3, 29), (61, 29)], fill=255)
    tag = ic.layer('paper'); tag.rectangle([22, 38, 42, 46], fill=255)
    tl = ic.layer('ink', shade=False); tl.line([(25, 42), (39, 42)], fill=255)


def icon_memo(ic, th):
    # 메모장: 위쪽 묶음 띠 + 줄 쳐진 종이 + 접힌 아래 모서리 + 연필
    pad = ic.layer('paper'); pad.polygon([(8, 10), (50, 10), (50, 48), (40, 58), (8, 58)], fill=255)
    fold = ic.layer('metal', shade=False); fold.polygon([(40, 58), (40, 48), (50, 48)], fill=255)
    top = ic.layer('a1'); top.rectangle([6, 4, 52, 13], fill=255)
    holes = ic.layer('dark', shade=False)
    for x in range(12, 50, 7):
        holes.rectangle([x, 7, x + 2, 9], fill=255)
    ruled(ic, 12, 46, range(20, 46, 6), 'line')
    mg = ic.layer('no', shade=False); mg.line([(15, 15), (15, 56)], fill=255)
    tx = ic.layer('ink', shade=False)
    tx.line([(18, 19), (38, 19)], fill=255); tx.line([(18, 25), (44, 25)], fill=255); tx.line([(18, 31), (32, 31)], fill=255)
    pen = ic.layer('a3'); pen.polygon([(40, 48), (56, 24), (62, 28), (46, 52)], fill=255)
    cap = ic.layer('a1'); cap.polygon([(56, 24), (58, 21), (63, 25), (62, 28)], fill=255)
    tip = ic.layer('wood'); tip.polygon([(40, 48), (46, 52), (39, 56)], fill=255)


def icon_subjective(ic, th):
    # 주관식 문제: 클립보드 + 답안지(문항 번호, 빈 답칸에 손글씨) + 연필 + 말풍선 물음표
    bd = ic.layer('wood'); bd.rounded_rectangle([6, 8, 46, 60], 3, fill=255)
    pp = ic.layer('paper'); pp.rectangle([10, 13, 42, 57], fill=255)
    cl = ic.layer('metal'); cl.rounded_rectangle([17, 4, 35, 13], 2, fill=255)
    ch = ic.layer('dark', shade=False); ch.rectangle([23, 6, 29, 8], fill=255)
    nb = ic.layer('a2', shade=False)
    box = ic.layer('line', shade=False)
    hw = ic.layer('ink', shade=False)
    for k in range(3):
        y = 18 + k * 13
        nb.rectangle([13, y, 15, y + 2], fill=255)
        box.rectangle([18, y - 1, 39, y + 8], outline=255)
        if k < 2:  # 손글씨 답 (지그재그)
            pts = [(20 + i * 3, y + 4 + (-2 if i % 2 else 1)) for i in range(6 - k * 2)]
            hw.line(pts, fill=255)
    pen = ic.layer('a3'); pen.polygon([(32, 54), (48, 36), (53, 40), (37, 58)], fill=255)
    tip = ic.layer('wood'); tip.polygon([(32, 54), (37, 58), (30, 61)], fill=255)
    bb = ic.layer('a4'); bb.ellipse([42, 4, 62, 22], fill=255); bb.polygon([(46, 18), (50, 21), (43, 26)], fill=255)
    q = ic.layer('paper', shade=False)
    q.arc([47, 7, 57, 15], 180, 400, fill=255, width=2); q.line([(52, 14), (52, 16)], fill=255, width=2); q.rectangle([51, 18, 53, 19], fill=255)


def icon_search(ic, th):
    # 문제 검색: 문제지 + 돋보기(테·렌즈 속 줄) + 손잡이
    paper_sheet(ic, 8, 4, 40, 50, 8)
    ruled(ic, 12, 32, [12, 17, 22, 27, 32, 37], 'line')
    h = ic.layer('a1')
    h.line([(44, 44), (58, 58)], fill=255, width=7)
    r = ic.layer('metal')
    r.ellipse([20, 20, 50, 50], fill=255)
    g = ic.layer('glass')
    g.ellipse([25, 25, 45, 45], fill=255)
    l = ic.layer('ink', shade=False)
    l.line([(29, 33), (41, 33)], fill=255); l.line([(29, 37), (38, 37)], fill=255)


def icon_mechnote(ic, th):
    # 정비 기출 노트(외부): 노트 + 렌치 + 바깥 화살표
    d = ic.layer('ok'); d.rectangle([10, 6, 44, 54], fill=255)
    s = ic.layer('paper'); s.rectangle([20, 12, 40, 22], fill=255)
    ruled(ic, 22, 38, [15, 19], 'ink')
    w = ic.layer('metal')
    w.line([(20, 46), (36, 30)], fill=255, width=5); w.ellipse([32, 22, 44, 34], fill=255)
    k = ic.layer('ok', shade=False); k.rectangle([37, 22, 41, 27], fill=255)
    b = ic.layer('paper'); b.rectangle([40, 40, 58, 58], fill=255)
    a = ic.layer('ink', shade=False); a.line([(45, 53), (53, 45)], fill=255, width=2); a.line([(48, 45), (53, 45), (53, 50)], fill=255, width=2)


def icon_calc(ic, th):
    # 계산기: 몸체 + 표시창 + 단추 4x4
    d = ic.layer('paper'); d.rectangle([14, 4, 50, 58], fill=255)
    s = ic.layer('ok'); s.rectangle([19, 9, 45, 19], fill=255)
    k = ic.layer('ink', shade=False)
    for r in range(4):
        for c in range(4):
            x, y = 19 + c * 7, 24 + r * 8
            k.rectangle([x, y, x + 4, y + 5], fill=255)


def icon_carlab(ic, th):
    # CarLab(외부): 플라스크 + 액체 + 작은 자동차 + 바깥 화살표
    f = ic.layer('paper'); f.polygon([(22, 6), (36, 6), (36, 22), (50, 48), (8, 48), (22, 22)], fill=255)
    l = ic.layer('ok'); l.polygon([(15, 34), (43, 34), (50, 48), (8, 48)], fill=255)
    c = ic.layer('metal'); c.rectangle([6, 50, 36, 57], fill=255); c.rectangle([12, 45, 30, 50], fill=255)
    w = ic.layer('ink', shade=False); w.ellipse([8, 55, 14, 61], fill=255); w.ellipse([28, 55, 34, 61], fill=255)
    b = ic.layer('paper'); b.rectangle([42, 4, 60, 22], fill=255)
    a = ic.layer('ink', shade=False); a.line([(47, 17), (55, 9)], fill=255, width=2); a.line([(50, 9), (55, 9), (55, 14)], fill=255, width=2)


ICONS = {'01': icon_exam, '07': icon_practice, '11': icon_notes, '10': icon_theory, '12': icon_external,
         '09': icon_settings, '13': icon_theme, '14': icon_font, '15': icon_folder, '16': icon_memo, '17': icon_subjective, '18': icon_search, '19': icon_mechnote, '20': icon_calc, '21': icon_carlab}

# ---------------- 테마 마무리 ----------------
BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]
VGA = ['#000000', '#800000', '#008000', '#808000', '#000080', '#800080', '#008080', '#C0C0C0',
       '#808080', '#FF0000', '#00FF00', '#FFFF00', '#0000FF', '#FF00FF', '#00FFFF', '#FFFFFF']


def lum(c):
    return 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]


def finish_new(img):
    px = img.load()
    for y in range(S):
        for x in range(S):
            r, g, b, a = px[x, y]
            if a < 128: continue
            L = lum((r, g, b)) / 255
            if L >= 0.9: on = True
            elif L < 0.3: on = False
            elif L >= 0.7: on = (x + y) % 2 == 0 or y % 2 == 0   # 25% 점
            elif L >= 0.5: on = (x + y) % 2 == 0                # 50% 바둑판
            else: on = x % 2 == 0 and y % 2 == 0                  # 75% 어둡게
            px[x, y] = (255, 255, 255, 255) if on else (0, 0, 0, 255)
    return img


def finish_win(img):
    vga = [hx(c) for c in VGA]
    px = img.load()
    for y in range(S):
        for x in range(S):
            r, g, b, a = px[x, y]
            if a < 128: px[x, y] = (0, 0, 0, 0); continue
            px[x, y] = min(vga, key=lambda v: (v[0] - r) ** 2 + (v[1] - g) ** 2 + (v[2] - b) ** 2) + (255,)
    return img


def shadow(img, mask, col=(0, 0, 0, 110), off=(2, 2)):
    sh = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    sm = ImageChops.offset(mask, *off)
    sh.paste(Image.new('RGBA', (S, S), col), (0, 0), sm)
    sh.alpha_composite(img)
    return sh


def sparkle(img, x, y, col, big=True):
    d = ImageDraw.Draw(img)
    d.line([(x - 3, y), (x + 3, y)], fill=col); d.line([(x, y - 3), (x, y + 3)], fill=col)
    if big:
        d.point([(x - 1, y - 1), (x + 1, y - 1), (x - 1, y + 1), (x + 1, y + 1)], fill=col)


def finish_dear(img, mask):
    img = shadow(img, mask, (235, 169, 189, 150), (2, 2))
    sparkle(img, 59, 5, (235, 169, 189, 255)); sparkle(img, 4, 60, (157, 185, 232, 255), False)
    return img


def finish_nature(img, mask):
    img = shadow(img, mask, (31, 58, 36, 90), (1, 2))
    d = ImageDraw.Draw(img)
    # 왼쪽 아래 잎 두 장 + 줄기
    d.line([(2, 63), (9, 54)], fill=hx('#2B4A2E'), width=1)
    d.polygon([(9, 54), (15, 50), (12, 57)], fill=hx('#5DA34A'), outline=hx('#1F3A24'))
    d.polygon([(5, 59), (2, 52), (8, 54)], fill=hx('#8CC56E'), outline=hx('#1F3A24'))
    return img


def finish_coast(img, mask):
    img = shadow(img, mask, (28, 53, 80, 80), (1, 2))
    d = ImageDraw.Draw(img)
    for x in range(0, S, 8):
        d.arc([x, 58, x + 8, 66], 180, 360, fill=hx('#2D6FA8'))
        d.point((x + 4, 59), fill=(255, 255, 255))
    return img


KATA = [
    ['111', '001', '011', '001', '010'], ['010', '111', '010', '010', '100'], ['101', '101', '001', '010', '100'],
    ['111', '010', '111', '010', '011'], ['100', '111', '100', '100', '011'], ['110', '001', '111', '001', '110'],
    ['011', '100', '111', '101', '111'], ['111', '101', '101', '101', '111'],
]


def finish_matrix(img, mask, seed):
    rnd = random.Random(seed)
    base = Image.new('RGBA', (S, S), (0, 0, 0, 255))
    d = ImageDraw.Draw(base)
    # 글자 비: 4칸 간격 세로 줄, 아래로 갈수록 밝아지는 꼬리, 맨 아래 글자는 가장 밝게
    for col in range(1, S, 5):
        head = rnd.randint(-10, 70); length = rnd.randint(4, 9)
        for k in range(length):
            y0 = head - k * 6
            if y0 < -5 or y0 > S: continue
            g = KATA[rnd.randrange(len(KATA))]
            v = 170 if k == 0 else int(95 * (1 - k / length)) + 25
            for yy, row in enumerate(g):
                for xx, b in enumerate(row):
                    if b == '1' and 0 <= col + xx < S and 0 <= y0 + yy < S:
                        d.point((col + xx, y0 + yy), fill=(v, v, v, 255))
    # 주인공 둘레는 비를 지우고 빛 번짐(halo)
    halo = mask.filter(ImageFilter.MaxFilter(7))
    base.paste(Image.new('RGBA', (S, S), (0, 0, 0, 255)), (0, 0), halo)
    glow = mask.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(2))
    base.paste(Image.new('RGBA', (S, S), (120, 120, 120, 255)), (0, 0), glow.point(lambda v: int(v * 0.55)))
    # 주인공: 밝기 그림, 외곽선은 검정 → 형광색 사이에 또렷한 경계
    gray = img.convert('LA').convert('RGBA')
    px = gray.load()
    for y in range(S):
        for x in range(S):
            r, g, b, a = px[x, y]
            if a:
                px[x, y] = (r, r, r, 255)
    base.alpha_composite(gray)
    # 스캔라인: 홀수 줄 살짝 어둡게
    px = base.load()
    for y in range(1, S, 2):
        for x in range(S):
            r, g, b, a = px[x, y]
            px[x, y] = (int(r * 0.78), int(g * 0.78), int(b * 0.78), a)
    # 판 테두리
    d = ImageDraw.Draw(base)
    d.rectangle([0, 0, S - 1, S - 1], outline=(90, 90, 90, 255))
    d.point([(1, 1), (S - 2, 1), (1, S - 2), (S - 2, S - 2)], fill=(200, 200, 200, 255))
    return base


FOLDER = {'reel': '#F4C20D', 'dear': '#F6D776', 'win': '#FFFF00', 'nature': '#E0B45A', 'coast': '#F3D48A', 'new': '#D4D4D4', 'matrix': '#8A8A8A'}
for _k, _v in FOLDER.items():
    PAL[_k]['folder'] = _v


def finish_reel(img, mask):
    # 핏빛 그림자(오른쪽 아래로 딱 떨어지게) + 그 밖에 검은 외곽 + 왼쪽 위 칼자국 한 줄
    red = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    red.paste(Image.new('RGBA', (S, S), (193, 18, 31, 255)), (0, 0), ImageChops.offset(mask, 3, 3))
    red.alpha_composite(img)
    d = ImageDraw.Draw(red)
    d.line([(1, 9), (9, 1)], fill=(255, 246, 220, 255), width=1)
    d.line([(2, 11), (11, 2)], fill=(193, 18, 31, 255), width=1)
    return red


def build(themes=None, nums=None):
    # 2026-12-04부터 매트릭스만 이 생성기를 쓴다(사용자: 예전 매트릭스가 더 좋음). 나머지는 build_theme_icons.py
    os.makedirs(OUT, exist_ok=True)
    for n, fn in ICONS.items():
        if nums and n not in nums: continue
        for th in themes or ['matrix']:
            ic = Icon(); fn(ic, th)
            img, mask = ic.render(PAL[th])
            if th == 'new':
                img = finish_new(img)
            elif th == 'win':
                img = finish_win(shadow(img, mask, (0, 0, 0, 255), (2, 2)))
            elif th == 'dear':
                img = finish_dear(img, mask)
            elif th == 'nature':
                img = finish_nature(img, mask)
            elif th == 'coast':
                img = finish_coast(img, mask)
            elif th == 'reel':
                img = finish_reel(img, mask)
            elif th == 'matrix':
                img = finish_matrix(img, mask, int(n))
            img.save(os.path.join(OUT, f'{th}-{n}.png'), optimize=True)
    print('ok', len(ICONS) * 7)


if __name__ == '__main__':
    import sys
    a = sys.argv[1:]
    build([x for x in a if not x.isdigit()] or None, [x for x in a if x.isdigit()] or None)
