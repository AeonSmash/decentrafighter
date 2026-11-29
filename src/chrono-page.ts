import {drawDetail,preloadDetailImages} from './detail-canvas'
import {FIGHTER_KEYS} from './fighter-controls'
import {createThroneDuel} from './throne-duel'
import {ChronoLive,chronoSheets,chronoArt,chronoGuide,chronoChainCue} from './chrono-live'
import {CurtainSpriteSelector,fightSpriteSheets} from './cast-sprites'
import {stepCombat,NO_INPUT,type PilotInput,type PressAction} from '../vendor/ruwa/src/combat/runtime'
import {combatEventSounds,duelAudioFile,duelEffects} from './duel-feedback'
import {chronoEffects} from './chrono-effects'
import {throwTransform} from './paired-throw-art'
import type {RiseSprite} from './ontherise-live'
const canvas=document.querySelector<HTMLCanvasElement>('#stage')!,ctx=canvas.getContext('2d')!,cue=document.querySelector('#cue')!,status=document.querySelector('#status')!
const pictures=new Map<string,HTMLImageElement>(),errors:string[]=[],played:string[]=[],held=new Set<string>()
const taps=new Set<PressAction>()
const actions=Object.fromEntries(Object.entries(FIGHTER_KEYS).filter(([,a])=>!['left','right','down'].includes(a))) as Record<string,PressAction>
let ready=false,dir:1|-1=1,d=createThroneDuel(true,'run',0,'chrono-t'),live=new ChronoLive(),cast=new CurtainSpriteSelector(),pending:Partial<PilotInput>={},serial=0,ticks=0,sound=false,chain=false,paused=false
let preview:{clip:keyof typeof chronoArt.clips;tick:number}|undefined
function reset(gap=64){
 d=createThroneDuel(true,'run',0,'chrono-t');d.phase='fighting';d.encounter=Number(document.querySelector<HTMLSelectElement>('#enemy')!.value) as 1|2|3;d.combat.width=440
 const [h,e]=d.combat.fighters;h.x=dir===1?160:280;e.x=h.x+dir*gap;h.facing=dir;e.facing=-dir as 1|-1;e.grappleStyle=(['curtain-rigger','counterweight-rigger','midnight-marionette'] as const)[d.encounter-1];e.maxHp=e.hp=1000
 live=new ChronoLive();cast=new CurtainSpriteSelector();serial=0;ticks=0;chain=false;pending={};preview=undefined;held.clear();taps.clear();played.length=0
}
const moves:{label:string;input?:Partial<PilotInput>;gap?:number;clip?:keyof typeof chronoArt.clips}[]=[
 {label:'Jab',input:{lp:true}},{label:'Rear cross',input:{hp:true}},{label:'Front kick',input:{lk:true}},{label:'Turning kick',input:{hk:true}},
 {label:'Crouch jab',input:{down:true,lp:true}},{label:'Crouch cross',input:{down:true,hp:true}},{label:'Low kick',input:{down:true,lk:true}},{label:'Heel sweep',input:{down:true,hk:true}},
 {label:'Warp Strike',input:{x:1,uppercut:true},gap:100},{label:'Time Stop',input:{x:-1,uppercut:true},gap:60},{label:'Meteor Bomb',input:{down:true,uppercut:true},gap:150},{label:'Wonder Wall',input:{fireball:true},gap:86},
 {label:'Chrono Cascade',input:{uppercut:true},gap:56},{label:'Grab',input:{grab:true},gap:40},
 ...(['idle','advance','retreat','crouch','block-high','block-low','jump','hit-body','hit-head','knockdown','get-up','air-kick','air-punch','throw','victory'] as const).map(clip=>({label:'View '+clip,clip}))]
