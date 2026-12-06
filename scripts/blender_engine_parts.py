"""엔진 3D 위젯용 실사 부품(피스톤·커넥팅 로드·크랭크 웹/핀)을 블렌더로 만들고 질감을 구워 GLB로 내보낸다.

실행:  blender -b --factory-startup --python scripts/blender_engine_parts.py -- [출력폴더]
결과:  assets/engine/parts.glb (+ 미리보기 parts_preview.png)

단위는 위젯 단위(보어 0.95 = 81mm). 블렌더는 Z가 위, glTF로 나가면 three.js 의 +Y 가 된다.
  piston     : 원점 = 피스톤 중심, 핀 축은 블렌더 Y(→ three −Z), 핀 중심 z=−0.22 (위젯의 피스톤 그룹과 같음)
  rod_big    : 원점 = 크랭크핀 중심(대단부), 로드 축 +Z
  rod_small  : 원점 = 피스톤 핀 중심(소단부)
  rod_beam   : z 0→1 단위 길이 I빔(three 에서 y 로 늘림), 대단부→소단부로 가늘어짐
  crank_web  : 원점 = 메인 저널 중심, 핀 중심 z=0.55(R 기준), 두께 방향 Y. three 에서 y 를 R/0.55 로 늘림
  crank_pin  : 반지름 0.13, Y 방향 단위 길이(three 에서 z 로 늘림)
질감: 절차적 셰이더(주조 알루미늄·연소 그을음·가공 자국·단조강·연마강·청동 베어링)를 1장짜리 텍스처로 굽는다
(색×앰비언트 오클루전, 거칠기, 노멀). 실시간에서도 그림자 깊이와 금속 질감이 살아 있게.
"""
import bpy, bmesh, math, os, sys
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = argv[0] if argv else os.path.join(HERE, '..', 'assets', 'engine')
os.makedirs(OUT, exist_ok=True)
TEX = 1024

bpy.ops.wm.read_factory_settings(use_empty=True)
scn = bpy.context.scene
scn.render.engine = 'CYCLES'
scn.cycles.device = 'CPU'
scn.cycles.samples = 64


# ---------- 모델링 도우미 ----------
def link(ob):
    bpy.context.collection.objects.link(ob)
    return ob

def mesh_from_bm(name, bm):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    return link(bpy.data.objects.new(name, me))

def cyl(name, r, depth, loc=(0, 0, 0), axis='Z', verts=96):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=verts, radius1=r, radius2=r, depth=depth)
    ob = mesh_from_bm(name, bm)
    if axis == 'Y': ob.rotation_euler = (math.radians(90), 0, 0)
    if axis == 'X': ob.rotation_euler = (0, math.radians(90), 0)
    ob.location = loc
    apply_tf(ob)
    return ob

def box(name, size, loc):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts: v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
    ob = mesh_from_bm(name, bm); ob.location = loc; apply_tf(ob)
    return ob

def apply_tf(ob):
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

def boolean(target, cutter, op='DIFFERENCE'):
    m = target.modifiers.new('b', 'BOOLEAN'); m.operation = op; m.object = cutter; m.solver = 'EXACT'
    bpy.context.view_layer.objects.active = target
    bpy.ops.object.modifier_apply(modifier=m.name)
    bpy.data.objects.remove(cutter, do_unlink=True)

def finish(ob, bevel=0.008, seg=2, angle=35):
    """모서리를 살짝 굴려(빛을 받는 하이라이트) 부드럽게 셰이딩"""
    bpy.context.view_layer.objects.active = ob
    if bevel:
        m = ob.modifiers.new('bev', 'BEVEL'); m.width = bevel; m.segments = seg; m.limit_method = 'ANGLE'; m.angle_limit = math.radians(angle)
        m.harden_normals = True
        bpy.ops.object.modifier_apply(modifier=m.name)
    bpy.ops.object.shade_smooth()
    try:
        bpy.ops.object.shade_auto_smooth(angle=math.radians(angle))
    except Exception:
        pass
    m = ob.modifiers.new('wn', 'WEIGHTED_NORMAL'); m.keep_sharp = True
    bpy.ops.object.modifier_apply(modifier=m.name)
    return ob

