# Ambient occlusion baked into vertex colours by casting rays against the piece itself.
# Cycles is not needed: a BVH ray cast per vertex is deterministic and fast enough for
# low-poly models, and the result multiplies straight into the flat colours.
import math
from mathutils import Vector
from mathutils.bvhtree import BVHTree

GROUND_HALF = 50.0


def _hemisphere(count):
    """Cosine-weighted directions around +Z on a Fibonacci spiral (same set every run)."""
    out = []
    golden = math.pi * (3 - math.sqrt(5))
    for i in range(count):
        r = math.sqrt((i + 0.5) / count)
        a = i * golden
        out.append(Vector((r * math.cos(a), r * math.sin(a), math.sqrt(max(0.0, 1 - r * r)))))
    return out


def bake_ao(bm, color_layer, ground=False, strength=0.55, distance=0.6, rays=24):
    """Darkens each vertex by the share of its hemisphere blocked within `distance` metres.
    The mesh is in three.js space; `ground` adds the plane y=0 the piece stands on."""
    bm.verts.ensure_lookup_table()
    bm.verts.index_update()
    verts = [v.co.copy() for v in bm.verts]
    polys = [[v.index for v in f.verts] for f in bm.faces]
    if ground:
        g = GROUND_HALF
        base = len(verts)
        verts += [Vector((-g, 0, -g)), Vector((g, 0, -g)), Vector((g, 0, g)), Vector((-g, 0, g))]
        polys.append([base, base + 3, base + 2, base + 1])
    tree = BVHTree.FromPolygons(verts, polys, all_triangles=False)
    dirs = _hemisphere(rays)
    ao = []
    for v in bm.verts:
        n = v.normal
        if n.length < 0.5:
            ao.append(1.0)
            continue
        # Any basis around the normal.
        t = n.orthogonal().normalized()
        b = n.cross(t)
        origin = v.co + n * 0.004
        hit = 0.0
        for d in dirs:
            ray = t * d.x + b * d.y + n * d.z
            loc, _, _, dist = tree.ray_cast(origin, ray, distance)
            if loc is not None:
                # Close blockers darken more than far ones.
                hit += 1.0 - (dist / distance) * 0.5
        ao.append(1.0 - strength * hit / len(dirs))
    for f in bm.faces:
        for loop in f.loops:
            k = ao[loop.vert.index]
            c = loop[color_layer]
            loop[color_layer] = (c[0] * k, c[1] * k, c[2] * k, c[3])
