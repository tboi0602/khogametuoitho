# Builds the Lật Đật doll: one soft "dough" body in its standing rest pose plus three noses.
# Run through build-models.mjs, which passes the ragdoll's parts and joints from anatomy.ts.
#
# Head and trunk are one lathed shell whose width and depth are set row by row (TRUNK), so the
# head melts into the body and the shoulders flare out to meet the arms. Arms and legs are
# tapered round cones with mitten hands and round feet. Everything is fused with a voxel remesh,
# the shoulder and hip seams are smoothed into fillets, and the result is decimated to a game budget.
# Every vertex gets `_kind` and `_group` (see KINDS/GROUPS, mirrored in characters/doll/doll-mesh.ts)
# so the game can skin it to the physics joints and paint clothing on it.
import bmesh
import bpy
import math
import os
import sys
from mathutils import Matrix, Quaternion, Vector
from mathutils.bvhtree import BVHTree

sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from scene_io import arguments, clear_scene, export_glb  # noqa: E402
from shapes import Piece, TO_BLENDER  # noqa: E402
from vertex_ao import bake_ao  # noqa: E402

KINDS = ['head', 'neck', 'chest', 'belly', 'upperArm', 'forearm', 'hand', 'thigh', 'shin', 'foot']
GROUPS = ['torso', 'armL', 'armR', 'legL', 'legR']
TARGET_TRIANGLES = 9000
VOXEL = 0.0065

data, OUT = arguments()
pivot = {child: Vector(at) for child, _parent, at in data['joints']}
part_at = {p['name']: Vector(p['at']) for p in data['parts']}
NECK = pivot['head']
SHOULDER_L, ELBOW_L = pivot['upperArmL'], pivot['lowerArmL']
HIP_L, KNEE_L = pivot['thighL'], pivot['shinL']
HEAD_SOCKET = part_at['head']
WRIST_Y = ELBOW_L.y - 0.29
WRIST_SPREAD = 0.085
ANKLE_Y = 0.13


def b(v):
    """three.js point -> Blender point."""
    return Vector((v[0], -v[2], v[1]))


# ---------------------------------------------------------------------------------------------
# Body plan in three.js space; radii are surface sizes. Entries: (kind, group, shape, ...) with
# shape 'ellipsoid' (centre, radii), 'capsule' (a, b, r) or 'cone' (a, b, ra, rb: a round cone).

