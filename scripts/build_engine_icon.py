"""엔진 3D 바탕화면 아이콘(22번): V형 엔진 절개도 + 가까이 가면 도는 6프레임.
화풍은 build_turbo_icon.py 와 같이 쓴다. python3 scripts/build_engine_icon.py"""
import math

from build_turbo_icon import build, circle, rrect

CX, CY = 32, 43            # 크랭크 중심
TILT = math.radians(36)    # 뱅크 기울기
THROW, ROD = 4.2, 16.5     # 크랭크 반지름, 커넥팅 로드 길이
COVER = {'win': '#ff0000', 'new': '#000000', 'matrix': '#c0c0c0', 'dear': '#f2839f', 'nature': '#a9492c',
         'coast': '#f47b52', 'ios': '#d63a3a', 'reel': '#c8101c', 'noir': '#7a0f1e', 'veil': '#c8102e'}


def tube(pts, w):
    """가운데 선을 폭 w 의 다각형으로."""
    left, right = [], []
    for i, (x, y) in enumerate(pts):
        ax, ay = pts[max(i - 1, 0)]
        bx, by = pts[min(i + 1, len(pts) - 1)]
        d = math.hypot(bx - ax, by - ay) or 1
        nx, ny = -(by - ay) / d * w / 2, (bx - ax) / d * w / 2
        left.append((x + nx, y + ny))
        right.append((x - nx, y - ny))
    return left + right[::-1]


def bank(a):
    """뱅크 좌표(u=보어 가로, v=크랭크에서의 거리) → 화면 좌표."""
    sx, sy, px, py = math.sin(a), -math.cos(a), math.cos(a), math.sin(a)
    return lambda u, v: (CX + sx * v + px * u, CY + sy * v + py * u)


def box(f, u0, v0, u1, v1, r=0.0):
    if not r:
        return [f(u0, v0), f(u1, v0), f(u1, v1), f(u0, v1)]
    return [f(x, y) for x, y in rrect(u0, v0, u1, v1, r)]


