import {engine,Transform,Name,TextShape,Billboard,VisibilityComponent,MeshRenderer,MeshCollider,Material,GltfContainer,InputAction,pointerEventsSystem} from '@dcl/sdk/ecs'
import {Vector3,Quaternion,Color3,Color4} from '@dcl/sdk/math'
import type {BlockoutSettings,Point} from '../../src/blockout'
import {TheaterDiscoveries,discoveryStops,discoveryReach,theaterSigns,miniatureRigPose,MINI_RIG,type DiscoveryId} from '../../src/theater-discoveries'
export function installTheaterDiscoveries(c:BlockoutSettings,available:()=>boolean,chime:()=>void){
 const state=new TheaterDiscoveries(discoveryStops(c)),v=(p:Point)=>Vector3.create(...p)
 const position=():Point|undefined=>{const p=Transform.getOrNull(engine.PlayerEntity)?.position;return p?[p.x,p.y,p.z]:undefined}
 const labels:{entity:number;p:Point}[]=[]
 function label(text:string,p:Point,color:string,size=.9){const e=engine.addEntity();Transform.create(e,{position:v(p)});TextShape.create(e,{text,fontSize:size,textColor:Color4.fromHexString(color),outlineColor:Color3.Black(),outlineWidth:.09});Billboard.create(e,{});labels.push({entity:e,p})}
 for(const s of theaterSigns(c))label(s.text,s.p,s.kind==='fight'?'#f9d174':'#a4e3df')
 function activate(id:DiscoveryId){if(state.activate(id,position(),available()))chime()}
 for(const d of state.stops){
  const e=engine.addEntity();Name.create(e,{value:d.title+' interaction'});const p:Point=[d.floor[0],d.floor[1]+1.1,d.floor[2]-.48]
  Transform.create(e,{position:v(p),scale:Vector3.create(.38,.18,.28)});MeshRenderer.setBox(e);MeshCollider.setBox(e)
  Material.setPbrMaterial(e,{albedoColor:Color4.fromHexString('#d8bb79'),emissiveColor:Color3.fromHexString('#bd9851'),emissiveIntensity:.25,roughness:.7})
  pointerEventsSystem.onPointerDown({entity:e,opts:{button:InputAction.IA_POINTER,hoverText:d.action,maxDistance:5}},()=>activate(d.id))
  label(d.title.toUpperCase()+'\n'+d.action,[d.floor[0],d.floor[1]+3,d.floor[2]],'#f9d174',.75)
 }
 const mini=engine.addEntity();Transform.create(mini,{position:v(MINI_RIG.p),scale:Vector3.create(-MINI_RIG.s[0],MINI_RIG.s[1],MINI_RIG.s[2])});GltfContainer.create(mini,{src:'assets/theater-v1/rigger-left.glb',visibleMeshesCollisionMask:0,invisibleMeshesCollisionMask:0})
 function nearby(){return available()?state.stops.find(d=>discoveryReach(position(),d)):undefined}
 return {state,nearby,activate,update(dt:number){
  state.update(dt,available());const pose=miniatureRigPose(state.rigProgress),t=Transform.getMutable(mini);t.position.y=MINI_RIG.p[1]+pose.lift;t.rotation=Quaternion.fromEulerDegrees(pose.bow*180/Math.PI,pose.turn*180/Math.PI,0)
  const p=position(),miniVisible=!!p&&Math.hypot(p[0]-MINI_RIG.p[0],p[1]-MINI_RIG.p[1],p[2]-MINI_RIG.p[2])<60
  if(VisibilityComponent.getOrNull(mini)?.visible!==miniVisible)VisibilityComponent.createOrReplace(mini,{visible:miniVisible})
  for(const s of labels){const show=available()&&!!p&&Math.hypot(p[0]-s.p[0],p[1]-s.p[1],p[2]-s.p[2])<32;const e=s.entity as Parameters<typeof VisibilityComponent.createOrReplace>[0];if(VisibilityComponent.getOrNull(e)?.visible!==show)VisibilityComponent.createOrReplace(e,{visible:show})}
 }}
}
