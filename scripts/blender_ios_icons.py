# iOS 6 느낌 3D 아이콘 (Blender). 둥근 광택 판 + 3D 소품, 위에서 내려다보는 직교 카메라.
# 실행: blender -b -P scripts/blender_ios_icons.py -- assets/desk-icons [only1,only2]
# 결과: ios-NN.png (NN = 데스크톱 아이콘 번호, js/desktop-mode.js 의 PX 표)
import bpy, bmesh, math, sys, os
from mathutils import Vector
argv = sys.argv[sys.argv.index('--') + 1:]
OUT = argv[0]; ONLY = argv[1].split(',') if len(argv) > 1 and argv[1] else None
RES = int(os.environ.get('RES', '512')); SAMPLES = int(os.environ.get('SAMPLES', '48'))
HDRI = os.path.expanduser('~/.claude/skills/drawing/hdri/studio.hdr')
LIGHT = (-0.5, 0.7)  # 왼쪽 위

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'; sc.cycles.samples = SAMPLES; sc.cycles.use_denoising = True
    sc.render.resolution_x = sc.render.resolution_y = RES; sc.render.film_transparent = True
    sc.view_settings.view_transform = 'Standard'; sc.view_settings.look = 'None'
    sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    nt = w.node_tree; bg = nt.nodes['Background']
    env = nt.nodes.new('ShaderNodeTexEnvironment'); env.image = bpy.data.images.load(HDRI)
    mp = nt.nodes.new('ShaderNodeMapping'); tc = nt.nodes.new('ShaderNodeTexCoord')
    mp.inputs['Rotation'].default_value[2] = math.atan2(LIGHT[1], LIGHT[0])
    nt.links.new(tc.outputs['Generated'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], env.inputs['Vector'])
    nt.links.new(env.outputs['Color'], bg.inputs['Color']); bg.inputs['Strength'].default_value = 0.4
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = 2.0
    co = bpy.data.objects.new('cam', cam); sc.collection.objects.link(co); co.location = (0, 0, 6); sc.camera = co
    # 키 조명(왼쪽 위, 부드럽게)
    L = bpy.data.lights.new('key', 'AREA'); L.energy = 260; L.size = 3
    lo = bpy.data.objects.new('key', L); sc.collection.objects.link(lo); lo.location = (LIGHT[0]*3, LIGHT[1]*3, 4)
    lo.rotation_euler = (Vector((0, 0, 0.2)) - lo.location).to_track_quat('-Z', 'Y').to_euler()
    # iOS 광택: 판 위쪽 절반에 비치는 밝은 판(카메라엔 안 보임)
    G = bpy.data.lights.new('gloss', 'AREA'); G.shape = 'RECTANGLE'; G.size = 3.2; G.size_y = 1.4; G.energy = 0
    gm = bpy.data.meshes.new('gp'); bm = bmesh.new()
    for i in range(72):   # 큰 타원: 아래 가장자리가 둥근 호가 되어 iOS 광택처럼 보인다
        a = 2*math.pi*i/72; bm.verts.new((1.7*math.cos(a), 1.55 + 1.45*math.sin(a), 0))
    bm.faces.new(bm.verts); bm.to_mesh(gm)
    gp = bpy.data.objects.new('gp', gm); sc.collection.objects.link(gp); gp.location = (0, 0, 3.0)
    em = bpy.data.materials.new('gpm'); em.use_nodes = True; n = em.node_tree.nodes
    n.remove(n['Principled BSDF']); e = n.new('ShaderNodeEmission'); e.inputs['Strength'].default_value = 0.55
    em.node_tree.links.new(e.outputs[0], n['Material Output'].inputs[0]); gm.materials.append(em)
    gp.visible_camera = False; gp.visible_shadow = False; gp.visible_diffuse = False
    return sc

def mat(name, color, rough=0.35, metal=0.0, coat=0.0, aniso=0.0, trans=0.0, emit=None, bump=0.0, grad=None, noise_col=None):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; p = nt.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = (*color, 1); p.inputs['Roughness'].default_value = rough
    p.inputs['Metallic'].default_value = metal; p.inputs['Coat Weight'].default_value = coat
    p.inputs['Anisotropic'].default_value = aniso; p.inputs['Transmission Weight'].default_value = trans
    if trans: p.inputs['IOR'].default_value = 1.45
    if emit: p.inputs['Emission Color'].default_value = (*emit[0], 1); p.inputs['Emission Strength'].default_value = emit[1]
    tc = nt.nodes.new('ShaderNodeTexCoord')
    if grad:   # 위(+Y)에서 아래로 색 그러데이션
        sep = nt.nodes.new('ShaderNodeSeparateXYZ'); mr = nt.nodes.new('ShaderNodeMapRange'); cr = nt.nodes.new('ShaderNodeValToRGB')
        mr.inputs['From Min'].default_value = -1; mr.inputs['From Max'].default_value = 1
        cr.color_ramp.elements[0].color = (*grad[1], 1); cr.color_ramp.elements[1].color = (*grad[0], 1)
        nt.links.new(tc.outputs['Object'], sep.inputs[0]); nt.links.new(sep.outputs['Y'], mr.inputs['Value'])
        nt.links.new(mr.outputs[0], cr.inputs[0]); nt.links.new(cr.outputs[0], p.inputs['Base Color'])
    if bump or noise_col:
        nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 60; nz.inputs['Detail'].default_value = 8
        nt.links.new(tc.outputs['Object'], nz.inputs['Vector'])
        if bump:
            b = nt.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value = bump
            nt.links.new(nz.outputs['Fac'], b.inputs['Height']); nt.links.new(b.outputs['Normal'], p.inputs['Normal'])
    return m

