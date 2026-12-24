# Builds the scenery kit for Lật Đật: one GLB of named, vertex-coloured, AO-baked pieces.
# Run through build-models.mjs. Pieces are authored in three.js space; see README.md for the
# origin convention of each family. Sizes of gameplay pieces come from the level data so the
# art fills its collision box exactly (only bevels and lashings stand a few cm proud).
import math
import os
import sys

sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from scene_io import arguments, clear_scene, export_glb  # noqa: E402
from shapes import Piece, linear, mix, shade  # noqa: E402

data, OUT = arguments()
S = {k: (linear(v) if isinstance(v, str) else [linear(c) for c in v]) for k, v in data['scenery'].items()}
I = {k: linear(v) for k, v in data['interactive'].items()}
SIZES = data['sizes']
pieces = []


def done(piece, **kw):
    pieces.append(piece.finish(**kw))


# ---------------------------------------------------------------------------------------------
# Stone masonry shared by the gate, ruins and towers.

def course_row(p, x0, x1, y, h, z, depth, rng, colors, gap=0.035, min_w=0.45, max_w=0.95, inset=0.0):
    """One course of stones between x0 and x1 (three.js x), centred at depth z."""
    x = x0
    while x < x1 - 1e-3:
        w = min(x1 - x, rng.uniform(min_w, max_w))
        if x1 - (x + w) < min_w * 0.6:
            w = x1 - x
        c = colors[rng.randrange(len(colors))]
        d = depth - rng.uniform(0, inset)
        p.box((x + w / 2, y + h / 2, z), (w - gap, h - gap, d), c, bevel=0.05, segments=2, jitter=0.04)
        x += w


def merlons(p, x0, x1, y, depth, z=0.0, width=0.62, height=0.45, count=None):
    span = x1 - x0
    n = count or max(1, round(span / 0.94))
    step = span / n
    for i in range(n):
        cx = x0 + step * (i + 0.5)
        p.box((cx, y + height / 2, z), (width, height, depth), S['stoneTrim'], bevel=0.05, segments=2, jitter=0.03)


def masonry_wall(p, w, h, d, rng, crown=0.45, plinth=True):
    """Wall from y=0 to h, centred on x and z: mortar core, staggered courses, coping, merlons."""
    body = h - crown - 0.14
    p.box((0, body / 2, 0), (w - 0.08, body, d - 0.1), shade(S['stoneDark'], 0.72), bevel=0.0, jitter=0.0)
    rows = max(2, round(body / 0.55))
    rh = body / rows
    colors = [S['stone'], S['stone'], S['stoneDark'], mix(S['stone'], S['stoneDark'], 0.5)]
    for r in range(rows):
        depth = d if (plinth and r == 0) else d - 0.04
        course_row(p, -w / 2, w / 2, r * rh, rh, 0, depth, rng, colors, inset=0.04)
    p.box((0, body + 0.07, 0), (w, 0.14, d), S['stoneTrim'], bevel=0.04, segments=2, jitter=0.02)
    if crown > 0:
        merlons(p, -w / 2, w / 2, body + 0.14, d * 0.9, height=crown)


# ---------------------------------------------------------------------------------------------
# Gate and swing frame (sizes from the level).

def gate_pier():
    w, h, d = SIZES['gatePier']
    p = Piece('gate_pier', seed=11)
    masonry_wall(p, w, h, d, p.rand)
    done(p, ground=True)


def gate_lintel():
    w, h, d = SIZES['gateLintel']
    p = Piece('gate_lintel', seed=12)
    body = h - 0.45 - 0.14
    p.box((0, body / 2, 0), (w - 0.06, body, d - 0.1), shade(S['stoneDark'], 0.72), bevel=0.0, jitter=0.0)
    # Flat arch: wedge-cut voussoirs either side of a taller keystone.
    n = 7
    step = w / n
    for i in range(n):
        x = -w / 2 + step * (i + 0.5)
        key = i == n // 2
        lean = (x / (w / 2)) * 0.18
        c = S['stoneTrim'] if key else (S['stone'] if i % 2 else S['stoneDark'])
        p.box((x, body / 2, 0), (step - 0.04, body - 0.03, d if key else d - 0.05), c, bevel=0.05, segments=2, roll=-lean if not key else 0)
    p.box((0, body + 0.07, 0), (w, 0.14, d), S['stoneTrim'], bevel=0.04, segments=2, jitter=0.02)
    merlons(p, -w / 2, w / 2, body + 0.14, d * 0.9, count=3)
    done(p)


