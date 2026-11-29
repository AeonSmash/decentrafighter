"""Evaluate reimported skin at authored contacts and planted poses, in Blender."""
import bpy,json
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];OUT=ROOT/'assets/models/marionette-cast-v1';records=[]
for kind in ['curtain-rigger','counterweight-rigger','midnight-marionette']:
 bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
 for action in list(bpy.data.actions):bpy.data.actions.remove(action)
 bpy.context.scene.render.fps=60;bpy.ops.import_scene.gltf(filepath=str(OUT/kind/(kind+'.glb')))
 arm=next(o for o in bpy.context.scene.objects if o.type=='ARMATURE');meshes=[o for o in bpy.context.scene.objects if o.type=='MESH' and any(m.type=='ARMATURE' for m in o.modifiers)]
 for track in arm.animation_data.nla_tracks:track.mute=True
 samples={}
 for name,frame in [('Idle',0),('Guard',0),('Jab',4),('Sweep',12),('Lunge',11),('Defeat',72)]:
  action=next(a for a in bpy.data.actions if a.name==name);arm.animation_data.action=action;arm.animation_data.action_slot=action.slots[0];bpy.context.scene.frame_set(frame);bpy.context.view_layer.update();deps=bpy.context.evaluated_depsgraph_get();points=[];contact=[];feet=[]
  for mesh in meshes:
   evaluated=mesh.evaluated_get(deps);data=evaluated.to_mesh();groups={g.index:g.name for g in mesh.vertex_groups}
   for v in data.vertices:
    co=evaluated.matrix_world@v.co;points.append(co);names=[groups[g.group] for g in mesh.data.vertices[v.index].groups if g.weight>.5]
    if any(n=='Foot.L' if name=='Sweep' else n=='Hand.L' or n.startswith('Finger') and (n.endswith('.L') or '.L.' in n) for n in names):contact.append(co)
    if any(n.startswith('Foot.') for n in names):feet.append(co)
   evaluated.to_mesh_clear()
  samples[name]={'frame':frame,'floorMinimum':min(p.z for p in points),'footMinimum':min(p.z for p in feet),'contactFarCombatUnits':max(-p.y for p in contact)*112/3,'contactHeightCombatUnits':[min(p.z for p in contact)*112/3,max(p.z for p in contact)*112/3],'meshes':[o.name for o in meshes],'upperArmHead':list(arm.pose.bones['UpperArm.L'].head),'upperArmTail':list(arm.pose.bones['UpperArm.L'].tail),'forearmHead':list(arm.pose.bones['Forearm.L'].head),'forearmTail':list(arm.pose.bones['Forearm.L'].tail)}
 if kind=='curtain-rigger':
  for name,far in [('Jab',60),('Sweep',67),('Lunge',74)]:
   samples[name]['farErrorCombatUnits']=samples[name]['contactFarCombatUnits']-far
 records.append({'id':kind,'samples':samples})
(OUT/'reimport-motion-review.json').write_text(json.dumps(records,indent=2)+'\n');print(json.dumps(records,indent=2))