def link(o):
    bpy.context.scene.collection.objects.link(o); return o

def rrect_mesh(name, w, h, r, depth, z0=0.0, seg=10):
    pts = []
    for cx, cy, a0 in [(w/2-r, h/2-r, 0), (-w/2+r, h/2-r, 90), (-w/2+r, -h/2+r, 180), (w/2-r, -h/2+r, 270)]:
        for i in range(seg + 1):
            a = math.radians(a0 + 90 * i / seg); pts.append((cx + r*math.cos(a), cy + r*math.sin(a)))
    return prism(name, pts, depth, z0)

def prism(name, pts, depth, z0=0.0):
    bm = bmesh.new(); vs = [bm.verts.new((x, y, z0)) for x, y in pts]
    f = bm.faces.new(vs)
    ext = bmesh.ops.extrude_face_region(bm, geom=[f])
    for v in [e for e in ext['geom'] if isinstance(e, bmesh.types.BMVert)]: v.co.z += depth
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); o = link(bpy.data.objects.new(name, me))
    return o

def bevel(o, w=0.03, seg=4, angle=50):
    m = o.modifiers.new('bv', 'BEVEL'); m.width = w; m.segments = seg; m.limit_method = 'ANGLE'; m.angle_limit = math.radians(angle)
    o.modifiers.new('ws', 'WEIGHTED_NORMAL'); return o

def setmat(o, m):
    o.data.materials.clear(); o.data.materials.append(m); return o

def box(name, x, y, z, sx, sy, sz, m, bv=0.02, rot=0):
    o = rrect_mesh(name, sx, sy, min(bv*2, sx/2.2, sy/2.2), sz, 0)
    o.location = (x, y, z); o.rotation_euler[2] = math.radians(rot); bevel(o, min(bv, sz/2.2)); return setmat(o, m)

def cyl(name, x, y, z, r, d, m, v=48, bv=0.015):
    bpy.ops.mesh.primitive_cylinder_add(vertices=v, radius=r, depth=d, location=(x, y, z + d/2))
    o = bpy.context.active_object; bevel(o, bv, 3, 40); bpy.ops.object.shade_smooth(); return setmat(o, m)

def torus(name, x, y, z, R, r, m):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=64, minor_segments=16, location=(x, y, z))
    o = bpy.context.active_object; bpy.ops.object.shade_smooth(); return setmat(o, m)

FONTS = {'bold': '/System/Library/Fonts/HelveticaNeue.ttc', 'serif': '/System/Library/Fonts/Supplemental/Georgia Bold.ttf', 'kr': '/System/Library/Fonts/AppleSDGothicNeo.ttc'}
def text(name, s, x, y, z, size, m, depth=0.04, bv=0.008, font='bold', rot=0):
    cu = bpy.data.curves.new(name, 'FONT'); cu.body = s; cu.size = size; cu.extrude = depth; cu.bevel_depth = bv
    cu.align_x = 'CENTER'; cu.align_y = 'CENTER'
    try: cu.font = bpy.data.fonts.load(FONTS[font], check_existing=True)
    except Exception: pass
    o = link(bpy.data.objects.new(name, cu)); o.location = (x, y, z + depth); o.rotation_euler[2] = math.radians(rot); o.data.materials.append(m); return o

TILE_D = 0.18; TOP = TILE_D
def tile(c1, c2, rough=0.22, bump=0.0, coat=1.0):
    o = rrect_mesh('tile', 2.0, 2.0, 0.36, TILE_D); bevel(o, 0.05, 5, 60)
    return setmat(o, mat('tile', c1, rough=rough, coat=coat, grad=(c1, c2), bump=bump))


def rod(name, p1, p2, r, m, v=24, bv=0.01):
    p1, p2 = Vector(p1), Vector(p2); d = p2 - p1
    bpy.ops.mesh.primitive_cylinder_add(vertices=v, radius=r, depth=d.length, location=(p1 + p2) / 2)
    o = bpy.context.active_object; o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = d.to_track_quat('Z', 'Y')
    if bv: bevel(o, bv, 2, 40)
    bpy.ops.object.shade_smooth(); return setmat(o, m)

def cone(name, base, apex, r1, m, r2=0.0, v=24):
    base, apex = Vector(base), Vector(apex); d = apex - base
    bpy.ops.mesh.primitive_cone_add(vertices=v, radius1=r1, radius2=r2, depth=d.length, location=(base + apex) / 2)
    o = bpy.context.active_object; o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = d.to_track_quat('Z', 'Y')
    bpy.ops.object.shade_smooth(); return setmat(o, m)

def ring(name, c, axis, R, r, m):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=48, minor_segments=12, location=c)
    o = bpy.context.active_object; o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = Vector(axis).to_track_quat('Z', 'Y')
    bpy.ops.object.shade_smooth(); return setmat(o, m)

def sphere(name, x, y, z, r, m, sz=1.0):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=r, location=(x, y, z))
    o = bpy.context.active_object; o.scale = (1, 1, sz); bpy.ops.object.shade_smooth(); return setmat(o, m)

def cut(o, cutters, op='DIFFERENCE'):
    for c in cutters:
        md = o.modifiers.new('b', 'BOOLEAN'); md.operation = op; md.object = c; c.hide_render = True
    return o

def clip(o):
    # 판의 둥근 모서리 밖으로 삐져나오지 않게 판 모양으로 잘라낸다
    c = rrect_mesh('clip', 1.995, 1.995, 0.355, 3, -1); return cut(o, [c], 'INTERSECT')