def post():
    w, h, d = SIZES['post']
    p = Piece('post', seed=13)
    foot = 0.42
    p.box((0, foot / 2, 0), (w, foot, d), S['stoneDark'], bevel=0.05, segments=2)
    p.box((0, foot + (h - foot) / 2, 0), (w - 0.1, h - foot, d - 0.1), S['wood'], bevel=0.04, segments=1)
    for i, x in enumerate((-0.11, 0.0, 0.11)):
        # Darker grain strips on the faces.
        p.box((x, foot + (h - foot) / 2, (d - 0.1) / 2), (0.05, h - foot - 0.2, 0.01), S['woodDark'], bevel=0, jitter=0.05)
    for y in (foot + 0.35, h - 0.55):
        p.box((0, y, 0), (w - 0.06, 0.09, d - 0.06), S['iron'], bevel=0.015)
    done(p, ground=True)


def beam():
    w, h, d = SIZES['beam']
    p = Piece('beam', seed=14)
    p.box((0, h / 2, 0), (w, h - 0.02, d - 0.02), S['wood'], bevel=0.04, segments=1)
    p.box((0, h - 0.04, 0), (w - 0.1, 0.02, d * 0.3), S['woodDark'], bevel=0, jitter=0.05)
    for end in (-1, 1):
        for k in (-0.09, 0.09):
            x = end * (SIZES['postX'] + k)
            p.cylinder((x - 0.04, h / 2, 0), d * 0.62, 0.08, S['rope'], segments=10, roll=1.5708, jitter=0.06)
    done(p)


# ---------------------------------------------------------------------------------------------
# Moving gameplay pieces: origin at the centre of the physics body.

def crate():
    w, h, d = SIZES['crate']
    p = Piece('crate', seed=21)
    p.box((0, 0, 0), (w - 0.1, h - 0.1, d - 0.1), shade(I['crateTrim'], 0.8), bevel=0.0, jitter=0)
    rows = 3
    for axis in ('x', 'y', 'z'):
        for side in (-1, 1):
            for r in range(rows):
                t = -0.5 + (r + 0.5) / rows
                ph = (h - 0.14) / rows - 0.035
                c = shade(I['crate'], 1.0 + (p.rand.random() - 0.5) * 0.12)
                if axis == 'x':
                    p.box((0, t * (h - 0.14), side * (d / 2 - 0.035)), (w - 0.18, ph, 0.07), c, bevel=0.015)
                elif axis == 'z':
                    p.box((side * (w / 2 - 0.035), t * (h - 0.14), 0), (0.07, ph, d - 0.18), c, bevel=0.015)
                else:
                    # Lid and floor planks run across the slats of the sides.
                    p.box((t * (w - 0.14), side * (h / 2 - 0.035), 0), (ph, 0.07, d - 0.18), c, bevel=0.015)
    for sx in (-1, 1):
        for sz in (-1, 1):
            p.box((sx * (w / 2 - 0.07), 0, sz * (d / 2 - 0.07)), (0.14, h, 0.14), I['crateTrim'], bevel=0.03)
        for y in (-1, 1):
            p.box((sx * (w / 2 - 0.07), y * (h / 2 - 0.07), 0), (0.14, 0.14, d - 0.28), I['crateTrim'], bevel=0.03)
            p.box((0, y * (h / 2 - 0.07), sx * (d / 2 - 0.07)), (w - 0.28, 0.14, 0.14), I['crateTrim'], bevel=0.03)
    done(p, ao_distance=0.4)


def weight():
    w, h, d = SIZES['weight']
    p = Piece('weight', seed=22)
    p.box((0, 0, 0), (w, h - 0.02, d), I['weight'], bevel=0.1, segments=3, jitter=0.02)
    for y in (-h * 0.22, h * 0.22):
        p.box((0, y, 0), (w + 0.01, 0.07, d + 0.01), I['weightBand'], bevel=0.02, jitter=0.02)
    # Iron carry handle: two lugs and a bar.
    for x in (-w * 0.22, w * 0.22):
        p.box((x, h / 2 - 0.02, 0), (0.06, 0.12, 0.08), I['metal'], bevel=0.015)
    p.box((0, h / 2 + 0.03, 0), (w * 0.5, 0.05, 0.07), I['metal'], bevel=0.015)
    done(p, ao_distance=0.3)


