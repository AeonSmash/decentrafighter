import {engine,Transform,Name,MeshRenderer,MeshCollider,Material,MaterialTransparencyMode,TextShape,VirtualCamera,MainCamera,InputModifier,inputSystem,InputAction,PointerEventType,pointerEventsSystem,type Entity} from '@dcl/sdk/ecs'
import {Vector3,Color3,Color4,Quaternion} from '@dcl/sdk/math'
import {createEncounter,stepEncounter,pauseEncounter,FightClock,actor,HERO,BOSS,PUPPET} from '../../src/encounter'
import {FighterArt,art} from '../../src/art'
import {fightView} from '../../src/fight-view'
import {MOVES,NO_INPUT} from '../../vendor/ruwa/src/combat/runtime'
const v=Vector3.create,S=.0146,FLOOR=1.1,Z=24
function entity(name:string,x:number,y:number,z:number,w=1,h=1,d=1,parent?:Entity){const e=engine.addEntity();Name.create(e,{value:name});Transform.create(e,{position:v(x,y,z),scale:v(w,h,d),...(parent?{parent}:{})});return e}
function box(name:string,x:number,y:number,z:number,w:number,h:number,d:number,color:string,parent?:Entity){const e=entity(name,x,y,z,w,h,d,parent);MeshRenderer.setBox(e);Material.setPbrMaterial(e,{albedoColor:Color4.fromHexString(color),roughness:1,emissiveColor:Color3.fromHexString(color),emissiveIntensity:.35});return e}
function label(name:string,x:number,y:number,text:string,size:number){const e=entity(name,x,y,Z-.3);TextShape.create(e,{text,fontSize:size,textColor:Color4.fromHexString('#f4dfb5')});return e}
function click(e:Entity,text:string,fn:()=>void){MeshCollider.setBox(e);pointerEventsSystem.onPointerDown({entity:e,opts:{button:InputAction.IA_POINTER,hoverText:text,maxDistance:30}},fn)}
export function main(){
 box('Theatre floor',8,.1,16,15.8,.2,31.8,'#28202d')
 box('Stage',8,.75,Z,15.8,.5,3.2,'#5a3942')
 box('Backdrop',8,4.7,Z+.6,15.8,8,.3,'#211727')
 for(const x of [.35,15.65])box('Velvet curtain',x,4.6,Z+.1,.65,7.5,.25,'#82273d')
 box('Gold proscenium',8,8.2,Z+.1,15.8,.15,.3,'#c59c56')
 for(let i=0;i<16;i++)box('Footlight',.6+i*.92,1.02,Z-.45,.3,.09,.15,'#d2b77b')
 const camera=entity('Fixed fight camera',8,4.7,13.6),aim=entity('Fight camera target',8,4.2,Z)
 VirtualCamera.create(camera,{lookAtEntity:aim})
 const title=label('Title',8,7.72,'DECENTRA FIGHTER II  /  THE LAST STAND',2.4)
 const status=label('Health',8,7.13,'TENDAI  /  MIDNIGHT MARIONETTE',2)
 const message=label('Fight instruction',8,6.63,'Take the stage to start a local solo fight.',1.5)
 label('Controls',8,.35,'A/D move · S crouch · Space jump · E/F punch · 1/2 kick · Hold away: guard · 3 restart · 4 leave',1.2)
 const start=box('Take the stage',8,1.1,8,2.5,1.1,1,'#965067')
 let e=createEncounter(),artState=new FighterArt(),playing=false,uvKey='',sheet='',heldRelease=false
 const clock=new FightClock(),hero=entity('Tendai sprite',8,2,Z-.25)
 function leave(){playing=false;pauseEncounter(e,true);clock.reset();MainCamera.deleteFrom(engine.CameraEntity);InputModifier.deleteFrom(engine.PlayerEntity);TextShape.getMutable(message).text='Take the stage to restart.'}
 function begin(){e=createEncounter();artState=new FighterArt();clock.reset();playing=true;heldRelease=true;for(const k of ['lp','hp','lk','hk','jump'] as const)latched[k]=false;MainCamera.createOrReplace(engine.CameraEntity,{virtualCameraEntity:camera});InputModifier.createOrReplace(engine.PlayerEntity,{mode:InputModifier.Mode.Standard({disableWalk:true,disableJog:true,disableRun:true,disableJump:true})})}
 click(start,'Take the stage — Tendai',begin)
 const enemies=new Map<number,{root:Entity;arm:Entity;leg:Entity;strings:Entity[]}>()
 for(const id of [BOSS,PUPPET]){
  const root=entity(id===BOSS?'Midnight Marionette blocking rig':'Single wooden puppet',0,0,Z-.22)
  const k=id===BOSS?1.18:.84
  Transform.getMutable(root).scale=v(k*S,k*S,k*S)
  box('Velvet torso',0,62,0,33,45,18,id===BOSS?'#923b51':'#765036',root)
  box('Coat tail left',-14,32,0,12,28,14,'#7c3049',root);box('Coat tail right',14,32,0,12,28,14,'#7c3049',root)
  box('Ivory face',0,103,-1,31,35,18,'#e4d5b7',root)
  for(const x of [-7,7]){box('Eye socket',x,108,-11,7,8,1,'#251725',root);box('Eye',x,108,-12,2,3,1,'#e5a855',root)}
  box('Smile',0,95,-11,17,7,1,'#20131e',root)
  for(let x=-6;x<=6;x+=4)box('Tooth',x,96,-12,2.5,4,1,'#f1e6c9',root)
  box('Crown base',0,123,0,37,5,20,'#b79156',root)
  for(const x of [-14,0,14])box('Crown fin',x,130,0,5,x===0?17:11,12,'#d1ac68',root)
  box('Left arm',-24,62,0,10,37,12,'#9b7551',root)
  const arm=box('Striking arm',26,62,0,10,36,12,'#b58b5d',root)
  box('Left leg',-10,16,0,9,33,12,'#96764d',root)
  const leg=box('Right leg',10,16,0,9,33,12,'#96764d',root)
  const strings=[-25,25].map(x=>box('Control string',x,210,4,.7,170,.7,'#c2ac76',root))
  enemies.set(id,{root,arm,leg,strings})
 }
 const held=(key:InputAction)=>inputSystem.isPressed(key),down=(key:InputAction)=>inputSystem.isTriggered(key,PointerEventType.PET_DOWN)
 const projectiles=new Map<number,Entity>(),sparks=new Map<number,Entity>()
 engine.addSystem(dt=>{
  if(playing&&down(InputAction.IA_ACTION_6)){leave();return}
  if(playing&&down(InputAction.IA_ACTION_5))begin()
  if(playing){
   const input={x:Number(held(InputAction.IA_RIGHT))-Number(held(InputAction.IA_LEFT)),down:held(InputAction.IA_BACKWARD),jump:held(InputAction.IA_JUMP),lp:held(InputAction.IA_PRIMARY),hp:held(InputAction.IA_SECONDARY),lk:held(InputAction.IA_ACTION_3),hk:held(InputAction.IA_ACTION_4)}
   if(heldRelease){if(!input.x&&!input.down&&!input.jump&&!input.lp&&!input.hp&&!input.lk&&!input.hk)heldRelease=false}
   // Keep transient presses until a simulation step consumes them, including at >60 Hz.
   const press={lp:down(InputAction.IA_PRIMARY),hp:down(InputAction.IA_SECONDARY),lk:down(InputAction.IA_ACTION_3),hk:down(InputAction.IA_ACTION_4),jump:down(InputAction.IA_JUMP)}
   for(const k of ['lp','hp','lk','hk','jump'] as const)latched[k] ||= !heldRelease&&press[k]
   clock.advance(dt,()=>{const sampled={...input};for(const k of ['lp','hp','lk','hk','jump'] as const){sampled[k] ||= latched[k];latched[k]=false}stepEncounter(e,heldRelease?{...NO_INPUT}:sampled);artState.sample(actor(e,HERO),e.combat.frame,e.combat.hitStop>0)})
  }
  const view=fightView(e),scaled=S*view.zoom,screenX=(x:number)=>1+S*view.x(x)
  const f=actor(e,HERO),sel=artState.sample(f,e.combat.frame,e.combat.hitStop>0)
  if(sel){const name=sel.clip as keyof typeof art.animations,frame=art.animations[name].frames[sel.frame],facing=f.attack?.facing??f.reaction?.facing??f.facing
   if(sheet!==frame.sheet){const map=Material.Texture.Common({src:'assets/art/'+frame.sheet});Material.setPbrMaterial(hero,{texture:map,transparencyMode:MaterialTransparencyMode.MTM_ALPHA_TEST,alphaTest:.25,roughness:1,emissiveTexture:map,emissiveColor:Color3.White(),emissiveIntensity:.8});sheet=frame.sheet}
   const key=name+sel.frame+':'+facing;if(key!==uvKey){let l=frame.x/1024,r=(frame.x+frame.w)/1024;if(facing>0)[l,r]=[r,l];const t=1-frame.y/1024,b=t-frame.h/1024;MeshRenderer.setPlane(hero,[r,b,r,t,l,t,l,b,r,t,r,b,l,b,l,t]);uvKey=key}
   const t=Transform.getMutable(hero);t.scale=v(192*scaled,192*scaled,1);t.position=v(screenX(f.x+facing*sel.offsetX),FLOOR+scaled*(f.y+72-sel.offsetY),Z-.25)
  }
  for(const [id,mesh]of enemies){const f=actor(e,id),root=Transform.getMutable(mesh.root),d=id===BOSS?e.boss:e.puppet,k=id===BOSS?1.18:.84
   root.position=v(screenX(f.x),FLOOR+f.y*scaled+(id===PUPPET&&e.puppetReturn?-50:0),Z-.22);root.scale=v(k*scaled,k*scaled,k*scaled)
   root.rotation=Quaternion.fromEulerDegrees(0,0,f.hp<=0?75:0)
   const a=f.attack,m=a?MOVES[a.move]:null,active=!!a&&!!m&&a.frame>=m.startup&&a.frame<m.startup+m.active
   Transform.getMutable(mesh.arm).rotation=Quaternion.fromEulerDegrees(0,0,active?f.facing*85:f.guarding?f.facing*(f.crouching?35:125):d.stage==='tell'?-f.facing*45:10)
   Transform.getMutable(mesh.arm).position.x=active?f.facing*40:26
   Transform.getMutable(mesh.leg).rotation=Quaternion.fromEulerDegrees(0,0,active&&a!.move==='hk'?f.facing*70:0)
  }
  // Visible projectiles and contact feedback use the same combat coordinates.
  const liveProjectiles=new Set(e.combat.projectiles.map(p=>p.id))
  for(const [id,mesh]of projectiles)if(!liveProjectiles.has(id)){engine.removeEntity(mesh);projectiles.delete(id)}
  for(const p of e.combat.projectiles){
   let mesh=projectiles.get(p.id)
   if(!mesh){mesh=entity('Tendai fireball',0,0,Z-.4);MeshRenderer.setSphere(mesh);Material.setPbrMaterial(mesh,{albedoColor:Color4.fromHexString('#ffad42'),emissiveColor:Color3.fromHexString('#ffc861'),emissiveIntensity:2,roughness:1});projectiles.set(p.id,mesh)}
   const t=Transform.getMutable(mesh);t.position=v(screenX(p.x),FLOOR+p.y*scaled,Z-.4);t.scale=v(p.width*scaled,p.height*scaled,.15)
  }
  const contacts=e.combat.events.filter(hit=>e.combat.frame-hit.frame<=10&&['hit','block','slam'].includes(hit.kind))
  const liveSparks=new Set(contacts.map(hit=>hit.id))
  for(const [id,mesh]of sparks)if(!liveSparks.has(id)){engine.removeEntity(mesh);sparks.delete(id)}
  for(const hit of contacts){let mesh=sparks.get(hit.id);if(!mesh){mesh=box('Contact flash',0,0,Z-.6,.12,.12,.05,hit.kind==='block'?'#83d8ee':'#ffe0a0');sparks.set(hit.id,mesh)}const t=Transform.getMutable(mesh),size=(8+(e.combat.frame-hit.frame)*1.6)*scaled;t.position=v(screenX(hit.x),FLOOR+hit.y*scaled,Z-.6);t.scale=v(size,size,.05);t.rotation=Quaternion.fromEulerDegrees(0,0,45)}
  TextShape.getMutable(status).text=`TENDAI ${Math.ceil(actor(e,HERO).hp)} / 140      MARIONETTE ${Math.ceil(actor(e,BOSS).hp)} / 240      ${Math.floor(e.elapsed/60)}s`
  if(playing)TextShape.getMutable(message).text=e.outcome==='playing'?(e.messageTicks?e.message:'Heavy-kick the puppet toward its master.'):e.outcome==='victory'?'CURTAIN CALL — 3 to fight again · 4 to leave':'DEFEAT — 3 to retry · 4 to leave'
 })
 const latched={lp:false,hp:false,lk:false,hk:false,jump:false}
}