def body_plan():
    """(labels, limbs).
    `limbs` are round cones, thick at the root and tapering to wrist and ankle, plus mitten
    hands and feet; they are fused to the torso and the seams smoothed wide.
    `labels` name the body area of each vertex (nearest entry wins) and so pick its bones."""
    head_c = Vector((0, HEAD_SOCKET.y + 0.05, 0.01))
    # Labels only: the trunk's surface comes from TRUNK.
    torso = [
        ('head', 'torso', 'ellipsoid', head_c, Vector((0.275, 0.305, 0.28))),
        ('chest', 'torso', 'capsule', Vector((0, NECK.y + 0.04, -0.005)), Vector((0, 1.15, 0.0)), 0.25),
        ('belly', 'torso', 'capsule', Vector((0, 1.15, 0.0)), Vector((0, HIP_L.y + 0.04, -0.005)), 0.25),
    ]
    labels, limbs = list(torso), []
    for side, arm, leg in ((1, 'armL', 'legL'), (-1, 'armR', 'legR')):
        # Spread the forearms for the voxel union. Bring the skin back to
        # the straight bind pose only after Blender has computed the weights.
        ax = side * SHOULDER_L.x
        wx = ax + side * WRIST_SPREAD
        lx = side * HIP_L.x
        shoulder, elbow, wrist = Vector((ax, SHOULDER_L.y - 0.1, 0)), Vector((ax, ELBOW_L.y, 0)), Vector((wx, WRIST_Y, 0.005))
        hip, knee, ankle = Vector((lx, HIP_L.y - 0.02, 0)), Vector((lx, KNEE_L.y, 0)), Vector((lx, ANKLE_Y, 0.008))
        # Slim enough to leave ARM_GAP to the flank (arm centre at the physics shoulder, x 0.36).
        r_shoulder, r_elbow, r_wrist = 0.093, 0.093, 0.086
        r_hip, r_knee, r_ankle = 0.132, 0.119, 0.1
        # Keep the legs separate through voxel remeshing, even above the knees.
        assert HIP_L.x - max(r_hip, r_knee, r_ankle, 0.11) >= 3 * VOXEL
        hand = [
            # Paddle mitten: flat across the palm (which faces the body), carrying on from the wrist.
            ('hand', arm, 'ellipsoid', Vector((wx, WRIST_Y - 0.085, 0.015)), Vector((0.072, 0.14, 0.108))),
            ('hand', arm, 'ellipsoid', Vector((wx - side * 0.035, WRIST_Y - 0.03, 0.08)), Vector((0.04, 0.056, 0.04))),
        ]
        assert abs(wx) - max(r_wrist, hand[0][4].x, 0.035 + hand[1][4].x) > HIP_L.x + r_hip + ARM_GAP
        foot = [('foot', leg, 'ellipsoid', Vector((lx, 0.075, 0.045)), Vector((0.11, 0.08, 0.15)))]
        labels += [
            ('upperArm', arm, 'cone', shoulder, elbow, r_shoulder, r_elbow),
            ('forearm', arm, 'cone', elbow, wrist, r_elbow, r_wrist),
            ('thigh', leg, 'cone', hip, knee, r_hip, r_knee),
            ('shin', leg, 'cone', knee, ankle, r_knee, r_ankle),
        ] + hand + foot
        limbs += [
            # Two cones per limb (a mesh union, so no bulge where they meet) shape the taper.
            ('upperArm', arm, 'cone', shoulder, elbow, r_shoulder, r_elbow),
            ('forearm', arm, 'cone', elbow, wrist, r_elbow, r_wrist),
            ('thigh', leg, 'cone', hip, knee, r_hip, r_knee),
            ('shin', leg, 'cone', knee, ankle, r_knee, r_ankle),
        ] + hand + foot
    # The arm runs down to the wrist; below it only the mitten hangs beside the seat.
    for low, high, inner in ((WRIST_Y, ARMPIT_Y, SHOULDER_L.x - max(r_shoulder, r_elbow, r_wrist)),
                             (WRIST_Y - 0.25, WRIST_Y, SHOULDER_L.x - hand[0][4].x)):
        widest = max(w for y, w, _d in TRUNK if low < y < high)
        assert widest + ARM_GAP <= inner + 1e-6, f'trunk {widest} m wide at y {low}–{high} would touch the arm (inner edge {inner:.3f} m)'
    return labels, limbs


def distance(entry, p):
    """Signed distance (approximate for ellipsoids and cones) from three.js point p to an entry."""
    shape = entry[2]
    if shape in ('capsule', 'cone'):
        a, c = entry[3], entry[4]
        ra = entry[5]
        rc = entry[6] if shape == 'cone' else ra
        ab = c - a
        t = max(0.0, min(1.0, (p - a).dot(ab) / ab.length_squared))
        return (p - (a + ab * t)).length - (ra + (rc - ra) * t)
    centre, radii = entry[3], entry[4]
    q = Vector(((p.x - centre.x) / radii.x, (p.y - centre.y) / radii.y, (p.z - centre.z) / radii.z))
    return (q.length - 1.0) * min(radii)


# ---------------------------------------------------------------------------------------------
# The trunk: rows of (height, half-width, half-depth) from the crown down to the seat, in
# metres. The head narrows into a short slim neck; the shoulders run out over the arm roots
# (so the arms grow out of them); the belly stays even down to a round seat over the thighs.

TRUNK = [
    (2.235, 0.0, 0.0), (2.226, 0.08, 0.08), (2.2, 0.15, 0.155), (2.15, 0.21, 0.215),
    (2.08, 0.25, 0.255), (2.0, 0.272, 0.278), (1.93, 0.278, 0.282), (1.86, 0.268, 0.272),
    (1.81, 0.245, 0.25), (1.77, 0.19, 0.195),
    # Neck: short and slim, so the head reads as its own ball.
    (1.735, 0.135, 0.135), (1.7, 0.125, 0.125), (1.668, 0.15, 0.145),
    # Shoulders: a rounded yoke that runs out over the tops of the arms, so each arm grows out
    # of the shoulder; it closes in at the armpits.
    (1.64, 0.24, 0.19), (1.615, 0.32, 0.205), (1.58, 0.38, 0.212), (1.54, 0.39, 0.218),
    (1.5, 0.33, 0.228), (1.46, 0.25, 0.24),
    # Below the armpits the body stays clear of the arms (ARM_GAP): an arm that touched the
    # flank would be fused to it and drag the body's skin along whenever it lifts.
    # Its fullness goes into depth instead: a round tummy seen from the side.
    (1.4, 0.222, 0.256), (1.3, 0.222, 0.268), (1.15, 0.222, 0.282), (1.0, 0.222, 0.274),
    # Seat: stays full down over the tops of the thighs, so the legs leave a round bottom.
    (0.9, 0.245, 0.256), (0.82, 0.255, 0.232), (0.76, 0.23, 0.18), (0.72, 0.16, 0.13),
    (0.702, 0.08, 0.07), (0.697, 0.0, 0.0),
]
# Clearance (m) between each arm and the flank from the armpit down; checked in body_plan.
ARM_GAP = 0.03
ARMPIT_Y = 1.45
# Cross-sections are superellipses: a little squarer than an ellipse reads as soft and full.
SQUARENESS = 2.2