def door():
    w, h, d = SIZES['door']
    p = Piece('door', seed=23)
    planks = 8
    step = w / planks
    for i in range(planks):
        c = shade(I['door'], 1.0 + (p.rand.random() - 0.5) * 0.14)
        p.box((-w / 2 + step * (i + 0.5), 0, 0), (step - 0.025, h, d - 0.06), c, bevel=0.02)
    for y in (-h * 0.33, 0, h * 0.33):
        for side in (-1, 1):
            z = side * (d / 2 - 0.02)
            p.box((0, y, z), (w - 0.1, 0.14, 0.04), I['doorTrim'], bevel=0.01)
            for x in (-w * 0.4, -w * 0.13, w * 0.13, w * 0.4):
                p.blob((x, y, z + side * 0.02), (0.045, 0.045, 0.03), I['doorTrim'], subdivisions=1)
    done(p, ao_distance=0.3)


# ---------------------------------------------------------------------------------------------
# Islands: rock masses hung under the lawns (origin at the flat top), boulders and pebbles.

def cliffs():
    for i in range(4):
        p = Piece(f'cliff_{i}', seed=30 + i)
        p.rock((0, 0, 0), (1, 1, 1), S['cliff'], S['cliffDeep'], seed=i * 3 + 1, subdivisions=3, roughness=0.28, hang=True)
        # A few secondary lumps break the silhouette.
        for k in range(3):
            a = p.rand.uniform(0, 6.28)
            p.rock((0.28 * math.cos(a), -0.25 - k * 0.12, 0.28 * math.sin(a)),
                   (0.5, 0.45, 0.5), mix(S['cliff'], S['cliffDeep'], 0.3), S['cliffDeep'], seed=i * 7 + k, subdivisions=2)
        done(p, ao_distance=0.25, ao_strength=0.4)


def boulders():
    for i in range(2):
        p = Piece(f'boulder_{i}', seed=40 + i)
        p.rock((0, 0.3, 0), (1, 0.75, 0.9), S['stone'], S['stoneDark'], seed=11 + i * 5, roughness=0.3)
        done(p, ground=True, ao_distance=0.4)
    p = Piece('pebble', seed=45)
    p.rock((0, 0.06, 0), (0.3, 0.18, 0.26), S['stoneTrim'], S['stoneDark'], seed=4, subdivisions=1, roughness=0.25)
    done(p, ao_strength=0)
    p = Piece('standing_stone', seed=46)
    p.rock((0, 1.0, 0), (0.75, 2.1, 0.5), S['stone'], S['stoneDark'], seed=9, roughness=0.14)
    done(p, ground=True, ao_distance=0.5)


# ---------------------------------------------------------------------------------------------
# Plants.

def tree_round():
    p = Piece('tree_0', seed=51)
    p.cylinder((0, 0, 0), 0.16, 1.9, S['bark'], top=0.09, segments=7)
    p.cylinder((0, 1.2, 0), 0.06, 0.8, S['bark'], top=0.03, segments=5, roll=-0.8)
    p.cylinder((0, 1.35, 0), 0.05, 0.7, S['bark'], top=0.03, segments=5, roll=0.9, yaw=0.6)
    lumps = [((0, 2.35, 0), 0.95), ((0.55, 2.05, 0.2), 0.62), ((-0.5, 2.1, -0.15), 0.66), ((0.1, 2.0, -0.55), 0.58), ((-0.15, 2.85, 0.1), 0.6)]
    for i, (at, r) in enumerate(lumps):
        p.blob(at, (r, r * 0.86, r), S['leaves'][i % 3], subdivisions=1, roughness=0.18, seed=i, jitter=0.07)
    done(p, ground=True, ao_distance=0.9, ao_strength=0.6)


