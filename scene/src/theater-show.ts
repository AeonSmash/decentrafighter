import {engine,Schemas,Transform,Name,TextShape,TextAlignMode,MeshRenderer,Material,AudioSource,TextureFilterMode,type Entity} from '@dcl/sdk/ecs'
import {syncEntity,isStateSyncronized,myProfile} from '@dcl/sdk/network'
import {getPlayer} from '@dcl/sdk/players'
import {Vector3,Color3,Color4} from '@dcl/sdk/math'
import {TheaterShow,ShowEvents,showCaption,showCountdown,showStage,type ShowFrame} from '../../src/theater-show'
import {SHOW_ATLAS,SHOW_BOARDS,SHOW_AREAS,showUv} from '../../src/theater-show-art'
import {TheaterAttract} from '../../src/theater-attract'
import {portraitFile,portraitUvs} from '../../src/fighter-select'
import {duelAudioFile} from '../../src/duel-feedback'
import {NativeShowSprites} from './show-sprites'
import {fightSpriteReadiness} from './sprite-preload'
import {retrySpriteTextures} from './sprite-textures'
import {fightTexturePaths} from '../../src/fight-textures'
import type {ThroneFight} from './throne-fight'

const Presence=engine.defineComponent('aeonsmash::theater-show-v1',{payload:Schemas.String})
export function installNativeShow(fight:ThroneFight,pulse:(n:number)=>void){
 let core:TheaterShow|undefined,peer:Entity|undefined,lastCapture=0,serial=0,moment=-1,cheers=0,lastSound=0,source='',pendingRequest=false,soundSerial=0,pulseAge=10,boardKey=''
 let watchedAnother=false,wasMine=false,warmRun=''
 let stageProjection:ReturnType<typeof showStage>=null
 const received=new Map<Entity,string>()
 const events=new ShowEvents(),remote=new NativeShowSprites(),attract=new TheaterAttract();let sounds:ShowFrame['sounds']=[]
 const graphics=new NativeShowSprites(),graphicPlanes=new Map<Entity,{file:string;uv:number[]}>()
 function renderGraphics(dt:number){graphics.update([...graphicPlanes].map(([id,g])=>{const t=Transform.get(id);return {id,path:g.file,uv:g.uv,p:[t.position.x,t.position.y,t.position.z],s:[t.scale.x,t.scale.y,t.scale.z],q:[t.rotation.x,t.rotation.y,t.rotation.z,t.rotation.w],color:[1,1,1,1],box:false,blend:false,smooth:true}}),0,dt,false)}
 const ambience=engine.addEntity();Transform.create(ambience);AudioSource.create(ambience,{audioClipUrl:"assets/audio/music/rigger-strings.ogg",global:true,loop:true,playing:true,volume:0})
 const voices=Array.from({length:8},()=>{const e=engine.addEntity();Transform.create(e,{position:Vector3.create(256,130,277)});return e});let voice=0
 const play=(file:string,volume:number)=>{if(fight.muted)return;const e=voices[voice++%voices.length],p=Transform.getOrNull(engine.PlayerEntity)?.position;if(p)Transform.getMutable(e).position=Vector3.create(p.x+(256-p.x)*.04,p.y+(130-p.y)*.04,p.z+(277-p.z)*.04);AudioSource.createOrReplace(e,{audioClipUrl:'assets/'+file,global:false,volume:volume*.7,loop:false});AudioSource.playSound(e,'assets/'+file,false)}
 fight.onShowSound=cues=>{for(const c of cues)sounds.push({serial:++soundSerial,file:'audio/duel/'+duelAudioFile(c.file??c.name),volume:Math.min(1,c.volume)});sounds=sounds.slice(-12)}
 function plane(name:string,p:number[],w:number,h:number,file:string,uv:number[]){const e=engine.addEntity();Name.create(e,{value:name});Transform.create(e,{position:Vector3.create(...p as [number,number,number]),scale:Vector3.create(w,h,1)});setPlane(e,file,uv);return e}
 // Logical boards keep their layout. Each atlas gets its own immutable material
 // surface, just like the fighters; changing a countdown never exposes white.
 function setPlane(e:Entity,file:string,uv:number[]){graphicPlanes.set(e,{file,uv})}
 const boards=SHOW_BOARDS.map((b,i)=>{const header=plane('Arcade marquee '+i,[b.p[0],b.p[1]+22,b.p[2]],b.w,9.5,SHOW_ATLAS,showUv(0)),portrait=plane('Live fighter portrait '+i,b.p,24,24,'art/fighter-select-v1/portraits.png',[0,0,.5,1]),text=engine.addEntity();Transform.create(text,{position:Vector3.create(b.p[0],b.p[1]-23,b.p[2])});TextShape.create(text,{text:'TAKE THE THRONE',fontSize:3,width:38,height:22,textAlign:TextAlignMode.TAM_MIDDLE_CENTER,textColor:Color4.fromHexString('#ffdf9c'),outlineColor:Color3.fromHexString('#171222'),outlineWidth:.2});return {header,portrait,text}})
 for(const a of SHOW_AREAS)plane(a.name,a.p,6,1.5,SHOW_ATLAS,showUv(a.tile))
 return {get core(){return core},get status(){const s=core?.status();return s?{...s,mine:s.mine&&isStateSyncronized(),ready:s.ready&&isStateSyncronized(),stale:s.stale||!isStateSyncronized()}:undefined},get stage(){return fight.duel??(stageProjection=showStage(core?.status().frame,stageProjection))},get active(){return !!core},
  request(){if(core)core.request();else pendingRequest=true},cancel(){pendingRequest=false;core?.cancel()},cheer(){core?.cheer()},cheerRemaining(){return core?.cheerRemaining()??0},
  update(dt:number){
   const now=Date.now()
   if(!core&&isStateSyncronized()&&myProfile.userId){peer=engine.addEntity();Name.create(peer,{value:'Shared theater presence'});Presence.create(peer,{payload:''});syncEntity(peer,[Presence.componentId]);core=new TheaterShow(myProfile.userId.replace(/[^a-zA-Z0-9_-]/g,'')+'_'+Math.floor(now).toString(36),getPlayer()?.name??'Challenger',raw=>Presence.getMutable(peer!).payload=raw,now)}
   if(!core){renderGraphics(dt);return}
   if(pendingRequest){core.request();pendingRequest=false}
   if(!isStateSyncronized())core.cancel()
   for(const [e,p] of engine.getEntitiesWith(Presence))if(e!==peer&&received.get(e)!==p.payload){received.set(e,p.payload);core.receive(p.payload,now)}
   for(const e of received.keys())if(!Presence.has(e))received.delete(e)
   core.self.fighter=fight.fighter
   if(fight.duel&&now-lastCapture>=50){lastCapture=now;core.setFrame({...events.frame(fight.duel,fight.captureShow(),sounds,now),preparing:fight.loadingArt})}
   const s=core.tick(now),f=s.frame
   // A real challenger needs all encounters; idle demos request only visible frames.
   if(f&&!s.mine){const run=s.owner+':'+f.run;if(run!==warmRun){warmRun=run;retrySpriteTextures(fightTexturePaths(f.fighter))}fightSpriteReadiness(f.fighter)}
   if(s.owner&&s.owner!==core.self.id)watchedAnother=true
   if(s.mine&&!wasMine&&watchedAnother){fight.beginTurn();watchedAnother=false}
   wasMine=s.mine
   if(!s.mine)remote.update(f?f.sprites:s.owner?[]:attract.sample(s.fighter,dt),f?.serial??++serial,dt,!!f&&!s.stale);else remote.update([],++serial,dt)
   if(source!==s.owner){source=s.owner;lastSound=f?.sounds[f.sounds.length-1]?.serial??0;moment=f?.momentSerial??-1}
   if(f&&!s.mine&&!s.stale)for(const sound of f.sounds)if(sound.serial>lastSound){play(sound.file,sound.volume);lastSound=sound.serial}
   if(f&&f.momentSerial!==moment){moment=f.momentSerial;pulseAge=0;if(f.moment==='six'||f.moment==='twelve')play('audio/ui/fighter-select.ogg',.2)}pulseAge+=dt;pulse(pulseAge<.6?Math.sin(Math.PI*pulseAge/.6)*.08:0)
   if(s.cheers>cheers)play('audio/selection/'+(Math.floor(now/1000)%2?'tendai-01.ogg':'ember-dwarf-01.ogg'),.4);cheers=s.cheers
   if(fight.muted)for(const e of voices)AudioSource.stopSound(e,false)
   const player=Transform.getOrNull(engine.PlayerEntity)?.position,away=player?Math.min(1,Math.max(0,(Math.hypot(player.x-256,player.y-130,player.z-277)-65)/160)):0
   const ambient=AudioSource.getMutable(ambience),gain=fight.muted||fight.menuOpen||!!fight.duel?0:.055*away
   ambient.volume=(ambient.volume??0)+(gain-(ambient.volume??0))*Math.min(1,dt*4)
   const key=JSON.stringify([showCaption(s),s.queue,s.fighter,s.audience,s.cheers,f?.moment,showCountdown(f)]);if(key!==boardKey){boardKey=key;boards.forEach((b,i)=>{const badge=f?.moment?({six:4,twelve:5,counter:6,ko:7,victory:3}[f.moment]):undefined;setPlane(b.header,SHOW_ATLAS,showUv(i?2:badge??(s.owner?1:0)));const fighter=f?.fighter??s.fighter,u=portraitUvs(fighter);setPlane(b.portrait,'art/fighter-select-v1/'+portraitFile(fighter)+'.png',[u[0],0,u[4],1]);const count=showCountdown(f);if(!i&&count)setPlane(b.portrait,'art/countdown/'+count+'.png',[0,0,1,1]);Transform.getMutable(b.portrait).scale.y=count==='fight'&&!i?12:24;TextShape.getMutable(b.text).text=(i?`${s.queue.slice(0,3).join('\n')||'QUEUE OPEN'}\n${s.audience} IN THE THEATER\n${s.cheers>=100?"THE HOUSE IS ROARING!":"CROWD "+s.cheers+"%"}`:showCaption(s)).slice(0,96)})}
   renderGraphics(dt)
  }
 }
}
