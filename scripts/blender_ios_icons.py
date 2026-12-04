# iOS 6 느낌 3D 아이콘 (Blender). 둥근 광택 판 + 3D 소품, 위에서 내려다보는 직교 카메라.
# 실행: blender -b -P scripts/blender_ios_icons.py -- assets/desk-icons [only1,only2]
# 결과: ios-NN.png (NN = 데스크톱 아이콘 번호, js/desktop-mode.js 의 PX 표)
import bpy, bmesh, math, sys, os
from mathutils import Vector
argv = sys.argv[sys.argv.index('--') + 1:]
OUT = argv[0]; ONLY = argv[1].split(',') if len(argv) > 1 and argv[1] else None
RES = 256; SAMPLES = int(os.environ.get('SAMPLES', '48'))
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

def text(name, s, x, y, z, size, m, depth=0.04, bv=0.008, font='bold'):
    cu = bpy.data.curves.new(name, 'FONT'); cu.body = s; cu.size = size; cu.extrude = depth; cu.bevel_depth = bv
    cu.align_x = 'CENTER'; cu.align_y = 'CENTER'
    for f in ['/System/Library/Fonts/Supplemental/Georgia Bold.ttf', '/System/Library/Fonts/HelveticaNeue.ttc']:
        if os.path.exists(f) and (font == 'serif') == ('Georgia' in f):
            try: cu.font = bpy.data.fonts.load(f)
            except Exception: pass
            break
    o = link(bpy.data.objects.new(name, cu)); o.location = (x, y, z + depth); o.data.materials.append(m); return o

TILE_D = 0.18; TOP = TILE_D
def tile(c1, c2, rough=0.22, bump=0.0, coat=1.0):
    o = rrect_mesh('tile', 2.0, 2.0, 0.36, TILE_D); bevel(o, 0.05, 5, 60)
    return setmat(o, mat('tile', c1, rough=rough, coat=coat, grad=(c1, c2), bump=bump))

def gear(name, x, y, r, teeth, m, depth=0.12, z=TOP):
    pts = []
    for i in range(teeth * 4):
        a = 2 * math.pi * i / (teeth * 4); rr = r if (i % 4) in (1, 2) else r * 0.80
        pts.append((x + rr*math.cos(a), y + rr*math.sin(a)))
    o = prism(name, pts, depth, z); bevel(o, 0.012, 2, 30); setmat(o, m)
    hub = cyl(name+'h', x, y, z, r*0.42, depth*1.35, m); hole = cyl(name+'o', x, y, z, r*0.18, depth*1.5, mat('hole', (0.03, 0.03, 0.035), 0.5))
    return o

def chrome(): return mat('chrome', (0.92, 0.93, 0.95), 0.12, 1.0, aniso=0.5)
def steel(): return mat('steel', (0.78, 0.80, 0.83), 0.28, 1.0, aniso=0.6, bump=0.05)

ICONS = {}
def icon(k):
    def d(f): ICONS[k] = f; return f
    return d

@icon('settings')
def _():
    tile((0.55, 0.58, 0.62), (0.26, 0.28, 0.31), rough=0.4, bump=0.08)
    s = steel(); gear('g1', -0.22, 0.18, 0.62, 12, s); gear('g2', 0.5, -0.5, 0.38, 9, s)

@icon('search')
def _():
    tile((0.93, 0.94, 0.96), (0.62, 0.66, 0.71), rough=0.3, bump=0.04)
    h = box('handle', 0.55, -0.55, TOP, 0.9, 0.22, 0.16, mat('h', (0.05, 0.05, 0.06), 0.25, coat=1), bv=0.06, rot=-45)
    torus('ring', -0.18, 0.18, TOP + 0.12, 0.5, 0.09, mat('rim', (0.25, 0.27, 0.3), 0.2, 1.0))
    cyl('lens', -0.18, 0.18, TOP + 0.08, 0.46, 0.06, mat('glass', (0.75, 0.88, 1.0), 0.02, trans=1.0), bv=0.02)

