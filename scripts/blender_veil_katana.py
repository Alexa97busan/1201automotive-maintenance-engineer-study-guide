# 바탕용 세로 일본도 v3 — 사실 재질(A) + CC0 실사 질감(B) + 기울어진 원근 구도(C)
# blender -b -P wall_katana_v3.py -- out.png
# 좌표: SVG wall_katana 칼 그룹(px)과 1:1 (1 unit = 1000px, Blender Y = -SVG y)
import bpy, bmesh, math, sys, os
from mathutils import Vector

OUT = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else '/tmp/wk3.png'
TEX = os.path.expanduser('~/.claude/skills/drawing/textures')
HDRI = os.path.expanduser('~/.claude/skills/drawing/hdri/studio.hdr')
PALETTE = dict(steel=(0.74, 0.76, 0.79, 1), hamon=(0.93, 0.93, 0.95, 1), gold=(0.95, 0.56, 0.10, 1),
               iron=(0.045, 0.04, 0.035, 1), ito=(0.008, 0.007, 0.007, 1), same=(0.56, 0.51, 0.41, 1))
LIGHT = Vector((-0.5, 0.55, 0.7)).normalized()      # 화면 왼쪽 위
TILT, SPIN = -24, 24                                 # 칼이 벽에 기댄 각도, 칼 자체 회전(도)
SEED = 1203

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
P = lambda x, y, z=0.0: Vector((x / 1000, -y / 1000, z))

# ---------- 재질 헬퍼 ----------
def new_mat(name):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']; return m, nt, b

def img(nt, path, non_color=True, vec=None):
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(path)
    if non_color: t.image.colorspace_settings.name = 'Non-Color'
    if vec is not None: nt.links.new(vec, t.inputs['Vector'])
    return t

def mapping(nt, coord='Object', scale=(1, 1, 1), rot=(0, 0, 0)):
    tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = scale; mp.inputs['Rotation'].default_value = [math.radians(r) for r in rot]
    nt.links.new(tc.outputs[coord], mp.inputs['Vector']); return mp.outputs['Vector']

def maprange(nt, src, a, b):
    mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['To Min'].default_value = a; mr.inputs['To Max'].default_value = b
    nt.links.new(src, mr.inputs['Value']); return mr.outputs['Result']

def bump(nt, height, strength, distance=0.001, normal=None):
    bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = strength; bp.inputs['Distance'].default_value = distance
    nt.links.new(height, bp.inputs['Height'])
    if normal is not None: nt.links.new(normal, bp.inputs['Normal'])
    return bp.outputs['Normal']

def normal_map(nt, path, vec, strength=1.0):
    t = img(nt, path, True, vec); nm = nt.nodes.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = strength
    nt.links.new(t.outputs['Color'], nm.inputs['Color']); return nm.outputs['Normal']

