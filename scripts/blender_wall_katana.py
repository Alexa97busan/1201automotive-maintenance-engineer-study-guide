# Blender 백그라운드 렌더: 일본도 3D (blender -b -P katana.py -- out.png)
import bpy, bmesh, math, sys
from mathutils import Vector
OUT = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else '/tmp/katana.png'
PALETTE = dict(steel=(0.80, 0.82, 0.85, 1), hamon=(0.95, 0.96, 0.97, 1), gold=(0.85, 0.45, 0.03, 1),
               lacquer=(0.015, 0.012, 0.01, 1), ito=(0.03, 0.025, 0.02, 1), same=(0.86, 0.82, 0.70, 1))
LIGHT = Vector((-0.5, 0.5, 0.7)).normalized()   # 화면 왼쪽 위 광원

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

def ito_pattern(m, b):  # 손잡이 감기: UV(둘레 u, 길이 v)를 실제 비율로 늘린 뒤 45도 → 정사각 마름모
    nt = m.node_tree; n = nt.nodes
    tc = n.new('ShaderNodeTexCoord'); m1 = n.new('ShaderNodeMapping'); m2 = n.new('ShaderNodeMapping')
    m1.inputs['Scale'].default_value = (11, 34, 1); m2.inputs['Rotation'].default_value = (0, 0, math.radians(45))
    ck = n.new('ShaderNodeTexChecker'); ck.inputs['Color1'].default_value = PALETTE['ito']; ck.inputs['Color2'].default_value = PALETTE['same']
    ck.inputs['Scale'].default_value = 1.0
    nt.links.new(tc.outputs['UV'], m1.inputs['Vector']); nt.links.new(m1.outputs['Vector'], m2.inputs['Vector']); nt.links.new(m2.outputs['Vector'], ck.inputs['Vector'])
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

# ===== 바탕용 세로 일본도: SVG wall_katana 의 칼 그룹 좌표(px)와 1:1 (1 unit = 1000px, Blender Y = -SVG y) =====
P = lambda x, y, z=0.0: (x / 1000, -y / 1000, z)
def box(name, x0, x1, y0, y1, th, m, bevel=0.003):
    bpy.ops.mesh.primitive_cube_add(location=P((x0 + x1) / 2, (y0 + y1) / 2)); o = bpy.context.object; o.name = name
    o.scale = ((x1 - x0) / 2000, (y1 - y0) / 2000, th / 2); o.data.materials.append(m)
    bv = o.modifiers.new('bv', 'BEVEL'); bv.width = bevel; bv.segments = 3; bpy.ops.object.shade_smooth(); return o
def ycyl(name, cx, y0, y1, rx, rz, m, verts=96):   # 축이 화면 세로(y)인 원기둥, 단면 타원
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=1, depth=(y1 - y0) / 1000, location=P(cx, (y0 + y1) / 2), rotation=(math.radians(90), 0, 0))
    o = bpy.context.object; o.name = name; o.scale = (rx / 1000, rz, 1); o.data.materials.append(m); bpy.ops.object.shade_smooth(); return o

# 칼날: 왼쪽(x=-37)이 날, 시노기 x=+8, 칼등 x=+37. 위로 화면 밖까지.
me = bpy.data.meshes.new('blade'); bm = bmesh.new(); rings = []
N = 60
for i in range(N + 1):
    y = -62 - i * (720 / N); t = i / N
    hx = -18 + 6 * math.sin(t * 31) + 3 * math.sin(t * 77)     # 하몬 경계 (SVG와 같은 물결)
    pts = [(-37, 0), (hx, 0.0062), (8, 0.0085), (37, 0.0040), (37, -0.0040), (8, -0.0085), (hx, -0.0062)]
    rings.append([bm.verts.new((px / 1000, -y / 1000, pz)) for px, pz in pts])