def img_plane(name, path, x, y, z, s):
    bpy.ops.mesh.primitive_plane_add(size=s, location=(x, y, z)); o = bpy.context.active_object
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; p = nt.nodes['Principled BSDF']
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(path)
    nt.links.new(t.outputs['Color'], p.inputs['Base Color']); nt.links.new(t.outputs['Alpha'], p.inputs['Alpha'])
    p.inputs['Roughness'].default_value = 0.3; return setmat(o, m)

def pencil(name, x, y, ang, L, body=(1.0, 0.78, 0.1), z=None):
    z = TOP + 0.09 if z is None else z; d = Vector((math.cos(math.radians(ang)), math.sin(math.radians(ang)), 0)); p = Vector((x, y, z))
    rod(name + 'e', p, p + d*0.12, 0.068, mat('eraser', (0.95, 0.55, 0.6), 0.6), bv=0.02)
    rod(name + 'f', p + d*0.12, p + d*0.22, 0.074, mat('ferr', (0.85, 0.85, 0.8), 0.2, 1.0, aniso=0.5), bv=0.005)
    for k in range(2): ring(name + 'fr%d' % k, p + d*(0.145 + k*0.05), d, 0.074, 0.008, mat('ferr2', (0.7, 0.7, 0.66), 0.25, 1.0))
    b = rod(name + 'b', p + d*0.22, p + d*(0.22 + L), 0.07, mat('pbody', body, 0.3, coat=1), v=6, bv=0.008)
    q = p + d*(0.22 + L)
    cone(name + 'w', q, q + d*0.2, 0.07, mat('wood', (0.93, 0.78, 0.58), 0.6), v=6)
    cone(name + 'g', q + d*0.13, q + d*0.205, 0.024, mat('lead', (0.15, 0.15, 0.17), 0.4, 0.5))

def gear(name, x, y, r, teeth, m, depth=0.12, z=TOP, holes=0):
    pts = []
    for i in range(teeth * 4):
        a = 2 * math.pi * i / (teeth * 4); rr = r if (i % 4) in (1, 2) else r * 0.82
        pts.append((x + rr*math.cos(a), y + rr*math.sin(a)))
    o = prism(name, pts, depth, z); bevel(o, 0.012, 2, 30); setmat(o, m)
    cs = []
    for i in range(holes):
        a = 2 * math.pi * (i + 0.5) / holes
        bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=r*0.17, depth=1, location=(x + r*0.52*math.cos(a), y + r*0.52*math.sin(a), z)); cs.append(bpy.context.active_object)
    if cs: cut(o, cs)
    dark = mat('groove', (0.2, 0.21, 0.23), 0.4, 1.0)
    torus(name + 'gr', x, y, z + depth, r*0.74, 0.008, dark)
    cyl(name + 'h', x, y, z, r*0.3, depth*1.35, m)
    bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=r*0.15, depth=depth*0.6, location=(x, y, z + depth*1.55))
    hb = bpy.context.active_object; bevel(hb, 0.008, 2, 40); setmat(hb, mat('bolt', (0.85, 0.86, 0.88), 0.18, 1.0))
    cyl(name + 'o', x, y, z + depth*1.7, r*0.06, depth*0.2, mat('hole', (0.03, 0.03, 0.035), 0.5))
    return o
def chrome(): return mat('chrome', (0.92, 0.93, 0.95), 0.12, 1.0, aniso=0.5)
def steel(): return mat('steel', (0.78, 0.80, 0.83), 0.28, 1.0, aniso=0.6, bump=0.05)

ICONS = {}
def icon(k):
    def d(f): ICONS[k] = f; return f
    return d

def lines(prefix, ys, m, w=2.1, x=0.0, th=0.018, rot=0):
    for i, y in enumerate(ys): clip(box('%s%d' % (prefix, i), x, y, TOP, w, th, 0.003, m, 0.0, rot=rot))

@icon('settings')
def _():
    tile((0.64, 0.67, 0.71), (0.30, 0.32, 0.36), rough=0.4, bump=0.1)
    cyl('well', -0.2, 0.2, TOP - 0.01, 0.8, 0.012, mat('wl', (0.36, 0.38, 0.42), 0.45, 1.0, aniso=0.8), bv=0.004)
    s = steel(); s2 = mat('steel2', (0.66, 0.68, 0.72), 0.3, 1.0, aniso=0.6, bump=0.05)
    gear('g1', -0.2, 0.2, 0.66, 14, s, holes=5)
    gear('g2', 0.52, -0.48, 0.4, 10, s2, holes=4, depth=0.1)
    gear('g3', -0.58, -0.62, 0.26, 8, s2, depth=0.09)

