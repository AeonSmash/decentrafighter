import {isMobile} from '@dcl/sdk/platform'
import {installArcadeStickArrow} from './arcade-stick-arrow'
import {installTheaterLoading} from './theater-loading'
import {installMobileControls} from './mobile-platform'
import {mobileFightFov} from '../../src/mobile-controls'
import {UiCanvasInformation} from '@dcl/sdk/ecs'
import {detailSprite} from '../../src/roster-detail'
import {tendaiIdleOffset} from '../../src/tendai-idle-registration'
import {spritePlane} from '../../src/sprite-plane'
import {installNativeShow} from './theater-show'
import {NativeShowSprites} from './show-sprites'
import {engine,Transform,Name,MeshRenderer,MeshCollider,Material,MaterialTransparencyMode,VirtualCamera,MainCamera,PointerLock,InputModifier,inputSystem,InputAction,PointerEventType,pointerEventsSystem,GltfContainer,Animator,VisibilityComponent,type Entity} from '@dcl/sdk/ecs'
import {Vector3,Color3,Color4,Quaternion} from '@dcl/sdk/math'
import {DEFAULT_BLOCKOUT,blockoutGeometry,cameraPose,stagePosition,type Viewpoint} from '../../src/blockout'
import {LANTERN_SWAY_CLIP} from '../../src/theater-lanterns'
import {ENTRANCE_LANDINGS} from '../../src/theater-entrance'
import {theaterDynamic,theaterSurface,theaterModel,theaterVisible,gatheredCurtain,THEATER_TINTS,THEATER_FILL} from '../../src/theater-finish'
import theater from '../../src/art/theater-finish.json'
import {art} from '../../src/art'
import {ThroneFight} from './throne-fight'
import {hiddenStagePiece,curtainLift,theaterRigAngle,maskShift,stationSetback} from '../../src/duel-presentation'
import {installBlockoutHud} from './blockout-hud'
import {movePlayerTo} from '~system/RestrictedActions'
import {galleries} from '../../src/theater'
import {GroundReturn,SPAWN_POSITION} from '../../src/ground-return'
import {nextRosterItem,SELECT_FIGHTERS} from '../../src/fighter-select'
import {installTheaterLighting} from './theater-lighting'
import {installTheaterDiscoveries} from './theater-discoveries'
import {theaterNativeCues} from './theater-cues'
import {discoveryStops,type DiscoveryId} from '../../src/theater-discoveries'
import {installTheaterTransit} from './theater-transit'
const v=Vector3.create
/** Finished theater, original collision routes and shared five-fighter throne run. */
export function main(){
 const theaterLoading=installTheaterLoading()
 const lighting=installTheaterLighting()
 let config={...DEFAULT_BLOCKOUT},view:Viewpoint='throne',seated=false,time=0,clip='idle',sheet='',key='',motion=true
 let passageOpen=false,travelError=''
 installMobileControls(()=>seated)
 const fight=new ThroneFight(()=>config)
 const show=installNativeShow(fight,n=>lighting.pulse(n));let wantsSeat=false,hadLease=false
 fight.canStart=()=>{if(fight.duel&&show.status?.queue.length){leave();show.request();return false}return !!show.status?.mine}
 const theaterCues=theaterNativeCues(()=>!fight.muted&&!seated&&!fight.duel)
 const transit=installTheaterTransit(config,()=>!seated&&!fight.duel,k=>theaterCues.play(k))
 installArcadeStickArrow(()=>!seated&&!fight.duel&&!transit.ride.busy)
 const discoveries=installTheaterDiscoveries(config,()=>!seated&&!fight.duel&&!transit.ride.busy,()=>theaterCues.play('discover'))
 let stagePieces:{entity:Entity;name:string;x:number;y:number;z:number;height:number}[]=[]
 let blocks:Entity[]=[],moving:{entity:Entity;base:number;motion:number}[]=[]
 const lanternRig=engine.addEntity();let lanternMotion=motion
 Name.create(lanternRig,{value:'Suspended lanterns — anchored sway'})
 Transform.create(lanternRig,{position:v(...theater.lanternRig.position as [number,number,number]),scale:v(-1,1,1)})
 GltfContainer.create(lanternRig,{src:'assets/theater-v1/'+theater.lanternRig.file,visibleMeshesCollisionMask:0,invisibleMeshesCollisionMask:0})
 Animator.create(lanternRig,{states:[{clip:LANTERN_SWAY_CLIP,playing:true,loop:true,speed:1}]})
 const camera=engine.addEntity(),target=engine.addEntity(),hero=engine.addEntity()
 const referenceSprite=new NativeShowSprites()
 Transform.create(camera);Transform.create(target);Transform.create(hero);Name.create(hero,{value:'Giant Tendai scale reference'})
 VirtualCamera.create(camera,{lookAtEntity:target})
 function updateCamera(){const p=cameraPose(config,view);Transform.getMutable(camera).position=v(...p.position);Transform.getMutable(target).position=v(...p.target);const c=UiCanvasInformation.getOrNull(engine.RootEntity);VirtualCamera.getMutable(camera).fov=isMobile()?mobileFightFov(c?.width||800,c?.height||400,config.distance,config.stageWidth,c?.screenInsetArea):60}
 let mobileViewport=''
 function enter(){if(transit.ride.busy)return;if(!show.status?.mine||!show.core?.self.request){wantsSeat=(!show.status?.owner||show.status.owner===show.core?.self.id)&&!show.status?.queue.length;show.request();return}wantsSeat=false;seated=true;fight.openMenu();if(!isMobile())PointerLock.createOrReplace(engine.CameraEntity,{isPointerLocked:false});view='throne';updateCamera();MainCamera.createOrReplace(engine.CameraEntity,{virtualCameraEntity:camera});InputModifier.createOrReplace(engine.PlayerEntity,{mode:InputModifier.Mode.Standard({disableWalk:true,disableJog:true,disableRun:true,disableJump:true})})}
 function startFight(){if(transit.ride.busy)return;if(!seated)enter();if(seated)fight.start()}
 function chooseFighter(fighter:typeof fight.fighter){if(fight.duel||!seated)return;fight.selectFighter(fighter);startFight()}
 function leave(){wantsSeat=false;show.cancel();fight.stop();seated=false;MainCamera.deleteFrom(engine.CameraEntity);InputModifier.deleteFrom(engine.PlayerEntity)}
 const groundReturn=new GroundReturn(async()=>{
  if(seated)leave();wantsSeat=false;view='throne';travelError=''
  try{await movePlayerTo({newRelativePosition:{...SPAWN_POSITION},cameraTarget:v(...cameraPose(config,'throne').target)})}
  catch(error){travelError='Return to spawn failed; retrying.';throw error}
 })
 function visit(next:Viewpoint){
  if(transit.ride.busy)return
  const g=galleries(config).find(g=>g.id===next)
  const pose=cameraPose(config,next)
  const p=next==='entrance'||next==='fighters'?ENTRANCE_LANDINGS[next]:g?[pose.position[0],g.floor[1]+.15,pose.position[2]]:[SPAWN_POSITION.x,SPAWN_POSITION.y,SPAWN_POSITION.z]
  const target=cameraPose(config,next).target
  if(seated)leave();wantsSeat=false;travelError=''
  void movePlayerTo({newRelativePosition:v(p[0],p[1],p[2]),cameraTarget:v(...target)}).catch(()=>{travelError='Travel unavailable. Use the rear walkways.'})
 }
 function visitDiscovery(id:DiscoveryId){
  if(transit.ride.busy)return
  const d=discoveryStops(config).find(d=>d.id===id)!;if(seated)leave();wantsSeat=false;travelError=''
  void movePlayerTo({newRelativePosition:v(d.floor[0],d.floor[1]+.15,d.floor[2]-3),cameraTarget:v(d.floor[0],d.floor[1]+1.5,d.floor[2])}).catch(()=>{travelError='Follow the marked walking route to this discovery.'})
 }
 function build(){
  for(const e of blocks)engine.removeEntity(e);blocks=[];moving=[];stagePieces=[]
  for(const chunk of theater.chunks){
   const e=engine.addEntity();blocks.push(e);Name.create(e,{value:`Theater ${chunk.id}`})
   Transform.create(e,{position:v(chunk.position[0],chunk.position[1],chunk.position[2]),scale:v(-1,1,1)})
   GltfContainer.create(e,{src:'assets/theater-v1/'+chunk.file,visibleMeshesCollisionMask:0,invisibleMeshesCollisionMask:0})
  }
  for(const b of blockoutGeometry(config,passageOpen)){
   const dynamic=theaterDynamic(b);if((!dynamic||!theaterVisible(b))&&!b.solid&&b.interaction!=='hatch')continue
   const e=engine.addEntity();blocks.push(e);Name.create(e,{value:b.name});if(b.name==='Opaque rear curtain'||b.name==='Mask mouth'||stationSetback(b.name,config)||b.name.startsWith('Closed mask')||b.name.startsWith('Mask eye')||b.name.startsWith('Mask cheek'))stagePieces.push({entity:e,name:b.name,x:b.p[0],y:b.p[1],z:b.p[2],height:b.s[1]})
   const r=b.rotation??[0,0,0]
   Transform.create(e,{position:v(...b.p),scale:v(...b.s),rotation:Quaternion.fromEulerDegrees(r[0]*180/Math.PI,r[1]*180/Math.PI,r[2]*180/Math.PI)})
   if(b.solid)MeshCollider.setBox(e)
   const model=theaterModel(b)
   if(model){
    Transform.getMutable(e).scale.x=-b.s[0]
    GltfContainer.create(e,{src:'assets/theater-v1/'+model,visibleMeshesCollisionMask:0,invisibleMeshesCollisionMask:0})
   }else if(dynamic){
    const surface=theaterSurface(b),textured=surface!=='plain'&&surface!=='glow'
    // Pick the same plain-gold band as the GLB trim instead of all eight rows.
    MeshRenderer.setBox(e,surface==='trim'?Array.from({length:6},()=>[0,.895,0,.98,1,.98,1,.895]).flat():undefined)
    const texture=textured?Material.Texture.Common({src:`assets/theater-v1/${surface}.png`}):undefined,color=textured?THEATER_TINTS[surface]:b.color
    Material.setPbrMaterial(e,{...(texture?{texture,emissiveTexture:texture}:{}),albedoColor:Color4.fromHexString(color),roughness:.9,emissiveColor:Color3.fromHexString(color),emissiveIntensity:surface==='glow'?(b.emissive??1):textured?THEATER_FILL.textured:THEATER_FILL.plain})
   }
   if(b.motion)moving.push({entity:e,base:b.rotation?.[2]??0,motion:b.motion})
   if(b.name==='Enter throne')pointerEventsSystem.onPointerDown({entity:e,opts:{button:InputAction.IA_POINTER,hoverText:'Take the throne — choose your fighter',maxDistance:8}},enter)
   if(b.interaction==='hatch'){
    MeshCollider.setBox(e)
    pointerEventsSystem.onPointerDown({entity:e,opts:{button:InputAction.IA_POINTER,hoverText:passageOpen?'Close service passage':'Open service passage',maxDistance:5}},()=>{passageOpen=!passageOpen;build()})
   }
   if(b.interaction==='rig')pointerEventsSystem.onPointerDown({entity:e,opts:{button:InputAction.IA_POINTER,hoverText:'Pause / move theatre rig',maxDistance:5}},()=>{motion=!motion})
  }
  updateCamera();key=''
 }
 build()
 installBlockoutHud(()=>({theaterLoad:theaterLoading.status(),artStatus:fight.artStatus,show:show.status,cheerCooldown:show.cheerRemaining(),discoveryCount:discoveries.state.visited.size,discoveryTitle:discoveries.state.detail?.title,discoveryDetail:discoveries.state.detail?.detail,discoveryAction:discoveries.nearby()?.action,rideNearby:transit.nearby(),rideBusy:transit.ride.busy,rideMessage:transit.ride.message,config,view,seated,clip,motion,passageOpen,travelError,lights:lighting.active,duel:fight.duel,fighter:fight.fighter,music:fight.music.selected,musicPlaying:fight.music.playing,musicVolume:fight.music.volume,welcomeSeconds:fight.welcomeSeconds,muted:fight.muted,inputSuspended:fight.inputSuspended}),{
  retryTheater:()=>theaterLoading.retry(),joinShow:enter,cancelShow:()=>{wantsSeat=false;show.cancel()},cheerShow:()=>show.cheer(),
  inspectDiscovery:()=>{const d=discoveries.nearby();if(d)discoveries.activate(d.id)},visitDiscovery,
  boardRide:()=>{const stop=transit.nearby();if(stop)transit.board(stop)},cancelRide:()=>transit.ride.cancel(),toggleLights:()=>lighting.toggle(),
  enter,leave,visit,startFight,selectionKeyboard:()=>PointerLock.createOrReplace(engine.CameraEntity,{isPointerLocked:true}),selectMusic:m=>fight.music.play(m),previewMusic:()=>{if(fight.music.playing)fight.music.stop();else {fight.muted=false;fight.music.play()}},changeMusicVolume:n=>{fight.music.volume=Math.max(0,Math.min(.7,fight.music.volume+n))},selectFighter:chooseFighter,toggleSound:()=>fight.toggleSound(),reset:()=>{config={...DEFAULT_BLOCKOUT};build()},
  view:(next:Viewpoint)=>{if(!seated)enter();view=next;updateCamera()},
  clip:(next:string)=>{clip=next;time=0;key=''},toggleMotion:()=>{motion=!motion}
 })
 engine.addSystem(dt=>{
  if(isMobile()){const c=UiCanvasInformation.getOrNull(engine.RootEntity),next=JSON.stringify([c?.width,c?.height,c?.screenInsetArea]);if(next!==mobileViewport){mobileViewport=next;fight.touchViewportChanged();updateCamera()}}
  transit.update(dt);discoveries.update(dt);theaterCues.update()
  if(!transit.ride.busy)groundReturn.update(dt,Transform.getOrNull(engine.PlayerEntity)?.position)
  time+=Math.min(dt,.1)
  if(lanternMotion!==motion){lanternMotion=motion;Animator.getMutable(lanternRig).states[0].speed=motion?1:0}
  if(seated&&!fight.duel&&inputSystem.isTriggered(InputAction.IA_ACTION_6,PointerEventType.PET_DOWN))leave()
  if(seated&&!fight.duel&&fight.menuOpen){
   const pressed=(a:InputAction)=>inputSystem.isTriggered(a,PointerEventType.PET_DOWN)
   const direction=pressed(InputAction.IA_LEFT)?'left':pressed(InputAction.IA_RIGHT)?'right':pressed(InputAction.IA_FORWARD)?'up':pressed(InputAction.IA_BACKWARD)?'down':null
   if(direction)fight.selectFighter(nextRosterItem(fight.fighter,direction,SELECT_FIGHTERS))
   if(pressed(InputAction.IA_JUMP))startFight()
  }
  fight.update(dt)
  show.update(dt)
  if(hadLease&&!show.status?.mine&&seated)leave()
  if(wantsSeat&&show.status?.mine&&!transit.ride.busy)enter()
  hadLease=!!show.status?.mine
  const stageDuel=show.stage
  for(const p of stagePieces){VisibilityComponent.createOrReplace(p.entity,{visible:!hiddenStagePiece(p.name,stageDuel)});const t=Transform.getMutable(p.entity),curtain=p.name==='Opaque rear curtain'?gatheredCurtain(p.height,curtainLift(config,stageDuel),config.fighterHeight):null;t.position.y=p.y+(curtain?.lift??0);if(curtain)t.scale.y=p.height*curtain.scaleY;t.position.x=p.x+maskShift(p.name,p.x,config,stageDuel);t.position.z=p.z+(stageDuel?stationSetback(p.name,config):0)}
  for(const a of moving)Transform.getMutable(a.entity).rotation=Quaternion.fromEulerDegrees(0,0,(a.base+(motion?theaterRigAngle(time,a.motion,stageDuel):0))*180/Math.PI)
  const anim=art.animations[clip as keyof typeof art.animations],total=anim.frames.reduce((sum,f)=>sum+f.durationMs,0),cycle=anim.loop?total:total+600
  let ms=time*1000%cycle,i=0;while(i<anim.frames.length-1&&ms>=anim.frames[i].durationMs){ms-=anim.frames[i].durationMs;i++}
  const old=anim.frames[i],detail=detailSprite({path:old.sheet,cell:old,x:0,y:0,facing:1,rootY:168,angle:0,depth:0,width:1024,height:1024}),f=detail.cell,plane=spritePlane(detail)
  const [x,y,z]=stagePosition(config),s=config.fighterHeight/112,offset=clip==='idle'?tendaiIdleOffset(i):art.review.clips[clip as keyof typeof art.review.clips]?.frameOffsets?.[i]??{x:0,y:0},transform=Transform.getMutable(hero)
  transform.position=v(x-config.stageWidth*.13+(offset.x+plane.x)*s,y+(plane.y-offset.y)*s,z-.5);transform.scale=v(plane.w*s,plane.h*s,1)
  referenceSprite.update(!fight.duel&&!show.active?[{id:0,path:'art/'+detail.path,uv:[f.x/1024,1-(f.y+f.h)/1024,(f.x+f.w)/1024,1-f.y/1024],p:[transform.position.x,transform.position.y,transform.position.z],s:[transform.scale.x,transform.scale.y,1],q:[0,0,0,1],color:[1,1,1,1],box:false,blend:false,smooth:!!detail.pixelScale}]:[],0,dt,false)

 })
}
