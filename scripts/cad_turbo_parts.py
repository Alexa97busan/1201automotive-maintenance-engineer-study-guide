"""터보 부품 CAD(build123d) → STL. 축 = Z, 터빈 휠 반지름 = 1.
python scripts/cad_turbo_parts.py <출력폴더>  뒤에 blender_turbo_parts.py 로 GLB 를 만든다."""
import math, sys
from build123d import *

OUT = sys.argv[1]
def rot(r, a): return (r * math.cos(a), r * math.sin(a))

def blade(r0, r1, z0, z1, twist, sweep, th, a0=0.0, n=5):
    """허브(r0)→끝(r1)으로 가며 비틀린 날개: 높이별 단면을 로프트."""
    faces = []
    for i in range(n):
        t = i / (n - 1)
        z = z0 + (z1 - z0) * t
        a = a0 + twist * t * t
        ro = r1 - (r1 - r0) * 0.45 * t          # 출구 쪽은 지름이 줄어든다
        ri = r0 * (1 - 0.45 * t)
        mid = [(ri, a), ((ri + ro) / 2, a + sweep * 0.35), (ro, a + sweep)]
        up = [(*rot(r, b + th / 2 / r), z) for r, b in mid]
        dn = [(*rot(r, b - th / 2 / r), z) for r, b in mid]
        w = Wire([Edge.make_spline([Vector(*p) for p in up]), Edge.make_line(up[-1], dn[-1]),
                  Edge.make_spline([Vector(*p) for p in dn[::-1]]), Edge.make_line(dn[0], up[0])])
        faces.append(Face(w))
    return loft(faces)

def hub(prof):
    pts = [Vector(r, 0, z) for r, z in prof]
    w = Wire([Edge.make_spline(pts), Edge.make_line(pts[-1], (0, 0, pts[-1].Z)),
              Edge.make_line((0, 0, pts[-1].Z), (0, 0, pts[0].Z)), Edge.make_line((0, 0, pts[0].Z), pts[0])])
    return revolve(Face(w), axis=Axis.Z)

def wheel(name, nblade, twist, sweep, splitter=False):
    parts = [hub([(0.78, -0.38), (0.45, -0.2), (0.24, 0.12), (0.18, 0.46)])]
    for k in range(nblade):
        a = 2 * math.pi * k / nblade
        parts.append(blade(0.5, 1.0, -0.34, 0.42, twist, sweep, 0.055, a))
        if splitter:
            parts.append(blade(0.58, 1.0, -0.34, 0.08, twist * 0.5, sweep, 0.05, a + math.pi / nblade, 4))
    export_stl(Compound(parts), f'{OUT}/{name}.stl', 0.004, 0.2)

def half_volute(name, rc0, rt0, rt1, wall, n=24):
    """뒤쪽 절반만 있는 소용돌이관(단면이 보이게). 반환형 단면을 각도별로 로프트."""
    faces = []
    for i in range(n):
        t = i / (n - 1)
        a = math.radians(330) * t
        r = rt0 + (rt1 - rt0) * t                 # 관 반지름은 끝으로 갈수록 가늘게
        rc = rc0 + (r - rt1) * 0.9
        def P(rr, b):                              # b: 단면 각 (180°→360° = z<0 쪽)
            return Vector(*rot(rc + rr * math.cos(b), a), rr * math.sin(b))
        arc = lambda rr, b0, b1: Edge.make_three_point_arc(P(rr, b0), P(rr, (b0 + b1) / 2), P(rr, b1))
        w = Wire([arc(r + wall, math.pi * 1.0, math.pi * 2.0), Edge.make_line(P(r + wall, 2 * math.pi), P(r, 2 * math.pi)),
                  arc(r, 2 * math.pi, math.pi), Edge.make_line(P(r, math.pi), P(r + wall, math.pi))])
        faces.append(Face(w))
    export_stl(loft(faces), f'{OUT}/{name}.stl', 0.006, 0.2)

wheel('turbine', 11, 0.55, 0.45)
wheel('compressor', 6, -0.7, -0.55, splitter=True)
half_volute('volute_t', 1.72, 0.52, 0.14, 0.09)
half_volute('volute_c', 1.62, 0.46, 0.12, 0.07)
# 가변 노즐 베인(회전축 = 원점, 길이 방향 +X)
foil = Face(Wire([Edge.make_spline([Vector(-0.2, 0, 0), Vector(-0.08, 0.055, 0), Vector(0.22, 0.008, 0)]),
                  Edge.make_spline([Vector(0.22, 0.008, 0), Vector(-0.08, -0.02, 0), Vector(-0.2, 0, 0)])]))
v = extrude(foil, amount=0.2, both=True) + Cylinder(0.04, 0.56)
export_stl(v, f'{OUT}/vane.stl', 0.002, 0.2)
ring = Cylinder(1.55, 0.07) - Cylinder(1.43, 0.07)
export_stl(ring, f'{OUT}/ring.stl', 0.004, 0.15)
# 축 + 베어링 하우징
shaft = Cylinder(0.14, 3.5)
export_stl(shaft, f'{OUT}/shaft.stl', 0.004, 0.2)
body = Cylinder(0.55, 0.9)
for z in (-0.3, 0, 0.3):
    body += Pos(0, 0, z) * Cylinder(0.66, 0.1)
body -= Cylinder(0.2, 2)
body = split(body, Plane.XZ, keep=Keep.TOP)
export_stl(body, f'{OUT}/core.stl', 0.004, 0.2)
print('ok')