# 칼날: 거울 연마 + 고운 철 결(하다) + 안개 같은 하몬(날 쪽 물결 경계, 부드럽게)
def blade_mat():
    m, nt, b = new_mat('blade')
    oc = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(oc.outputs['Object'], sep.inputs['Vector'])
    # 하몬 경계 = -0.018 + 0.006 sin(31·Y/0.72) + 노이즈
    s1 = nt.nodes.new('ShaderNodeMath'); s1.operation = 'MULTIPLY'; s1.inputs[1].default_value = 43.0; nt.links.new(sep.outputs['Y'], s1.inputs[0])
    sn = nt.nodes.new('ShaderNodeMath'); sn.operation = 'SINE'; nt.links.new(s1.outputs[0], sn.inputs[0])
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 25; nt.links.new(oc.outputs['Object'], nz.inputs['Vector'])
    amp = nt.nodes.new('ShaderNodeMath'); amp.operation = 'MULTIPLY_ADD'; amp.inputs[1].default_value = 0.0035; amp.inputs[2].default_value = -0.020
    nt.links.new(sn.outputs[0], amp.inputs[0])
    nzs = nt.nodes.new('ShaderNodeMath'); nzs.operation = 'MULTIPLY_ADD'; nzs.inputs[1].default_value = 0.004; nt.links.new(nz.outputs['Fac'], nzs.inputs[0]); nt.links.new(amp.outputs[0], nzs.inputs[2])
    d = nt.nodes.new('ShaderNodeMath'); d.operation = 'SUBTRACT'; nt.links.new(sep.outputs['X'], d.inputs[0]); nt.links.new(nzs.outputs[0], d.inputs[1])
    mask = nt.nodes.new('ShaderNodeMapRange'); mask.interpolation_type = 'SMOOTHSTEP'
    mask.inputs['From Min'].default_value = 0.007; mask.inputs['From Max'].default_value = -0.007
    nt.links.new(d.outputs[0], mask.inputs['Value'])          # 날 쪽(왼쪽)=1
    # 철 결: 길이 방향으로 늘어난 노이즈
    grain = nt.nodes.new('ShaderNodeTexNoise'); grain.inputs['Scale'].default_value = 60; grain.inputs['Detail'].default_value = 8
    nt.links.new(mapping(nt, 'Object', (14, 0.6, 14)), grain.inputs['Vector'])
    col = nt.nodes.new('ShaderNodeMix'); col.data_type = 'RGBA'; col.inputs['A'].default_value = PALETTE['steel']; col.inputs['B'].default_value = PALETTE['hamon']
    nt.links.new(mask.outputs['Result'], col.inputs['Factor']); nt.links.new(col.outputs['Result'], b.inputs['Base Color'])
    rg = nt.nodes.new('ShaderNodeMix'); rg.data_type = 'FLOAT'; rg.inputs['A'].default_value = 0.14; rg.inputs['B'].default_value = 0.42
    nt.links.new(mask.outputs['Result'], rg.inputs['Factor'])
    radd = nt.nodes.new('ShaderNodeMath'); radd.operation = 'MULTIPLY_ADD'; radd.inputs[1].default_value = 0.06
    nt.links.new(grain.outputs['Fac'], radd.inputs[0]); nt.links.new(rg.outputs['Result'], radd.inputs[2])
    nt.links.new(radd.outputs[0], b.inputs['Roughness'])
    mt = nt.nodes.new('ShaderNodeMix'); mt.data_type = 'FLOAT'; mt.inputs['A'].default_value = 1.0; mt.inputs['B'].default_value = 0.35
    nt.links.new(mask.outputs['Result'], mt.inputs['Factor']); nt.links.new(mt.outputs['Result'], b.inputs['Metallic'])
    nt.links.new(bump(nt, grain.outputs['Fac'], 0.04, 0.0005), b.inputs['Normal'])
    b.inputs['Anisotropic'].default_value = 0.35
    return m

def gold_mat(name, file_marks=False):
    m, nt, b = new_mat(name)
    b.inputs['Base Color'].default_value = PALETTE['gold']; b.inputs['Metallic'].default_value = 1.0
    vec = mapping(nt, 'Object', (9, 9, 9))
    rough = img(nt, f'{TEX}/Metal011/Metal011_1K-JPG_Roughness.jpg', True, vec)
    nt.links.new(maprange(nt, rough.outputs['Color'], 0.14, 0.42), b.inputs['Roughness'])
    h = img(nt, f'{TEX}/Metal011/Metal011_1K-JPG_Displacement.jpg', True, vec).outputs['Color']
    n = bump(nt, h, 0.25, 0.0004)
    if file_marks:   # 하바키 비스듬한 줄질 자국
        wv = nt.nodes.new('ShaderNodeTexWave'); wv.inputs['Scale'].default_value = 70; wv.inputs['Distortion'].default_value = 1.5
        nt.links.new(mapping(nt, 'Object', (1, 1, 1), (0, 0, 35)), wv.inputs['Vector'])
        n = bump(nt, wv.outputs['Fac'], 0.18, 0.0006, n)
    nt.links.new(n, b.inputs['Normal'])
    return m

