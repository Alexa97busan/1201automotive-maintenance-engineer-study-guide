"""누아르 테마 전환용 1인칭 리볼버(검은 가죽 장갑 손으로 쥐고 조준) 렌더.
blender -b -P scripts/blender_revolver.py -- <out_dir> [samples] [cocked|fired|both]
출력: revolver-cocked.png, revolver-fired.png (1600x1000 투명) + revolver.json (화면 좌표: 가늠자·가늠쇠·총구·손 중심·조준점)
단위 m. 총 기준: Y=총신 방향(앞), Z=위, X=오른쪽."""
import bpy, sys, math, json, os
from mathutils import Vector, Quaternion, Euler
from bpy_extras.object_utils import world_to_camera_view

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = argv[0] if argv else '/tmp/rev'
SAMPLES = int(argv[1]) if len(argv) > 1 else 96
WHICH = argv[2] if len(argv) > 2 else 'both'
os.makedirs(OUT, exist_ok=True)
RES = (1600, 1000)
PALETTE = {
    'blued': (0.022, 0.027, 0.034), 'hammer': (0.11, 0.10, 0.095), 'wood_dark': (0.07, 0.03, 0.012), 'wood_lite': (0.26, 0.12, 0.045),
    'glove': (0.009, 0.0085, 0.0085), 'sleeve': (0.018, 0.018, 0.022), 'cuff': (0.78, 0.77, 0.74), 'sight': (0.85, 0.03, 0.02),
    'key': (1.0, 0.82, 0.52), 'rim': (1.0, 0.08, 0.06), 'top': (0.85, 0.9, 1.0),
}
LIGHT = (-0.55, 0.35, 0.75)   # 왼쪽 위 앞

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'; sc.cycles.samples = SAMPLES; sc.cycles.use_denoising = True
sc.render.resolution_x, sc.render.resolution_y = RES; sc.render.film_transparent = True
sc.view_settings.view_transform = 'AgX'
try: sc.cycles.device = 'GPU'
except Exception: pass

def mat(name, base, metal=0.0, rough=0.5, coat=0.0, aniso=0.0, sheen=0.0, bump=0.0, bscale=300.0, emis=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; p = nt.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = (*base, 1); p.inputs['Metallic'].default_value = metal; p.inputs['Roughness'].default_value = rough
    p.inputs['Coat Weight'].default_value = coat
    if aniso: p.inputs['Anisotropic'].default_value = aniso
    if sheen: p.inputs['Sheen Weight'].default_value = sheen
    if emis: p.inputs['Emission Color'].default_value = (*base, 1); p.inputs['Emission Strength'].default_value = emis
    if bump:
        n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = bscale; n.inputs['Detail'].default_value = 8
        b = nt.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value = bump
        nt.links.new(n.outputs['Fac'], b.inputs['Height']); nt.links.new(b.outputs['Normal'], p.inputs['Normal'])
    return m

M_BLUED = mat('blued', PALETTE['blued'], 1, 0.17, coat=0.3, aniso=0.35, bump=0.03, bscale=600)
M_HAM = mat('hammer', PALETTE['hammer'], 1, 0.28, bump=0.05, bscale=500)
M_GLOVE = mat('glove', PALETTE['glove'], 0, 0.46, bump=0.15, bscale=420)
for m_ in (M_GLOVE,):
    m_.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = 0.25
M_SLEEVE = mat('sleeve', PALETTE['sleeve'], 0, 0.9, bump=0.08, bscale=900)
M_CUFF = mat('cuff', PALETTE['cuff'], 0, 0.7)
M_SIGHT = mat('sight', PALETTE['sight'], 0, 0.3, emis=0.6)
M_BORE = mat('bore', (0.002, 0.002, 0.002), 0, 0.9)
# 호두나무 손잡이: 결(웨이브) + 마름모 체커링 요철 + 광택 코팅
M_WOOD = bpy.data.materials.new('wood'); M_WOOD.use_nodes = True
nt = M_WOOD.node_tree; p = nt.nodes['Principled BSDF']
tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Rotation'].default_value = (0.2, 0.1, 0.3)
wv = nt.nodes.new('ShaderNodeTexWave'); wv.inputs['Scale'].default_value = 28; wv.inputs['Distortion'].default_value = 9; wv.inputs['Detail'].default_value = 6
cr = nt.nodes.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].color = (*PALETTE['wood_dark'], 1); cr.color_ramp.elements[1].color = (*PALETTE['wood_lite'], 1)
nt.links.new(tc.outputs['Object'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], wv.inputs['Vector'])
nt.links.new(wv.outputs['Fac'], cr.inputs['Fac']); nt.links.new(cr.outputs['Color'], p.inputs['Base Color'])
mp2 = nt.nodes.new('ShaderNodeMapping'); mp2.inputs['Rotation'].default_value = (math.radians(45), 0, 0)
ck = nt.nodes.new('ShaderNodeTexChecker'); ck.inputs['Scale'].default_value = 260
bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.35; bp.inputs['Distance'].default_value = 0.0004
nt.links.new(tc.outputs['Object'], mp2.inputs['Vector']); nt.links.new(mp2.outputs['Vector'], ck.inputs['Vector'])
nt.links.new(ck.outputs['Fac'], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], p.inputs['Normal'])
p.inputs['Roughness'].default_value = 0.38; p.inputs['Coat Weight'].default_value = 0.6; p.inputs['Coat Roughness'].default_value = 0.12

