"""12월 4일 모의고사 원본 사진에서 그림(회로도·파형·그래프)만 잘라 assets/exam/<회차>/q<번호>.jpg 로 저장.
python3 scripts/crop_exam_figs.py "<원본 사진 폴더>"
필기(체크·계산)가 겹친 곳은 흰색으로 지운다(ERASE: 잘라낸 그림 안의 좌표)."""
import sys, os, math
from PIL import Image, ImageDraw, ImageOps

SRC = sys.argv[1]
FIGS = {  # (회차, 번호): (사진, 자를 영역)
    ('1204-1', 11): ('1-1', (672, 1378, 1255, 1622)),
    ('1204-1', 39): ('1-2', (1318, 1728, 1542, 1908)),
    ('1204-2', 9):  ('2-1', (570, 428, 1015, 612)),
    ('1204-2', 39): ('2-2', (728, 1314, 940, 1446)),
    ('1204-4', 32): ('4-3', (75, 1455, 623, 1825)),
    ('1204-4', 33): ('4-3', (62, 2000, 640, 2200)),
}
ERASE = {  # 펜 자국: ('poly', 점들) / ('line', 시작, 끝, 두께, 남길 영역)
    ('1204-1', 11): [('poly', [(0, 0), (75, 0), (0, 105)]), ('poly', [(522, 0), (583, 0), (583, 36), (522, 36)])],
    ('1204-2', 39): [('poly', [(168, 0), (212, 0), (212, 20), (168, 20)])],
    ('1204-1', 39): [('line', (0, 54), (58, 2), 5, (22, 26, 54, 44))],
}

for (eid, n), (photo, box) in FIGS.items():
    im = ImageOps.grayscale(Image.open(os.path.join(SRC, photo + '.jpg')).crop(box))
    d = ImageDraw.Draw(im)
    for e in ERASE.get((eid, n), []):
        if e[0] == 'poly':
            d.polygon(e[1], fill=255)
        else:
            (x0, y0), (x1, y1), w, keep = e[1:]
            L = math.hypot(x1 - x0, y1 - y0)
            for y in range(im.height):
                for x in range(im.width):
                    t = ((x - x0) * (x1 - x0) + (y - y0) * (y1 - y0)) / L / L
                    dist = abs((x - x0) * (y1 - y0) - (y - y0) * (x1 - x0)) / L
                    inkeep = keep[0] <= x <= keep[2] and keep[1] <= y <= keep[3]
                    if -0.1 <= t <= 1.1 and dist <= w and not inkeep:
                        im.putpixel((x, y), 255)
    im = ImageOps.autocontrast(im, cutoff=1)
    if im.width < 420:  # 작은 그림은 2배로 (화면에서 너무 작지 않게)
        im = im.resize((im.width * 2, im.height * 2), Image.LANCZOS)
    os.makedirs(f'assets/exam/{eid}', exist_ok=True)
    im.save(f'assets/exam/{eid}/q{n}.jpg', quality=86)
    print(eid, n, im.size)