@icon('calc')
def _():
    tile((0.30, 0.32, 0.35), (0.10, 0.11, 0.12), rough=0.3)
    g = mat('key', (0.42, 0.44, 0.47), 0.3, coat=1); o = mat('ok', (1.0, 0.45, 0.03), 0.25, coat=1); wm = mat('w', (0.98, 0.98, 0.98), 0.3)
    for i, (x, y) in enumerate([(-0.45, 0.45), (0.45, 0.45), (-0.45, -0.45), (0.45, -0.45)]):
        box('k%d' % i, x, y, TOP, 0.78, 0.78, 0.1, o if i == 3 else g, bv=0.08)
    z = TOP + 0.1
    box('p1', -0.45, 0.45, z, 0.4, 0.09, 0.03, wm, 0.02); box('p2', -0.45, 0.45, z, 0.09, 0.4, 0.03, wm, 0.02)
    box('m1', 0.45, 0.45, z, 0.4, 0.09, 0.03, wm, 0.02)
    box('x1', -0.45, -0.45, z, 0.42, 0.09, 0.03, wm, 0.02, rot=45); box('x2', -0.45, -0.45, z, 0.42, 0.09, 0.03, wm, 0.02, rot=-45)
    box('e1', 0.45, -0.38, z, 0.4, 0.09, 0.03, wm, 0.02); box('e2', 0.45, -0.52, z, 0.4, 0.09, 0.03, wm, 0.02)

@icon('cockpit')
def _():
    tile((0.22, 0.22, 0.23), (0.03, 0.03, 0.03), rough=0.3)
    cyl('face', 0, 0, TOP, 0.74, 0.04, mat('face', (0.95, 0.95, 0.93), 0.4))
    torus('bezel', 0, 0, TOP + 0.06, 0.76, 0.07, chrome())
    blk = mat('tk', (0.08, 0.08, 0.08), 0.5); red = mat('red', (0.85, 0.05, 0.04), 0.3, coat=1)
    for i, a in enumerate(range(210, -31, -20)):
        r = math.radians(a); L = 0.16 if i % 2 == 0 else 0.09
        box('t%d' % i, 0.58*math.cos(r) - (L/2-0.02)*math.cos(r), 0.58*math.sin(r) - (L/2-0.02)*math.sin(r), TOP + 0.04, L, 0.03, 0.01, red if a < 10 else blk, 0.005, rot=a)
    n = box('needle', 0.2, 0.12, TOP + 0.06, 0.62, 0.05, 0.03, red, 0.015, rot=32)
    cyl('hub', 0, 0, TOP + 0.04, 0.09, 0.07, chrome())

@icon('exam')
def _():
    tile((1, 1, 1), (0.86, 0.86, 0.86), rough=0.5, coat=0.3)
    box('hdr', 0, 0.72, TOP, 2.1, 0.58, 0.04, mat('hd', (0.9, 0.12, 0.1), 0.3, coat=1, grad=((0.95, 0.3, 0.26), (0.7, 0.05, 0.05))), 0.01)
    text('cbt', 'CBT', 0, 0.72, TOP + 0.04, 0.32, mat('w', (1, 1, 1), 0.3), 0.015, 0.004)
    ink = mat('ink', (0.08, 0.08, 0.1), 0.35); ring = mat('ring', (0.6, 0.6, 0.62), 0.5)
    for r in range(4):
        for c in range(4):
            x, y = -0.4 + c*0.36, 0.22 - r*0.34
            torus('b%d%d' % (r, c), x, y, TOP + 0.01, 0.11, 0.018, ring)
            if c == (r*2 + 1) % 4: cyl('f%d%d' % (r, c), x, y, TOP, 0.1, 0.025, ink, bv=0.008)
        text('n%d' % r, str(r+1), -0.75, 0.22 - r*0.34, TOP, 0.2, mat('g', (0.5, 0.5, 0.5), 0.5), 0.005, 0.0)