@icon('search')
def _():
    tile((0.95, 0.96, 0.97), (0.66, 0.70, 0.75), rough=0.3, bump=0.03)
    ink = mat('ink', (0.45, 0.48, 0.52), 0.6)
    for i in range(9):
        w = [1.5, 1.2, 1.55, 0.9, 1.4, 1.3, 1.5, 0.8, 1.1][i]
        box('t%d' % i, -0.85 + w/2, 0.78 - i*0.17, TOP, w, 0.045, 0.004, ink, 0.0)
    c = Vector((-0.18, 0.2, TOP + 0.12)); d = Vector((0.7071, -0.7071, 0))
    sphere('lens', c.x, c.y, TOP + 0.08, 0.46, mat('glass', (0.85, 0.93, 1.0), 0.01, trans=1.0), sz=0.22)
    ring('rim', c, (0, 0, 1), 0.5, 0.075, mat('rim', (0.18, 0.19, 0.21), 0.2, 1.0))
    ring('rim2', c + Vector((0, 0, 0.05)), (0, 0, 1), 0.5, 0.03, chrome())
    rod('ferr', c + d*0.55, c + d*0.74, 0.1, chrome())
    for k in range(2): ring('fr%d' % k, c + d*(0.6 + k*0.09), d, 0.1, 0.012, mat('fr', (0.6, 0.62, 0.65), 0.2, 1.0))
    rod('handle', c + d*0.74, c + d*1.42, 0.11, mat('h', (0.05, 0.05, 0.06), 0.22, coat=1), bv=0.04)
    for k in range(6): ring('grip%d' % k, c + d*(0.86 + k*0.09), d, 0.11, 0.012, mat('gr', (0.16, 0.16, 0.18), 0.4))
    sphere('cap', *(c + d*1.42), 0.11, mat('h', (0.05, 0.05, 0.06), 0.22, coat=1), sz=1)

@icon('calc')
def _():
    tile((0.32, 0.34, 0.37), (0.10, 0.11, 0.12), rough=0.35, bump=0.06)
    o1, o2 = (1.0, 0.62, 0.15), (0.95, 0.38, 0.0); g1, g2 = (0.58, 0.60, 0.63), (0.36, 0.38, 0.41)
    wm = mat('w', (0.98, 0.98, 0.98), 0.3); dark = mat('rimk', (0.06, 0.06, 0.07), 0.4)
    for i, (x, y) in enumerate([(-0.45, 0.45), (0.45, 0.45), (-0.45, -0.45), (0.45, -0.45)]):
        box('r%d' % i, x, y, TOP - 0.01, 0.84, 0.84, 0.05, dark, 0.1)
        c1, c2 = (o1, o2) if i == 3 else (g1, g2)
        k = box('k%d' % i, x, y, TOP + 0.02, 0.74, 0.74, 0.1, mat('key%d' % i, c1, 0.25, coat=1, grad=(c1, c2)), bv=0.09)
    z = TOP + 0.12
    box('p1', -0.45, 0.45, z, 0.4, 0.1, 0.035, wm, 0.025); box('p2', -0.45, 0.45, z, 0.1, 0.4, 0.035, wm, 0.025)
    box('m1', 0.45, 0.45, z, 0.4, 0.1, 0.035, wm, 0.025)
    box('x1', -0.45, -0.45, z, 0.42, 0.1, 0.035, wm, 0.025, rot=45); box('x2', -0.45, -0.45, z, 0.42, 0.1, 0.035, wm, 0.025, rot=-45)
    box('e1', 0.45, -0.37, z, 0.4, 0.1, 0.035, wm, 0.025); box('e2', 0.45, -0.53, z, 0.4, 0.1, 0.035, wm, 0.025)

@icon('cockpit')
def _():
    tile((0.24, 0.24, 0.25), (0.03, 0.03, 0.03), rough=0.35, bump=0.05)
    cyl('face', 0, 0, TOP, 0.74, 0.04, mat('face', (0.96, 0.96, 0.94), 0.45, grad=((1, 1, 0.98), (0.82, 0.82, 0.8))))
    torus('bezel', 0, 0, TOP + 0.07, 0.77, 0.075, chrome())
    torus('bezel2', 0, 0, TOP + 0.05, 0.7, 0.018, mat('bz2', (0.1, 0.1, 0.1), 0.4))
    blk = mat('tk', (0.08, 0.08, 0.08), 0.5); red = mat('red', (0.88, 0.05, 0.04), 0.3, coat=1)
    for i in range(49):
        a = 210 - i * 5; r = math.radians(a); major = i % 4 == 0; L = 0.14 if major else (0.08 if i % 2 == 0 else 0.05)
        rr = 0.64 - L/2
        box('t%d' % i, rr*math.cos(r), rr*math.sin(r), TOP + 0.04, L, 0.03 if major else 0.014, 0.01, red if a < 0 else blk, 0.004, rot=a)
    for i in range(7):
        a = math.radians(210 - i * 40)
        text('n%d' % i, str(i * 40), 0.43*math.cos(a), 0.43*math.sin(a), TOP + 0.04, 0.12, blk, 0.004, 0.0)
    text('kmh', 'km/h', 0, 0.2, TOP + 0.04, 0.09, mat('g', (0.4, 0.4, 0.4), 0.5), 0.003, 0.0)
    box('odo', 0, -0.36, TOP + 0.04, 0.46, 0.13, 0.012, mat('odo', (0.05, 0.05, 0.05), 0.4), 0.01)
    text('odn', '02468', 0, -0.36, TOP + 0.052, 0.1, mat('wt', (0.95, 0.95, 0.95), 0.4, emit=((1, 1, 1), 0.3)), 0.003, 0.0)
    a = math.radians(40)
    box('needle', 0.22*math.cos(a), 0.22*math.sin(a), TOP + 0.08, 0.72, 0.045, 0.03, red, 0.015, rot=40)
    cyl('hub', 0, 0, TOP + 0.06, 0.1, 0.08, chrome())
    cyl('hubc', 0, 0, TOP + 0.13, 0.04, 0.02, mat('hc', (0.1, 0.1, 0.1), 0.3))
    sphere('dome', 0, 0, TOP + 0.06, 0.72, mat('dome', (1, 1, 1), 0.01, trans=1.0), sz=0.12)

