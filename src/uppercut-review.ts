import {drawDetail,preloadDetailImages} from './detail-canvas'
import {art as currentArt,legacyArt} from './art'
import {fightSpriteSheets} from './cast-sprites'
import type {MoveId} from '../vendor/ruwa/src/combat/runtime'
import {rehearseImpact} from './impact-rehearsal'
import {BrowserDuelAudio} from './duel-audio-browser'
import {hypeMoveName,hypeSpecial} from './hype'
const canvas=document.querySelector<HTMLCanvasElement>('#review')!,ctx=canvas.getContext('2d')!,images=new Map<string,HTMLImageElement>(),audio=new BrowserDuelAudio()
const select=(id:string)=>document.querySelector<HTMLSelectElement>('#'+id)!,scrub=document.querySelector<HTMLInputElement>('#scrub')!,play=document.querySelector<HTMLButtonElement>('#play')!
const unified=!new URLSearchParams(location.search).has('legacy')
const art=unified?currentArt:legacyArt
type ReviewFrame={sheet:string;x:number;y:number;w:number;h:number}
let candidate:{animations:Record<string,{frames:ReviewFrame[]}>}
let ready=false,error='',playing=true,tick=0,loops=0,sound=false,lastSound=-1
function chosenMove(){const technique=select('technique').value;return (/^(uppercut|fireball|palm)$/.test(technique)?technique+'-'+select('strength').value:technique) as MoveId}
function simulate(){select('strength').disabled=!/^(uppercut|fireball|palm)$/.test(select('technique').value);select('power').disabled=!hypeSpecial(chosenMove());return rehearseImpact(chosenMove(),Number(select('facing').value) as 1|-1,select('scenario').value,hypeSpecial(chosenMove())&&select('power').value==='hype',Number(select('enemy').value) as 1|2|3,unified)}
let take=simulate()
function reset(){take=simulate();tick=0;loops=0;lastSound=-1;audio.stop()}
for(const id of ['technique','strength','scenario','facing','power','enemy'])select(id).onchange=reset
play.onclick=()=>{playing=!playing;play.textContent=playing?'Pause':'Play';audio.stop()}
document.querySelector<HTMLButtonElement>('#sound')!.onclick=async()=>{sound=!sound;if(sound)await audio.unlock();else audio.stop();document.querySelector('#sound')!.textContent=sound?'Sound on':'Enable sound'}
scrub.oninput=()=>{tick=Number(scrub.value);playing=false;play.textContent='Play';audio.stop();draw()}
async function load(){try{
 const urls=new Set(Object.values(art.animations).flatMap(c=>c.frames.map(f=>'/art/scene/'+f.sheet)))
 if(unified){candidate=await(await fetch('/art/tendai-unified-v1/manifest.json')).json();for(const c of Object.values(candidate.animations))for(const f of c.frames)urls.add('/art/tendai-unified-v1/'+f.sheet)}
 for(const sheet of fightSpriteSheets())urls.add('/art/marionette-sprites/'+sheet)
 await Promise.all([...urls].map(url=>new Promise<void>((resolve,reject)=>{const im=new Image();im.onload=()=>{images.set(url,im);resolve()};im.onerror=()=>reject(Error(url));im.src=url})))
 await preloadDetailImages([...urls].map(url=>url.replace(/^\/art\/(?:scene\/|tendai-unified-v1\/)?/,'')));ready=true
}catch(e){error=String(e)}}
function draw(){
 if(!ready)return
 const f=take.frames[Math.floor(tick)],scale=Math.min(2.4,780/(Math.abs(f.hero.x-f.enemy.x)+192)),left=550-(f.hero.x+f.enemy.x)/2*scale,ground=580
 ctx.fillStyle='#241e2c';ctx.fillRect(0,0,1100,640);ctx.imageSmoothingEnabled=false
 ctx.fillStyle='#312836';ctx.fillRect(0,ground,1100,60);ctx.strokeStyle='#b49260';ctx.beginPath();ctx.moveTo(0,ground);ctx.lineTo(1100,ground);ctx.stroke()
 const drawCell=(url:string,cell:{x:number;y:number;w:number;h:number},x:number,y:number,facing:number,ox=0,oy=0)=>{
  const im=images.get(url);if(!im)return;ctx.save();ctx.translate(left+x*scale,ground-y*scale);ctx.scale(facing*scale,scale);drawDetail(ctx,im,cell.x,cell.y,cell.w,cell.h,-96+ox,-168-oy,192,192);ctx.restore()
 }
 const pose=unified?f.unifiedPose:f.pose
 const hc=unified?candidate.animations[pose.clip].frames[pose.frame]:art.animations[f.pose.clip as keyof typeof art.animations].frames[f.pose.frame]
 drawCell('/art/marionette-sprites/'+f.rigger.frame.sheet,f.rigger.frame,f.enemy.x,f.enemy.y,f.rigger.facing)
 drawCell((unified?'/art/tendai-unified-v1/':'/art/scene/')+hc.sheet,hc,f.hero.x,f.hero.y,f.hero.facing,pose.offsetX,pose.offsetY)
 for(const e of (document.querySelector<HTMLInputElement>('#effects')!.checked?f.effects:[])){ctx.save();ctx.translate(left+e.x*scale,ground-e.y*scale);ctx.rotate(-e.angle);ctx.fillStyle=e.color;ctx.fillRect(-e.w*scale/2,-e.h*scale/2,e.w*scale,e.h*scale);ctx.restore()}
 ctx.fillStyle='#f5cd85';ctx.font='bold 24px system-ui';ctx.fillText(`${f.hits} HIT${f.hits===1?'':'S'}  ·  ${180-f.enemy.hp} DAMAGE${select('power').value==='hype'&&hypeSpecial(chosenMove())?'  ·  '+hypeMoveName(chosenMove()):''}`,32,42)
 ctx.fillStyle='#c6b5d0';ctx.font='16px system-ui';ctx.fillText(chosenMove().startsWith('uppercut')?chosenMove()==='uppercut-hp'&&select('power').value==='hype'?'KNEEL  →  BODY  →  CHIN  →  LIFT  →  PHOENIX FINISH':'KNEEL  →  BODY  →  CHIN  →  AIR FINISH':'CONTACT  →  HOLD  →  RECOIL  →  RECOVER',32,72)
 scrub.value=String(Math.floor(tick));document.querySelector('#status')!.textContent=error||`${select('scenario').selectedOptions[0].text} · ${Math.floor(tick)+1}/160 · ${pose.clip} / pose ${pose.frame}${f.hitStop?' · IMPACT PAUSE':''}`
}
void load();let last=performance.now()
function loop(now:number){const dt=Math.min((now-last)/1000,.1);last=now;if(ready&&playing){tick+=dt*60*Number(select('speed').value);if(tick>=160){tick%=160;loops++;lastSound=-1}const next=Math.floor(tick);if(sound)for(let i=lastSound+1;i<=next;i++)audio.play(take.frames[i].sounds);lastSound=next}draw();requestAnimationFrame(loop)}requestAnimationFrame(loop)
Object.assign(window,{uppercutSnapshot:()=>({ready,error,playing,tick,loops,move:chosenMove(),events:take.events,frames:take.frames.map(f=>({hero:f.hero,enemy:f.enemy,clip:(unified?f.unifiedPose:f.pose).clip,pose:(unified?f.unifiedPose:f.pose).frame,hits:f.hits,sounds:f.sounds,receiver:{clip:f.rigger.clip,pose:f.rigger.frame.pose,impact:f.impact},hitStop:f.hitStop,actionFrame:f.actionFrame})),audio:{ready:audio.ready,played:audio.played,error:audio.error}})})