GUN = bpy.data.objects.new('gun', None); sc.collection.objects.link(GUN)

def fin(o, m, parent=GUN, bevel=0.0, seg=3, smooth=True, sub=0):
    if bevel:
        b = o.modifiers.new('bv', 'BEVEL'); b.width = bevel; b.segments = seg; b.limit_method = 'ANGLE'
    if sub:
        s2 = o.modifiers.new('ss', 'SUBSURF'); s2.levels = sub; s2.render_levels = sub
    if smooth:
        bpy.context.view_layer.objects.active = o; o.select_set(True)
        try: bpy.ops.object.shade_smooth_by_angle(angle=math.radians(40))
        except Exception: bpy.ops.object.shade_smooth()
        o.select_set(False)
    o.data.materials.append(m); o.parent = parent
    return o

def box(size, loc, m, rot=(0, 0, 0), bevel=0.0015, parent=GUN, sub=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot); o = bpy.context.object
    o.scale = size; bpy.ops.object.transform_apply(scale=True)
    return fin(o, m, parent, bevel, sub=sub)

def cylY(r, y0, y1, x, z, m, verts=64, bevel=0.0008, parent=GUN):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=y1 - y0, location=(x, (y0 + y1) / 2, z), rotation=(math.pi / 2, 0, 0))
    return fin(bpy.context.object, m, parent, bevel)

def prof(name, outer, holes, half, m, bevel=0.0025, parent=GUN, loc=(0, 0, 0)):
    # 옆모습 윤곽(Y앞, Z위) → 폭 2*half 로 압출, 모서리 둥글게. 로컬 X→총 Y, 로컬 Y→총 Z, 압출→총 X
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'
    cu.extrude = half - bevel; cu.bevel_depth = bevel; cu.bevel_resolution = 4; cu.resolution_u = 12
    for poly in [outer] + holes:
        sp = cu.splines.new('BEZIER'); sp.bezier_points.add(len(poly) - 1); sp.use_cyclic_u = True
        for b_, (yy, zz, *sm) in zip(sp.bezier_points, poly):
            b_.co = (yy, zz, 0); t = 'AUTO' if sm else 'VECTOR'; b_.handle_left_type = b_.handle_right_type = t
    o = bpy.data.objects.new(name, cu); sc.collection.objects.link(o); o.parent = parent
    o.location = loc; o.rotation_euler = (math.radians(90), 0, math.radians(90)); cu.materials.append(m)
    return o

# ---- 실린더(6연발, 홈 6개) ----
cyl = cylY(0.0205, -0.022, 0.019, 0, 0, M_BLUED, verts=96, bevel=0.0012)
for k in range(6):
    a = math.radians(30 + 60 * k)
    bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=0.0042, depth=0.026, location=(math.sin(a) * 0.0222, -0.002, math.cos(a) * 0.0222), rotation=(math.pi / 2, 0, 0))
    cut = bpy.context.object; cut.hide_render = True; cut.hide_viewport = True
    bm = cyl.modifiers.new('fl%d' % k, 'BOOLEAN'); bm.object = cut; bm.operation = 'DIFFERENCE'; bm.solver = 'EXACT'
    cyl.modifiers.move(len(cyl.modifiers) - 1, 0)