def tree_tall():
    p = Piece('tree_1', seed=52)
    p.cylinder((0, 0, 0), 0.13, 1.4, S['bark'], top=0.08, segments=6)
    for i, (y, r) in enumerate(((1.7, 0.62), (2.45, 0.55), (3.1, 0.42), (3.6, 0.26))):
        p.blob((0.03 * i, y, -0.02 * i), (r, r * 1.25, r), S['leaves'][(i + 1) % 3], subdivisions=1, roughness=0.15, seed=10 + i)
    done(p, ground=True, ao_distance=0.8, ao_strength=0.55)


def pine():
    p = Piece('pine_0', seed=53)
    p.cylinder((0, 0, 0), 0.12, 1.0, S['bark'], top=0.08, segments=6)
    for i, (y, r, h) in enumerate(((0.7, 0.95, 1.2), (1.35, 0.75, 1.05), (1.95, 0.55, 0.9), (2.5, 0.35, 0.75))):
        p.cylinder((0, y, 0), r, h, shade(S['pine'], 1 + 0.04 * i), top=0.0, segments=7, yaw=i * 0.4, jitter=0.06)
    done(p, ground=True, ao_distance=0.7)


def bush():
    p = Piece('bush_0', seed=54)
    for i, (at, r) in enumerate((((0, 0.3, 0), 0.5), ((0.4, 0.22, 0.1), 0.36), ((-0.35, 0.24, -0.08), 0.4), ((0.05, 0.25, -0.35), 0.34))):
        p.blob(at, (r, r * 0.8, r), S['leaves'][(i + 2) % 3], subdivisions=1, roughness=0.2, seed=20 + i)
    done(p, ground=True, ao_distance=0.5)


def tuft():
    p = Piece('tuft', seed=55)
    for i in range(6):
        a = i * 1.05
        p.cylinder((0.05 * math.cos(a), 0, 0.05 * math.sin(a)), 0.035, 0.22 + 0.06 * (i % 3),
                   S['lawnEdge'], top=0.0, segments=3, pitch=0.35 * math.sin(a), roll=0.35 * math.cos(a))
    p.blob((0.02, 0.27, 0.0), (0.035, 0.035, 0.035), S['bloom'][0], subdivisions=1)
    done(p, ao_strength=0)


# ---------------------------------------------------------------------------------------------
# Set dressing.

def fence():
    p = Piece('fence', seed=61)
    for x in (-0.95, 0.0, 0.95):
        p.box((x, 0.5, 0), (0.12, 1.0, 0.12), S['woodDark'], bevel=0.025, roll=(p.rand.random() - 0.5) * 0.08)
        p.box((x, 1.02, 0), (0.14, 0.05, 0.14), S['woodDark'], bevel=0.02)
    for y in (0.42, 0.78):
        p.box((0, y, 0.08), (2.1, 0.11, 0.06), S['wood'], bevel=0.02, roll=(p.rand.random() - 0.5) * 0.05)
    done(p, ground=True, ao_distance=0.4)


def barrel():
    p = Piece('barrel', seed=62)
    stack = ((0.0, 0.27, 0.27), (0.27, 0.31, 0.26), (0.53, 0.27, 0.27))
    for y, r, h in stack:
        p.cylinder((0, y, 0), r, h, S['wood'], segments=12, top=r, smooth=False)
    p.cylinder((0, 0.8, 0), 0.25, 0.02, S['woodDark'], segments=12)
    for y in (0.12, 0.66):
        p.cylinder((0, y, 0), 0.3, 0.05, S['iron'], segments=12)
    done(p, ground=True, ao_distance=0.4)


def sack():
    p = Piece('sack', seed=63)
    p.blob((0, 0.27, 0), (0.28, 0.29, 0.23), S['sack'], subdivisions=2, roughness=0.12, seed=3, jitter=0.03)
    p.blob((0, 0.55, 0), (0.12, 0.1, 0.1), S['sack'], subdivisions=1, roughness=0.1, seed=4)
    p.cylinder((0, 0.5, 0), 0.08, 0.05, S['rope'], segments=8)
    done(p, ground=True, ao_distance=0.4)


