"""Prepare a forward-facing rest pose in memory. Never save over the design."""
import bpy
import sys

scene = bpy.context.scene
pivot = bpy.data.objects['Head pivot']
pivot.rotation_euler = (0, 0, 0)
bpy.ops.object.select_all(action='DESELECT')
for obj in scene.objects:
    if obj.type in ('MESH', 'CURVE') and obj.name != 'Plane':
        obj.select_set(True)
        if obj.name == 'Fawn' or obj.name.startswith('Cloven hoof'):
            for v in obj.data.vertices:
                x,y,z = v.co
                t = min(1, max(0, (1.97-z)/.63))
                offset = (.259 if y>0 else .1345) * (1 if x>0 else -1)
                v.co.y -= offset*t*t*(3-2*t)
pivot.select_set(True)
bpy.ops.export_scene.gltf(filepath=sys.argv[-1], use_selection=True,
    export_apply=True, export_all_vertex_colors=True, export_animations=False)
