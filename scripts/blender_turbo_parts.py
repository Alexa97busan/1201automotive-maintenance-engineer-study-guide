"""STL → 부드러운 면 + 재질 → assets/turbo/parts.glb
Blender -b -P scripts/blender_turbo_parts.py -- <STL폴더> <출력.glb>"""
import bpy, sys, math
src, out = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
MAT = {'turbine': ((0.42, 0.30, 0.22), 1.0, 0.32), 'compressor': ((0.80, 0.82, 0.85), 1.0, 0.24),
       'volute_t': ((0.20, 0.13, 0.10), 0.85, 0.62), 'volute_c': ((0.55, 0.57, 0.60), 0.9, 0.45),
       'vane': ((0.75, 0.62, 0.35), 1.0, 0.3), 'ring': ((0.5, 0.45, 0.35), 1.0, 0.4),
       'shaft': ((0.7, 0.7, 0.72), 1.0, 0.18), 'core': ((0.32, 0.33, 0.35), 0.9, 0.55)}
for name, (col, metal, rough) in MAT.items():
    bpy.ops.wm.stl_import(filepath=f'{src}/{name}.stl')
    o = bpy.context.active_object
    o.name = o.data.name = name
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.remove_doubles(threshold=0.0005)
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    n = len(o.data.polygons)
    if n > 9000:
        m = o.modifiers.new('d', 'DECIMATE'); m.ratio = 9000 / n
        bpy.ops.object.modifier_apply(modifier='d')
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(38))
    mat = bpy.data.materials.new(name); mat.use_nodes = True
    b = mat.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Metallic'].default_value = metal
    b.inputs['Roughness'].default_value = rough
    o.data.materials.clear(); o.data.materials.append(mat)
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_yup=False, export_apply=True)