def catmull_rom(rows, steps):
    out = []
    for i in range(len(rows) - 1):
        p0, p1, p2, p3 = (rows[max(0, min(len(rows) - 1, j))] for j in (i - 1, i, i + 1, i + 2))
        for k in range(steps):
            t = k / steps
            out.append(tuple(0.5 * (2 * b1 + (-a + c) * t + (2 * a - 5 * b1 + 4 * c - d) * t * t + (-a + 3 * b1 - 3 * c + d) * t ** 3)
                             for a, b1, c, d in zip(p0, p1, p2, p3)))
    out.append(rows[-1])
    return out


def trunk(bm, segments=56):
    e = 2 / SQUARENESS
    rings = []
    for y, w, d in catmull_rom(TRUNK, 5):
        if w < 1e-5:
            rings.append([bm.verts.new(b(Vector((0, y, 0))))])
            continue
        ring = []
        for k in range(segments):
            a = k * 2 * math.pi / segments
            c, s = math.cos(a), math.sin(a)
            ring.append(bm.verts.new(b(Vector((w * math.copysign(abs(c) ** e, c), y, d * math.copysign(abs(s) ** e, s))))))
        rings.append(ring)
    for r0, r1 in zip(rings, rings[1:]):
        for k in range(segments):
            k1 = (k + 1) % segments
            if len(r0) == 1:
                bm.faces.new((r0[0], r1[k], r1[k1]))
            elif len(r1) == 1:
                bm.faces.new((r0[k1], r0[k], r1[0]))
            else:
                bm.faces.new((r0[k1], r0[k], r1[k], r1[k1]))


# ---------------------------------------------------------------------------------------------
# Plain meshes for the limbs (Blender space).

def round_cone(bm, a, c, ra, rc, segments=28, cap=8, body=18):
    """A sphere of radius ra at a swept to a sphere of radius rc at c (a tapered capsule)."""
    axis = c - a
    length = axis.length
    d = axis / length
    u = d.orthogonal().normalized()
    w = d.cross(u)
    profile = [(ra * math.sin(t), ra * math.cos(t)) for t in (-math.pi / 2 + (math.pi / 2) * i / cap for i in range(cap + 1))]
    profile += [(length * s, ra + (rc - ra) * s) for s in (i / body for i in range(1, body))]
    profile += [(length + rc * math.sin(t), rc * math.cos(t)) for t in ((math.pi / 2) * i / cap for i in range(cap + 1))]
    rings = []
    for along, radius in profile:
        centre = a + d * along
        if radius < 1e-5:
            rings.append([bm.verts.new(centre)])
        else:
            rings.append([bm.verts.new(centre + (u * math.cos(k * 2 * math.pi / segments) + w * math.sin(k * 2 * math.pi / segments)) * radius)
                          for k in range(segments)])
    for r0, r1 in zip(rings, rings[1:]):
        for k in range(segments):
            k1 = (k + 1) % segments
            if len(r0) == 1:
                bm.faces.new((r0[0], r1[k1], r1[k]))
            elif len(r1) == 1:
                bm.faces.new((r0[k], r0[k1], r1[0]))
            else:
                bm.faces.new((r0[k], r0[k1], r1[k1], r1[k]))


def ellipsoid(bm, centre, radii):
    m = Matrix.Translation(b(centre)) @ Matrix.Diagonal((radii.x, radii.z, radii.y, 1.0))
    bmesh.ops.create_uvsphere(bm, u_segments=28, v_segments=18, radius=1.0, matrix=m)


