# Command-line input, a clean scene and GLB export for the Lật Đật model scripts.
# Run by build-models.mjs as: blender -b --factory-startup -P <script> -- <input.json> <output.glb>
import bpy
import json
import sys


def arguments():
    """(input data from build-models.mjs, output path)."""
    args = sys.argv[sys.argv.index('--') + 1:]
    with open(args[0], encoding='utf-8') as f:
        data = json.load(f)
    return data, args[1]


def clear_scene():
    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    for block in (bpy.data.meshes, bpy.data.materials, bpy.data.metaballs, bpy.data.curves):
        for item in list(block):
            block.remove(item)


def export_glb(path, objects, attributes=False):
    """Writes only `objects`, with their active colour attribute as COLOR_0 and no materials:
    the game supplies its own materials. `attributes` also writes custom `_name` attributes."""
    bpy.ops.object.select_all(action='DESELECT')
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format='GLB',
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_normals=True,
        export_texcoords=False,
        export_materials='NONE',
        export_vertex_color='ACTIVE',
        export_active_vertex_color_when_no_material=True,
        export_attributes=attributes,
        # Skinned meshes keep up to four bone weights per vertex (JOINTS_0 / WEIGHTS_0).
        export_skins=True,
        export_animations=False,
        # Quantised + meshopt-compressed buffers: three.js decodes them with MeshoptDecoder.
        export_meshopt_compression_enable=True,
    )
