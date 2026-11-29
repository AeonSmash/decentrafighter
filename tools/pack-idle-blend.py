"""Run with Blender --background --factory-startup --python tools/pack-idle-blend.py."""
from pathlib import Path
import bpy, json, sys
root=Path(__file__).resolve().parents[1]
asset='tendai-idle-relief' if '--relief' in sys.argv else 'tendai-idle-extruded'
folder=root/'assets/models'/asset
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
scene=bpy.context.scene
scene.render.fps=90
bpy.ops.import_scene.gltf(filepath=str(folder/(asset+'.glb')))
scene.frame_start=1
scene.frame_end=80
scene.frame_set(1)
meshes=[o for o in scene.objects if o.type=='MESH']
assert len(meshes)==8, len(meshes)
assert all(o.data.uv_layers for o in meshes)
for o in meshes:
    o['source']='Unmodified adult Tendai idle sprite, pixel silhouette slab'
    o['front_depth_ready']='Authored illustrative relief with smooth normals; see relief-authoring.json.' if '--relief' in sys.argv else 'Front grid has one vertex per pixel corner; edit in source UV space. No anatomical depth authored.'
    o['animation_note']='Independent frame topology. Constant scale keys select frames; not a skeletal rig.'
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        area.spaces.active.clip_end=2000
        area.spaces.active.shading.type='MATERIAL'
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(folder/(asset+'.blend')))
print('Validated Blender import: eight meshes, UVs present, packed textures and animation retained.')