def shapes(phase):
    s = []
    add = lambda pts, role, w=1.1: s.append((pts, role, w))
    th = phase * math.tau
    pin = (CX + THROW * math.sin(th), CY - THROW * math.cos(th))
    banks = []
    for a in (-TILT, TILT):
        side = -1 if a < 0 else 1
        lat = THROW * math.sin(th - a)
        v = THROW * math.cos(th - a) + math.sqrt(ROD * ROD - lat * lat)      # 피스톤 핀 높이
        banks.append((a, side, bank(a), v))

    for a, side, f, v in banks:                                   # 배기 다기관(바깥쪽)
        for k, v0 in enumerate((29, 24)):
            x0, y0 = f(side * 9, v0)
            x1, y1 = CX + side * (27 - 4 * k), 49 + 3 * k
            mx, my = x0 + side * (7 - 2 * k), y0 + 5
            pts = [((1 - t) ** 2 * x0 + 2 * (1 - t) * t * mx + t * t * x1, (1 - t) ** 2 * y0 + 2 * (1 - t) * t * my + t * t * y1) for t in [i / 14 for i in range(15)]]
            add(tube(pts, 3.6), 'hot', .9)
        add(rrect(CX + side * 21 - 4, 52, CX + side * 21 + 4, 57, 1.2), 'band', .9)       # 집합관 플랜지

    for a, side, f, v in banks:                                   # 실린더 블록 + 냉각핀 + 보어 절개창
        for fv in (12.5, 17, 21.5, 26):
            add(box(f, -10.6, fv, 10.6, fv + 2.2, .9), 'rim', .7)
        add(box(f, -8.8, 7, 8.8, 29), 'body')
        add(box(f, -6.6, 9, 6.6, 28.4), 'hole', .8)

    # 아래: 크랭크케이스 + 오일 팬
    add([(19, 36), (45, 36), (49, 46), (45, 55), (19, 55), (15, 46)], 'body')
    add([(20, 39), (25, 36.8), (22, 44), (18, 46)], 'light', 0)
    add([(19.5, 54), (44.5, 54), (42, 61.5), (22, 61.5)], 'can', 1.1)
    for y in (56.2, 58.6):
        add([(23, y), (41, y), (40.8, y + 1), (23.2, y + 1)], 'shade', 0)
    add(circle(39.5, 59.5, 1.3, 6), 'bolt', .7)
    add(circle(CX, CY, 9.4), 'hole', 1)
    # 크랭크: 평형추 + 암 + 핀
    back = th + math.pi
    add([(CX, CY)] + [(CX + 8.2 * math.sin(back + t), CY - 8.2 * math.cos(back + t)) for t in [-1.15 + 2.3 * i / 20 for i in range(21)]], 'can2', .9)
    add(tube([(CX, CY), pin], 4.6), 'rim', .8)

    for a, side, f, v in banks:                                   # 로드, 피스톤, 핀
        wp = f(0, v)
        add(tube([pin, wp], 2.7), 'light', .8)
        add(box(f, -6.1, v - 2.6, 6.1, v + 4.6, 1.2), 'rim', .9)
        for rv in (1.7, 3.1):
            add(box(f, -6.1, v + rv, 6.1, v + rv + .7), 'hole', 0)
        add(circle(*wp, 1.9, 10), 'bolt', .7)
        top = v + 4.6
        if top > 24.5:                                            # 상사점 가까이: 점화 불꽃
            x, y = f(0, 27.2)
            add([(x + (3.6 if i % 2 == 0 else 1.2) * math.cos(i * math.pi / 5), y + (2.6 if i % 2 == 0 else .9) * math.sin(i * math.pi / 5)) for i in range(10)], 'band', .5)
    add(circle(CX, CY, 3, 12), 'bolt', .9)
    add(circle(*pin, 2.2, 10), 'bolt', .8)

    for a, side, f, v in banks:                                   # 헤드, 밸브, 로커 커버
        lift = 1.8 * max(0.0, math.sin(th - a))
        for u in (-3.2, 3.2):
            d = lift if u * side > 0 else 0
            add(box(f, u - .6, 28 - d, u + .6, 30), 'light', .5)
            add([f(u - 2.1, 27.4 - d), f(u + 2.1, 27.4 - d), f(u + .7, 28.6 - d), f(u - .7, 28.6 - d)], 'bolt', .6)
        add(box(f, -10, 28.8, 10, 33.4, 1), 'light')
        add(box(f, -10, 28.8, 10, 30, .4), 'band', .6)
        for u in (-7.4, 7.4):
            add(circle(*f(u, 31.8), 1.15, 6), 'bolt', .6)
        add(box(f, -9, 33.4, 9, 39.2, 2.6), 'cover')
        add(box(f, -7, 36.8, 3.5, 38, .6), 'shine', 0)
        add(box(f, -7, 34.4, 7, 35.2, .3), 'shade', 0)
        add(circle(*f(side * -3.5, 40), 2, 12), 'can2' if side < 0 else 'can', .9)   # 오일 캡

    # 앞: 구동 벨트 + 풀리 + 발전기
    alt, crankp = (50, 56), (32, 51.5)
    add(tube([(crankp[0], crankp[1] - 3.6), (alt[0] - .5, alt[1] - 5)], 1.5), 'hose', .6)
    add(tube([(crankp[0] + .5, crankp[1] + 3.8), (alt[0] - 1, alt[1] + 5)], 1.5), 'hose', .6)
    for (x, y), r in ((crankp, 4.2), (alt, 5.6)):
        add(circle(x, y, r), 'rim', 1)
        add(circle(x, y, r * .62), 'can', .8)
        for i in range(3):
            q = th * (1 if r < 5 else 2) + i * math.tau / 3
            add(tube([(x, y), (x + r * .58 * math.cos(q), y + r * .58 * math.sin(q))], .9), 'hole', 0)
        add(circle(x, y, 1.3, 8), 'bolt', .6)
    return s


if __name__ == '__main__':
    build('22', shapes(.12), cover=COVER)
    for i in range(6):
        build('22', shapes((.12 + i / 6) % 1), tag=f'f{i}', cover=COVER)
