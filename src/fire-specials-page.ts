import {drawDetail} from './detail-canvas'
import {createThroneDuel} from './throne-duel'
import {stepCombat,NO_INPUT,moveFor,type PilotInput} from '../vendor/ruwa/src/combat/runtime'
import {createDwarfChainHud} from './dwarf-chain-browser'
import {PlayableArt,playerCell,playerSheet} from './playable-fighter'
import {CurtainSpriteSelector,fightSpriteSheets} from './cast-sprites'
import {throwTransform} from './paired-throw-art'
import {duelEffects,combatEventSounds,duelAudioFile} from './duel-feedback'
import {updateFireReactions} from './fire-reaction'
import {dwarfArt} from './dwarf-fighter-art'
import {art} from './art'
const $=(id:string)=>document.getElementById(id)!
const canvas=$('stage') as HTMLCanvasElement,ctx=canvas.getContext('2d')!,images=new Map<string,HTMLImageElement>()
let d=createThroneDuel(true,'run',0,'ember-dwarf'),hero=new PlayableArt(),enemy=new CurtainSpriteSelector(),dir:1|-1=1,tick=0,paused=false,sound=false,serial=0,acc=0,last=performance.now(),ready=false,chainNext=0
const reviewPanel=canvas.parentElement!;reviewPanel.style.position='relative';const chainHud=createDwarfChainHud(reviewPanel)
const mode=()=>($('move') as HTMLSelectElement).value
function reset(){
 d=createThroneDuel(true,'run',0,mode()==='fireball'?'tendai':'ember-dwarf');d.phase='fighting';d.encounter=Number(($('enemy') as HTMLSelectElement).value) as 1|2|3;d.combat.comboSlowdown=0;d.combat.width=400
 const [h,e]=d.combat.fighters;h.x=dir===1?120:280;e.x=h.x+dir*(mode()==='chain'?40:mode()==='plant'||mode()==='ko'?44:mode()==='ram'?100:mode()==='breath'?105:145);h.facing=dir;e.facing=-dir as 1|-1;e.grappleStyle=(['curtain-rigger','counterweight-rigger','midnight-marionette'] as const)[d.encounter-1];e.hp=mode()==='ko'?1:240;e.maxHp=240
 hero=new PlayableArt();enemy=new CurtainSpriteSelector();tick=0;serial=0;acc=0;chainNext=0
}
function cue(){for(const e of combatEventSounds(d.combat.events.filter(e=>e.id>serial),400,d.encounter,d.fighter==='ember-dwarf'))if(sound){const a=new Audio('/audio/duel/'+duelAudioFile(e.file??e.name));a.volume=e.volume;void a.play().catch(()=>{})}serial=d.combat.eventSerial}
function step(){
 if(tick>(mode()==='chain'?650:245)){reset();return}
 const frozen=d.combat.hitStop>0
 const h=d.combat.fighters[0],a=h.attack
 let input:Partial<PilotInput>=tick===20?mode()==='plant'?{down:true,uppercut:true}:mode()==='molotov'?{palm:true}:mode()==='ko'?{lp:true}:mode()==='ram'?{x:dir,uppercut:true}:mode()==='breath'?{x:-dir,uppercut:true}:mode()==='chain'?{uppercut:true}:{fireball:true}:{}
 if(mode()==='chain'&&!frozen&&a?.confirmed&&a.frame>=moveFor(h,a.move).startup+moveFor(h,a.move).active&&chainNext<5){input=[{hp:true},{lp:true},{lk:true},{lp:true},{x:dir,uppercut:true}][chainNext++]}
 const pair=d.combat.dwarfAerial
 if(mode()==='chain'&&pair&&!frozen){if(pair.stage==='launch'&&pair.t>8&&!h.previous.uppercut)input={uppercut:true};else if(pair.stage==='wait'&&!h.previous.lp)input={lp:true}}
 stepCombat(d.combat,{0:{...NO_INPUT,...input},2:{...NO_INPUT}})
 updateFireReactions(d,frozen);hero.sample(d.combat.fighters[0],d.combat.frame,frozen);enemy.sample(d);cue();tick++
}
const Z=2.3,FLOOR=540,origin=110
function imageCell(path:string,c:{x:number;y:number;w:number;h:number},x:number,y:number,w:number,h:number,angle=0,flip=false,opacity=1){
 const im=images.get(path);if(!im)return
 ctx.save();ctx.translate(origin+x*Z,FLOOR-y*Z);ctx.rotate(-angle);ctx.scale(flip?-1:1,1);ctx.globalAlpha=opacity;drawDetail(ctx,im,c.x,c.y,c.w,c.h,-w*Z/2,-h*Z/2,w*Z,h*Z);ctx.restore()
}
function render(){
 chainHud(d)
 ctx.clearRect(0,0,1280,620);ctx.strokeStyle='#856d50';ctx.beginPath();ctx.moveTo(0,FLOOR);ctx.lineTo(1280,FLOOR);ctx.stroke();ctx.imageSmoothingEnabled=false
 const [h,e]=d.combat.fighters,p=hero.sample(h,d.combat.frame,paused||d.combat.hitStop>0)??{clip:'idle',frame:0},cell=playerCell(h,p.clip,p.frame),ec=enemy.sample(d).frame
 for(const [f,c,path] of [[e,ec,'marionette-sprites/'+ec.sheet],[h,cell,playerSheet(h,cell.sheet)]] as const){const t=throwTransform(d.combat,f);imageCell(path,c,t.x,t.y+72,192,192,'angle' in t?t.angle??0:0,t.facing<0)}
 for(const f of duelEffects(d)){
  if(f.cell)imageCell('ember-dwarf-v1/'+f.cell.sheet,f.cell,f.x,f.y,f.w,f.h,f.angle,!!f.flip,f.opacity)
  else if(f.tile!==undefined)imageCell('effects/fire-v3.png',{x:f.tile%4*256,y:Math.floor(f.tile/4)*256,w:256,h:256},f.x,f.y,f.w,f.h,f.angle,!!f.flip,f.opacity)
  else{ctx.fillStyle=f.color;ctx.fillRect(origin+(f.x-f.w/2)*Z,FLOOR-(f.y+f.h/2)*Z,f.w*Z,f.h*Z)}
 }
 $('status').textContent=`${mode()} · frame ${tick} · pose ${p.clip} ${p.frame+1}/10 · target HP ${e.hp} · impact pause ${d.combat.hitStop} · cooldown ${Math.ceil((h.furnaceCooldown??0)/60)}s`
}
for(const id of ['move','enemy'])$(id).onchange=reset
$('mirror').onclick=()=>{dir=dir===1?-1:1;reset()};$('replay').onclick=()=>{sound=true;reset()};$('pause').onclick=()=>{paused=!paused;$('pause').textContent=paused?'Play':'Pause'}
window.addEventListener('keydown',e=>{if(e.code==='Space'){e.preventDefault();sound=true;reset()}})
const paths=[...fightSpriteSheets().map(s=>'marionette-sprites/'+s),...Object.values(art.animations).flatMap(c=>c.frames.map(f=>f.sheet)),...Object.values(dwarfArt.animations).flatMap(c=>c.frames.map(f=>'ember-dwarf-v1/'+f.sheet)),'effects/fire-v3.png']
void Promise.all([...new Set(paths)].map(path=>new Promise<void>((resolve,reject)=>{const im=new Image();im.onload=()=>{images.set(path,im);resolve()};im.onerror=()=>reject(Error(path));im.src='/art/'+(path.startsWith('tendai-unified-')?'tendai-unified-v1/':'')+path}))).then(()=>{ready=true;reset()}).catch(e=>{$('status').textContent=String(e)})
function loop(now:number){acc+=Math.min(.1,(now-last)/1000);last=now;if(ready){while(acc>=1/60){if(!paused)step();acc-=1/60}render()}requestAnimationFrame(loop)}requestAnimationFrame(loop)
Object.assign(window,{fireReview:()=>({ready,tick,mode:mode(),frame:dwarfArt.animations['pocket-furnace'].frames.length,hero:d.combat.fighters[0],enemy:d.combat.fighters[1],pair:d.combat.furnace,aerial:d.combat.dwarfAerial,events:d.combat.events})})