@icon('notes')
def _():
    tile((1.0, 0.95, 0.62), (0.94, 0.80, 0.30), rough=0.6, coat=0.2)
    ln = mat('ln', (0.72, 0.62, 0.38), 0.6)
    for i in range(5): box('l%d' % i, 0, 0.12 - i*0.26, TOP, 2.1, 0.02, 0.004, ln, 0.0)
    box('leather', 0, 0.74, TOP, 2.1, 0.56, 0.08, mat('lea', (0.36, 0.2, 0.09), 0.55, bump=0.35), 0.03)
    st = mat('st', (0.9, 0.78, 0.6), 0.6)
    for i in range(14): box('s%d' % i, -0.9 + i*0.14, 0.53, TOP + 0.08, 0.07, 0.02, 0.012, st, 0.004)
    text('w', 'ignition 1-3-4-2', -0.1, 0.25, TOP, 0.17, mat('pen', (0.25, 0.2, 0.15), 0.5), 0.003, 0.0)

@icon('theory')
def _():
    tile((0.98, 0.62, 0.2), (0.72, 0.33, 0.03), rough=0.3)
    pg = mat('pg', (0.99, 0.98, 0.95), 0.6); cov = mat('cov', (0.45, 0.2, 0.05), 0.4)
    for s in (-1, 1):
        c = box('cv%d' % s, s*0.42, -0.02, TOP, 0.86, 1.22, 0.04, cov, 0.03); c.rotation_euler[1] = math.radians(-s*10)
        for k in range(3):
            p = box('p%d%d' % (s, k), s*(0.40 - k*0.01), 0.0, TOP + 0.05 + k*0.03, 0.8 - k*0.02, 1.16, 0.025, pg, 0.012); p.rotation_euler[1] = math.radians(-s*(10 - k*2))
        for i in range(5): box('t%d%d' % (s, i), s*0.42, 0.35 - i*0.17, TOP + 0.16, 0.56, 0.025, 0.003, mat('tx', (0.7, 0.68, 0.64), 0.6), 0.0)

@icon('font')
def _():
    tile((0.52, 0.27, 0.15), (0.28, 0.12, 0.05), rough=0.55, bump=0.4, coat=0.2)
    st = mat('st', (0.92, 0.78, 0.55), 0.6)
    n = 0
    for x0, y0, x1, y1 in [(-0.82, 0.82, 0.82, 0.82), (-0.82, -0.82, 0.82, -0.82), (-0.82, -0.82, -0.82, 0.82), (0.82, -0.82, 0.82, 0.82)]:
        L = math.hypot(x1-x0, y1-y0); cnt = int(L / 0.12)
        for i in range(cnt):
            t = (i + 0.5) / cnt; horiz = y0 == y1
            box('s%d' % n, x0 + (x1-x0)*t, y0 + (y1-y0)*t, TOP, 0.06 if horiz else 0.02, 0.02 if horiz else 0.06, 0.012, st, 0.004); n += 1
    text('aa', 'Aa', 0, -0.05, TOP, 1.05, mat('gold', (0.95, 0.78, 0.45), 0.25, 1.0), 0.06, 0.012, 'serif')

@icon('theme')
def _():
    tile((0.80, 0.58, 0.34), (0.52, 0.33, 0.15), rough=0.45, bump=0.15)
    pts = []
    for i in range(60):
        a = 2*math.pi*i/60; r = 0.78 + 0.06*math.sin(3*a)
        pts.append((r*math.cos(a)*1.05, r*math.sin(a)*0.88))
    o = prism('pal', pts, 0.08, TOP); bevel(o, 0.03, 4, 40); setmat(o, mat('pal', (0.97, 0.92, 0.82), 0.35, coat=0.6))
    cyl('hole', 0.42, -0.38, TOP + 0.05, 0.15, 0.06, mat('hole', (0.55, 0.36, 0.17), 0.5))
    for (x, y), c in zip([(-0.45, 0.2), (-0.08, 0.5), (0.36, 0.4), (-0.42, -0.3)], [(0.9, 0.1, 0.08), (1, 0.8, 0), (0.15, 0.7, 0.2), (0.1, 0.4, 0.9)]):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.17, location=(x, y, TOP + 0.08)); s = bpy.context.active_object
        s.scale = (1, 1, 0.35); bpy.ops.object.shade_smooth(); setmat(s, mat('p', c, 0.15, coat=1))

