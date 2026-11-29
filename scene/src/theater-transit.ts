import {engine,Transform,Name,GltfContainer,MeshRenderer,MeshCollider,Material,InputAction,pointerEventsSystem,InputModifier,VirtualCamera,MainCamera} from '@dcl/sdk/ecs'
import {Vector3,Color3,Color4} from '@dcl/sdk/math'
import {movePlayerTo} from '~system/RestrictedActions'
import type {TheaterCue} from '../../src/theater-cues'
import {TheaterRide} from '../../src/theater-ride'
import {transitStops,nearStop,otherStop,transitCamera,type TransitStop} from '../../src/theater-transit'
import type {BlockoutSettings,Point} from '../../src/blockout'

export function installTheaterTransit(config:BlockoutSettings,available:()=>boolean,cue:(kind:TheaterCue)=>void){
 const v=(p:Point)=>Vector3.create(...p),stops=transitStops(config)
 const car=engine.addEntity(),camera=engine.addEntity(),target=engine.addEntity()
 Name.create(car,{value:'Theater observation gondola'});Transform.create(car,{position:v(stops.throne.floor),scale:Vector3.create(-1,1,1)})
 GltfContainer.create(car,{src:'assets/theater-v1/gondola.glb',visibleMeshesCollisionMask:0,invisibleMeshesCollisionMask:0})
 Transform.create(camera);Transform.create(target);VirtualCamera.create(camera,{lookAtEntity:target,defaultTransition:{transitionMode:{$case:'time',time:.35}}})
 const position=():Point|undefined=>{const p=Transform.getOrNull(engine.PlayerEntity)?.position;return p?[p.x,p.y,p.z]:undefined}
 const ride=new TheaterRide(config,{
  position,cue,
  move:async(p,duration)=>(await movePlayerTo({newRelativePosition:v(p),duration})).success,
  lock:active=>{
   if(active){InputModifier.createOrReplace(engine.PlayerEntity,{mode:InputModifier.Mode.Standard({disableAll:true})});MainCamera.createOrReplace(engine.CameraEntity,{virtualCameraEntity:camera})}
   else {InputModifier.deleteFrom(engine.PlayerEntity);MainCamera.deleteFrom(engine.CameraEntity)}
  }
 })
 let dock:TransitStop='throne'
 function board(from:TransitStop){if(!available()||ride.busy)return;dock=from;setView(stops[from].floor);void ride.board(from)}
 function setView(p:Point){
  // Cabin eye line; the player keeps a clear view of the room throughout the ride.
  const pose=transitCamera(config,p)
  Transform.getMutable(camera).position=v(pose.position)
  Transform.getMutable(target).position=v(pose.target)
 }
 for(const id of ['throne','stage'] as TransitStop[]){
  const p=stops[id].floor,e=engine.addEntity();Name.create(e,{value:id+' gondola boarding console'})
  Transform.create(e,{position:v([p[0]-3.7,p[1]+.65,p[2]]),scale:Vector3.create(.55,1.3,.55)});MeshRenderer.setBox(e);MeshCollider.setBox(e)
  const texture=Material.Texture.Common({src:'assets/theater-v1/trim.png'})
  Material.setPbrMaterial(e,{texture,emissiveTexture:texture,albedoColor:Color4.fromHexString('#dcc394'),emissiveColor:Color3.fromHexString('#dcc394'),emissiveIntensity:.12,metallic:.35,roughness:.7})
  pointerEventsSystem.onPointerDown({entity:e,opts:{button:InputAction.IA_POINTER,hoverText:'Ride to '+stops[otherStop(id)].label,maxDistance:5}},()=>board(id))
 }
 function nearby(){if(!available()||ride.busy)return undefined;const p=position();return (['throne','stage'] as TransitStop[]).find(id=>nearStop(p,stops[id].floor))}
 return {ride,board,nearby,update(dt:number){
  ride.update(dt);const p=position()
  if(ride.busy&&p){Transform.getMutable(car).position=v([p[0],p[1]-.12,p[2]]);setView(p)}
  else {
   if(nearStop(p,stops.stage.floor,25))dock='stage';else if(nearStop(p,stops.throne.floor,25))dock='throne'
   Transform.getMutable(car).position=v(stops[dock].floor)
  }
 }}
}
