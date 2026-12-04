"""윈95 아이콘 픽셀 그림자: 해가 바로 위(90°) → 아이콘 윤곽 둘레에 고르게 깔리는 그림자.
윤곽에서 멀어질수록 농도를 6단계로 낮추고 4x4 베이어 디더로 단계 사이를 픽셀 점으로 섞는다.
assets/desk-icons/win-NN.png(64px) → win-sh-NN.png(80px, 아이콘 중심에 맞춰 8px 여백)."""
import glob, math, os
from PIL import Image
B = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]
LV = [0, 26, 48, 70, 92, 118]          # 알파 단계(0~255)
R, PAD, S = 7.0, 8, 80
for f in sorted(glob.glob('assets/desk-icons/win-[0-9][0-9].png')):
    a = Image.open(f).split()[3]
    inside = [[a.getpixel((x, y)) > 0 for x in range(64)] for y in range(64)]
    pts = [(x + PAD, y + PAD) for y in range(64) for x in range(64)
           if inside[y][x] and not all(0 <= x+dx < 64 and 0 <= y+dy < 64 and inside[y+dy][x+dx] for dx, dy in ((1,0),(-1,0),(0,1),(0,-1)))]
    out = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    for y in range(S):
        for x in range(S):
            ix, iy = x - PAD, y - PAD
            if 0 <= ix < 64 and 0 <= iy < 64 and inside[iy][ix]: d = 0
            else: d = min(math.hypot(x - px, y - py) for px, py in pts if abs(x - px) <= R and abs(y - py) <= R) if any(abs(x-px) <= R and abs(y-py) <= R for px, py in pts) else 99
            if d > R: continue
            t = (1 - d / R) ** 1.4 * (len(LV) - 1)            # 연속 농도 → 단계 + 디더
            lo = int(t); fr = t - lo
            lv = lo + (1 if fr * 16 > B[y % 4][x % 4] + .5 else 0)
            lv = min(lv, len(LV) - 1)
            if LV[lv]: out.putpixel((x, y), (16, 12, 24, LV[lv]))
    out.save(f.replace('win-', 'win-sh-'))
    print(os.path.basename(f), end=' ')
