# Blender 백그라운드 렌더: 일본도 3D (blender -b -P katana.py -- out.png)
import bpy, bmesh, math, sys
from mathutils import Vector
OUT = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else '/tmp/katana.png'
PALETTE = dict(steel=(0.80, 0.82, 0.85, 1), hamon=(0.95, 0.96, 0.97, 1), gold=(0.80, 0.52, 0.12, 1),
               lacquer=(0.015, 0.012, 0.01, 1), ito=(0.03, 0.025, 0.02, 1), same=(0.86, 0.82, 0.70, 1))
LIGHT = Vector((-0.6, 0.0, 0.8)).normalized()   # 왼쪽 위 광원 (그림 규칙과 통일)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

def mat(name, color, metal=0.0, rough=0.4, extra=None):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = color
    b.inputs['Metallic'].default_value = metal
    b.inputs['Roughness'].default_value = rough
    if extra: extra(m, b)
    return m

def ito_pattern(m, b):  # 손잡이 감기: 45도 회전 체커 → 검정 끈 사이 흰 상어가죽
    nt = m.node_tree; n = nt.nodes
    tc = n.new('ShaderNodeTexCoord'); mp = n.new('ShaderNodeMapping')
    mp.inputs['Rotation'].default_value = (math.radians(45), 0, 0); mp.inputs['Scale'].default_value = (26, 26, 26)
    ck = n.new('ShaderNodeTexChecker'); ck.inputs['Color1'].default_value = PALETTE['ito']; ck.inputs['Color2'].default_value = PALETTE['same']
    ck.inputs['Scale'].default_value = 1.0
    nt.links.new(tc.outputs['Object'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], ck.inputs['Vector'])
    nt.links.new(ck.outputs['Color'], b.inputs['Base Color'])

def brushed(m, b):   # 칼날 결 방향 이방성 반사 (길게 늘어진 하이라이트)
    b.inputs['Anisotropic'].default_value = 0.65
    nt = m.node_tree; tg = nt.nodes.new('ShaderNodeTangent'); tg.direction_type = 'RADIAL'; tg.axis = 'X'
    nt.links.new(tg.outputs['Tangent'], b.inputs['Tangent'])
def frosted(m, b):   # 하몬: 노이즈로 거칠기 얼룩 (니오이 서리 느낌)
    nt = m.node_tree; nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 180
    mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['To Min'].default_value = 0.18; mr.inputs['To Max'].default_value = 0.45
    nt.links.new(nz.outputs['Fac'], mr.inputs['Value']); nt.links.new(mr.outputs['Result'], b.inputs['Roughness'])
def coat(m, b): b.inputs['Coat Weight'].default_value = 1.0; b.inputs['Coat Roughness'].default_value = 0.05
def bumpy(m, b):
    nt = m.node_tree; nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 400
    bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.15
    nt.links.new(nz.outputs['Fac'], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
M_STEEL = mat('steel', PALETTE['steel'], 1.0, 0.10, brushed)
M_HAMON = mat('hamon', PALETTE['hamon'], 0.85, 0.32, frosted)
M_GOLD = mat('gold', PALETTE['gold'], 1.0, 0.28, bumpy)
M_LAC = mat('lacquer', PALETTE['lacquer'], 0.0, 0.3, coat)
M_ITO = mat('ito', PALETTE['ito'], 0.0, 0.7, ito_pattern)

# ---- 칼날: 휘어진 척추를 따라 단면(칼날·시노기·칼등) 스윕 ----
L, SORI, N = 2.4, 0.07, 120
me = bpy.data.meshes.new('blade'); bm = bmesh.new()
rings = []
for i in range(N + 1):
    t = i / N; x = t * L
    yb = SORI * (4 * t * (1 - t)) * 0 + SORI * t * t            # 칼끝으로 갈수록 휨
    w = 0.072 * (1 - 0.25 * t)                                    # 폭 점점 좁게
    if t > 0.93: w *= max(0.02, (1 - t) / 0.07) ** 0.6            # 칼끝(키사키)
    th = 0.012 * (1 - 0.4 * t)
    hamon = 0.35 + 0.08 * math.sin(t * 38) + 0.04 * math.sin(t * 91)  # 물결 하몬 위치(폭 비율)
    # 단면 점: 칼날(0) → 하몬선(앞/뒤) → 시노기(앞/뒤) → 칼등(앞/뒤)
    pts = [(0, 0), (hamon * w, th * 0.55), (0.72 * w, th), (w, th * 0.55), (w, -th * 0.55), (0.72 * w, -th), (hamon * w, -th * 0.55)]
    rings.append([bm.verts.new((x, yb + p[0], p[1])) for p in pts])
for i in range(N):
    a, c = rings[i], rings[i + 1]; k = len(a)
    for j in range(k):
        f = bm.faces.new((a[j], a[(j + 1) % k], c[(j + 1) % k], c[j]))
        f.material_index = 1 if j in (0, 6) else 0              # 날 쪽 면 = 하몬
bm.faces.new(rings[0][::-1]); bm.to_mesh(me); bm.free()
blade = bpy.data.objects.new('blade', me); sc.collection.objects.link(blade)
me.materials.append(M_STEEL); me.materials.append(M_HAMON)
for p in me.polygons: p.use_smooth = True

def box(name, loc, size, m, bevel=0.004):
    bpy.ops.mesh.primitive_cube_add(location=loc); o = bpy.context.object; o.name = name
    o.scale = (size[0] / 2, size[1] / 2, size[2] / 2); o.data.materials.append(m)
    bv = o.modifiers.new('bv', 'BEVEL'); bv.width = bevel; bv.segments = 3
    bpy.ops.object.shade_smooth(); return o

def cyl(name, loc, r, depth, m, scale=(1, 1, 1), verts=64):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=depth, location=loc, rotation=(0, math.radians(90), 0))
    o = bpy.context.object; o.name = name; o.scale = scale; o.data.materials.append(m)
    bpy.ops.object.shade_smooth(); return o

