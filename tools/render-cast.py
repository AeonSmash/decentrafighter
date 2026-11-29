"""Render actual reimported cast exports; never concept art substituted for models."""
import bpy,math,sys
from pathlib import Path
from mathutils import Vector
ROOT=Path(__file__).resolve().parents[1]
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
kind=args[0] if args else 'curtain-rigger';clip=args[1] if len(args)>1 else 'Idle';frame=int(args[2]) if len(args)>2 else 0
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
bpy.context.scene.render.fps=60
bpy.ops.import_scene.gltf(filepath=str(ROOT/'assets/models/marionette-cast-v1'/kind/(kind+'.glb')))
arm=next(o for o in bpy.context.scene.objects if o.type=='ARMATURE')
if arm.animation_data:
    for track in arm.animation_data.nla_tracks:track.mute=True
    action=next((a for a in bpy.data.actions if a.name==clip or a.name.startswith(clip+'_')),None)
    if action:
        arm.animation_data.action=action
        if hasattr(action,'slots') and action.slots:arm.animation_data.action_slot=action.slots[0]
scene=bpy.context.scene;scene.render.fps=60;scene.frame_set(frame)
scene.render.engine='CYCLES';scene.cycles.samples=24;scene.cycles.use_denoising=True
scene.render.resolution_x=800;scene.render.resolution_y=900;scene.render.resolution_percentage=100
scene.world.color=(.18,.18,.18)
bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.02));floor=bpy.context.object
mat=bpy.data.materials.new('Review floor');mat.diffuse_color=(.095,.075,.075,1);floor.data.materials.append(mat)
for p,power,size in [((2,-4,5),650,4),((-3,-2,3),400,3),((1,3,5),900,3)]:
    bpy.ops.object.light_add(type='AREA',location=p);light=bpy.context.object;light.data.energy=power;light.data.shape='DISK';light.data.size=size;light.rotation_euler=(Vector((0,0,1.5))-light.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(location=(3.5,-7.3,3.4));camera=bpy.context.object;camera.rotation_euler=(Vector((0,-.1,1.65))-camera.location).to_track_quat('-Z','Y').to_euler();camera.data.type='ORTHO';camera.data.ortho_scale=3.9;scene.camera=camera
if len(args)>3 and args[3]=='rear':camera.location=(3.5,7.3,3.4);camera.rotation_euler=(Vector((0,0,1.65))-camera.location).to_track_quat('-Z','Y').to_euler()
scene.view_settings.view_transform='AgX';scene.render.image_settings.file_format='PNG'
folder=ROOT/'review/marionette-cast-v1';folder.mkdir(exist_ok=True)
scene.render.filepath=str(folder/(f'{kind}-{clip}-{frame}'+('-rear' if len(args)>3 else '')+'.png'))
bpy.ops.render.render(write_still=True)