@icon('carlab')
def _():
    tile((0.35, 0.78, 0.98), (0.02, 0.36, 0.72), rough=0.25)
    paint = mat('paint', (0.96, 0.96, 0.97), 0.15, coat=1); glass = mat('gl', (0.2, 0.45, 0.65), 0.05, coat=1)
    box('body', 0, -0.2, TOP, 1.6, 0.52, 0.3, paint, 0.14)
    box('cab', -0.02, 0.22, TOP, 1.0, 0.46, 0.28, paint, 0.14)
    box('win', -0.02, 0.24, TOP + 0.28, 0.8, 0.3, 0.02, glass, 0.06)
    for x in (-0.5, 0.5):
        cyl('w%d' % x, x, -0.5, TOP, 0.25, 0.32, mat('tire', (0.04, 0.04, 0.05), 0.6), bv=0.05)
        cyl('r%d' % x, x, -0.5, TOP + 0.3, 0.12, 0.04, chrome())
    box('hl', 0.72, -0.12, TOP + 0.28, 0.12, 0.1, 0.03, mat('hl', (1, 0.85, 0.3), 0.2, emit=((1, 0.8, 0.3), 2)), 0.02)

@icon('net')
def _():
    tile((0.2, 0.45, 0.85), (0.03, 0.10, 0.30), rough=0.25)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=9, radius=0.72, location=(0, 0, TOP)); s = bpy.context.active_object
    s.scale = (1, 1, 0.5); s.rotation_euler = (math.radians(65), 0, math.radians(20)); w = s.modifiers.new('wf', 'WIREFRAME'); w.thickness = 0.035
    setmat(s, mat('wire', (0.6, 0.85, 1.0), 0.2, 0.6, emit=((0.5, 0.8, 1.0), 1.2)))
    for a in (0.5, 2.0, 3.6, 5.0):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.08, location=(0.72*math.cos(a), 0.72*math.sin(a), TOP + 0.05))
        bpy.ops.object.shade_smooth(); setmat(bpy.context.active_object, mat('dot', (1, 1, 1), 0.2, emit=((0.8, 0.95, 1), 3)))

@icon('green')
def _():
    tile((0.55, 0.88, 0.45), (0.08, 0.50, 0.15), rough=0.25)
    pts = []
    for i in range(40):
        t = i / 39; a = math.pi * t
        pts.append((-0.62 + 1.25*t, -0.6 + 1.25*t + 0.42*math.sin(a)))
    for i in range(40):
        t = 1 - i / 39; a = math.pi * t
        pts.append((-0.62 + 1.25*t, -0.6 + 1.25*t - 0.42*math.sin(a)))
    o = prism('leaf', pts, 0.07, TOP); bevel(o, 0.025, 3, 40); setmat(o, mat('leaf', (0.97, 1.0, 0.95), 0.35, coat=0.6))
    box('vein', 0, 0.02, TOP + 0.07, 1.6, 0.04, 0.015, mat('v', (0.25, 0.6, 0.25), 0.4), 0.01, rot=45)
    torus('wr', 0.45, -0.42, TOP + 0.12, 0.17, 0.06, steel())
    box('wh', 0.7, -0.67, TOP + 0.06, 0.45, 0.12, 0.08, steel(), 0.04, rot=-45)