def join(objs, name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join(); objs[0].name = name; objs[0].data.name = name
    return objs[0]


# ---------- 재질(절차적) ----------
def principled(name):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    return m, nt, b

def noise(nt, scale, detail=6, coord='Object'):
    tc = nt.nodes.new('ShaderNodeTexCoord'); n = nt.nodes.new('ShaderNodeTexNoise')
    n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail
    nt.links.new(tc.outputs[coord], n.inputs['Vector'])
    return n

def maprange(nt, src, a, b):
    mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['To Min'].default_value = a; mr.inputs['To Max'].default_value = b
    nt.links.new(src, mr.inputs['Value'])
    return mr.outputs['Result']

def mat_metal(name, col, rough, rvar, nscale, bump=0.0, bumpscale=30, stripes=0.0, soot=False):
    m, nt, b = principled(name)
    b.inputs['Metallic'].default_value = 1.0
    n = noise(nt, nscale)
    r = maprange(nt, n.outputs['Fac'], rough - rvar, rough + rvar)
    colr = nt.nodes.new('ShaderNodeMix'); colr.data_type = 'RGBA'
    colr.inputs[6].default_value = (*col, 1); colr.inputs[7].default_value = (col[0] * 0.82, col[1] * 0.82, col[2] * 0.82, 1)
    nt.links.new(n.outputs['Fac'], colr.inputs[0])
    out_col, out_r = colr.outputs[2], r
    if soot:   # 피스톤 크라운: 위를 향한 면에 연소 그을음(어둡고 거침)
        geo = nt.nodes.new('ShaderNodeNewGeometry'); sep = nt.nodes.new('ShaderNodeSeparateXYZ')
        nt.links.new(geo.outputs['Normal'], sep.inputs[0])
        up = maprange(nt, sep.outputs['Z'], 0, 1)
        n2 = noise(nt, 9, 8)
        mul = nt.nodes.new('ShaderNodeMath'); mul.operation = 'MULTIPLY'
        nt.links.new(up, mul.inputs[0]); nt.links.new(n2.outputs['Fac'], mul.inputs[1])
        tc = nt.nodes.new('ShaderNodeTexCoord'); sz = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Object'], sz.inputs[0])
        top = nt.nodes.new('ShaderNodeMapRange'); top.inputs['From Min'].default_value = 0.26; top.inputs['From Max'].default_value = 0.31
        nt.links.new(sz.outputs['Z'], top.inputs['Value'])
        mk = nt.nodes.new('ShaderNodeMath'); mk.operation = 'MULTIPLY'; nt.links.new(mul.outputs[0], mk.inputs[0]); nt.links.new(top.outputs['Result'], mk.inputs[1])
        s2 = nt.nodes.new('ShaderNodeMath'); s2.operation = 'MULTIPLY'; s2.inputs[1].default_value = 1.6; s2.use_clamp = True; nt.links.new(mk.outputs[0], s2.inputs[0])
        c2 = nt.nodes.new('ShaderNodeMix'); c2.data_type = 'RGBA'; c2.inputs[7].default_value = (0.09, 0.08, 0.07, 1)
        nt.links.new(s2.outputs[0], c2.inputs[0]); nt.links.new(out_col, c2.inputs[6]); out_col = c2.outputs[2]
        r2 = nt.nodes.new('ShaderNodeMix'); r2.data_type = 'FLOAT'; r2.inputs[3].default_value = 0.8
        nt.links.new(s2.outputs[0], r2.inputs[0]); nt.links.new(out_r, r2.inputs[2]); out_r = r2.outputs[0]
    nt.links.new(out_col, b.inputs['Base Color']); nt.links.new(out_r, b.inputs['Roughness'])
    if bump or stripes:
        bm_ = nt.nodes.new('ShaderNodeBump'); bm_.inputs['Distance'].default_value = 0.002
        src = None
        if stripes:   # 선반 가공 자국: 축 방향으로 촘촘한 띠
            tc = nt.nodes.new('ShaderNodeTexCoord'); w = nt.nodes.new('ShaderNodeTexWave'); w.wave_type = 'BANDS'; w.bands_direction = 'Z'
            w.inputs['Scale'].default_value = stripes; w.inputs['Distortion'].default_value = 1.5
            nt.links.new(tc.outputs['Object'], w.inputs['Vector']); src = w.outputs['Fac']; bm_.inputs['Strength'].default_value = 0.12
        if bump:
            nb = noise(nt, bumpscale, 10); bm_.inputs['Strength'].default_value = bump
            if src is not None:
                add = nt.nodes.new('ShaderNodeMath'); add.operation = 'ADD'; nt.links.new(src, add.inputs[0]); nt.links.new(nb.outputs['Fac'], add.inputs[1]); src = add.outputs[0]
            else: src = nb.outputs['Fac']
        nt.links.new(src, bm_.inputs['Height']); nt.links.new(bm_.outputs['Normal'], b.inputs['Normal'])
    return m

M_ALU = mat_metal('alu', (0.80, 0.80, 0.81), 0.36, 0.12, 40, bump=0.06, bumpscale=180, stripes=90, soot=True)
M_STEEL = mat_metal('steel', (0.56, 0.57, 0.59), 0.40, 0.10, 18, bump=0.18, bumpscale=60)
M_POL = mat_metal('polished', (0.88, 0.88, 0.89), 0.12, 0.04, 30, stripes=160)
M_BRONZE = mat_metal('bronze', (0.80, 0.58, 0.33), 0.30, 0.06, 30, bump=0.05, bumpscale=120)

def assign(ob, mat):
    ob.data.materials.clear(); ob.data.materials.append(mat)


# ---------- 피스톤 ----------
def make_piston():
    p = cyl('piston', 0.472, 0.6, (0, 0, 0))
    boolean(p, cyl('cav', 0.405, 0.5, (0, 0, -0.07)))                                     # 속이 빈 스커트(크라운 두께 0.12)
    for sy in (-1, 1): boolean(p, box('cut', (0.62, 0.3, 0.36), (0, sy * 0.52, -0.14)))  # 핀 보스 쪽 스커트를 깎아냄(추력면만 남김)
    for zc, h in ((0.18, 0.032), (0.06, 0.032), (-0.06, 0.045)):                           # 링 홈 3줄(맨 아래 오일 링이 넓음)
        ring = cyl('rg', 0.49, h, (0, 0, zc)); boolean(ring, cyl('ri', 0.438, h + 0.02, (0, 0, zc))); boolean(p, ring)
    for sx in (-1, 1): boolean(p, cyl('vr', 0.15, 0.04, (sx * 0.2, 0, 0.3)))               # 밸브 릴리프(크라운의 얕은 홈)
    boss = cyl('boss', 0.165, 0.62, (0, 0, -0.22), 'Y'); boolean(boss, cyl('bh', 0.112, 0.7, (0, 0, -0.22), 'Y'))
    boolean(p, boss, 'UNION')
    boolean(p, box('slot', (0.5, 0.15, 0.5), (0, 0, -0.3)))                               # 보스 가운데 틈: 로드 소단부 자리
    boolean(p, cyl('ph', 0.112, 1.2, (0, 0, -0.22), 'Y'))
    finish(p, 0.006, 2, 40); assign(p, M_ALU)
    pin = cyl('wpin', 0.108, 0.78, (0, 0, -0.22), 'Y', 64); boolean(pin, cyl('pi', 0.06, 0.9, (0, 0, -0.22), 'Y', 48))
    finish(pin, 0.008, 2); assign(pin, M_POL)
    clips = []
    for sy in (-1, 1):   # 핀 고정 서클립
        c = cyl('clip', 0.1, 0.012, (0, sy * 0.395, -0.22), 'Y', 48); boolean(c, cyl('ci', 0.075, 0.05, (0, sy * 0.395, -0.22), 'Y', 48)); assign(c, M_STEEL); clips.append(c)
    return [p, pin] + clips


# ---------- 커넥팅 로드 ----------
def make_rod():
    # 대단부: 눈(eye) + 캡 + 볼트 2개 + 청동 베어링 셸
    big = cyl('rod_big', 0.27, 0.12, (0, 0, 0), 'Y')
    boolean(big, box('cb', (0.76, 0.14, 0.16), (0, 0, -0.06)), 'UNION')                   # 캡 양쪽 볼트 받침
    boolean(big, box('sh', (0.4, 0.14, 0.2), (0, 0, 0.17)), 'UNION')                        # 빔으로 이어지는 어깨
    boolean(big, cyl('bh', 0.142, 0.3, (0, 0, 0), 'Y'))
    boolean(big, box('split', (0.9, 0.2, 0.006), (0, 0, -0.005)))                          # 캡 분할선
    finish(big, 0.01, 2); assign(big, M_STEEL)
    shell = cyl('bear', 0.142, 0.115, (0, 0, 0), 'Y', 96); boolean(shell, cyl('bi', 0.131, 0.2, (0, 0, 0), 'Y', 96)); assign(shell, M_BRONZE)
    bolts = []
    for sx in (-1, 1):
        b = cyl('bolt', 0.032, 0.36, (sx * 0.3, 0, -0.02)); boolean(b, cyl('bhd', 0.058, 0.05, (sx * 0.3, 0, -0.2), verts=6), 'UNION')
        finish(b, 0.004, 1); assign(b, M_POL); bolts.append(b)
    big_all = join([big, shell] + bolts, 'rod_big')
    # 소단부: 눈 + 청동 부싱
    sm = cyl('rod_small', 0.165, 0.1, (0, 0, 0), 'Y'); boolean(sm, cyl('sh', 0.115, 0.3, (0, 0, 0), 'Y'))
    finish(sm, 0.008, 2); assign(sm, M_STEEL)
    bu = cyl('bush', 0.115, 0.098, (0, 0, 0), 'Y', 64); boolean(bu, cyl('bi', 0.108, 0.2, (0, 0, 0), 'Y', 64)); assign(bu, M_BRONZE)
    oil = cyl('oil', 0.02, 0.3, (0, 0, 0.15)); boolean(sm, oil)                                # 윗면 오일 구멍
    small_all = join([sm, bu], 'rod_small')
    # I빔: 단위 길이, 대단부 쪽이 넓고 소단부 쪽이 좁음. 양면을 파서 가운데 웹만 얇게
    bm = bmesh.new()
    prof = lambda w, d: [(-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2)]
    rings = []
    for z, w in ((0.0, 0.2), (1.0, 0.13)):
        rings.append([bm.verts.new((x, y, z)) for x, y in prof(w, 0.105)])
    bm.faces.new(rings[0][::-1]); bm.faces.new(rings[1])
    for i in range(4): bm.faces.new((rings[0][i], rings[0][(i + 1) % 4], rings[1][(i + 1) % 4], rings[1][i]))
    beam = mesh_from_bm('rod_beam', bm)
    for sy in (-1, 1):   # 양면 포켓(I 단면)
        bm2 = bmesh.new(); vs = []
        for z, w in ((0.12, 0.12), (0.9, 0.07)):
            vs.append([bm2.verts.new((x, sy * 0.05 + y, z)) for x, y in prof(w, 0.06)])
        bm2.faces.new(vs[0][::-1]); bm2.faces.new(vs[1])
        for i in range(4): bm2.faces.new((vs[0][i], vs[0][(i + 1) % 4], vs[1][(i + 1) % 4], vs[1][i]))
        boolean(beam, mesh_from_bm('pk', bm2))
    finish(beam, 0.008, 2, 30); assign(beam, M_STEEL)
    return big_all, small_all, beam


# ---------- 크랭크 웹(평형추)·핀 ----------
def hull(pts):
    pts = sorted(set(pts))
    def cross(o, a, b): return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    lo, up = [], []
    for p in pts:
        while len(lo) >= 2 and cross(lo[-2], lo[-1], p) <= 0: lo.pop()
        lo.append(p)
    for p in reversed(pts):
        while len(up) >= 2 and cross(up[-2], up[-1], p) <= 0: up.pop()
        up.append(p)
    return lo[:-1] + up[:-1]

def make_web():
    R = 0.55; pts = []
    for k in range(64):
        a = 2 * math.pi * k / 64
        pts.append((round(0.25 * math.cos(a), 5), round(R + 0.25 * math.sin(a), 5)))      # 핀 쪽
        pts.append((round(0.29 * math.cos(a), 5), round(0.29 * math.sin(a), 5)))          # 메인 저널 쪽
    for k in range(48):   # 아래 반달 평형추(±72°)
        a = math.radians(-90 - 72 + 144 * k / 47)
        pts.append((round(0.64 * math.cos(a), 5), round(0.64 * math.sin(a), 5)))
    h = hull(pts)
    bm = bmesh.new(); t = 0.1
    f0 = [bm.verts.new((x, -t / 2, z)) for x, z in h]; f1 = [bm.verts.new((x, t / 2, z)) for x, z in h]
    bm.faces.new(f0); bm.faces.new(f1[::-1])
    n = len(h)
    for i in range(n): bm.faces.new((f0[i], f1[i], f1[(i + 1) % n], f0[(i + 1) % n]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    web = mesh_from_bm('crank_web', bm)
    boolean(web, cyl('oil', 0.035, 0.3, (0, 0, R * 0.5), 'Y'))                            # 오일 통로 구멍
    for sx in (-1, 1): boolean(web, cyl('dr', 0.05, 0.3, (sx * 0.3, 0, -0.46), 'Y'))     # 밸런스 맞춤 드릴 자국
    finish(web, 0.018, 3, 30); assign(web, M_STEEL)
    pin = cyl('crank_pin', 0.13, 1.0, (0, 0, 0), 'Y', 96)
    boolean(pin, cyl('oh', 0.025, 0.4, (0, 0, 0), 'X'))                                    # 핀 오일 구멍
    finish(pin, 0.01, 2); assign(pin, M_POL)
    return web, pin


# ---------- 실린더 헤드·캠·밸브·플라이휠·댐퍼 풀리 ----------
M_CAST = mat_metal('cast_alu', (0.66, 0.66, 0.64), 0.62, 0.14, 22, bump=0.45, bumpscale=260)   # 모래 주조 알루미늄(오톨도톨)
M_IRON = mat_metal('cast_iron', (0.30, 0.30, 0.31), 0.52, 0.12, 14, bump=0.3, bumpscale=180)
M_MACH = mat_metal('machined', (0.72, 0.72, 0.73), 0.22, 0.05, 30, stripes=220)                 # 선반으로 깎은 면

def mat_rubber():
    m, nt, b = principled('rubber')
    b.inputs['Metallic'].default_value = 0.0; b.inputs['Base Color'].default_value = (0.025, 0.025, 0.028, 1)
    n = noise(nt, 60); nt.links.new(maprange(nt, n.outputs['Fac'], 0.7, 0.9), b.inputs['Roughness'])
    return m
M_RUB = mat_rubber()

def make_head():
    """실린더 1개분 헤드(블렌더 x 1.2 × y 0.966 × z 0.32): 옆면 냉각 핀·흡/배기 포트, 위 점화 플러그 자리·헤드 볼트"""
    h = box('head_unit', (1.2, 0.966, 0.32), (0, 0, 0))
    boolean(h, box('gk', (1.3, 1.1, 0.012), (0, 0, -0.13)))                                  # 헤드 개스킷 자리 홈
    parts_ = []
    for sx in (-1, 1):
        port = cyl('port', 0.11, 0.14, (sx * 0.64, 0, 0.02), 'X', 48)                         # 포트 플랜지(−x 배기, +x 흡기)
        boolean(port, cyl('ph', 0.07, 0.3, (sx * 0.66, 0, 0.02), 'X', 32)); parts_.append(port)
        for zf in (-0.1, 0.13):                                                               # 냉각 핀
            parts_.append(box('fin', (0.07, 0.9, 0.022), (sx * 0.63, 0, zf)))
    boss = cyl('plugb', 0.1, 0.07, (0, 0, 0.19)); boolean(boss, cyl('pbh', 0.05, 0.2, (0, 0, 0.19))); parts_.append(boss)
    for sx in (-1, 1):
        for sy in (-1, 1): parts_.append(cyl('hb', 0.045, 0.05, (sx * 0.47, sy * 0.36, 0.18), verts=6))   # 헤드 볼트(육각)
    for o in parts_: finish(o, 0.006, 2)
    finish(h, 0.012, 2)
    h = join([h] + parts_, 'head_unit'); assign(h, M_CAST)
    return h

def make_cam_lobe():
    pts = []
    for k in range(64):
        a = 2 * math.pi * k / 64
        pts.append((round(0.1 * math.cos(a), 5), round(0.1 * math.sin(a), 5)))               # 기초원
        pts.append((round(0.085 + 0.045 * math.cos(a), 5), round(0.045 * math.sin(a), 5)))  # 노즈(양정)
    h = hull(pts)
    bm = bmesh.new(); t = 0.1
    f0 = [bm.verts.new((x, -t / 2, z)) for x, z in h]; f1 = [bm.verts.new((x, t / 2, z)) for x, z in h]
    bm.faces.new(f0); bm.faces.new(f1[::-1])
    for i in range(len(h)): bm.faces.new((f0[i], f1[i], f1[(i + 1) % len(h)], f0[(i + 1) % len(h)]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    lobe = mesh_from_bm('cam_lobe', bm); finish(lobe, 0.008, 2, 30); assign(lobe, M_POL)
    return lobe

def make_valve():
    """포펫 밸브: 면(아래, z=0)이 넓고 목이 좁아지며 스템으로. 위에 리테이너·코터"""
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=48, radius1=0.15, radius2=0.15, depth=0.02, matrix=__import__('mathutils').Matrix.Translation((0, 0, 0.01)))
    bmesh.ops.create_cone(bm, cap_ends=True, segments=48, radius1=0.15, radius2=0.035, depth=0.08, matrix=__import__('mathutils').Matrix.Translation((0, 0, 0.06)))
    head = mesh_from_bm('vhead', bm); finish(head, 0.004, 1); assign(head, M_STEEL)
    stem = cyl('stem', 0.03, 0.5, (0, 0, 0.3), verts=24); finish(stem, 0, 1); assign(stem, M_POL)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=32, radius1=0.05, radius2=0.078, depth=0.035, matrix=__import__('mathutils').Matrix.Translation((0, 0, 0.53)))
    ret = mesh_from_bm('ret', bm); finish(ret, 0.003, 1); assign(ret, M_STEEL)
    return join([head, stem, ret], 'valve')

def make_flywheel():
    fw = cyl('flywheel', 0.98, 0.14, (0, 0, 0), 'Y', 128); assign(fw, M_IRON)
    boolean(fw, cyl('rec', 0.62, 0.05, (0, 0.06, 0), 'Y', 96))                             # 클러치 면 쪽 오목
    for k in range(6):                                                                       # 크랭크 플랜지 볼트 구멍
        a = 2 * math.pi * k / 6; boolean(fw, cyl('bh', 0.035, 0.3, (0.25 * math.cos(a), 0, 0.25 * math.sin(a)), 'Y', 24))
    for k in range(8):                                                                       # 경량화 구멍
        a = 2 * math.pi * (k + 0.5) / 8; boolean(fw, cyl('lh', 0.08, 0.3, (0.5 * math.cos(a), 0, 0.5 * math.sin(a)), 'Y', 32))
    finish(fw, 0.01, 2)
    face = cyl('face', 0.9, 0.012, (0, -0.072, 0), 'Y', 128); boolean(face, cyl('fi', 0.66, 0.1, (0, -0.072, 0), 'Y', 96)); assign(face, M_MACH)   # 마찰면(가공)
    ring = cyl('ring', 1.02, 0.1, (0, 0, 0), 'Y', 128); boolean(ring, cyl('ri', 0.97, 0.2, (0, 0, 0), 'Y', 128))
    bm = bmesh.new(); N = 110                                                                # 링기어 톱니 110개(스타터 피니언과 맞물림)
    for k in range(N):
        a = 2 * math.pi * k / N
        r = bmesh.ops.create_cube(bm, size=1.0)
        M = __import__('mathutils').Matrix
        mat = M.Rotation(-a, 4, 'Y') @ M.Translation((1.045, 0, 0)) @ M.Diagonal((0.05, 0.1, 0.03, 1))
        bmesh.ops.transform(bm, matrix=mat, verts=r['verts'])
    teeth = mesh_from_bm('teeth', bm)
    ring = join([ring, teeth], 'ring'); finish(ring, 0.004, 1); assign(ring, M_STEEL)
    return join([fw, face, ring], 'flywheel')

def make_pulley():
    """비틀림 진동 댐퍼 풀리: 허브 — 고무 링 — 관성 링(벨트 홈)"""
    hub = cyl('hub', 0.25, 0.22, (0, 0, 0), 'Y', 64); boolean(hub, cyl('hh', 0.1, 0.4, (0, 0, 0), 'Y', 32))
    web = cyl('pweb', 0.43, 0.06, (0, 0, 0), 'Y', 96)
    for k in range(5):
        a = 2 * math.pi * k / 5; boolean(web, cyl('wh', 0.06, 0.2, (0.33 * math.cos(a), 0, 0.33 * math.sin(a)), 'Y', 24))
    rub = cyl('rub', 0.475, 0.14, (0, 0, 0), 'Y', 96); boolean(rub, cyl('rbi', 0.43, 0.3, (0, 0, 0), 'Y', 96)); assign(rub, M_RUB)
    ring = cyl('iring', 0.6, 0.16, (0, 0, 0), 'Y', 128); boolean(ring, cyl('iri', 0.475, 0.3, (0, 0, 0), 'Y', 96))
    for k in range(6):                                                                       # 폴리 V벨트 홈 6줄
        g = cyl('gv', 0.66, 0.012, (0, -0.06 + k * 0.024, 0), 'Y', 128); boolean(g, cyl('gvi', 0.575, 0.05, (0, -0.06 + k * 0.024, 0), 'Y', 128)); boolean(ring, g)
    boolean(ring, box('tm', (0.03, 0.2, 0.05), (0, 0, 0.6)))                                 # 타이밍 마크 홈
    for o in (hub, web, ring): finish(o, 0.006, 2); assign(o, M_MACH if o is not web else M_STEEL)
    return join([hub, web, rub, ring], 'pulley')


# ---------- 굽기(bake): 절차 질감 → 텍스처 1세트 ----------
def bake(ob, tag, size=None):
    TEXS = size or TEX
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    for i in reversed(range(len(ob.material_slots))):   # 불리언 절단 도구가 남긴 빈 재질 칸 제거
        if ob.material_slots[i].material is None:
            ob.active_material_index = i; bpy.ops.object.material_slot_remove()
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.01)
    bpy.ops.object.mode_set(mode='OBJECT')
    imgs = {}
    for kind in ('DIFFUSE', 'ROUGHNESS', 'NORMAL', 'AO'):
        img = bpy.data.images.new(f'{tag}_{kind}', TEXS, TEXS, alpha=False)
        img.colorspace_settings.name = 'sRGB' if kind == 'DIFFUSE' else 'Non-Color'
        for mat in ob.data.materials:
            nt = mat.node_tree; node = nt.nodes.get('BAKE') or nt.nodes.new('ShaderNodeTexImage'); node.name = 'BAKE'
            node.image = img; nt.nodes.active = node
        kw = {'type': kind, 'margin': 8}
        if kind == 'DIFFUSE': kw['pass_filter'] = {'COLOR'}
        scn.cycles.samples = 64 if kind == 'AO' else 4
        # 금속(Metallic=1)은 디퓨즈 색이 0으로 구워져 검게 나온다 → 바탕색을 구울 때만 금속도를 0으로
        saved = [(m_.node_tree.nodes['Principled BSDF'], m_.node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value) for m_ in ob.data.materials]
        if kind == 'DIFFUSE':
            for bsdf, _ in saved: bsdf.inputs['Metallic'].default_value = 0.0
        bpy.ops.object.bake(**kw)
        for bsdf, v in saved: bsdf.inputs['Metallic'].default_value = v
        imgs[kind] = img
    # 색 × AO (오목한 곳이 어두워져 깊이감) — glTF 는 occlusion 도 따로 지원하지만 한 장으로 합쳐 가볍게
    import numpy as np
    d = np.array(imgs['DIFFUSE'].pixels[:]).reshape(-1, 4); a = np.array(imgs['AO'].pixels[:]).reshape(-1, 4)
    d[:, :3] *= (0.35 + 0.65 * a[:, :1]); imgs['DIFFUSE'].pixels[:] = d.ravel()
    # 구운 텍스처로 새 재질 하나
    m = bpy.data.materials.new(tag); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Metallic'].default_value = 1.0
    tc = nt.nodes.new('ShaderNodeTexImage'); tc.image = imgs['DIFFUSE']; nt.links.new(tc.outputs['Color'], b.inputs['Base Color'])
    tr = nt.nodes.new('ShaderNodeTexImage'); tr.image = imgs['ROUGHNESS']; nt.links.new(tr.outputs['Color'], b.inputs['Roughness'])
    tn = nt.nodes.new('ShaderNodeTexImage'); tn.image = imgs['NORMAL']; nm = nt.nodes.new('ShaderNodeNormalMap')
    nt.links.new(tn.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], b.inputs['Normal'])
    ob.data.materials.clear(); ob.data.materials.append(m)


piston_parts = make_piston()
piston = join(piston_parts, 'piston')
rod_big, rod_small, rod_beam = make_rod()
web, cpin = make_web()
head = make_head(); lobe = make_cam_lobe(); valve = make_valve(); fly = make_flywheel(); pul = make_pulley()
parts = [piston, rod_big, rod_small, rod_beam, web, cpin, head, lobe, valve, fly, pul]

# 미리보기 렌더(굽기 전 절차 재질): 햇빛 + 그림자로 디테일 확인
def preview(path, lay=None):
    lay = lay or [(piston, (-1.5, 0, -0.35)), (rod_big, (0, 0, -0.55)), (rod_small, (0, 0, 0.92)), (rod_beam, (0, 0, -0.55)), (web, (1.5, 0, -0.3)), (cpin, (1.5, 0.3, 0.25))]
    dup = []
    for ob in parts: ob.hide_render = True
    for ob, loc in lay:
        d = ob.copy(); d.data = ob.data.copy(); link(d); d.location = loc; d.hide_render = False
        if ob is rod_beam: d.scale = (1, 1, 1.47)
        if ob is fly: d.rotation_euler = (0, 0, math.radians(-25))
        dup.append(d)
    gnd = box('ground', (12, 12, 0.02), (0, 0, -0.96)); gm = bpy.data.materials.new('g'); gm.use_nodes = True
    gm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.35, 0.36, 0.38, 1); gm.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.6
    assign(gnd, gm); dup.append(gnd)
    sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 4.5; sun.angle = math.radians(2.5)
    so = link(bpy.data.objects.new('sun', sun)); so.rotation_euler = (math.radians(48), math.radians(10), math.radians(35))
    w = bpy.data.worlds.new('w'); w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0.55, 0.62, 0.72, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 0.7
    scn.world = w
    cam = link(bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))); cam.location = (2.2, -5.6, 2.3)
    cam.rotation_euler = (Vector((0.1, 0, 0.35)) - cam.location).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = 42
    scn.camera = cam; scn.render.resolution_x = 1280; scn.render.resolution_y = 720; scn.cycles.samples = 48
    scn.render.filepath = path; bpy.ops.render.render(write_still=True)
    for d in dup + [so, cam]: bpy.data.objects.remove(d, do_unlink=True)
    for ob in parts: ob.hide_render = False

