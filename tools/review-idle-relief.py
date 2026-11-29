"""Blender background diagnostic: actual displaced GLB, textured and clay views."""
from pathlib import Path
import bpy
from mathutils import Vector
root=Path(__file__).resolve().parents[1]
bpy.ops.wm.open_mainfile(filepath=str(root/'assets/models/tendai-idle-relief/tendai-idle-relief.blend'))
scene=bpy.context.scene;scene.frame_set(1)
scene.render.engine='CYCLES';scene.cycles.samples=16
scene.render.resolution_x=768;scene.render.resolution_y=768;scene.render.resolution_percentage=100
scene.world.color=(.22,.22,.22)
scene.view_settings.view_transform='Standard'
bpy.ops.object.camera_add(location=(80,-250,105))
camera=bpy.context.object;camera.rotation_euler=(Vector((0,0,78))-camera.location).to_track_quat('-Z','Y').to_euler()
camera.data.type='ORTHO';camera.data.ortho_scale=85;camera.data.clip_end=2000;scene.camera=camera
for p,power,size in [((-90,-100,160),180000,90),((100,-30,100),90000,100)]:
    bpy.ops.object.light_add(type='AREA',location=p)
    light=bpy.context.object;light.data.energy=power;light.data.shape='DISK';light.data.size=size
    light.rotation_euler=(Vector((0,0,80))-light.location).to_track_quat('-Z','Y').to_euler()
scene.render.filepath=str(root/'review/idle-relief-textured.png');bpy.ops.render.render(write_still=True)
clay=bpy.data.materials.new('Geometry-only diagnostic');clay.diffuse_color=(.55,.55,.55,1);clay.use_nodes=True
bsdf=clay.node_tree.nodes.get('Principled BSDF');bsdf.inputs['Base Color'].default_value=(.55,.55,.55,1);bsdf.inputs['Roughness'].default_value=.8
scene.view_layers[0].material_override=clay
scene.render.filepath=str(root/'review/idle-relief-clay.png');bpy.ops.render.render(write_still=True)