@icon('practice')
def _():
    tile((0.99, 0.99, 0.97), (0.86, 0.85, 0.82), rough=0.55, coat=0.2)
    bl = mat('bl', (0.55, 0.72, 0.9), 0.6)
    for i in range(6): box('l%d' % i, 0, 0.62 - i*0.26, TOP, 2.1, 0.018, 0.003, bl, 0.0)
    box('mg', -0.68, 0, TOP, 0.02, 2.1, 0.003, mat('mg', (0.9, 0.5, 0.5), 0.6), 0.0)
    red = mat('red', (0.85, 0.08, 0.06), 0.3, coat=1)
    box('x1', -0.05, 0.2, TOP, 1.0, 0.16, 0.05, red, 0.05, rot=45); box('x2', -0.05, 0.2, TOP + 0.002, 1.0, 0.16, 0.05, red, 0.05, rot=-45)
    bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=0.09, depth=1.0, location=(0.38, -0.52, TOP + 0.12))
    p = bpy.context.active_object; p.rotation_euler = (0, math.radians(90), math.radians(38)); setmat(p, mat('pen', (0.8, 0.1, 0.08), 0.25, coat=1))
    bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=0.09, depth=0.22, location=(-0.05, -0.85, TOP + 0.12))
    c = bpy.context.active_object; c.rotation_euler = (0, math.radians(-90), math.radians(38)); setmat(c, mat('wood', (0.95, 0.8, 0.6), 0.5))

@icon('folder')
def _():
    # iOS 폴더: 어둡게 파인 판 안에 작은 아이콘들
    tile((0.34, 0.36, 0.40), (0.14, 0.15, 0.17), rough=0.35, coat=0.6)
    box('well', 0, 0, TOP - 0.02, 1.7, 1.7, 0.03, mat('well', (0.06, 0.07, 0.08), 0.5), 0.2)
    cols = [(0.2, 0.6, 1.0), (0.95, 0.45, 0.05), (0.2, 0.75, 0.3), (0.9, 0.15, 0.12), (1.0, 0.85, 0.2), (0.6, 0.62, 0.66)]
    for i, c in enumerate(cols):
        x, y = -0.5 + (i % 3) * 0.5, 0.28 - (i // 3) * 0.5
        box('m%d' % i, x, y, TOP, 0.36, 0.36, 0.06, mat('m%d' % i, c, 0.25, coat=1), 0.06)

@icon('memo')
def _():
    tile((0.42, 0.62, 0.92), (0.16, 0.33, 0.66), rough=0.25)
    n = box('note', -0.05, 0.05, TOP, 1.35, 1.35, 0.03, mat('note', (1.0, 0.9, 0.35), 0.5), 0.02, rot=-6)
    ln = mat('ln', (0.75, 0.62, 0.25), 0.6)
    for i in range(4): box('l%d' % i, -0.05, 0.3 - i*0.2, TOP + 0.035, 1.0, 0.025, 0.004, ln, 0.0, rot=-6)
    box('tape', -0.05, 0.7, TOP + 0.03, 0.55, 0.2, 0.012, mat('tape', (0.95, 0.95, 0.9), 0.4, trans=0.3), 0.01, rot=-6)
    bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=0.075, depth=1.1, location=(0.25, -0.35, TOP + 0.12))
    p = bpy.context.active_object; p.rotation_euler = (0, math.radians(90), math.radians(-40)); setmat(p, mat('pen', (1.0, 0.75, 0.1), 0.3, coat=1))
    bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=0.075, depth=0.2, location=(-0.2, 0.03, TOP + 0.12))
    c = bpy.context.active_object; c.rotation_euler = (0, math.radians(-90), math.radians(-40)); setmat(c, mat('wood', (0.95, 0.8, 0.6), 0.5))

NUM = {'exam': '01', 'practice': '07', 'settings': '09', 'theory': '10', 'notes': '11', 'net': '12', 'theme': '13', 'font': '14',
       'folder': '15', 'memo': '16', 'cockpit': '17', 'search': '18', 'green': '19', 'calc': '20', 'carlab': '21'}
os.makedirs(OUT, exist_ok=True)
for k, f in ICONS.items():
    if ONLY and k not in ONLY: continue
    reset(); f()
    bpy.context.scene.render.filepath = os.path.join(OUT, 'ios-%s.png' % NUM[k])
    bpy.ops.render.render(write_still=True)
    print('DONE', k)