def iron_mat():  # 쓰바: 검은 철 + 녹·거친 결
    m, nt, b = new_mat('iron')
    vec = mapping(nt, 'Object', (7, 7, 7))
    c = img(nt, f'{TEX}/Metal041B/Metal041B_1K-JPG_Color.jpg', False, vec); c.projection = 'BOX'; c.projection_blend = 0.3
    dark = nt.nodes.new('ShaderNodeMix'); dark.data_type = 'RGBA'; dark.inputs['Factor'].default_value = 0.82; dark.blend_type = 'MULTIPLY'
    nt.links.new(c.outputs['Color'], dark.inputs['A']); dark.inputs['B'].default_value = (0.16, 0.13, 0.11, 1)
    nt.links.new(dark.outputs['Result'], b.inputs['Base Color'])
    r = img(nt, f'{TEX}/Metal041B/Metal041B_1K-JPG_Roughness.jpg', True, vec); r.projection = 'BOX'; r.projection_blend = 0.3
    nt.links.new(maprange(nt, r.outputs['Color'], 0.3, 0.75), b.inputs['Roughness'])
    b.inputs['Metallic'].default_value = 0.75
    nt.links.new(normal_map(nt, f'{TEX}/Metal041B/Metal041B_1K-JPG_NormalGL.jpg', vec, 1.2), b.inputs['Normal'])
    return m

def same_mat():  # 가오리 가죽: 아이보리 + 오돌토돌 돌기
    m, nt, b = new_mat('same')
    b.inputs['Base Color'].default_value = PALETTE['same']; b.inputs['Roughness'].default_value = 0.45
    b.inputs['Subsurface Weight'].default_value = 0.15
    vr = nt.nodes.new('ShaderNodeTexVoronoi'); vr.inputs['Scale'].default_value = 260; vr.feature = 'F1'
    nt.links.new(mapping(nt, 'Object'), vr.inputs['Vector'])
    inv = nt.nodes.new('ShaderNodeMath'); inv.operation = 'SUBTRACT'; inv.inputs[0].default_value = 1.0; nt.links.new(vr.outputs['Distance'], inv.inputs[1])
    nt.links.new(bump(nt, inv.outputs[0], 0.7, 0.0008), b.inputs['Normal'])
    return m

def ito_mat():   # 손잡이 끈: 검은 비단 + 직물 결(실사 노멀) + 쉰(sheen)
    m, nt, b = new_mat('ito')
    b.inputs['Base Color'].default_value = PALETTE['ito']; b.inputs['Roughness'].default_value = 0.62
    b.inputs['Sheen Weight'].default_value = 0.15; b.inputs['Sheen Tint'].default_value = (0.55, 0.52, 0.5, 1)
    vec = mapping(nt, 'UV', (14, 2, 1))
    nt.links.new(normal_map(nt, f'{TEX}/Fabric019/Fabric019_1K-JPG_NormalGL.jpg', vec, 1.6), b.inputs['Normal'])
    return m

M_BLADE, M_GOLD, M_HABAKI, M_IRON, M_SAME, M_ITO = blade_mat(), gold_mat('gold'), gold_mat('habaki', True), iron_mat(), same_mat(), ito_mat()

# ---------- 형태 ----------
root = bpy.data.objects.new('sword', None); sc.collection.objects.link(root)
root.rotation_mode = 'YXZ'
root.rotation_euler = (math.radians(TILT), math.radians(SPIN), math.radians(-0.0))

def link(o):
    o.parent = root; return o

def finish(o, m, smooth=True):
    o.data.materials.append(m)
    if smooth:
        for p in o.data.polygons: p.use_smooth = True
    return link(o)

# 칼날 (단면 스윕: 날 x=-37, 시노기 x=+8, 칼등 x=+37)
me = bpy.data.meshes.new('blade'); bm = bmesh.new(); rings = []; N = 90
for i in range(N + 1):
    y = -62 - i * (760 / N)
    pts = [(-37, 0), (-14, 0.0064), (8, 0.0088), (37, 0.0042), (37, -0.0042), (8, -0.0088), (-14, -0.0064)]
    rings.append([bm.verts.new(P(px, y, pz)) for px, pz in pts])
for i in range(N):
    a, c = rings[i], rings[i + 1]; k = len(a)
    for j in range(k): bm.faces.new((a[j], a[(j + 1) % k], c[(j + 1) % k], c[j]))
bm.to_mesh(me); bm.free(); blade = bpy.data.objects.new('blade', me); sc.collection.objects.link(blade); finish(blade, M_BLADE)
blade.data.shade_auto_smooth if hasattr(blade.data, 'shade_auto_smooth') else None