@icon('exam')
def _():
    tile((1, 1, 1), (0.86, 0.86, 0.86), rough=0.5, coat=0.3)
    clip(box('hdr', 0, 0.74, TOP, 2.1, 0.56, 0.04, mat('hd', (0.9, 0.12, 0.1), 0.3, coat=1, grad=((0.97, 0.36, 0.3), (0.72, 0.05, 0.05))), 0.01))
    text('cbt', 'CBT', 0, 0.72, TOP + 0.04, 0.3, mat('w', (1, 1, 1), 0.3), 0.015, 0.004)
    for x in (-0.55, 0.55):
        ring('bd%d' % x, (x, 0.98, TOP + 0.06), (1, 0, 0), 0.11, 0.028, chrome())
    gry = mat('g', (0.55, 0.55, 0.58), 0.5)
    for c, L in enumerate('ABCD'): text('h' + L, L, -0.4 + c*0.36, 0.38, TOP, 0.13, gry, 0.004, 0.0)
    ink = mat('ink', (0.08, 0.08, 0.1), 0.35); ringm = mat('ring', (0.6, 0.6, 0.62), 0.5)
    for r in range(4):
        for c in range(4):
            x, y = -0.4 + c*0.36, 0.16 - r*0.3
            torus('b%d%d' % (r, c), x, y, TOP + 0.01, 0.1, 0.016, ringm)
            if c == (r*2 + 1) % 4: cyl('f%d%d' % (r, c), x, y, TOP, 0.095, 0.025, ink, bv=0.008)
        text('n%d' % r, str(r + 1), -0.75, 0.16 - r*0.3, TOP, 0.17, gry, 0.005, 0.0)
    pencil('pc', 0.88, -0.86, 148, 0.75)

@icon('notes')
def _():
    tile((1.0, 0.95, 0.62), (0.94, 0.80, 0.30), rough=0.6, coat=0.2)
    lines('l', [0.12 - i*0.26 for i in range(5)], mat('ln', (0.62, 0.72, 0.85), 0.6))
    for x in (-0.66, -0.62): clip(box('mg%d' % x, x, -0.3, TOP, 0.012, 1.6, 0.003, mat('mg', (0.88, 0.35, 0.3), 0.6), 0.0))
    clip(box('leather', 0, 0.74, TOP, 2.1, 0.56, 0.08, mat('lea', (0.2, 0.09, 0.035), 0.5, bump=0.4), 0.004))
    st = mat('st', (0.92, 0.8, 0.6), 0.6)
    for y in (0.53, 0.93):
        for i in range(14): box('s%d%d' % (y*100, i), -0.91 + i*0.14, y, TOP + 0.08, 0.07, 0.02, 0.012, st, 0.004)
    pen = mat('pen', (0.12, 0.18, 0.4), 0.5)
    for i, t in enumerate(['점화순서 1-3-4-2', '압축비 = V1 / V2', '공연비 14.7 : 1']):
        text('w%d' % i, t, -0.05, 0.2 - i*0.26, TOP, 0.15, pen, 0.003, 0.0, 'kr')
    curl = prism('curl', [(0.98, -0.6), (0.6, -0.98), (0.98, -0.98)], 0.01, TOP)
    setmat(clip(curl), mat('cb', (0.8, 0.68, 0.3), 0.6))
    c2 = prism('curl2', [(0.98, -0.6), (0.6, -0.98), (0.66, -0.66)], 0.02, TOP + 0.005); setmat(c2, mat('cf', (1.0, 0.97, 0.78), 0.5, grad=((1, 1, 0.9), (0.9, 0.82, 0.5))))

@icon('theory')
def _():
    tile((0.98, 0.62, 0.2), (0.72, 0.33, 0.03), rough=0.3)
    pg = mat('pg', (0.99, 0.98, 0.95), 0.6); pg2 = mat('pg2', (0.93, 0.91, 0.86), 0.6); cov = mat('cov', (0.42, 0.18, 0.05), 0.4, coat=0.5)
    tx = mat('tx', (0.62, 0.6, 0.56), 0.6); hd = mat('hd', (0.25, 0.25, 0.3), 0.5)
    for s in (-1, 1):
        c = box('cv%d' % s, s*0.43, -0.02, TOP, 0.88, 1.26, 0.04, cov, 0.03); c.rotation_euler[1] = math.radians(-s*10)
        for k in range(6):
            p = box('p%d%d' % (s, k), s*(0.41 - k*0.006), 0.0, TOP + 0.05 + k*0.018, 0.82 - k*0.012, 1.18, 0.016, pg if k % 2 else pg2, 0.008)
            p.rotation_euler[1] = math.radians(-s*(10 - k*1.4))
        z = TOP + 0.2
        box('hd%d' % s, s*0.42 - 0.08, 0.42, z, 0.4, 0.05, 0.004, hd, 0.0)
        n = 3 if s > 0 else 6
        for i in range(n): box('t%d%d' % (s, i), s*0.42, 0.28 - i*0.13, z, 0.6 if i % 3 != 2 else 0.4, 0.022, 0.004, tx, 0.0)
        text('pn%d' % s, str(36 if s < 0 else 37), s*0.42, -0.5, z, 0.08, tx, 0.002, 0.0)
    box('fig', 0.42, -0.2, TOP + 0.2, 0.56, 0.36, 0.006, mat('fig', (0.75, 0.85, 0.95), 0.5), 0.01)
    rod('figl', (0.2, -0.3, TOP + 0.21), (0.62, -0.08, TOP + 0.21), 0.01, mat('fl', (0.15, 0.35, 0.7), 0.4), bv=0)
    box('spine', 0, 0, TOP + 0.08, 0.04, 1.18, 0.12, mat('sp', (0.55, 0.53, 0.5), 0.6), 0.01)
    box('rib', 0.05, -0.66, TOP + 0.22, 0.09, 0.5, 0.008, mat('rib', (0.8, 0.06, 0.1), 0.4, coat=0.5), 0.004)

