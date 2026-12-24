# Coloured low-poly shapes for the Lật Đật model scripts.
# Everything is authored in three.js space (metres, +Y up, the front faces +Z) inside one bmesh
# per exported object; `Piece.finish` bakes ambient occlusion and turns it into a Blender object
# (Blender is +Z up; the glTF exporter turns it back into three.js axes).
import bmesh
import bpy
import math
import random
from mathutils import Matrix, Vector, noise

from vertex_ao import bake_ao

# three.js (x, y up, z forward) -> Blender (x, -z, y).
TO_BLENDER = Matrix.Rotation(math.pi / 2, 4, 'X')
# Primitive cylinders and cones are built along local Z; this stands them up along three.js Y.
UPRIGHT = Matrix.Rotation(-math.pi / 2, 4, 'X')


def linear(hex_color):
    """'#rrggbb' (sRGB, as in palette.ts) -> linear RGBA, the space glTF vertex colours use."""
    value = hex_color.lstrip('#')
    out = []
    for i in (0, 2, 4):
        c = int(value[i:i + 2], 16) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return (*out, 1.0)


def mix(a, b, t):
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(4))


def shade(color, k):
    return (color[0] * k, color[1] * k, color[2] * k, 1.0)


def transform(at=(0, 0, 0), size=(1, 1, 1), yaw=0.0, pitch=0.0, roll=0.0):
    """Placement in three.js space: scale, then roll (Z), pitch (X), yaw (Y), then move."""
    rot = Matrix.Rotation(yaw, 4, 'Y') @ Matrix.Rotation(pitch, 4, 'X') @ Matrix.Rotation(roll, 4, 'Z')
    scale = Matrix.Diagonal((*size, 1.0))
    return Matrix.Translation(Vector(at)) @ rot @ scale