# ---- 총신·받침(언더러그)·리브·가늠쇠 ----
BZ = 0.0135
cylY(0.0095, 0.019, 0.205, 0, BZ, M_BLUED, verts=96, bevel=0.0012)
box((0.0125, 0.182, 0.016), (0, 0.113, 0.004), M_BLUED, bevel=0.005)
box((0.0072, 0.184, 0.0048), (0, 0.112, BZ + 0.0105), M_BLUED, bevel=0.0012)
box((0.0032, 0.016, 0.0085), (0, 0.192, BZ + 0.0165), M_BLUED, rot=(math.radians(-12), 0, 0), bevel=0.0008)
box((0.0034, 0.0035, 0.003), (0, 0.197, BZ + 0.019), M_SIGHT, bevel=0.0005)
cylY(0.0057, 0.2035, 0.2056, 0, BZ, M_BORE, verts=48, bevel=0)
# ---- 프레임(옆모습 윤곽 한 덩어리, 실린더 창 뚫림) ----
FRAME_OUT = [(0.031, 0.0262), (0.0, 0.0285), (-0.024, 0.0305), (-0.040, 0.0312), (-0.047, 0.027, 1), (-0.054, 0.016, 1), (-0.060, 0.000, 1),
             (-0.066, -0.020, 1), (-0.074, -0.048), (-0.088, -0.104), (-0.080, -0.110), (-0.060, -0.108), (-0.052, -0.070, 1), (-0.046, -0.042, 1),
             (-0.040, -0.032), (-0.010, -0.031), (0.022, -0.031), (0.033, -0.024, 1), (0.034, 0.012, 1)]
WINDOW = [(0.0215, 0.0222), (-0.0245, 0.0222), (-0.0245, -0.0222), (0.0215, -0.0222)]
prof('frame', FRAME_OUT, [WINDOW], 0.0102, M_BLUED, bevel=0.003)
# 가늠자(가운데 홈)
for sx in (-1, 1): box((0.0036, 0.010, 0.0055), (sx * 0.0033, -0.034, 0.0318), M_BLUED, bevel=0.0007)
# 실린더 래치·옆판 나사
box((0.004, 0.011, 0.006), (-0.0155, -0.030, 0.006), M_HAM, bevel=0.0012)
for (yy, zz) in ((-0.040, -0.012), (-0.022, 0.014)):
    bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=0.0021, depth=0.002, location=(-0.0152, yy, zz), rotation=(0, math.pi / 2, 0)); fin(bpy.context.object, M_HAM)
# ---- 방아쇠울·방아쇠 ----
bpy.ops.mesh.primitive_torus_add(major_radius=0.0165, minor_radius=0.0024, major_segments=64, minor_segments=16, location=(0, -0.020, -0.040), rotation=(0, math.pi / 2, 0))
fin(bpy.context.object, M_BLUED)
TRIG = prof('trigger', [(0.0, 0.0), (0.002, -0.010, 1), (0.000, -0.019, 1), (-0.004, -0.022, 1), (-0.004, -0.012, 1), (-0.005, 0.0)], [], 0.0026, M_HAM, bevel=0.0008, loc=(0, -0.012, -0.030))
# ---- 공이치기(피벗 기준, 젖힘/내림) ----
HP = bpy.data.objects.new('hammerPivot', None); sc.collection.objects.link(HP); HP.parent = GUN; HP.location = (0, -0.050, 0.010)
prof('hammer', [(0.004, -0.010), (0.004, 0.012, 1), (0.001, 0.021, 1), (-0.008, 0.027, 1), (-0.018, 0.030, 1), (-0.022, 0.026, 1),
                (-0.012, 0.020, 1), (-0.006, 0.010, 1), (-0.005, -0.010)], [], 0.0042, M_HAM, bevel=0.0012, parent=HP)
# ---- 손잡이(호두나무 판, 옆모습 윤곽, 둥글게) ----
GRIP = bpy.data.objects.new('grip', None); sc.collection.objects.link(GRIP); GRIP.parent = GUN
GRIP.location = (0, -0.068, -0.075); GRIP.rotation_euler = (math.radians(-22), 0, 0)   # 손 배치 기준(손잡이 가운데, 기울기)
prof('gripwood', [(-0.047, -0.034), (-0.062, -0.028, 1), (-0.074, -0.052, 1), (-0.088, -0.100, 1), (-0.086, -0.121, 1), (-0.066, -0.126, 1),
                  (-0.054, -0.108, 1), (-0.050, -0.075, 1), (-0.045, -0.050, 1)], [], 0.0165, M_WOOD, bevel=0.0075)