box('habaki', (-0.04, 0.036, 0), (0.08, 0.085, 0.03), M_GOLD)
cyl('tsuba', (-0.095, 0.036, 0), 0.115, 0.018, M_LAC, scale=(0.82, 1, 1))
cyl('tsuba_rim', (-0.095, 0.036, 0), 0.119, 0.012, M_GOLD, scale=(0.83, 1, 1))
cyl('fuchi', (-0.125, 0.036, 0), 0.045, 0.03, M_GOLD, scale=(0.62, 1, 1))
cyl('tsuka', (-0.42, 0.036 - 0.004, 0), 0.042, 0.56, M_ITO, scale=(0.62, 1, 1))
cyl('kashira', (-0.715, 0.032, 0), 0.044, 0.035, M_LAC, scale=(0.64, 1, 1))
for x in (-0.33, -0.5):   # 금색 장식(메누키)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.018, location=(x, 0.034, 0.026)); o = bpy.context.object
    o.scale = (1.6, 0.8, 0.5); o.data.materials.append(M_GOLD); bpy.ops.object.shade_smooth()

# ---- 조명: 광원 방향 하나 + 반사용 긴 띠 조명 ----
def area(name, loc, size, power, rot):
    bpy.ops.object.light_add(type='AREA', location=loc, rotation=rot); l = bpy.context.object; l.name = name
    l.data.size = size; l.data.energy = power; return l
key = area('key', tuple(LIGHT * 3 + Vector((0.8, 0, 0))), 2.5, 70, (0, math.radians(-35), 0))
area('strip', (0.8, 0.0, 2.2), 4.0, 40, (0, 0, 0)); bpy.context.object.data.shape = 'RECTANGLE'
bpy.context.object.data.size_y = 0.25
area('rim', (0.8, 1.2, -0.6), 3.0, 30, (math.radians(-120), 0, 0))
import os
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; nt = w.node_tree
env = nt.nodes.new('ShaderNodeTexEnvironment'); env.image = bpy.data.images.load(os.path.expanduser('~/claude-work/blender/hdri/studio.hdr'))
mp = nt.nodes.new('ShaderNodeMapping'); tc = nt.nodes.new('ShaderNodeTexCoord')
mp.inputs['Rotation'].default_value = (0, 0, math.atan2(LIGHT.y, LIGHT.x))   # HDRI 밝은 창을 광원 방향으로
nt.links.new(tc.outputs['Generated'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], env.inputs['Vector'])
nt.links.new(env.outputs['Color'], nt.nodes['Background'].inputs['Color']); nt.nodes['Background'].inputs['Strength'].default_value = 0.9
bpy.ops.mesh.primitive_plane_add(size=8, location=(0.5, 0, -0.06)); g = bpy.context.object; g.is_shadow_catcher = True

# ---- 카메라: 위에서 살짝 비스듬히, 칼 전체가 가로로 ----
bpy.ops.object.camera_add(location=(0.85, -0.6, 2.6)); cam = bpy.context.object; sc.camera = cam
cam.data.type = 'ORTHO'; cam.data.ortho_scale = 3.35
d = Vector((0.85, 0.06, 0)) - cam.location; cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()

sc.render.engine = 'CYCLES'; sc.cycles.samples = 96; sc.cycles.use_denoising = True
sc.render.resolution_x, sc.render.resolution_y = 2000, 560
sc.render.film_transparent = True; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
sc.view_settings.view_transform = 'AgX'
sc.render.filepath = OUT
bpy.ops.render.render(write_still=True)
print('RENDERED', OUT)
