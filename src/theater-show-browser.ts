import * as T from 'three'
import {textureReady} from './texture-ready'
import {TheaterShow,ShowEvents,showCaption,showCountdown,showStage,showRank,decodeShowPeer,VICTORY_LINES,type ShowFrame,type ShowStatus} from './theater-show'
import {SHOW_ATLAS,SHOW_BOARDS,SHOW_AREAS,showUv} from './theater-show-art'
import {BrowserShowSprites} from './show-sprites-browser'
import {TheaterAttract} from './theater-attract'
import {portraitFile,portraitUvs,FIGHTER_CARDS} from './fighter-select'
import {duelAudioFile} from './duel-feedback'
import type {BrowserThroneFight} from './throne-fight-browser'

export function installBrowserShow(scene:T.Scene,camera:T.Camera,fight:BrowserThroneFight,pulse:(n:number)=>void){
 const params=new URLSearchParams(location.search),channel=new BroadcastChannel('decentra-theater-v1-'+(params.get('room')??'rehearsal'))
 const core=new TheaterShow(crypto.randomUUID(),params.get('visitor')??'Challenger',raw=>channel.postMessage(raw)),events=new ShowEvents(),remote=new BrowserShowSprites(scene),attract=new TheaterAttract()
 channel.onmessage=e=>{if(typeof e.data==='string')core.receive(e.data)}
 let status=core.status(),pending=false,wasMine=false,serial=0,lastCapture=0,moment=-1,soundSeq=0,lastSound=0,source='',cheers=0,sounds:ShowFrame['sounds']=[],hudKey='',boardKey='',pulseAge=10
 let watchedAnother=false
 let stageProjection:ReturnType<typeof showStage>=null
 const ambience=new Audio("/audio/music/rigger-strings.ogg");ambience.loop=true;ambience.preload="none";ambience.volume=0;let audioUnlocked=false,ambientAttempt=0
 window.addEventListener("pointerdown",()=>audioUnlocked=true)
 const audio=new Set<HTMLAudioElement>()
 function play(file:string,volume:number){if(fight.muted||document.hidden)return;const a=new Audio('/'+file);const distance=camera.position.distanceTo(new T.Vector3(256,140,-277));a.volume=Math.min(1,volume)*Math.max(.08,1-distance/360);if(audio.size>=8){const old=audio.values().next().value!;old.pause();audio.delete(old)}audio.add(a);a.onended=()=>audio.delete(a);void a.play().catch(()=>audio.delete(a))}
 fight.onShowSound=cues=>{for(const c of cues)sounds.push({serial:++soundSeq,file:'audio/duel/'+duelAudioFile(c.file??c.name),volume:Math.min(1,c.volume*.7)});sounds=sounds.slice(-12)}
 fight.canStart=()=>{if(fight.duel&&core.status().queue.length){fight.stop();fight.closeMenu();core.request();return false}if(core.status().mine&&core.self.request>0)return true;pending=(!core.status().owner||core.status().owner===core.self.id)&&core.status().queue.length===0;core.request();return false}
 fight.onStop=()=>{pending=false;core.cancel()}
 const ui=document.createElement('section');ui.id='theater-show';ui.innerHTML='<h2>THE LIVE ARCADE</h2><p id="show-status" role="status"></p><p id="show-queue"></p><div class="show-buttons"><button id="show-join">Take throne / join queue</button><button id="show-cancel">Leave queue</button><button id="show-cheer">CHEER!</button></div><label>Audience energy <meter id="show-energy" min="0" max="100" value="0"></meter></label><p class="note">Cheers are cosmetic. One cheer every five seconds. Your place is held while you explore.</p><div id="show-result" hidden></div>'
 document.querySelector('aside')!.prepend(ui)
 ui.querySelector<HTMLButtonElement>('#show-join')!.onclick=()=>{core.request();if(!core.status().owner||core.status().mine)fight.openMenu()}
 ui.querySelector<HTMLButtonElement>('#show-cancel')!.onclick=()=>{pending=false;core.cancel();if(fight.duel)fight.stop()}
 ui.querySelector<HTMLButtonElement>('#show-cheer')!.onclick=()=>core.cheer()
 const label=document.createElement('div');label.id='show-view-label';document.querySelector('#viewport')!.append(label)
 const banner=document.createElement('div');banner.id='show-moment';banner.hidden=true;document.querySelector('#viewport')!.append(banner)
 const loader=new T.TextureLoader(),maps=new Map<string,T.Texture>()
 const texture=(file:string)=>{let t=maps.get(file);if(!t){t=loader.load('/'+file);t.colorSpace=T.SRGBColorSpace;t.generateMipmaps=false;t.minFilter=t.magFilter=T.LinearFilter;maps.set(file,t)}return t}
 const graphicPlanes:T.Mesh[]=[]
 function plane(p:number[],w:number,h:number,file:string,uv:number[]){const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:texture(file),transparent:true,side:T.DoubleSide,toneMapped:false}));m.visible=false;m.position.fromArray(p);setUv(m,uv);scene.add(m);graphicPlanes.push(m);return m}
 function setUv(m:T.Mesh,uv:number[]){const [l,b,r,t]=uv,g=m.geometry.attributes.uv;g.setXY(0,l,t);g.setXY(1,r,t);g.setXY(2,l,b);g.setXY(3,r,b);g.needsUpdate=true}
 const boards=SHOW_BOARDS.map(b=>{const header=plane([b.p[0],b.p[1]+22,b.p[2]],b.w,9.5,SHOW_ATLAS,showUv(0)),portrait=plane(b.p,24,24,'art/fighter-select-v1/portraits.png',[0,0,.5,1]),canvas=document.createElement('canvas');canvas.width=768;canvas.height=384;const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;t.generateMipmaps=false;const text=new T.Mesh(new T.PlaneGeometry(b.w,19),new T.MeshBasicMaterial({map:t,transparent:true,side:T.DoubleSide}));text.position.set(b.p[0],b.p[1]-24,b.p[2]);scene.add(text);return {header,portrait,canvas,t}})
 for(const a of SHOW_AREAS)plane(a.p,6,1.5,SHOW_ATLAS,showUv(a.tile))
 function setBadge(el:HTMLElement,tile:number){el.style.backgroundImage=`url(/${SHOW_ATLAS})`;el.style.backgroundSize='200% 800%';el.style.backgroundPosition=`${tile%2*100}% ${Math.floor(tile/2)/7*100}%`}
 window.addEventListener('pagehide',()=>{core.cancel();core.tick();channel.close();ambience.pause();for(const a of audio)a.pause()})
 return {core,get status(){return status},get stage(){return fight.duel??(stageProjection=showStage(status.frame,stageProjection))},get active(){return true},update(dt:number){
  const now=Date.now();core.self.fighter=fight.fighter
  if(fight.duel&&now-lastCapture>=50){lastCapture=now;core.setFrame(events.frame(fight.duel,fight.captureShow(),sounds,now))}
  status=core.tick(now)
  if(status.owner&&status.owner!==core.self.id)watchedAnother=true
  if(status.mine&&!wasMine&&watchedAnother){fight.beginTurn();watchedAnother=false}
  if(wasMine&&!status.mine&&fight.duel){fight.stop();fight.closeMenu()}
  if(status.mine&&pending&&!fight.duel){pending=false;fight.start()}
  wasMine=status.mine
  if(status.owner&&!status.mine&&fight.selecting)fight.closeMenu()
  if(!status.mine){const f=status.frame;remote.update(f?f.sprites:status.owner?[]:attract.sample(status.fighter,dt),f?.serial??++serial,dt,!!f&&!status.stale)}else remote.update([],++serial,dt)
  if(status.owner!==source){source=status.owner;lastSound=status.frame?.sounds.at(-1)?.serial??0;moment=status.frame?.momentSerial??-1}
  if(status.frame&&!status.mine&&!status.stale){for(const s of status.frame.sounds)if(s.serial>lastSound){play(s.file,s.volume);lastSound=s.serial}}
  if(fight.muted){for(const a of audio)a.pause();audio.clear()}
  const away=Math.min(1,Math.max(0,(camera.position.distanceTo(new T.Vector3(256,130,-277))-65)/160))
  const ambientGain=fight.muted||fight.selecting||!!fight.duel||document.hidden?0:.055*away
  ambience.volume+=(ambientGain-ambience.volume)*Math.min(1,dt*4)
  if(ambientGain===0&&ambience.volume<.001)ambience.pause()
  else if(audioUnlocked&&ambience.paused&&now-ambientAttempt>2000){ambientAttempt=now;void ambience.play().catch(()=>{})}
  const f=status.frame;if(f&&f.momentSerial!==moment){moment=f.momentSerial;pulseAge=0;if(f.moment==='six'||f.moment==='twelve')play('audio/ui/fighter-select.ogg',.2)}pulseAge+=dt;pulse(pulseAge<.6?Math.sin(Math.PI*pulseAge/.6)*.08:0)
  if(status.cheers>cheers)play('audio/selection/'+(Math.floor(now/1000)%2?'tendai-01.ogg':'ember-dwarf-01.ogg'),.25);cheers=status.cheers
  const key=JSON.stringify([showCaption(status),status.queued,status.queue,status.cheers,core.cheerRemaining(),status.mine,status.ready])
  if(key!==hudKey){hudKey=key;ui.querySelector('#show-status')!.textContent=showCaption(status);ui.querySelector('#show-queue')!.textContent=(status.queued?`YOUR QUEUE POSITION: ${status.queued} · `:'')+(status.queue.length?'UP NEXT: '+status.queue.slice(0,3).join(' → '):'Queue open');ui.querySelector<HTMLMeterElement>('#show-energy')!.value=status.cheers;ui.querySelector<HTMLButtonElement>('#show-cheer')!.textContent=core.cheerRemaining()?`Cheer in ${core.cheerRemaining()}s`:'CHEER!';ui.querySelector<HTMLButtonElement>('#show-cheer')!.disabled=core.cheerRemaining()>0;ui.querySelector<HTMLButtonElement>('#show-join')!.disabled=!status.ready||!!fight.duel;const result=ui.querySelector<HTMLElement>('#show-result')!;result.hidden=!f||!['victory','defeat'].includes(f.phase);result.textContent=f?`${f.phase==='victory'?'VICTORY':'TRY AGAIN'} · ${FIGHTER_CARDS[f.fighter].name}\n${VICTORY_LINES[f.fighter]}\n${f.elapsed.toFixed(1)} seconds · Best combo ${f.combo} · Rank ${showRank(f)}`:''}
  const momentTile=f?.moment?({six:4,twelve:5,counter:6,ko:7,victory:3}[f.moment]):null;banner.hidden=momentTile===null||!!fight.duel;if(momentTile!==null)setBadge(banner,momentTile)
  const bk=JSON.stringify([status.owner,status.name,status.fighter,status.queue,status.cheers,Math.floor(f?.elapsed??0),f?.combo,f?.phase,f?.moment,showCountdown(f),status.stale])
  if(bk!==boardKey){boardKey=bk;boards.forEach((b,i)=>{setUv(b.header,showUv(i===1?2:f?.moment?({six:4,twelve:5,counter:6,ko:7,victory:3}[f.moment]):status.owner?1:0));const fighter=f?.fighter??status.fighter,u=portraitUvs(fighter);(b.portrait.material as T.MeshBasicMaterial).map=texture('art/fighter-select-v1/'+portraitFile(fighter)+'.png');setUv(b.portrait,[u[0],0,u[4],1]);const count=showCountdown(f);if(!i&&count){(b.portrait.material as T.MeshBasicMaterial).map=texture('art/countdown/'+count+'.png');setUv(b.portrait,[0,0,1,1])}b.portrait.scale.set(1,count==='fight'&&!i?.5:1,1);const c=b.canvas.getContext('2d')!;c.clearRect(0,0,768,384);c.fillStyle='#171222';c.fillRect(0,0,768,384);c.strokeStyle='#d3a555';c.lineWidth=8;c.strokeRect(5,5,758,374);c.textAlign='center';c.fillStyle='#fff1c6';c.font='bold 28px Arial';const lines=(i===0?showCaption(status):`UP NEXT\n${status.queue.slice(0,3).join('\n')||'TAKE THE THRONE'}\n${status.audience} IN THE THEATER\n${status.cheers>=100?"THE HOUSE IS ROARING!":"CROWD "+status.cheers+"%"}`).split('\n');lines.forEach((line,j)=>c.fillText(line,384,55+j*55,716));b.t.needsUpdate=true})}
  for(const m of graphicPlanes)m.visible=textureReady((m.material as T.MeshBasicMaterial).map)
  const p=camera.position,area=SHOW_AREAS.find(a=>Math.hypot(p.x-a.p[0],p.y-a.p[1],p.z+a.p[2])<25);label.hidden=!area;if(area){setBadge(label,area.tile);label.setAttribute('aria-label',area.name)}
 },snapshot:()=>({...status,wireValid:!!decodeShowPeer(JSON.stringify(core.self)),spriteCount:remote.group.children.filter(c=>c.visible).length,bytes:JSON.stringify(core.self).length})}
}
