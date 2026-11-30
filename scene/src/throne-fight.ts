import {detailSprite,detailEffect} from '../../src/roster-detail'
import {EmpressLive,empressSheets,empressGuide,empressChainCue} from '../../src/empress-live'
import {captureShowSprites} from './show-sprites'
import {setFighterMaterial,setEffectMaterial} from './fighter-material'
import {nativeSpriteSurfaces} from './native-sprite-surfaces'
import {fightTexturePaths} from '../../src/fight-textures'
import {spriteTextureReady,retrySpriteTextures} from './sprite-textures'
import {warmFighterSprites,fightSpriteReadiness} from './sprite-preload'
import {spritePlane} from '../../src/sprite-plane'
import {ChronoLive} from '../../src/chrono-live'
import {RiseLive,type RiseSprite} from '../../src/ontherise-live'
import {FightMusicPlayer} from './fight-music'
import {SelectionCheerQueue} from '../../src/selection-cheers'
import cheerRoster from '../../src/art/selection-cheers.json'
import {NeutralMotion} from '../../src/neutral-motion'
import {RenderCache} from '../../src/render-cache'
import {ArrivalClock} from '../../src/first-run'
import {grappleLayers} from '../../src/grapple-layers'
import {throwTransform} from '../../src/paired-throw-art'
import {engine,Transform,Name,AudioSource,MeshRenderer,Material,MaterialTransparencyMode,inputSystem,InputAction,PointerEventType,PointerLock,VisibilityComponent,TextureFilterMode,type Entity} from '@dcl/sdk/ecs'
import {Vector3,Quaternion,Color3,Color4} from '@dcl/sdk/math'
import {duelEnemyVisible,createThroneDuel,advanceThroneRunClock,stepThroneDuel,pauseThroneDuel,duelHero,duelRigger,type ThroneDuel} from '../../src/throne-duel'
import {duelScale,duelPosition} from '../../src/duel-presentation'
import {PlayableArt,playerCell,playerSheet,type PlayableFighter} from '../../src/playable-fighter'
import {FightClock} from '../../src/encounter'
import {clearPilotInputs} from '../../vendor/ruwa/src/combat/runtime'
import {DUEL_KEYS,type DuelInputFrame,type DuelKey} from '../../src/duel-input'
import {NativeFightInput} from '../../src/native-fight-input'
import {DuelFeedback,OpeningFeedback,duelEffects,duelAudioFile,type SoundCue} from '../../src/duel-feedback'
import type {BlockoutSettings} from '../../src/blockout'
import {CurtainSpriteSelector} from '../../src/cast-sprites'
import {TENDAI_HIT_SOUNDS} from '../../src/tendai-hit-audio'
const v=Vector3.create
const actions:Partial<Record<DuelKey,InputAction|InputAction[]>>={left:InputAction.IA_LEFT,right:InputAction.IA_RIGHT,down:InputAction.IA_BACKWARD,jump:InputAction.IA_FORWARD,lp:[InputAction.IA_POINTER,InputAction.IA_ACTION_3],hp:InputAction.IA_ACTION_4,lk:InputAction.IA_PRIMARY,hk:InputAction.IA_SECONDARY,uppercut:InputAction.IA_JUMP,fireball:InputAction.IA_ACTION_5,palm:InputAction.IA_ACTION_6,grab:InputAction.IA_MODIFIER}
export class ThroneFight {
 onShowSound:(cues:SoundCue[])=>void=()=>{}
 canStart:()=>boolean=()=>true
 captureShow(){return captureShowSprites([...this.heroParts,...(this.model!==null?[this.model]:[]),...(this.companion!==null?[this.companion]:[]),...this.effects].map(e=>this.surfaces.active(e)))}
 duel:ThroneDuel|null=null
 readonly music=new FightMusicPlayer()
 menuOpen=false
 openMenu(){if(!this.menuOpen)this.queueCheer(this.fighter);this.menuOpen=true;this.music.play()}
 fighter:PlayableFighter='tendai'
 private selectionVoice:Entity|null=null
 private cheerVoice:Entity|null=null
 private cheers=new SelectionCheerQueue(cheerRoster)
 private queueCheer(fighter:PlayableFighter){
  if(this.cheerVoice!==null)AudioSource.stopSound(this.cheerVoice,true)
  this.cheers.cancel();if(!this.muted)this.cheers.queue(fighter,Date.now())
 }
 selectFighter(fighter:PlayableFighter){
  if(this.duel)return
  warmFighterSprites(fighter)
  this.queueCheer(fighter)
  if(fighter===this.fighter)return
  this.fighter=fighter
  if(this.muted)return
  if(this.selectionVoice===null){this.selectionVoice=engine.addEntity();Transform.create(this.selectionVoice);Name.create(this.selectionVoice,{value:'Local fighter selector ding'})}
  const src='assets/audio/ui/fighter-select.ogg'
  AudioSource.createOrReplace(this.selectionVoice,{audioClipUrl:src,volume:.55,loop:false,global:true})
  AudioSource.playSound(this.selectionVoice,src,true)
 }
 private runStartedAt=0
 loadingArt=false
 private preparedFrames=0
 artStatus=''
 readonly arrival=new ArrivalClock()
 private attempted=false
 beginTurn(){if(!this.duel)this.arrival.reset()}
 get welcomeSeconds(){return this.arrival.seconds()}
 muted=false
 private openingFeedback=new OpeningFeedback();private feedback=new DuelFeedback();private voices:Entity[]=[];private voice=0
 private motion=new NeutralMotion()
 private clock=new FightClock()
 private empress=new EmpressLive();private chrono=new ChronoLive();private rise=new RiseLive();private companion:Entity|null=null
 private selector=new PlayableArt()
 private entities:Entity[]=[]
 private heroParts:Entity[]=[]
 private hero:Entity|null=null
 private model:Entity|null=null;private spriteSelector=new CurtainSpriteSelector();private enemySheet='';private enemyKey=''
 private effects:Entity[]=[]
 private uploads=new RenderCache<Entity>()
 private surfaces=nativeSpriteSurfaces(e=>{engine.removeEntity(e);this.uploads.delete(e)})
 private prepareSurfaces(){
  if(this.hero===null||this.model===null)return
  for(const src of fightTexturePaths(this.fighter)){
   if(!spriteTextureReady(src,10))continue
   const path=src.replace(/^assets\/art\//,''),enemy=path.startsWith('marionette-sprites/')||/^roster-detail-v1\/(curtain|counterweight|marionette)-/.test(path),smooth=path.startsWith('roster-detail-v1/')||!enemy&&this.fighter==='chrono-t'
   const e=this.surfaces.prepare(enemy?this.model:this.hero,(smooth?'smooth':'painted')+':'+path)
   if(!MeshRenderer.has(e)){
    MeshRenderer.setPlane(e)
    setFighterMaterial(e,Material.Texture.Common({src,filterMode:smooth?TextureFilterMode.TFM_BILINEAR:TextureFilterMode.TFM_POINT}))
    this.uploads.changed(e,'material',path+':1')
   }
  }
 }
 private surface(logical:Entity,path:string,kind='painted'){
  return this.surfaces.get(logical,kind+':'+path,spriteTextureReady(path?'assets/art/'+path:''),VisibilityComponent.getOrNull(logical)?.visible!==false)
 }
 private sheet='';private key='';private input=new NativeFightInput()
 get inputSuspended(){return this.input.suspended}
 /** READY/FIGHT owns keyboard input immediately. Cursor capture is optional. */
 constructor(private config:()=>BlockoutSettings){
  // Warm the four English opening clips while the player approaches the throne.
  for(const name of ['countdown-three','countdown-two','countdown-one','fight-start','taunt-rigger','taunt-counterweight','taunt-marionette','flesh-body','wood-body','metal-body','porcelain-body','fire-contact','fire-out']){const e=engine.addEntity();Transform.create(e);Name.create(e,{value:`Preload ${name}`});AudioSource.create(e,{audioClipUrl:`assets/audio/duel/${name}.wav`,playing:false,volume:0,global:true})}
  for(const name of TENDAI_HIT_SOUNDS){const e=engine.addEntity();Transform.create(e);Name.create(e,{value:`Preload ${name}`});AudioSource.create(e,{audioClipUrl:`assets/audio/duel/${duelAudioFile(name)}`,playing:false,volume:0,global:true})}
  // Catch focus boundaries even if both occur between our simulation samples.
  PointerLock.onChange(engine.CameraEntity,()=>{
   this.input.cursorChanged();this.clock.reset()
   if(this.duel)clearPilotInputs(this.duel.combat)
  })
 }
 start(){if(!this.canStart())return;const retry=this.attempted||this.arrival.seconds()>=292;if(retry)this.arrival.reset();this.arrival.begin();const onboarding=this.arrival.seconds();this.attempted=true;this.stop();this.menuOpen=false;this.music.play();this.feedback=new DuelFeedback();this.openingFeedback=new OpeningFeedback();this.duel=createThroneDuel(retry,'run',onboarding,this.fighter);this.runStartedAt=Date.now();this.voices=Array.from({length:12},()=>this.entity('Local duel sound'));this.voice=0;this.selector=new PlayableArt();this.spriteSelector=new CurtainSpriteSelector();this.hero=this.entity('Playable '+this.fighter);this.heroParts=[this.hero,...Array.from({length:5},()=>this.entity('Player sprite layer'))];this.model=this.entity('Active enemy 2D sprite');this.companion=this.entity('Ganana partner sprite');this.rise=new RiseLive();this.chrono=new ChronoLive();this.empress=new EmpressLive();this.effects=Array.from({length:32},()=>this.entity('Duel contact / projectile'));retrySpriteTextures(fightTexturePaths(this.fighter));this.loadingArt=true;this.input.start();PointerLock.createOrReplace(engine.CameraEntity,{isPointerLocked:true})}
 stop(){this.silence();this.menuOpen=false;this.music.stop();this.surfaces.clear();this.uploads.clear();for(const e of this.entities)engine.removeEntity(e);this.entities=[];this.voices=[];this.effects=[];this.hero=null;this.heroParts=[];this.model=null;this.companion=null;this.duel=null;this.loadingArt=false;this.preparedFrames=0;this.artStatus='';this.clock.reset();this.sheet='';this.key='';this.enemySheet='';this.enemyKey='';this.input.stop()}
 toggleSound(){this.muted=!this.muted;if(this.muted)this.silence()}
 private silence(){this.cheers.cancel();if(this.cheerVoice!==null)AudioSource.stopSound(this.cheerVoice,true);if(this.selectionVoice!==null)AudioSource.stopSound(this.selectionVoice,true);for(const e of this.voices)AudioSource.stopSound(e,true)}
 private play(cues:SoundCue[]){this.onShowSound(cues);if(this.muted)return;for(const cue of cues){const e=this.voices[this.voice++%this.voices.length];AudioSource.createOrReplace(e,{audioClipUrl:`assets/audio/duel/${duelAudioFile(cue.file??cue.name)}`,global:true,volume:cue.volume*.7,loop:false});AudioSource.playSound(e,`assets/audio/duel/${duelAudioFile(cue.file??cue.name)}`,true)}}
 pause(){if(!this.duel)return;this.silence();pauseThroneDuel(this.duel,!this.duel.paused);this.clock.reset();this.input.reset()}
 private renderRise(entity:Entity,p:RiseSprite,c:BlockoutSettings){
  p=detailSprite(p)
  entity=this.surface(entity,p.path,p.pixelScale?'smooth':'painted')
  const frame=p.cell,key=`${p.path}:${frame.x}:${frame.y}:${frame.w}:${frame.h}:${p.width}:${p.height}:${p.facing}`
  if(this.uploads.changed(entity,'material',p.path+':'+(p.opacity??1))){const texture=Material.Texture.Common({src:'assets/art/'+p.path,filterMode:p.pixelScale?TextureFilterMode.TFM_BILINEAR:TextureFilterMode.TFM_POINT});setFighterMaterial(entity,texture,p.opacity??1)}
  if(this.uploads.changed(entity,'mesh',key)){let l=frame.x/p.width,r=(frame.x+frame.w)/p.width;if(p.facing>0)[l,r]=[r,l];const top=1-frame.y/p.height,bottom=top-frame.h/p.height;MeshRenderer.setPlane(entity,[r,bottom,r,top,l,top,l,bottom,r,top,r,bottom,l,bottom,l,top])}
  const plane=spritePlane(p),t=Transform.getMutable(entity);t.position=v(...duelPosition(c,plane.x,plane.y));t.position.z+=p.depth;t.scale=v(plane.w*duelScale(c),plane.h*duelScale(c),1);t.rotation=Quaternion.fromEulerDegrees(0,0,p.angle*180/Math.PI)
 }
 private entity(name:string){const e=engine.addEntity();this.entities.push(e);Transform.create(e);Name.create(e,{value:name});return e}
 update(dt:number){
  if(this.menuOpen&&!this.muted){
   const cheer=this.cheers.take(Date.now())
   if(cheer){
    if(this.cheerVoice===null){this.cheerVoice=engine.addEntity();Transform.create(this.cheerVoice);Name.create(this.cheerVoice,{value:'Local fighter selection cheer'})}
    const src='assets/audio/selection/'+cheer.file
    AudioSource.createOrReplace(this.cheerVoice,{audioClipUrl:src,volume:.8,loop:false,global:true})
    AudioSource.playSound(this.cheerVoice,src,true)
   }
  }
  this.music.update(dt,this.duel?(this.duel.paused||this.input.suspended?'paused':this.duel.phase):this.menuOpen?'menu':'away',this.muted)
  if(Transform.getOrNull(engine.PlayerEntity))this.arrival.begin()
  const d=this.duel;if(!d||this.hero===null)return
  if(this.loadingArt){
   const art=fightSpriteReadiness(this.fighter)
   this.artStatus=art.failed.length?'Fighter artwork could not load. Retry or choose another fighter.':`Preparing fighters… ${art.ready} / ${art.total}`
   this.runStartedAt=Date.now()
   this.preparedFrames=art.ready===art.total?this.preparedFrames+1:0
   if(this.preparedFrames>=3){this.loadingArt=false;this.artStatus='';this.preparedFrames=0}
  }
  if(!this.loadingArt&&advanceThroneRunClock(d,(Date.now()-this.runStartedAt)/1000)){this.input.countdownSample();this.clock.reset()}
  if(!this.loadingArt)this.play(this.openingFeedback.update(d,!this.muted))
  if(this.input.suspended||d.paused||d.phase==='countdown'||this.loadingArt){this.clock.reset();this.input.countdownSample()}
  else{
   const frame:DuelInputFrame={}
   for(const key of DUEL_KEYS){const action=actions[key];if(action===undefined)continue;const bindings=(Array.isArray(action)?action:[action]).filter(a=>a!==InputAction.IA_POINTER||PointerLock.getOrNull(engine.CameraEntity)?.isPointerLocked===true),held=bindings.some(a=>inputSystem.isPressed(a));frame[key]={held,down:bindings.some(a=>inputSystem.isTriggered(a,PointerEventType.PET_DOWN)),up:!held&&bindings.some(a=>inputSystem.isTriggered(a,PointerEventType.PET_UP))}}
   if(this.input.observe(frame)){
    if(this.input.takeRetry()){this.start();return}
    this.clock.advance(dt,()=>{stepThroneDuel(d,this.input.consume());for(const actor of d.combat.fighters)this.motion.capture(actor,d.combat.frame,d.combat.hitStop>0||d.paused||d.phase!=='fighting');if(d.fighter!=='empress-trash'&&d.fighter!=='ontherise'&&d.fighter!=='chrono-t')this.selector.sample(duelHero(d),d.combat.frame,d.combat.hitStop>0);this.rise.sample(d);this.chrono.sample(d);this.empress.sample(d);this.spriteSelector.sample(d);this.play(this.feedback.update(d))})
   }else this.clock.reset()
  }
  const c=this.config(),scale=duelScale(c),f=duelHero(d),rv=this.rise.sample(d),cv=this.chrono.sample(d),ev=this.empress.sample(d),sel=rv||cv||ev?undefined:this.selector.sample(f,d.combat.frame,d.combat.hitStop>0)
  this.surfaces.begin()
  if(this.loadingArt||d.phase==='countdown')this.prepareSurfaces()
  if(this.loadingArt){this.surfaces.end();return}
  if(this.companion!==null)VisibilityComponent.createOrReplace(this.companion,{visible:!!rv})
  if(ev){this.heroParts.forEach((entity,i)=>VisibilityComponent.createOrReplace(entity,{visible:i===0}));this.renderRise(this.hero,ev.hero,c)}
  if(cv){this.heroParts.forEach((entity,i)=>VisibilityComponent.createOrReplace(entity,{visible:i===0}));this.renderRise(this.hero,cv.hero,c)}
  if(rv){this.heroParts.forEach((entity,i)=>VisibilityComponent.createOrReplace(entity,{visible:i===0}));this.renderRise(this.hero,rv.hero,c);if(this.companion!==null)this.renderRise(this.companion,rv.partner,c)}
  if(sel){
   const frame=playerCell(f,sel.clip,sel.frame),placement=throwTransform(d.combat,f),offset=this.motion.offset(f,d.combat.frame,this.clock.accumulator*60,d.paused||d.combat.hitStop>0||d.phase!=='fighting'),facing=placement.facing
   const parts=grappleLayers(f),key=sel.clip+sel.frame+':'+facing+':'+parts.length
   this.heroParts.forEach((entity,i)=>{
    const part=parts[i];VisibilityComponent.createOrReplace(entity,{visible:!!part});if(!part)return
    this.renderRise(entity,{path:playerSheet(f,frame.sheet),cell:{...frame,x:frame.x+part.x,y:frame.y+part.y,w:part.w,h:part.h},x:placement.x+offset.x+sel.offsetX*facing,y:placement.y+offset.y-sel.offsetY,facing,rootX:96-part.x,rootY:168-part.y,depth:placement.depth+part.depth,angle:0,width:1024,height:1024},c)
   })
   this.sheet=frame.sheet;this.key=key
  }
  const enemy=duelRigger(d)
  if(this.model!==null){
   VisibilityComponent.createOrReplace(this.model,{visible:duelEnemyVisible(d)})
   if(ev?.enemy||cv?.enemy||rv?.enemy){this.renderRise(this.model,(ev?.enemy??cv?.enemy??rv?.enemy)!,c);this.enemySheet='';this.enemyKey=''}
   else {
   const {frame}=this.spriteSelector.sample(d),placement=throwTransform(d.combat,enemy),offset=this.motion.offset(enemy,d.combat.frame,this.clock.accumulator*60,d.paused||d.combat.hitStop>0||d.phase!=='fighting'),facing=placement.facing
   this.renderRise(this.model,{path:'marionette-sprites/'+frame.sheet,cell:frame,x:placement.x+offset.x,y:placement.y+offset.y,facing,rootY:168,depth:ev?.enemyDepth??cv?.enemyDepth??rv?.enemyDepth??placement.depth,angle:'angle' in placement?placement.angle??0:0,width:1024,height:1024},c)
  }
  }
  const fx=duelEffects(d).map(detailEffect)
  this.effects.forEach((e,i)=>{const extra=ev?.extras[i];if(extra){VisibilityComponent.createOrReplace(e,{visible:true});this.renderRise(e,extra,c);return}const effect=fx[i-(ev?.extras.length??0)];VisibilityComponent.createOrReplace(e,{visible:!!effect});if(!effect)return;e=this.surface(e,effect.cell?(effect.path??'ember-dwarf-v1/'+effect.cell.sheet):effect.tile!==undefined?'effects/fire-v3.png':'',effect.cell||effect.tile!==undefined?'effect':'box');const p=duelPosition(c,effect.x,effect.y),t=Transform.getMutable(e);t.position=v(p[0],p[1],p[2]-4-i*.001);t.scale=v(effect.w*scale,effect.h*scale,1);t.rotation=Quaternion.fromEulerDegrees(0,0,effect.angle*180/Math.PI)
   if(effect.cell){
    const c=effect.cell,top=1-c.y/1024,bottom=top-c.h/1024;let l=c.x/1024,r=(c.x+c.w)/1024;if(effect.flip)[l,r]=[r,l]
    if(this.uploads.changed(e,'mesh',`${effect.path??c.sheet}:${c.x}:${c.y}:${c.w}:${c.h}:${effect.flip}`))MeshRenderer.setPlane(e,[r,bottom,r,top,l,top,l,bottom,r,top,r,bottom,l,bottom,l,top])
    const texture=Material.Texture.Common({src:'assets/art/'+(effect.path??'ember-dwarf-v1/'+c.sheet),filterMode:effect.path?.startsWith('roster-detail-v1/')?TextureFilterMode.TFM_BILINEAR:TextureFilterMode.TFM_POINT})
    if(this.uploads.changed(e,'material',`${effect.path??c.sheet}:${effect.color}:${effect.opacity??1}`))setEffectMaterial(e,texture,effect.color,effect.opacity??1)
   }else if(effect.tile!==undefined){
    let l=effect.tile%4/4,r=l+.25
    if(effect.flip)[l,r]=[r,l]
    const top=1-Math.floor(effect.tile/4)/4,bottom=top-.25
    if(this.uploads.changed(e,'mesh','tile:'+effect.tile+':'+effect.flip))MeshRenderer.setPlane(e,[r,bottom,r,top,l,top,l,bottom,r,top,r,bottom,l,bottom,l,top])
    const texture=Material.Texture.Common({src:'assets/art/effects/fire-v3.png',filterMode:TextureFilterMode.TFM_BILINEAR})
    if(this.uploads.changed(e,'material',`tile:${effect.color}:${effect.opacity??1}`))setEffectMaterial(e,texture,effect.color,effect.opacity??1)
   }else{if(this.uploads.changed(e,'mesh','box'))MeshRenderer.setBox(e);if(this.uploads.changed(e,'material',`box:${effect.color}:${effect.opacity??1}`))setEffectMaterial(e,undefined,effect.color,effect.opacity??1)}
  })
  this.surfaces.end()
 }
}