def cube(name, x0, x1, y0, y1, th, m, bevel=0.004, seg=4):
    bpy.ops.mesh.primitive_cube_add(location=P((x0 + x1) / 2, (y0 + y1) / 2)); o = bpy.context.object; o.name = name
    o.scale = ((x1 - x0) / 2000, (y1 - y0) / 2000, th / 2)
    bv = o.modifiers.new('bv', 'BEVEL'); bv.width = bevel; bv.segments = seg; bv.limit_method = 'NONE'
    return finish(o, m)

def ycyl(name, cx, y0, y1, rx, rz, m, verts=128, bevel=0.003):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=1, depth=(y1 - y0) / 1000, location=P(cx, (y0 + y1) / 2), rotation=(math.radians(90), 0, 0))
    o = bpy.context.object; o.name = name; o.scale = (rx / 1000, rz, 1); bpy.ops.object.transform_apply(scale=True)
    if bevel:
        bv = o.modifiers.new('bv', 'BEVEL'); bv.width = bevel; bv.segments = 3; bv.limit_method = 'ANGLE'
    return finish(o, m)

cube('habaki', -47, 47, -62, 28, 0.028, M_HABAKI, 0.006)
cube('seppa1', -64, 64, 26, 34, 0.036, M_GOLD, 0.002, 2)
ycyl('tsuba', 10, 34.5, 65.5, 154, 0.128, M_IRON)
for yy in (34.5, 65.5):   # 금 테두리(후쿠린): 바깥 가장자리 링
    bpy.ops.mesh.primitive_torus_add(major_radius=1, minor_radius=0.04, major_segments=128, minor_segments=16, location=P(10, yy), rotation=(math.radians(90), 0, 0))
    o = bpy.context.object; o.scale = (0.154, 0.128, 0.11); finish(o, M_GOLD)
cube('seppa2', -62, 62, 66, 73, 0.036, M_GOLD, 0.002, 2)
ycyl('fuchi', 0, 73, 124, 58, 0.041, M_GOLD)
RX, RZ = 0.051, 0.037                      # 손잡이 단면(타원)
ycyl('same', 0, 124, 1200, RX * 1000, RZ - 0.002, M_SAME, bevel=0)

# 손잡이 끈: 서로 반대로 감긴 두 나선 리본 → 앞면에 마름모 틈, 교차마다 위/아래 번갈아
def wrap(name, sign):
    """손잡이 끈 (히네리마키): 앞·뒤에서 천천히 지나가 가파른 사선 → 세로로 긴 마름모,
    앞면 교차점에서 폭이 꼬집히고(꼬임) 단면이 비틀리며 솟음, 교차마다 위/아래 번갈아"""
    me = bpy.data.meshes.new(name); bm = bmesh.new(); uv = bm.loops.layers.uv.new()
    y0, y1, pitch, w, A = 124, 1200, 150, 66, 0.32
    turns = (y1 - y0) / pitch; S = int(turns * 120)
    E = (-1, -0.5, 0, 0.5, 1); rows = []
    for i in range(S + 1):
        t = i / S; phi = sign * 2 * math.pi * turns * t + math.pi / 2
        th = phi - A * math.sin(2 * (phi - math.pi / 2))                      # 앞·뒤에서 느리게 → 가파른 사선
        df = math.atan2(math.sin(th - math.pi / 2), math.cos(th - math.pi / 2))   # 앞 중앙(교차점)까지 각도
        g = math.exp(-df * df / 0.10)                                           # 교차점 근처 1
        over = math.cos(sign * phi / 2 + (0 if sign > 0 else math.pi))          # 교차마다 위/아래 번갈아
        lift = 0.0045 + 0.0022 * over + 0.0016 * g * max(over, 0)
        ww = w * (1 - 0.42 * g)                                                 # 꼬인 곳은 폭이 좁아짐
        yc = y0 + (y1 - y0) * t
        r = []
        for e in E:
            bulge = 0.0014 * (1 - e * e)                                        # 끈 가운데 도톰
            twist = 0.0034 * e * sign * g                                       # 꼬임: 단면이 비틀림
            rr = lift + bulge + twist
            r.append(bm.verts.new(Vector(((RX + rr) * math.cos(th), -(yc + e * ww / 2) / 1000, (RZ + rr) * math.sin(th)))))
        rows.append(r)
    n = len(E) - 1
    for i in range(S):
        for k in range(n):
            f = bm.faces.new((rows[i][k], rows[i][k + 1], rows[i + 1][k + 1], rows[i + 1][k]))
            for l, (u, v) in zip(f.loops, ((i / 120, k / n), (i / 120, (k + 1) / n), ((i + 1) / 120, (k + 1) / n), ((i + 1) / 120, k / n))): l[uv].uv = (u, v)
    bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); sc.collection.objects.link(o)
    so = o.modifiers.new('so', 'SOLIDIFY'); so.thickness = 0.0035; so.offset = -1
    ss = o.modifiers.new('ss', 'SUBSURF'); ss.levels = ss.render_levels = 2
    finish(o, M_ITO)