@icon('font')
def _():
    tile((0.52, 0.27, 0.15), (0.28, 0.12, 0.05), rough=0.55, bump=0.5, coat=0.2)
    st = mat('st', (0.92, 0.78, 0.55), 0.6); gro = mat('gro', (0.2, 0.09, 0.03), 0.7)
    n = 0
    for e in (0.82, 0.7):
        for x0, y0, x1, y1 in [(-e, e, e, e), (-e, -e, e, -e), (-e, -e, -e, e), (e, -e, e, e)]:
            horiz = y0 == y1
            if e == 0.7:
                box('g%d' % n, (x0+x1)/2, (y0+y1)/2, TOP - 0.004, 1.4 if horiz else 0.025, 0.025 if horiz else 1.4, 0.006, gro, 0.0); n += 1; continue
            cnt = int(2*e / 0.12)
            for i in range(cnt):
                t = (i + 0.5) / cnt
                box('s%d' % n, x0 + (x1-x0)*t, y0 + (y1-y0)*t, TOP, 0.06 if horiz else 0.02, 0.02 if horiz else 0.06, 0.012, st, 0.004); n += 1
    brass = mat('brass', (0.9, 0.72, 0.38), 0.2, 1.0)
    for x in (-0.6, 0.6):
        for y in (-0.6, 0.6): sphere('stud%d%d' % (x*10, y*10), x, y, TOP, 0.06, brass, sz=0.6)
    text('aa', 'Aa', 0, -0.03, TOP, 1.0, mat('gold', (0.97, 0.8, 0.46), 0.22, 1.0), 0.07, 0.016, 'serif')

@icon('theme')
def _():
    tile((0.80, 0.58, 0.34), (0.52, 0.33, 0.15), rough=0.45, bump=0.2)
    pts = []
    for i in range(72):
        a = 2*math.pi*i/72; r = 0.78 + 0.06*math.sin(3*a)
        pts.append((r*math.cos(a)*1.05, r*math.sin(a)*0.88))
    o = prism('pal', pts, 0.08, TOP); bevel(o, 0.03, 4, 40); setmat(o, mat('pal', (0.97, 0.92, 0.82), 0.35, coat=0.6, bump=0.1))
    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=0.14, depth=1, location=(0.42, -0.36, TOP)); cut(o, [bpy.context.active_object])
    cols = [(0.9, 0.1, 0.08), (1, 0.78, 0), (0.15, 0.7, 0.2), (0.1, 0.4, 0.9), (0.55, 0.2, 0.75), (0.98, 0.98, 0.98)]
    pos = [(-0.55, 0.12), (-0.32, 0.48), (0.08, 0.56), (0.46, 0.38), (-0.5, -0.32), (-0.1, -0.52)]
    for (x, y), c in zip(pos, cols):
        sphere('p%d' % (x*100), x, y, TOP + 0.08, 0.15, mat('p', c, 0.12, coat=1), sz=0.35)
        sphere('ps%d' % (x*100), x + 0.12, y - 0.08, TOP + 0.08, 0.07, mat('p', c, 0.12, coat=1), sz=0.3)
    z = TOP + 0.2
    rod('bh', (0.92, -0.85, z), (0.15, -0.08, z), 0.055, mat('bh', (0.7, 0.08, 0.06), 0.2, coat=1), bv=0.02)
    rod('bf', (0.15, -0.08, z), (-0.03, 0.1, z), 0.06, chrome())
    for k in range(2): ring('bfr%d' % k, (0.11 - k*0.08, -0.04 + k*0.08, z), (-1, 1, 0), 0.06, 0.008, mat('fr', (0.6, 0.6, 0.62), 0.25, 1.0))
    cone('bb', (-0.03, 0.1, z), (-0.22, 0.29, z), 0.06, mat('bris', (0.45, 0.3, 0.18), 0.7), r2=0.012)
    cone('bt', (-0.15, 0.22, z), (-0.23, 0.30, z), 0.03, mat('tip', (0.1, 0.4, 0.9), 0.15, coat=1), r2=0.008)