def apply_modifier(obj, kind, **settings):
    mod = obj.modifiers.new(kind.lower(), kind)
    for k, v in settings.items():
        setattr(mod, k, v)
    with bpy.context.temp_override(object=obj, active_object=obj):
        bpy.ops.object.modifier_apply(modifier=mod.name)


def fused_body(limbs):
    bm = bmesh.new()
    trunk(bm)
    for e in limbs:
        if e[2] == 'cone':
            round_cone(bm, b(e[3]), b(e[4]), e[5], e[6])
        else:
            ellipsoid(bm, e[3], e[4])
    mesh = bpy.data.meshes.new('body')
    bm.to_mesh(mesh)
    bm.free()
    body = bpy.data.objects.new('body', mesh)
    bpy.context.scene.collection.objects.link(body)
    # Union of the overlapping shells into one watertight surface.
    apply_modifier(body, 'REMESH', mode='VOXEL', voxel_size=VOXEL, adaptivity=0.0)
    return body


def fillet(body):
    """Smooths the seams wide where arms leave the shoulders and legs leave the seat, and a
    little where hands and feet meet the limbs, so the body reads as one piece of dough."""
    seams = []
    for s in (1, -1):
        seams += [
            (b(Vector((s * (SHOULDER_L.x - 0.03), SHOULDER_L.y - 0.07, 0))), 0.22),
            (b(Vector((s * (HIP_L.x + 0.06), HIP_L.y - 0.08, 0))), 0.3),
            (b(Vector((s * SHOULDER_L.x, WRIST_Y - 0.02, 0.01))), 0.13),
            (b(Vector((s * HIP_L.x, ANKLE_Y, 0.02))), 0.14),
        ]
    group = body.vertex_groups.new(name='seams')
    for v in body.data.vertices:
        w = 0.0
        for centre, r in seams:
            t = max(0.0, 1.0 - (v.co - centre).length / r)
            w = max(w, t * t * (3 - 2 * t))
        if w > 0:
            group.add([v.index], w, 'REPLACE')
    apply_modifier(body, 'SMOOTH', factor=1.0, iterations=30, vertex_group='seams')
    if 'seams' in body.vertex_groups:
        body.vertex_groups.remove(body.vertex_groups['seams'])
    # A light pass everywhere takes off the voxel grain.
    apply_modifier(body, 'SMOOTH', factor=0.5, iterations=8)


def decimate(body):
    tris = sum(len(p.vertices) - 2 for p in body.data.polygons)
    apply_modifier(body, 'DECIMATE', decimate_type='COLLAPSE', ratio=min(1.0, TARGET_TRIANGLES / tris), use_collapse_triangulate=True)


def label(body, plan):
    """Per-vertex `_kind`/`_group` from the nearest plan entry, plus baked AO in the colour."""
    mesh = body.data
    kinds = mesh.attributes.new('_kind', 'FLOAT', 'POINT')
    groups = mesh.attributes.new('_group', 'FLOAT', 'POINT')
    for v in mesh.vertices:
        p = Vector((v.co.x, v.co.z, -v.co.y))
        best = min(plan, key=lambda e: distance(e, p))
        kinds.data[v.index].value = KINDS.index(best[0])
        groups.data[v.index].value = GROUPS.index(best[1])
    for p in mesh.polygons:
        p.use_smooth = True
    bm = bmesh.new()
    bm.from_mesh(mesh)
    color = bm.loops.layers.float_color.new('Color')
    for f in bm.faces:
        for loop in f.loops:
            loop[color] = (1, 1, 1, 1)
    bm.normal_update()
    # Soft creases only (armpits, under the chin, between the fingers): poses move the limbs.
    bake_ao(bm, color, strength=0.4, distance=0.14, rays=32)
    bm.to_mesh(mesh)
    bm.free()
    mesh.color_attributes.active_color = mesh.color_attributes['Color']
    groups = mesh.attributes['_group']
    for face in mesh.polygons:
        if max(mesh.vertices[i].co.z for i in face.vertices) < 1.2:
            regions = {GROUPS[round(groups.data[i].value)] for i in face.vertices}
            assert not (regions & {'armL', 'armR'} and regions & {'legL', 'legR', 'torso'}), 'hand fused to hip'


def head_front(body):
    """Where a ray from straight ahead meets the face at the head socket's height (three.js z)."""
    tree = BVHTree.FromObject(body, bpy.context.evaluated_depsgraph_get())
    hit = tree.ray_cast(b(Vector((0, HEAD_SOCKET.y, 2.0))), b(Vector((0, 0, -1))) - b(Vector((0, 0, 0))))
    return -hit[0].y