for(const m of moves){const b=document.createElement('button');b.textContent=m.label;b.onclick=()=>{reset(m.gap??64);if(m.input)pending={...m.input,x:(m.input.x??0)*dir};if(m.clip)preview={clip:m.clip,tick:0};canvas.focus()};document.querySelector('#moves')!.append(b)}
document.querySelector('#guide')!.innerHTML=chronoGuide(false).map(s=>`<p>${s}</p>`).join('')
document.querySelector<HTMLButtonElement>('#reset')!.onclick=()=>reset()
document.querySelector<HTMLButtonElement>('#mirror')!.onclick=()=>{dir=dir===1?-1:1;reset()}
document.querySelector<HTMLSelectElement>('#enemy')!.onchange=()=>reset()
document.querySelector<HTMLButtonElement>('#sound')!.onclick=e=>{sound=!sound;(e.target as HTMLElement).textContent='Sound: '+(sound?'on':'off')}
window.addEventListener('keydown',e=>{if(document.activeElement!==canvas)return;if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();if(e.code==='KeyP'&&!e.repeat){paused=!paused;held.clear();taps.clear();return}if(!paused&&!e.repeat&&actions[e.code])taps.add(actions[e.code]);held.add(e.code);preview=undefined})
window.addEventListener('keyup',e=>held.delete(e.code));window.addEventListener('blur',()=>{held.clear();taps.clear()})
const pressed=(...codes:string[])=>codes.some(c=>held.has(c))
function step(){
 if(!ready||paused)return
 if(preview){preview.tick++;return}
 const i:PilotInput={...NO_INPUT,x:(pressed('KeyD','ArrowRight')?1:0)-(pressed('KeyA','ArrowLeft')?1:0),down:pressed('KeyS','ArrowDown'),jump:pressed('KeyW','ArrowUp'),lp:pressed('KeyJ','Digit1'),hp:pressed('KeyK','Digit2'),lk:pressed('KeyE','KeyU'),hk:pressed('KeyI','KeyF'),uppercut:pressed('Space','KeyQ'),fireball:pressed('Digit3'),palm:pressed('KeyL','Digit4'),grab:pressed('ShiftLeft','ShiftRight'),...pending};pending={}
 i.presses=[...taps];for(const key of taps)i[key]=true;taps.clear()
 const response=document.querySelector<HTMLSelectElement>('#response')!.value,e=d.combat.fighters[1]
 stepCombat(d.combat,{0:i,2:{...NO_INPUT,x:response==='block'?dir:0,down:response==='crouch',lp:response==='interrupt'&&ticks===2}});ticks++
 live.sample(d);cast.sample(d)
 const events=d.combat.events.filter(x=>x.id>serial);serial=d.combat.eventSerial
 if(sound)for(const s of combatEventSounds(events,440,d.encounter,false,false,true)){const file=duelAudioFile(s.file??s.name),audio=new Audio('/audio/duel/'+file);audio.volume=s.volume*.7;played.push(file);void audio.play().catch(e=>errors.push(String(e)))}
}
function sprite(p:RiseSprite){const im=pictures.get(p.path);if(!im)return;ctx.save();ctx.translate(40+p.x*2.25,500-p.y*2.25);ctx.scale(p.facing,1);ctx.rotate(-p.angle);const k=(p.pixelScale??1)*2.25;ctx.imageSmoothingEnabled=!!p.pixelScale;drawDetail(ctx,im,p.cell.x,p.cell.y,p.cell.w,p.cell.h,-(p.rootX??96)*k,-p.rootY*k,p.cell.w*k,p.cell.h*k);ctx.restore()}
function draw(){
 ctx.clearRect(0,0,1080,560);ctx.fillStyle='#241d31';ctx.fillRect(0,0,1080,560);ctx.strokeStyle='#806b91';ctx.beginPath();ctx.moveTo(0,500);ctx.lineTo(1080,500);ctx.stroke()
 if(!ready)return
 const v=live.sample(d)!,e=d.combat.fighters[1],p=cast.sample(d),place=throwTransform(d.combat,e)
 let hero=v.hero
 if(preview){const cell=chronoArt.clips[preview.clip][Math.floor(preview.tick/6)%10];hero={...hero,cell,rootX:cell.rootX,rootY:cell.rootY,path:'chrono-t-v1/'+cell.sheet,width:chronoSheets[('chrono-t-v1/'+cell.sheet) as keyof typeof chronoSheets].width,height:chronoSheets[('chrono-t-v1/'+cell.sheet) as keyof typeof chronoSheets].height}}
 const enemy=v.enemy??{cell:p.frame,path:'marionette-sprites/'+p.frame.sheet,x:place.x,y:place.y,facing:p.facing,rootY:168,depth:1,angle:0,width:1024,height:1024}
 if(v.enemyDepth>0){sprite(enemy);sprite(hero)}else{sprite(hero);sprite(enemy)}
 for(const f of duelEffects(d)){
  ctx.save();ctx.translate(40+f.x*2.25,500-f.y*2.25);ctx.rotate(-f.angle);ctx.globalAlpha=f.opacity??1
  if(f.cell){const im=pictures.get(f.path!);if(im){ctx.scale(f.flip?-1:1,1);drawDetail(ctx,im,f.cell.x,f.cell.y,f.cell.w,f.cell.h,-f.w*1.125,-f.h*1.125,f.w*2.25,f.h*2.25)}}else{ctx.fillStyle=f.color;ctx.fillRect(-f.w*1.125,-f.h*1.125,f.w*2.25,f.h*2.25)}ctx.restore()
 }
 const c=chronoChainCue(d);cue.textContent=c?`${c.count} HITS · ${c.title}`:e.timeFrozen?'TIME STOPPED — MOVE IN & STRIKE':preview?'Animation review: '+preview.clip:'SPACE + direction for specials · P pauses'
 status.textContent=`${1000-e.hp} damage · ${d.combat.events.filter(e=>e.kind==='hit'&&e.actor===0).length} contacts · ${d.combat.hitStop?'IMPACT PAUSE':'ready'} · ${errors.length?'Audio errors: '+errors.length:''}`
}
let previous=performance.now(),acc=0
function frame(now:number){acc+=Math.min(.1,(now-previous)/1000);previous=now;while(acc>=1/60){step();acc-=1/60}draw();requestAnimationFrame(frame)}
void Promise.all([...Object.keys(chronoSheets),...fightSpriteSheets().map(s=>'marionette-sprites/'+s)].map(path=>new Promise<void>((resolve,reject)=>{const im=new Image();im.onload=()=>{pictures.set(path,im);resolve()};im.onerror=()=>reject(new Error(path));im.src='/art/'+path}))).then(()=>preloadDetailImages(fightSpriteSheets().map(s=>'marionette-sprites/'+s))).then(()=>{ready=true;reset();requestAnimationFrame(frame)}).catch(e=>{errors.push(String(e));cue.textContent='Artwork load failed: '+e})
Object.assign(window,{chronoReview:()=>({ready,hero:d.combat.fighters[0],enemy:d.combat.fighters[1],sprite:live.sample(d),enemySprite:cast.sample(d),hitStop:d.combat.hitStop,events:d.combat.events,grab:d.combat.grab,pair:d.combat.twinPair,cue:chronoChainCue(d),effects:chronoEffects(d),errors,played,preview}),chronoReviewReset:reset})