class Piece:
    """One exported object: shapes are added in three.js space, each with its own colour."""

    def __init__(self, name, seed=1):
        self.name = name
        self.bm = bmesh.new()
        self.color = self.bm.loops.layers.float_color.new('Color')
        self.rand = random.Random(seed)

    # -- low-level -------------------------------------------------------------------------

    def _new_faces(self, before):
        return [f for f in self.bm.faces if f not in before]

    def _paint(self, faces, color, jitter=0.0, smooth=False):
        for f in faces:
            k = 1.0 + (self.rand.random() - 0.5) * 2 * jitter
            c = shade(color, k)
            f.smooth = smooth
            for loop in f.loops:
                loop[self.color] = c

    def _bevel(self, faces, amount, segments):
        if amount <= 0:
            return faces
        before = set(self.bm.faces)
        edges = list({e for f in faces for e in f.edges})
        bmesh.ops.bevel(self.bm, geom=edges, offset=amount, offset_type='OFFSET', segments=segments,
                        profile=0.5, affect='EDGES', clamp_overlap=True)
        return [f for f in faces if f.is_valid] + self._new_faces(before)

    # -- shapes ----------------------------------------------------------------------------

    def box(self, at, size, color, bevel=0.03, segments=1, yaw=0.0, pitch=0.0, roll=0.0, jitter=0.03, smooth=False):
        before = set(self.bm.faces)
        bmesh.ops.create_cube(self.bm, size=1.0, matrix=transform(at, size, yaw, pitch, roll))
        faces = self._bevel(self._new_faces(before), min(bevel, min(size) * 0.45), segments)
        self._paint(faces, color, jitter, smooth)
        return faces

    def cylinder(self, base, radius, height, color, top=None, segments=10, yaw=0.0, pitch=0.0, roll=0.0,
                 bevel=0.0, jitter=0.03, smooth=False):
        """Cylinder (or cone, `top`=0) standing on `base`, tilted by pitch/roll around its base."""
        before = set(self.bm.faces)
        r2 = radius if top is None else top
        place = transform(base, (1, 1, 1), yaw, pitch, roll) @ Matrix.Translation((0, height / 2, 0)) @ UPRIGHT
        bmesh.ops.create_cone(self.bm, cap_ends=True, cap_tris=False, segments=segments,
                              radius1=radius, radius2=max(r2, 1e-4), depth=height, matrix=place)
        faces = self._bevel(self._new_faces(before), bevel, 1)
        self._paint(faces, color, jitter, smooth)
        return faces

    def blob(self, at, radii, color, subdivisions=2, roughness=0.0, seed=0, yaw=0.0, pitch=0.0, jitter=0.05, smooth=False):
        """Faceted ellipsoid; `roughness` pushes vertices in and out with noise for rocks and leaves."""
        before = set(self.bm.faces)
        bmesh.ops.create_icosphere(self.bm, subdivisions=subdivisions, radius=1.0, matrix=Matrix.Identity(4))
        faces = self._new_faces(before)
        verts = {v for f in faces for v in f.verts}
        offset = Vector((seed * 7.31, seed * 3.17, seed * 5.53))
        for v in verts:
            if roughness:
                n = noise.noise(v.co * 1.7 + offset)
                v.co *= 1.0 + n * roughness
        bmesh.ops.transform(self.bm, matrix=transform(at, radii, yaw, pitch), verts=list(verts))
        self._paint(faces, color, jitter, smooth)
        return faces

    def rock(self, at, size, top_color, bottom_color, seed=0, subdivisions=2, roughness=0.32, hang=False):
        """Faceted boulder. `hang` keeps a flat top at y=0 and lets it taper downward (island undersides)."""
        before = set(self.bm.faces)
        bmesh.ops.create_icosphere(self.bm, subdivisions=subdivisions, radius=1.0, matrix=Matrix.Identity(4))
        faces = self._new_faces(before)
        verts = {v for f in faces for v in f.verts}
        offset = Vector((seed * 5.1, seed * 1.9, seed * 8.7))
        for v in verts:
            n = noise.noise(v.co * 1.4 + offset) + 0.5 * noise.noise(v.co * 3.1 + offset)
            v.co *= 1.0 + n * roughness
            if hang:
                if v.co.y > 0:
                    v.co.y *= 0.04
                else:
                    # Taper toward a rough point underneath.
                    t = min(1.0, -v.co.y)
                    v.co.x *= 1.0 - 0.45 * t
                    v.co.z *= 1.0 - 0.45 * t
        sx, sy, sz = size
        bmesh.ops.transform(self.bm, matrix=transform(at, (sx / 2, sy if hang else sy / 2, sz / 2)), verts=list(verts))
        lo = min(v.co.y for v in verts)
        hi = max(v.co.y for v in verts)
        for f in faces:
            y = sum(v.co.y for v in f.verts) / len(f.verts)
            t = (hi - y) / max(1e-6, hi - lo)
            k = 1.0 + (self.rand.random() - 0.5) * 0.12
            c = shade(mix(top_color, bottom_color, min(1.0, t * 1.15)), k)
            f.smooth = False
            for loop in f.loops:
                loop[self.color] = c
        return faces

    # -- output ----------------------------------------------------------------------------

    def finish(self, ground=False, ao_strength=0.55, ao_distance=0.6, ao_rays=24):
        """Bakes AO into the colours, converts to Blender axes and links a new object."""
        bmesh.ops.remove_doubles(self.bm, verts=self.bm.verts, dist=1e-5)
        self.bm.normal_update()
        if ao_strength > 0:
            bake_ao(self.bm, self.color, ground=ground, strength=ao_strength, distance=ao_distance, rays=ao_rays)
        self.bm.transform(TO_BLENDER)
        mesh = bpy.data.meshes.new(self.name)
        self.bm.to_mesh(mesh)
        self.bm.free()
        mesh.color_attributes.active_color = mesh.color_attributes['Color']
        obj = bpy.data.objects.new(self.name, mesh)
        bpy.context.scene.collection.objects.link(obj)
        return obj