def sign():
    p = Piece('sign', seed=64)
    bw, bh, by = SIZES['signBoard']
    for x in (-0.75, 0.75):
        p.box((x, (by + bh / 2 + 0.2) / 2, -0.12), (0.14, by + bh / 2 + 0.2, 0.14), S['woodDark'], bevel=0.03)
    planks = 3
    for i in range(planks):
        y = by - bh / 2 + bh * (i + 0.5) / planks
        p.box((0, y, 0), (bw, bh / planks - 0.02, 0.12), shade(S['wood'], 0.97 + 0.04 * i), bevel=0.02)
    # A little gable roof keeps the board dry.
    for side in (-1, 1):
        p.box((side * 0.62, by + bh / 2 + 0.33, 0), (1.35, 0.06, 0.4), S['woodDark'], bevel=0.015, roll=-side * 0.32)
    done(p, ground=True, ao_distance=0.4)


def watchtower():
    p = Piece('watchtower', seed=65)
    size, h = 2.0, 4.6
    p.box((0, h / 2, 0), (size - 0.12, h, size - 0.12), shade(S['stoneDark'], 0.72), bevel=0, jitter=0)
    rows = 8
    rh = h / rows
    colors = [S['stone'], S['stone'], S['stoneDark']]
    for face in range(4):
        yaw = face * 1.5708
        cx, cz = math.sin(yaw) * (size / 2 - 0.08), math.cos(yaw) * (size / 2 - 0.08)
        for r in range(rows):
            x = -size / 2 + (0.25 if (r + face) % 2 else 0)
            while x < size / 2 - 0.05:
                w = min(size / 2 - x, p.rand.uniform(0.5, 0.85))
                lx = x + w / 2
                p.box((cx + math.cos(yaw) * lx, r * rh + rh / 2, cz - math.sin(yaw) * lx), (w - 0.035, rh - 0.035, 0.16),
                      colors[p.rand.randrange(3)], bevel=0.04, yaw=yaw)
                x += w
        # Arrow slits and a door on the front.
        p.box((cx * 1.04, h * 0.7, cz * 1.04), (0.12, 0.6, 0.04), S['slit'], bevel=0, yaw=yaw)
    p.box((0, 0.6, size / 2), (0.7, 1.2, 0.06), S['woodDark'], bevel=0.02)
    p.box((0, h + 0.12, 0), (size + 0.2, 0.24, size + 0.2), S['stoneTrim'], bevel=0.05, segments=2)
    for face in range(4):
        yaw = face * 1.5708
        for k in (-0.75, 0.0, 0.75):
            mx = math.sin(yaw) * (size / 2 + 0.02) + math.cos(yaw) * k
            mz = math.cos(yaw) * (size / 2 + 0.02) - math.sin(yaw) * k
            p.box((mx, h + 0.24 + 0.25, mz), (0.42, 0.5, 0.3), S['stoneTrim'], bevel=0.04, yaw=yaw)
    done(p, ground=True, ao_distance=0.8)


def ruin_wall():
    p = Piece('ruin_wall', seed=66)
    w, d = 3.0, 0.6
    rows = 4
    rh = 0.42
    colors = [S['stone'], S['stoneDark'], mix(S['stone'], S['stoneDark'], 0.5)]
    for r in range(rows):
        # Broken top: higher courses only cover part of the wall.
        span = w * (1.0 - r * 0.22)
        x0 = -w / 2 + (p.rand.random() * (w - span) if r else 0)
        course_row(p, x0, x0 + span, r * rh, rh, 0, d, p.rand, colors, inset=0.06)
    for i in range(3):
        p.rock((1.0 + i * 0.35, 0.1, 0.55 + (i % 2) * 0.2), (0.4, 0.25, 0.35), S['stone'], S['stoneDark'], seed=70 + i, subdivisions=1, roughness=0.2)
    done(p, ground=True, ao_distance=0.5)


# ---------------------------------------------------------------------------------------------
# Far backdrop: big, simple shapes that the haze turns into soft silhouettes.

def far_tower():
    p = Piece('far_tower', seed=81)
    p.box((0, 12, 0), (7, 24, 7), S['stone'], bevel=0.3, segments=1, jitter=0.02)
    p.box((0, 24.4, 0), (8, 0.8, 8), S['stoneTrim'], bevel=0.15)
    for face in range(4):
        yaw = face * math.pi / 2
        for k in (-2.9, -1, 1, 2.9):
            p.box((math.sin(yaw) * 3.7 + math.cos(yaw) * k, 25.5, math.cos(yaw) * 3.7 - math.sin(yaw) * k), (1.1, 1.4, 0.7), S['stoneTrim'], bevel=0.1, yaw=yaw)
        for y in (9, 15, 20):
            p.box((math.sin(yaw) * 3.52, y, math.cos(yaw) * 3.52), (0.5, 1.6, 0.1), S['slit'], bevel=0, yaw=yaw)
    done(p, ao_strength=0)