preview(os.path.join(OUT, 'parts_preview.png'))
preview(os.path.join(OUT, 'parts_preview2.png'), [(head, (-1.6, 0.2, -0.7)), (lobe, (-1.6, -0.9, -0.82)), (valve, (-0.4, 0.0, -0.95)), (fly, (0.9, 0.6, 0.05)), (pul, (2.1, -0.9, -0.35))])

for ob, tag, sz in ((piston, 'piston', 512), (rod_big, 'rod_big', 512), (rod_small, 'rod_small', 512), (rod_beam, 'rod_beam', 512), (web, 'crank_web', 512), (cpin, 'crank_pin', 512),
                    (head, 'head_unit', 512), (lobe, 'cam_lobe', 256), (valve, 'valve', 512), (fly, 'flywheel', 512), (pul, 'pulley', 512)):
    bake(ob, tag, sz)

bpy.ops.object.select_all(action='DESELECT')
for ob in parts: ob.select_set(True)
glb = os.path.join(OUT, 'parts.glb')
bpy.ops.export_scene.gltf(filepath=glb, export_format='GLB', use_selection=True, export_yup=True, export_apply=True,
                          export_image_format='WEBP', export_texcoords=True, export_normals=True, export_tangents=False)
print('ENGINE_PARTS_OK', glb, os.path.getsize(glb), 'tris', sum(len(o.data.polygons) for o in parts))