@icon('carlab')
def _():
    tile((0.45, 0.8, 0.98), (0.1, 0.42, 0.78), rough=0.25)
    clip(box('road', 0, -0.82, TOP, 2.1, 0.36, 0.01, mat('road', (0.25, 0.26, 0.28), 0.8, bump=0.3), 0.0))
    for i in range(4): box('dash%d' % i, -0.75 + i*0.5, -0.86, TOP + 0.01, 0.26, 0.04, 0.004, mat('dash', (1, 1, 1), 0.5), 0.0)
    dark = mat('dk', (0.05, 0.05, 0.06), 0.5)
    for x in (-0.5, 0.5): cyl('arch%d' % x, x, -0.42, TOP + 0.02, 0.29, 0.3, dark, bv=0.02)
    paint = mat('paint', (0.86, 0.08, 0.06), 0.12, coat=1, grad=((0.95, 0.22, 0.18), (0.6, 0.02, 0.02)))
    glass = mat('gl', (0.18, 0.32, 0.45), 0.05, coat=1, grad=((0.55, 0.75, 0.9), (0.1, 0.2, 0.32)))
    box('body', 0, -0.22, TOP, 1.72, 0.5, 0.3, paint, 0.15)
    box('cab', -0.05, 0.16, TOP, 1.04, 0.44, 0.27, paint, 0.15)
    for x, w in ((0.2, 0.4), (-0.3, 0.4)): box('win%d' % (x*10), x, 0.17, TOP + 0.27, w, 0.3, 0.015, glass, 0.06)
    box('door', -0.05, -0.22, TOP + 0.3, 0.012, 0.42, 0.004, dark, 0.0)
    box('line', 0, -0.18, TOP + 0.3, 1.55, 0.01, 0.004, mat('ln', (0.5, 0.02, 0.02), 0.4), 0.0)
    box('handle', 0.12, -0.1, TOP + 0.3, 0.12, 0.03, 0.01, chrome(), 0.008)
    box('mirror', 0.44, 0.0, TOP + 0.3, 0.1, 0.07, 0.03, paint, 0.02)
    box('hl', 0.8, -0.12, TOP + 0.28, 0.1, 0.12, 0.03, mat('hl', (1, 0.92, 0.6), 0.1, emit=((1, 0.9, 0.5), 2.5)), 0.02)
    box('tl', -0.82, -0.12, TOP + 0.28, 0.08, 0.12, 0.03, mat('tl', (1, 0.1, 0.05), 0.2, emit=((1, 0.1, 0.05), 1.5)), 0.02)
    for x in (0.84, -0.84): box('bmp%d' % (x*10), x, -0.36, TOP + 0.2, 0.08, 0.1, 0.1, chrome(), 0.03)
    for x in (-0.5, 0.5):
        cyl('w%d' % x, x, -0.45, TOP + 0.02, 0.24, 0.34, mat('tire', (0.05, 0.05, 0.06), 0.65, bump=0.2), bv=0.05)
        cyl('r%d' % x, x, -0.45, TOP + 0.34, 0.14, 0.03, chrome())
        for k in range(5):
            a = math.radians(90 + k*72)
            box('sp%d%d' % (x*10, k), x + 0.075*math.cos(a), -0.45 + 0.075*math.sin(a), TOP + 0.37, 0.12, 0.035, 0.01, mat('spk', (0.3, 0.3, 0.32), 0.3, 1.0), 0.005, rot=math.degrees(a))
        cyl('hc%d' % x, x, -0.45, TOP + 0.37, 0.035, 0.02, mat('hcp', (0.2, 0.2, 0.22), 0.3, 1.0))

@icon('net')
def _():
    tile((0.22, 0.48, 0.88), (0.03, 0.10, 0.30), rough=0.25)
    sphere('core', 0, 0, TOP + 0.05, 0.55, mat('core', (0.2, 0.5, 0.95), 0.3, emit=((0.25, 0.55, 1.0), 0.6)), sz=0.5)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=18, ring_count=10, radius=0.72, location=(0, 0, TOP)); s = bpy.context.active_object
    s.scale = (1, 1, 0.5); s.rotation_euler = (math.radians(65), 0, math.radians(20)); w = s.modifiers.new('wf', 'WIREFRAME'); w.thickness = 0.03
    setmat(s, mat('wire', (0.6, 0.85, 1.0), 0.2, 0.6, emit=((0.5, 0.8, 1.0), 1.2)))
    ring('orbit', (0, 0, TOP + 0.1), (0.3, -0.5, 1), 0.86, 0.012, mat('orb', (0.9, 0.95, 1), 0.2, emit=((0.8, 0.9, 1), 1.5)))
    nodes = [(0.72*math.cos(a), 0.72*math.sin(a)) for a in (0.5, 1.6, 2.6, 3.6, 4.6, 5.5)]
    lm = mat('lk', (0.85, 0.95, 1), 0.2, emit=((0.7, 0.9, 1), 1.5)); dm = mat('dot', (1, 1, 1), 0.2, emit=((0.8, 0.95, 1), 3))
    for i, (x, y) in enumerate(nodes):
        sphere('n%d' % i, x, y, TOP + 0.12, 0.075, dm)
        x2, y2 = nodes[(i + 2) % len(nodes)]
        rod('l%d' % i, (x, y, TOP + 0.12), (x2, y2, TOP + 0.12), 0.01, lm, v=8, bv=0)
    sphere('hubn', 0, 0, TOP + 0.3, 0.1, dm)
    for i, (x, y) in enumerate(nodes[::2]): rod('c%d' % i, (0, 0, TOP + 0.3), (x, y, TOP + 0.12), 0.01, lm, v=8, bv=0)

@icon('green')
def _():
    tile((0.55, 0.88, 0.45), (0.08, 0.50, 0.15), rough=0.25)
    pts = []
    for i in range(48):
        t = i / 47; pts.append((-0.62 + 1.25*t, -0.6 + 1.25*t + 0.42*math.sin(math.pi*t)))
    for i in range(48):
        t = 1 - i / 47; pts.append((-0.62 + 1.25*t, -0.6 + 1.25*t - 0.42*math.sin(math.pi*t)))
    o = prism('leaf', pts, 0.07, TOP); bevel(o, 0.025, 3, 40); setmat(o, mat('leaf', (0.97, 1.0, 0.95), 0.35, coat=0.6, grad=((1, 1, 1), (0.85, 0.95, 0.85))))
    vm = mat('v', (0.3, 0.62, 0.3), 0.4)
    box('vein', 0, 0.02, TOP + 0.07, 1.6, 0.035, 0.012, vm, 0.008, rot=45)
    for i in range(5):
        t = 0.2 + i*0.15; px, py = -0.62 + 1.25*t, -0.6 + 1.25*t; L = 0.32*math.sin(math.pi*t)
        for sgn in (1, -1):
            a = math.radians(45 + sgn*42)
            box('sv%d%d' % (i, sgn), px + L/2*math.cos(a), py + L/2*math.sin(a), TOP + 0.07, L, 0.02, 0.008, vm, 0.005, rot=math.degrees(a))
    sphere('drop', -0.28, 0.2, TOP + 0.1, 0.08, mat('drop', (0.9, 1, 0.95), 0.0, trans=1.0), sz=0.6)
    s = steel()
    torus('wr', 0.45, -0.42, TOP + 0.12, 0.17, 0.06, s)
    bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=0.1, depth=0.05, location=(0.45, -0.42, TOP + 0.12)); setmat(bpy.context.active_object, mat('hx', (0.1, 0.3, 0.12), 0.5))
    box('wh', 0.72, -0.69, TOP + 0.08, 0.5, 0.13, 0.08, s, 0.04, rot=-45)
    box('whg', 0.74, -0.71, TOP + 0.16, 0.3, 0.035, 0.006, mat('wg', (0.4, 0.42, 0.45), 0.4, 1.0), 0.003, rot=-45)