def noses(front):
    """Three noses in the head socket's frame (origin at the physics head, facing +Z)."""
    z = front - 0.012
    shapes = [
        ((0, 0.0, z), (0.048, 0.04, 0.045), 0.0),     # button
        ((0, 0.012, z + 0.01), (0.036, 0.05, 0.07), -0.25),  # long
        ((0, -0.006, z), (0.068, 0.044, 0.048), 0.0),  # wide
    ]
    out = []
    for i, (at, radii, pitch) in enumerate(shapes):
        p = Piece(f'nose_{i}', seed=200 + i)
        p.blob(at, radii, (1, 1, 1, 1), subdivisions=3, pitch=pitch, jitter=0.0, smooth=True)
        out.append(p.finish(ao_strength=0))
    return out


# ---------------------------------------------------------------------------------------------
# Skeleton: one bone per physics part, each starting at its joint (the game turns the bones
# exactly like the physics bodies). Blender's bone-heat weighting then spreads each bend
# smoothly over the surface, which is what keeps shoulders, hips and knees soft in motion.

def bone_ends():
    """(head, tail, parent) per part in three.js space: heads at the joints, tails at the next joint."""
    ends = {}
    parent_of = {child: parent for child, parent, _at in data['joints']}
    for part in data['parts']:
        name = part['name']
        start = pivot.get(name, part_at[name])
        if name == 'pelvis':
            start = Vector((0, HIP_L.y - 0.06, 0))
        children = [c for c, p in parent_of.items() if p == name and not c.startswith(('upperArm', 'thigh'))]
        if children:
            tail = pivot[children[0]]
        elif name == 'head':
            tail = Vector((0, 2.17, 0))
        elif name.startswith('lowerArm'):
            tail = Vector((start.x, WRIST_Y - 0.15, 0.01))
        else:  # shins end in the foot
            tail = Vector((start.x, 0.06, 0.03))
        ends[name] = (start, tail, parent_of.get(name))
    return ends


def skeleton(body):
    arm_data = bpy.data.armatures.new('rig')
    rig = bpy.data.objects.new('rig', arm_data)
    bpy.context.scene.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')
    ends = bone_ends()
    bones = {}
    for name, (start, tail, _parent) in ends.items():
        bone = arm_data.edit_bones.new(name)
        bone.head, bone.tail = b(start), b(tail)
        bones[name] = bone
    for name, (_s, _t, parent) in ends.items():
        if parent:
            bones[name].parent = bones[parent]
    bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.select_all(action='DESELECT')
    body.select_set(True)
    rig.select_set(True)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    missing = [v.index for v in body.data.vertices if not any(g.weight > 1e-4 for g in v.groups)]
    assert not missing, f'bone heat left {len(missing)} vertices unweighted'
    return rig


clear_scene()
labels, limbs = body_plan()
body = fused_body(limbs)
fillet(body)
decimate(body)
# Repair any collapsed faces before assigning skin weights and baking AO.
body.data.validate()
body.data.update()
label(body, labels)
front = head_front(body)
bounds = [body.matrix_world @ Vector(c) for c in body.bound_box]
print(f'doll: {len(body.data.polygons)} triangles, height {max(v.z for v in bounds):.3f} m, '
      f'face front z {front:.3f} m at the head socket')
rig = skeleton(body)
# Straighten the forearms without welding the previously separated surfaces.
# Leave a little clearance for the hips in the neutral preview pose.
regions = body.data.attributes['_group']
for v in body.data.vertices:
    group = GROUPS[round(regions.data[v.index].value)]
    if group in ('armL', 'armR'):
        t = min(1.0, max(0.0, (ELBOW_L.y - v.co.z) / (ELBOW_L.y - WRIST_Y)))
        v.co.x -= (1 if group == 'armL' else -1) * t * (WRIST_SPREAD - 0.035)
body.data.update()
# Keep the same four influences as the runtime skinning attributes.
bpy.context.view_layer.objects.active = body
bpy.ops.object.vertex_group_limit_total(group_select_mode='BONE_DEFORM', limit=4)
bpy.ops.object.vertex_group_normalize_all(group_select_mode='BONE_DEFORM', lock_active=False)
body.data.validate()
assert not body.data.validate(), 'invalid mesh after rigging'
export_glb(OUT, [body, rig] + noses(front), attributes=True)