def far_round_tower():
    p = Piece('far_round_tower', seed=82)
    p.cylinder((0, 0, 0), 3.6, 20, S['stone'], segments=12, jitter=0.02)
    p.cylinder((0, 20, 0), 4.1, 1.0, S['stoneTrim'], segments=12)
    p.cylinder((0, 21, 0), 4.0, 6.5, shade(S['woodDark'], 1.15), top=0.0, segments=12)
    done(p, ao_strength=0)


def far_keep():
    p = Piece('far_keep', seed=83)
    p.box((0, 8, 0), (18, 16, 14), S['stone'], bevel=0.4, jitter=0.02)
    for sx in (-1, 1):
        for sz in (-1, 1):
            p.cylinder((sx * 9, 0, sz * 7), 2.6, 21, S['stoneDark'], segments=10)
            p.cylinder((sx * 9, 21, sz * 7), 3.0, 5, shade(S['woodDark'], 1.15), top=0.0, segments=10)
    for i in range(8):
        x = -7.9 + i * 2.25
        for z in (-7.1, 7.1):
            p.box((x, 16.7, z), (1.2, 1.4, 0.8), S['stoneTrim'], bevel=0.1)
    for i in range(6):
        z = -5.5 + i * 2.2
        for x in (-9.1, 9.1):
            p.box((x, 16.7, z), (0.8, 1.4, 1.2), S['stoneTrim'], bevel=0.1)
    for x in (-5, 0, 5):
        p.box((x, 10, 7.05), (0.7, 2.2, 0.1), S['slit'], bevel=0)
    done(p, ao_strength=0)


def far_wall():
    p = Piece('far_wall', seed=84)
    p.box((0, 4.5, 0), (40, 9, 3.4), S['stone'], bevel=0.3, jitter=0.02)
    for i in range(18):
        p.box((-19 + i * 2.235, 9.6, 0), (1.3, 1.2, 3.0), S['stoneTrim'], bevel=0.1)
    done(p, ao_strength=0)


def far_house():
    p = Piece('far_house', seed=85)
    p.box((0, 2.2, 0), (6, 4.4, 5), S['stoneTrim'], bevel=0.15, jitter=0.02)
    # Gable roof: a triangular prism lying along x.
    p.cylinder((-3.4, 6.0, 0), 3.4, 6.8, mix(S['wood'], S['cliff'], 0.35), segments=3, roll=-math.pi / 2, yaw=0, pitch=math.pi / 2)
    p.box((0, 1.1, 2.52), (1.1, 2.2, 0.06), S['woodDark'], bevel=0.05)
    done(p, ao_strength=0)


def far_cliffs():
    for i in range(2):
        p = Piece(f'far_cliff_{i}', seed=90 + i)
        # A flat-topped mesa (origin at its lawn) with a second rocky mass hanging below.
        p.rock((0, 0, 0), (60, 30, 50), S['cliff'], S['cliffDeep'], seed=31 + i, subdivisions=3, roughness=0.3, hang=True)
        p.rock((8 - i * 16, -14, 4), (34, 26, 30), mix(S['cliff'], S['cliffDeep'], 0.3), S['cliffDeep'], seed=41 + i, subdivisions=2, roughness=0.35, hang=True)
        p.box((0, 0.3, 0), (46, 0.6, 38), S['lawnEdge'], bevel=0.3, jitter=0.03)
        done(p, ao_strength=0)


clear_scene()
for build in (gate_pier, gate_lintel, post, beam, crate, weight, door, cliffs, boulders, tree_round, tree_tall, pine,
              bush, tuft, fence, barrel, sack, sign, watchtower, ruin_wall, far_tower, far_round_tower, far_keep,
              far_wall, far_house, far_cliffs):
    build()
export_glb(OUT, pieces)
print('kit pieces:', ', '.join(o.name for o in pieces))