wrap('ito_a', 1); wrap('ito_b', -1)

# 메누키: 울퉁불퉁 조각된 금 장식 (끈 아래로 일부 가려짐)
for i, y in enumerate((330, 650)):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=1, segments=64, ring_count=32, location=P(0, y, RZ + 0.002))
    o = bpy.context.object; o.scale = (0.017, 0.04, 0.009)
    tx = bpy.data.textures.new(f'men{i}', 'CLOUDS'); tx.noise_scale = 0.35
    dp = o.modifiers.new('dp', 'DISPLACE'); dp.texture = tx; dp.strength = 0.18
    finish(o, M_GOLD)

# ---------- 조명 ----------
def area(name, loc, size, power, color=(1, 1, 1)):
    bpy.ops.object.light_add(type='AREA', location=loc); l = bpy.context.object; l.name = name
    l.data.size = size; l.data.energy = power; l.data.color = color
    l.rotation_euler = (Vector((0, 0, 0)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); return l
area('key', tuple(LIGHT * 3.2), 2.2, 140)
area('strip', (-0.9, 1.4, 2.6), 3.0, 60); bpy.context.object.data.shape = 'RECTANGLE'; bpy.context.object.data.size_y = 0.3
area('wall_bounce', (1.6, -0.6, 1.2), 2.5, 18, (1.0, 1.0, 1.0))   # 흰 스튜디오 반사광
area('rim', (0.6, 1.8, -0.2), 1.5, 30)
area('front_soft', (0.35, 0.2, 4.0), 5.0, 55)   # 칼날 면에 비칠 큰 부드러운 판 → 검은 반사 제거
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; nt = w.node_tree
env = nt.nodes.new('ShaderNodeTexEnvironment'); env.image = bpy.data.images.load(HDRI)
mp = nt.nodes.new('ShaderNodeMapping'); tc = nt.nodes.new('ShaderNodeTexCoord')
mp.inputs['Rotation'].default_value = (math.radians(70), 0, math.atan2(LIGHT.y, LIGHT.x))   # 천장 대신 밝은 창이 정면 쪽으로
nt.links.new(tc.outputs['Generated'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], env.inputs['Vector'])
nt.links.new(env.outputs['Color'], nt.nodes['Background'].inputs['Color']); nt.nodes['Background'].inputs['Strength'].default_value = 0.55
# 벽(그림자 받이): 칼 윗부분이 벽에 거의 닿게
bpy.ops.mesh.primitive_plane_add(size=10, location=(0, 0, -0.27)); bpy.context.object.is_shadow_catcher = True; bpy.context.object.hide_render = True  # 흰 바탕: 판 경계가 회색 사각형으로 보여서 끔, 그림자는 SVG 블러로

# ---------- 카메라: 망원 원근, SVG 영역 x -200..260, y -720..1170 ----------
X0, X1, Y0, Y1 = -200, 260, -720, 1170
D = 8.0; bpy.ops.object.camera_add(location=P((X0 + X1) / 2, (Y0 + Y1) / 2, D)); cam = bpy.context.object; sc.camera = cam
cam.rotation_euler = (0, 0, 0); cam.data.sensor_fit = 'VERTICAL'; cam.data.sensor_height = 24
cam.data.lens = 12 * D / ((Y1 - Y0) / 2000)
sc.render.resolution_x, sc.render.resolution_y = int((X1 - X0) * 1.6), int((Y1 - Y0) * 1.6)
sc.render.engine = 'CYCLES'; sc.cycles.samples = int(os.environ.get('SAMPLES', 64)); sc.cycles.use_denoising = True
sc.render.film_transparent = True; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
sc.render.filepath = OUT
bpy.ops.render.render(write_still=True); print('RENDERED', OUT)