@icon('practice')
def _():
    tile((0.99, 0.99, 0.97), (0.86, 0.85, 0.82), rough=0.55, coat=0.2)
    lines('l', [0.56 - i*0.25 for i in range(7)], mat('bl', (0.55, 0.72, 0.9), 0.6))
    clip(box('mg', -0.68, -0.1, TOP, 0.02, 1.9, 0.003, mat('mg', (0.9, 0.45, 0.45), 0.6), 0.0))
    for i in range(8):
        x = -0.7 + i*0.2
        cyl('hole%d' % i, x, 0.84, TOP - 0.005, 0.045, 0.012, mat('hl', (0.35, 0.35, 0.37), 0.5), bv=0.003)
        ring('sp%d' % i, (x, 0.92, TOP + 0.02), (1, 0, 0), 0.09, 0.016, chrome())
    text('tt', '오답 노트', -0.1, 0.62, TOP, 0.16, mat('pen', (0.12, 0.2, 0.45), 0.5), 0.003, 0.0, 'kr')
    red = mat('red', (0.85, 0.08, 0.06), 0.3, coat=1)
    box('x1', -0.05, 0.08, TOP, 0.9, 0.15, 0.05, red, 0.05, rot=45); box('x2', -0.05, 0.08, TOP + 0.002, 0.9, 0.15, 0.05, red, 0.05, rot=-45)
    pencil('pc', 0.86, -0.86, 140, 0.7, body=(0.85, 0.1, 0.08))

@icon('memo')
def _():
    tile((0.42, 0.62, 0.92), (0.16, 0.33, 0.66), rough=0.25)
    for i, (c, r, dz) in enumerate([((1.0, 0.75, 0.8), 8, 0.0), ((0.75, 0.92, 0.7), -9, 0.02)]):
        box('bk%d' % i, -0.05, 0.05, TOP + dz, 1.32, 1.32, 0.02, mat('bk%d' % i, c, 0.5), 0.02, rot=r)
    n = box('note', -0.05, 0.05, TOP + 0.04, 1.35, 1.35, 0.025, mat('note', (1.0, 0.9, 0.38), 0.5, grad=((1, 0.95, 0.5), (0.98, 0.84, 0.3))), 0.02, rot=-3)
    pen = mat('pen', (0.15, 0.15, 0.25), 0.5); z = TOP + 0.066
    for i, t in enumerate(['오늘 할 일', '· 모의고사 1회', '· 오답 정리']):
        text('t%d' % i, t, -0.12, 0.38 - i*0.25, z, 0.14 if i else 0.16, pen, 0.002, 0.0, 'kr', rot=-3)
    ln = mat('ln', (0.85, 0.72, 0.3), 0.6)
    for i in range(3): box('l%d' % i, -0.05, 0.27 - i*0.25, z, 1.1, 0.012, 0.002, ln, 0.0, rot=-3)
    sphere('pin', -0.05, 0.62, TOP + 0.16, 0.1, mat('pin', (0.9, 0.1, 0.08), 0.15, coat=1), sz=0.8)
    cyl('pinb', -0.05, 0.62, TOP + 0.06, 0.05, 0.06, mat('pinb', (0.7, 0.05, 0.05), 0.3))
    pencil('pc', 0.85, -0.85, 135, 0.6)

@icon('folder')
def _():
    tile((0.34, 0.36, 0.40), (0.14, 0.15, 0.17), rough=0.35, coat=0.6)
    box('well', 0, 0, TOP - 0.02, 1.76, 1.76, 0.03, mat('well', (0.06, 0.07, 0.08), 0.5), 0.2)
    ids = ['01', '07', '10', '11', '18', '20', '17', '21', '09']
    for i, n in enumerate(ids):
        p = os.path.join(OUT, 'ios-%s.png' % n)
        if os.path.exists(p): img_plane('m%d' % i, p, -0.54 + (i % 3)*0.54, 0.54 - (i // 3)*0.54, TOP + 0.02, 0.46)

NUM = {'exam': '01', 'practice': '07', 'settings': '09', 'theory': '10', 'notes': '11', 'net': '12', 'theme': '13', 'font': '14',
       'folder': '15', 'memo': '16', 'cockpit': '17', 'search': '18', 'green': '19', 'calc': '20', 'carlab': '21'}
os.makedirs(OUT, exist_ok=True)
for k, f in ICONS.items():
    if ONLY and k not in ONLY: continue
    reset(); f()
    bpy.context.scene.render.filepath = os.path.join(OUT, 'ios-%s.png' % NUM[k])
    bpy.ops.render.render(write_still=True)
    print('DONE', k)
