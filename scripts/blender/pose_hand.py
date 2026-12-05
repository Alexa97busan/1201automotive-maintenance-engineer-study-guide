import bpy, math, sys
from mathutils import Vector, Matrix
o = bpy.data.objects['Hand  - Realistic']
me = o.data
def ss(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a))); return t * t * (3 - 2 * t)
# 손가락: (이름, x 경계 lo, hi, 관절 MCP z, 끝 z, [MCP, PIP, DIP 각도])
F = [('pinky', 1.340, 1.379, 0.247, 0.172, [72, 82, 38]),
     ('ring', 1.379, 1.405, 0.256, 0.153, [70, 84, 38]),
     ('middle', 1.405, 1.4355, 0.259, 0.148, [68, 85, 38]),
     ('index', 1.4355, 1.468, 0.262, 0.158, [52, 78, 34])]
vs = [v.co.copy() for v in me.vertices]   # 로컬 = 월드 - loc (회전 없음)
L0 = o.location
W = [L0 + v for v in vs]
def cen(lo, hi, z, w=0.006):
    pts = [p for p in W if lo <= p.x < hi and abs(p.z - z) < w]
    if not pts: return None
    return sum(pts, Vector()) / len(pts)
new = [p.copy() for p in W]
for name, lo, hi, zm, zt, ang in F:
    J1 = cen(lo, hi, zm); Ltot = zm - zt
    J2z = zm - Ltot * 0.45; J3z = zm - Ltot * 0.72
    J2 = cen(lo, hi, J2z, 0.004); J3 = cen(lo, hi, J3z, 0.004)
    print(name, J1, J2, J3)
    for i, p in enumerate(W):
        # 이 손가락 소속 가중치(x 경계 부드럽게, 손바닥 쪽은 MCP 위에서 0)
        if not (lo - 0.004 <= p.x < hi + 0.004): continue
        wx = ss(lo - 0.004, lo + 0.002, p.x) * (1 - ss(hi - 0.002, hi + 0.004, p.x))
        if name == 'pinky': wx = 1 - ss(hi - 0.002, hi + 0.004, p.x)
        if name == 'index': wx = ss(lo - 0.004, lo + 0.002, p.x) * (1 - ss(hi - 0.003, hi + 0.006, p.x))
        if wx <= 0: continue
        q = p.copy()
        # 끝마디부터 차례로(FK): DIP → PIP → MCP
        for J, a, band in ((J3, ang[2], 0.006), (J2, ang[1], 0.007), (J1, ang[0], 0.012)):
            k = ss(J.z + band * 0.5, J.z - band * 0.5, p.z)   # 관절 아래쪽(손끝 쪽)일수록 1
            if k <= 0: continue
            R = Matrix.Rotation(math.radians(a * k * wx), 4, 'X')
            q = J + (R @ (q - J))
        new[i] = q
# 엄지: 바닥 관절 근처를 축으로 손바닥 쪽으로 감기
TJ = Vector((1.462, 0.012, 0.300))
for i, p in enumerate(W):
    if p.x > 1.466 and p.z < 0.31:
        k = ss(0.30, 0.27, p.z) * ss(1.466, 1.474, p.x)
        R = Matrix.Rotation(math.radians(-35 * k), 4, 'Y') @ Matrix.Rotation(math.radians(40 * k), 4, Vector((0.3, 0.2, 1)).normalized())
        new[i] = TJ + (R @ (new[i] - TJ))
for v, p in zip(me.vertices, new): v.co = p - L0
me.update()
# 손만 남기고 저장(작게)
o.modifiers['Multires'].levels = o.modifiers['Multires'].render_levels
for ob in list(bpy.data.objects):
    if ob != o: bpy.data.objects.remove(ob, do_unlink=True)
o.parent = None
bpy.ops.outliner.orphans_purge(do_recursive=True)
bpy.ops.wm.save_as_mainfile(filepath=sys.argv[-1], compress=True)