# ---- 장갑 낀 오른손(메타볼: 매끄러운 가죽 덩어리) ----
def gp(p):   # 손잡이 로컬 → 총 좌표
    th = GRIP.rotation_euler[0]; x, y, z = p
    return Vector((x, y * math.cos(th) - z * math.sin(th), y * math.sin(th) + z * math.cos(th))) + Vector(GRIP.location)

def mball(name, chains, m, stiff=2.0):
    # 손가락 = 굵기가 변하는 매끈한 곡선 튜브 + 둥근 끝(구)
    for ci, (pts, rads) in enumerate(chains):
        cu = bpy.data.curves.new('%s%d' % (name, ci), 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 1.0; cu.bevel_resolution = 8
        cu.resolution_u = 16; cu.use_fill_caps = True
        sp = cu.splines.new('BEZIER'); sp.bezier_points.add(len(pts) - 1)
        for bp_, p_, r_ in zip(sp.bezier_points, pts, rads):
            bp_.co = p_; bp_.handle_left_type = bp_.handle_right_type = 'AUTO'; bp_.radius = r_
        o = bpy.data.objects.new('%s%d' % (name, ci), cu); sc.collection.objects.link(o); o.parent = GUN
        cu.materials.append(m)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=rads[-1] * 0.97, location=pts[-1]); fin(bpy.context.object, m)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=rads[0] * 1.0, location=pts[0]); fin(bpy.context.object, m)
    return None

def ell(name, loc, scale, m, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=32, radius=1, location=loc, rotation=rot); o = bpy.context.object
    o.scale = scale; return fin(o, m)

# 손바닥·손등 덩어리(손잡이 오른쪽·뒤를 감쌈)
ell('palm', gp((0.016, -0.012, 0.004)), (0.022, 0.034, 0.052), M_GLOVE, rot=(math.radians(-22), 0, math.radians(-8)))
ell('web', (0.006, -0.072, -0.018), (0.019, 0.021, 0.015), M_GLOVE)
# 가운데·약·새끼 손가락: 손잡이 앞을 감아 왼쪽으로
for k, (z, rr) in enumerate(((0.014, 0.0088), (-0.008, 0.0085), (-0.029, 0.0074))):
    pts = [gp(v) for v in ((0.022, -0.004, z), (0.023, 0.014, z), (0.012, 0.027, z), (-0.006, 0.029, z - 0.001), (-0.019, 0.019, z - 0.002), (-0.021, 0.006, z - 0.002))]
    mball('f%d' % k, [(pts, [rr * 1.15, rr * 1.05, rr, rr * .95, rr * .9, rr * .82])], M_GLOVE, stiff=3.0)
# 검지: 방아쇠에
mball('fi', [([(0.023, -0.040, -0.026), (0.019, -0.024, -0.034), (0.010, -0.014, -0.040), (0.002, -0.011, -0.047)], [0.0098, 0.0088, 0.008, 0.0072])], M_GLOVE, stiff=3.0)
# 엄지: 뒤띠 위를 넘어 왼쪽 옆으로, 실린더 아래를 따라 앞으로
mball('th', [([(0.012, -0.078, -0.022), (-0.006, -0.070, -0.016), (-0.017, -0.052, -0.016), (-0.019, -0.035, -0.018), (-0.018, -0.021, -0.020)], [0.0105, 0.0095, 0.0086, 0.0079, 0.0072])], M_GLOVE, stiff=3.0)
# 손목·셔츠 소매 끝·양복 소매(화면 오른쪽 아래로 빠짐)
W0 = gp((0.012, -0.030, 0.040)); dirw = Vector((0.30, -0.45, -0.60)).normalized()
def tube(a, b, r, m, verts=48):
    d = b - a; L = d.length
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=L, location=(a + b) / 2); o = bpy.context.object
    o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d.normalized())
    return fin(o, m, bevel=0.004)
tube(W0 - dirw * 0.01, W0 + dirw * 0.07, 0.022, M_GLOVE)
tube(W0 + dirw * 0.045, W0 + dirw * 0.07, 0.027, M_GLOVE)
tube(W0 + dirw * 0.065, W0 + dirw * 0.085, 0.031, M_CUFF)
tube(W0 + dirw * 0.08, W0 + dirw * 0.4, 0.040, M_SLEEVE)