for i in range(N):
    a, c = rings[i], rings[i + 1]; k = len(a)
    for j in range(k):
        f = bm.faces.new((a[j], a[(j + 1) % k], c[(j + 1) % k], c[j])); f.material_index = 1 if j in (0, 6) else 0
bm.to_mesh(me); bm.free(); blade = bpy.data.objects.new('blade', me); sc.collection.objects.link(blade)
me.materials.append(M_STEEL); me.materials.append(M_HAMON)
for p in me.polygons: p.use_smooth = True

box('habaki', -47, 47, -62, 28, 0.026, M_GOLD)
box('seppa1', -62, 62, 26, 34, 0.034, M_GOLD)
ycyl('tsuba', 10, 34, 66, 154, 0.12, M_LAC)
ycyl('tsuba_rim1', 10, 34, 37.5, 157, 0.123, M_GOLD)
ycyl('tsuba_rim2', 10, 62.5, 66, 157, 0.123, M_GOLD)
box('seppa2', -60, 60, 66, 73, 0.034, M_GOLD)
ycyl('fuchi', 0, 73, 124, 58, 0.04, M_GOLD)
ycyl('tsuka', 0, 124, 1180, 56, 0.039, M_ITO)
for y in (300, 620):   # 금 장식(메누키)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=1, location=P(0, y, 0.036)); o = bpy.context.object
    o.scale = (0.018, 0.034, 0.01); o.data.materials.append(M_GOLD); bpy.ops.object.shade_smooth()

# ---- 조명·환경 (HDRI를 광원 방향으로) ----
import os
def area(name, loc, size, power, rot):
    bpy.ops.object.light_add(type='AREA', location=loc, rotation=rot); l = bpy.context.object; l.data.size = size; l.data.energy = power; return l
area('key', tuple(LIGHT * 3), 2.5, 70, Vector((0, 0, 1)).rotation_difference(LIGHT).to_euler())
area('strip', (-0.4, 0.2, 2.2), 4.0, 40, (0, 0, 0)); bpy.context.object.data.shape = 'RECTANGLE'; bpy.context.object.data.size_y = 0.25
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; nt = w.node_tree
env = nt.nodes.new('ShaderNodeTexEnvironment'); env.image = bpy.data.images.load(os.path.expanduser('~/.claude/skills/drawing/hdri/studio.hdr'))
mp = nt.nodes.new('ShaderNodeMapping'); tc = nt.nodes.new('ShaderNodeTexCoord')
mp.inputs['Rotation'].default_value = (0, 0, math.atan2(LIGHT.y, LIGHT.x))
nt.links.new(tc.outputs['Generated'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], env.inputs['Vector'])
nt.links.new(env.outputs['Color'], nt.nodes['Background'].inputs['Color']); nt.nodes['Background'].inputs['Strength'].default_value = 0.35
bpy.ops.mesh.primitive_plane_add(size=8, location=(0, 0, -0.07)); bpy.context.object.is_shadow_catcher = True   # 벽 = 그림자 받이

# ---- 카메라: 정면 직교, SVG 영역 x -200..260, y -720..1170 을 정확히 ----
X0, X1, Y0, Y1 = -200, 260, -720, 1170
bpy.ops.object.camera_add(location=P((X0 + X1) / 2, (Y0 + Y1) / 2, 3)); cam = bpy.context.object; sc.camera = cam
cam.rotation_euler = (0, 0, 0); cam.data.type = 'ORTHO'; cam.data.ortho_scale = (Y1 - Y0) / 1000
sc.render.resolution_x, sc.render.resolution_y = int((X1 - X0) * 1.6), int((Y1 - Y0) * 1.6)
sc.render.engine = 'CYCLES'; sc.cycles.samples = 48; sc.cycles.use_denoising = True
sc.render.film_transparent = True; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
sc.view_settings.view_transform = 'AgX'; sc.render.filepath = OUT
bpy.ops.render.render(write_still=True); print('RENDERED', OUT)
