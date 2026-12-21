# Builds the seeker's paint-splattered rifle (Trốn trong tranh).
# Run: blender --background --python scripts/build-paint-rifle.py
# Blender axes: +Y is the muzzle direction (exported as three.js -Z), +Z is up.
# The origin sits on the pistol grip, where the right hand holds the rifle.
import bpy, bmesh, math, pathlib, random
from mathutils import Vector

bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
for block in (bpy.data.meshes, bpy.data.materials):
    for item in list(block):
        block.remove(item)
root = pathlib.Path(__file__).resolve().parent.parent
random.seed(42)


def mat(name, color, metal=0.0, rough=0.45):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*color, 1)
    m.use_nodes = True
    p = m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value = (*color, 1)
    p.inputs['Metallic'].default_value = metal
    p.inputs['Roughness'].default_value = rough
    return m


walnut = mat('Walnut stock', (.30, .12, .045), rough=.5)
steel = mat('Blued steel', (.035, .04, .05), .75, .32)
brass = mat('Brass ring', (.62, .38, .1), .7, .3)
splats = [
    mat('Splash lime', (.32, .78, .08), rough=.35),
    mat('Splash orange', (.95, .36, .05), rough=.35),
    mat('Splash teal', (.05, .62, .58), rough=.35),
    mat('Splash pink', (.92, .18, .42), rough=.35),
    mat('Splash yellow', (.96, .78, .1), rough=.35),
]


def finish(o, material, bevel=.006, segments=2):
    o.data.materials.append(material)
    if bevel:
        b = o.modifiers.new('Soft edges', 'BEVEL')
        b.width = bevel
        b.segments = segments
    o.modifiers.new('Weighted normals', 'WEIGHTED_NORMAL')
    for f in o.data.polygons:
        f.use_smooth = True
    return o


def tapered(name, y0, y1, z0, z1, h0, h1, w0, w1, material, bevel=.008):
    """A box whose cross-section changes from (w0,h0) at y0 to (w1,h1) at y1."""
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    verts = []
    for y, zc, h, w in ((y0, z0, h0, w0), (y1, z1, h1, w1)):
        for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            verts.append(bm.verts.new((sx * w / 2, y, zc + sz * h / 2)))
    faces = [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)]
    for f in faces:
        bm.faces.new([verts[i] for i in f])
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    o = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(o)
    return finish(o, material, bevel, 3)


def tube(name, y0, y1, z, r, material, x=0.0, vertices=24):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=r, depth=y1 - y0,
                                        location=(x, (y0 + y1) / 2, z), rotation=(math.pi / 2, 0, 0))
    o = bpy.context.object
    o.name = name
    return finish(o, material, .002)


# Wooden stock: butt plate at the back, narrowing into the wrist.
tapered('Butt stock', -0.46, -0.10, -0.035, 0.0, 0.135, 0.062, 0.05, 0.042, walnut)
tapered('Butt plate', -0.475, -0.455, -0.036, -0.035, 0.14, 0.135, 0.054, 0.052, steel, .004)
tapered('Pistol grip', -0.07, -0.02, -0.075, -0.03, 0.03, 0.05, 0.036, 0.038, walnut)
bpy.data.objects['Pistol grip'].rotation_euler = (math.radians(-18), 0, 0)
# Receiver, trigger and guard.
tapered('Receiver', -0.10, 0.07, 0.008, 0.01, 0.06, 0.055, 0.04, 0.038, steel, .005)
tapered('Trigger', -0.035, -0.025, -0.04, -0.045, 0.035, 0.03, 0.008, 0.008, steel, .002)
bpy.ops.mesh.primitive_torus_add(major_radius=.024, minor_radius=.0045, location=(0, -0.03, -0.035),
                                 rotation=(0, math.pi / 2, 0))
finish(bpy.context.object, steel, 0)
bpy.context.object.name = 'Trigger guard'
# Fore-end under the barrel, then the long barrel with brass bands.
tapered('Fore-end', 0.07, 0.40, -0.006, 0.0, 0.046, 0.036, 0.038, 0.032, walnut)
tube('Barrel', 0.05, 0.66, 0.026, 0.0115, steel)
tube('Magazine tube', 0.07, 0.50, 0.002, 0.0085, steel)
for y in (0.16, 0.40, 0.63):
    tube('Barrel band', y - 0.008, y + 0.008, 0.02, 0.019, brass)
tube('Muzzle', 0.645, 0.672, 0.026, 0.015, steel)
tapered('Front sight', 0.645, 0.655, 0.044, 0.044, 0.014, 0.014, 0.004, 0.004, brass, .001)
tapered('Rear sight', 0.03, 0.045, 0.045, 0.045, 0.012, 0.012, 0.022, 0.022, steel, .001)

# Paint splatter: drips and blobs wrapped around the wooden parts.
def blob(x, y, z, r, material, flat=.35):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=8, radius=r, location=(x, y, z))
    o = bpy.context.object
    o.name = 'Paint splat'
    o.scale = (1, 1.6, flat)
    return finish(o, material, 0)


def band(y0, y1, z0, z1, h0, h1, w0, w1, material):
    tapered('Paint band', y0, y1, z0, z1, h0 + .004, h1 + .004, w0 + .004, w1 + .004, material, .003)


band(-0.40, -0.36, -0.03, -0.026, 0.128, 0.12, 0.05, 0.049, splats[0])
band(-0.24, -0.215, -0.018, -0.015, 0.1, 0.095, 0.047, 0.046, splats[1])
band(0.12, 0.15, -0.004, -0.003, 0.044, 0.043, 0.037, 0.037, splats[2])
band(0.27, 0.29, -0.003, -0.002, 0.04, 0.039, 0.035, 0.035, splats[3])
for i in range(26):
    on_stock = i < 16
    y = random.uniform(-0.44, -0.12) if on_stock else random.uniform(0.09, 0.38)
    t = (y + 0.46) / 0.36 if on_stock else (y - 0.07) / 0.33
    half_h = (0.135 + (0.062 - 0.135) * t) / 2 if on_stock else (0.046 + (0.036 - 0.046) * t) / 2
    half_w = (0.05 + (0.042 - 0.05) * t) / 2 if on_stock else 0.018
    zc = (-0.035 + 0.035 * t) if on_stock else -0.004
    side = random.choice((-1, 1))
    if random.random() < .5:  # on a side face
        blob(side * half_w, y, zc + random.uniform(-half_h, half_h) * .8,
             random.uniform(.008, .017), random.choice(splats), .25)
        bpy.context.object.scale = (.3, 1.5, 1)
    else:  # on the top face
        blob(random.uniform(-half_w, half_w) * .7, y, zc + half_h,
             random.uniform(.008, .016), random.choice(splats), .3)

bpy.ops.object.select_all(action='SELECT')
for o in bpy.context.selected_objects:
    bpy.context.view_layer.objects.active = o
    for m in o.modifiers:
        bpy.ops.object.modifier_apply(modifier=m.name)

out = root / 'public/games/tron-trong-tranh/models'
out.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=str(out / 'paint-rifle.blend'))
bpy.ops.export_scene.gltf(filepath=str(out / 'paint-rifle.glb'), export_format='GLB', export_apply=True)
print('paint-rifle.glb written')