# ---- 카메라(1인칭: 총 왼쪽 위 뒤에서 정면을 봄) ----
cam_d = bpy.data.cameras.new('cam'); cam_d.lens = 36; cam_d.sensor_width = 36
cam = bpy.data.objects.new('cam', cam_d); sc.collection.objects.link(cam); sc.camera = cam
CAM = Vector((-0.27, -0.27, 0.13)); cam.location = CAM
cam.rotation_euler = (math.radians(90 - 15), 0, math.radians(-24))   # +Y 를 보고 살짝 아래로
fwd = (cam.rotation_euler.to_matrix() @ Vector((0, 0, -1))).normalized()
AIM = CAM + fwd * 6.0
# 총을 조준점으로 돌린다(가늠자→가늠쇠 선이 화면 가운데 먼 점을 지나게)
mid = Vector((0, 0.08, BZ + 0.02)); d = (AIM - mid)
GUN.rotation_euler = (math.atan2(d.z, math.hypot(d.x, d.y)), 0, -math.atan2(d.x, d.y))
GUN.location = (0, 0, 0)

# ---- 조명: HDRI 약하게 + 샴페인 골드 키(왼쪽 위) + 위 띠(총신 하이라이트) + 크림슨 림(오른쪽 뒤) ----
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; wn = w.node_tree
hdr = os.path.expanduser('~/.claude/skills/drawing/hdri/studio.hdr')
if os.path.exists(hdr):
    env = wn.nodes.new('ShaderNodeTexEnvironment'); env.image = bpy.data.images.load(hdr)
    mp3 = wn.nodes.new('ShaderNodeMapping'); tc3 = wn.nodes.new('ShaderNodeTexCoord'); mp3.inputs['Rotation'].default_value = (0, 0, math.atan2(LIGHT[1], LIGHT[0]))
    wn.links.new(tc3.outputs['Generated'], mp3.inputs['Vector']); wn.links.new(mp3.outputs['Vector'], env.inputs['Vector'])
    wn.links.new(env.outputs['Color'], wn.nodes['Background'].inputs['Color'])
wn.nodes['Background'].inputs['Strength'].default_value = 0.15
def area(name, loc, target, energy, color, size):
    l = bpy.data.lights.new(name, 'AREA'); l.energy = energy; l.color = color; l.size = size
    o = bpy.data.objects.new(name, l); sc.collection.objects.link(o); o.location = loc
    o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = Vector((0, 0, -1)).rotation_difference((Vector(target) - Vector(loc)).normalized())
area('key', (-0.6, -0.2, 0.7), (0, 0, 0), 22, PALETTE['key'], 0.6)
area('top', (0, 0.06, 0.45), (0, 0.06, 0), 10, PALETTE['top'], 0.12)
l = bpy.data.lights['top']; l.shape = 'RECTANGLE'; l.size = 0.06; l.size_y = 0.5
area('rim', (0.5, 0.25, 0.08), (0, -0.03, -0.03), 6, PALETTE['rim'], 0.3)
area('fill', (-0.3, -0.6, 0.1), (0, -0.05, -0.05), 2.5, (0.8, 0.85, 1.0), 0.8)

def proj(p_local, parent=GUN):
    bpy.context.view_layer.update()
    wpt = parent.matrix_world @ Vector(p_local); c = world_to_camera_view(sc, cam, wpt)
    return [round(c.x * RES[0], 1), round((1 - c.y) * RES[1], 1)]

def render(tag, ham_deg, trig_deg):
    HP.rotation_euler = (math.radians(ham_deg), 0, 0)
    TRIG.rotation_euler = (math.radians(90), math.radians(-(trig_deg - 12) * 0.5), math.radians(90))
    sc.render.filepath = os.path.join(OUT, 'revolver-%s.png' % tag)
    bpy.ops.render.render(write_still=True)

for o in sc.objects:
    if o.type in ('MESH', 'CURVE'): print('MAT', o.name, [m_.name for m_ in o.data.materials])
info = {
    'res': RES, 'rear': proj((0, -0.034, 0.033)), 'front': proj((0, 0.196, BZ + 0.021)), 'muzzle': proj((0, 0.206, BZ)),
    'grip': proj((0.0, -0.065, -0.060)), 'aim': None,
}
bpy.context.view_layer.update(); c = world_to_camera_view(sc, cam, AIM); info['aim'] = [round(c.x * RES[0], 1), round((1 - c.y) * RES[1], 1)]
json.dump(info, open(os.path.join(OUT, 'revolver.json'), 'w'))
print('INFO', info)
if WHICH in ('both', 'cocked'): render('cocked', 50, 18)
if WHICH in ('both', 'fired'): render('fired', 16, 6)
