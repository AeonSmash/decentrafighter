import {drawDetail,loadReviewImages} from './detail-canvas'
import {createGrappleCue} from './grapple-cue-browser'
import {rehearseThrow} from './throw-rehearsal'
import {BrowserDuelAudio} from './duel-audio-browser'
const canvas=document.querySelector<HTMLCanvasElement>('#review')!,ctx=canvas.getContext('2d')!,images=new Map<string,HTMLImageElement>(),audio=new BrowserDuelAudio()
const select=(id:string)=>document.querySelector<HTMLSelectElement>('#'+id)!,scrub=document.querySelector<HTMLInputElement>('#scrub')!,play=document.querySelector<HTMLButtonElement>('#play')!
const showEscape=createGrappleCue(document.querySelector<HTMLElement>('#review-stage')!)
document.querySelector<HTMLElement>('#grapple-escape')!.style.top='8px'
let ready=false,error='',playing=true,tick=0,loops=0,sound=false,lastSound=-1
const simulate=()=>rehearseThrow(select('enemy').value as Parameters<typeof rehearseThrow>[0],select('role').value,Number(select('facing').value) as 1|-1,select('scenario').value,select('mode').value,!new URLSearchParams(location.search).has('legacy'))
let take=simulate()
let loadRevision=0
async function load(){const revision=++loadRevision;scrub.max=String(take.frames.length-1);ready=false;error='';try{await loadReviewImages(take.frames.flatMap(f=>f.cells.map(c=>c.sheet)),images);if(revision===loadRevision)ready=true}catch(e){if(revision===loadRevision)error=String(e)}}
for(const id of ['enemy','role','facing','scenario','mode'])select(id).onchange=()=>{take=simulate();tick=0;loops=0;lastSound=-1;audio.stop();void load()}
play.onclick=()=>{playing=!playing;play.textContent=playing?'Pause':'Play';audio.stop()}
document.querySelector<HTMLButtonElement>('#sound')!.onclick=async()=>{sound=!sound;if(sound)await audio.unlock();else audio.stop();document.querySelector('#sound')!.textContent=sound?'Sound on':'Enable sound'}
scrub.oninput=()=>{tick=Number(scrub.value);playing=false;play.textContent='Play';audio.stop();draw()}
function draw(){
 if(!ready){document.querySelector('#status')!.textContent=error||'Loading current artwork…';return}
 const f=take.frames[Math.floor(tick)],scale=2.5,left=100,ground=450
 showEscape(f.escape)
 ctx.fillStyle='#211b2c';ctx.fillRect(0,0,1100,540);ctx.imageSmoothingEnabled=false;ctx.fillStyle='#46354c';ctx.fillRect(0,ground,1100,90)
 for(const c of f.cells.flatMap(c=>c.parts.map(part=>({...c,part,depth:c.depth+part.depth}))).sort((a,b)=>b.depth-a.depth)){
  const im=images.get(c.sheet);if(!im)continue;ctx.save();ctx.translate(left+c.x*scale,ground-c.y*scale);ctx.scale(c.facing*scale,scale);drawDetail(ctx,im,c.cell.x+c.part.x,c.cell.y+c.part.y,c.part.w,c.part.h,-96+c.ox+c.part.x,-168-c.oy+c.part.y,c.part.w,c.part.h)
  if(document.querySelector<HTMLInputElement>('#guides')!.checked&&'grip' in c.cell){const p=c.cell.grip as {x:number;y:number};ctx.fillStyle='#39ffb0';ctx.beginPath();ctx.arc(p.x,-p.y,2,0,7);ctx.fill()};ctx.restore()
 }
 for(const e of document.querySelector<HTMLInputElement>('#effects')!.checked?f.effects:[]){ctx.save();ctx.translate(left+e.x*scale,ground-e.y*scale);ctx.rotate(-e.angle);ctx.fillStyle=e.color;ctx.fillRect(-e.w*scale/2,-e.h*scale/2,e.w*scale,e.h*scale);ctx.restore()}
 ctx.fillStyle='#ffe1a1';ctx.font='bold 23px system-ui';ctx.fillText(`TENDAI ${f.hp[0]}   /   ${select('enemy').selectedOptions[0].text.toUpperCase()} ${f.hp[1]}`,24,35)
 ctx.font='18px system-ui';ctx.fillText(f.hitStop?'IMPACT':f.grab?.clinch?((f.grab.frame>=32&&f.grab.frame<62)||(f.grab.frame>=84&&f.grab.frame<114)?'BREAK FREE - TAP SHIFT':'GRAB & STRIKE'):f.grab?'PAIRED LIFT':'',24,65)
 scrub.value=String(Math.floor(tick));document.querySelector('#status')!.textContent=error||`Frame ${Math.floor(tick)} / ${take.frames.length-1} · poses ${f.cells.map(c=>c.pose??'guard').join(' / ')} · ${f.hitStop?'impact pause':f.grab?'shared lift clock':'free / recovery'}`
}
void load();let last=performance.now()
function loop(now:number){const dt=Math.min((now-last)/1000,.1);last=now;if(ready&&playing){tick+=dt*60*Number(select('speed').value);if(tick>=take.frames.length){tick%=take.frames.length;loops++;lastSound=-1}if(sound)for(let i=lastSound+1;i<=Math.floor(tick);i++)audio.play(take.frames[i].sounds);lastSound=Math.floor(tick)}draw();requestAnimationFrame(loop)}requestAnimationFrame(loop)
Object.assign(window,{throwSnapshot:()=>({ready,error,loops,tick,playing,events:take.events,frames:take.frames,audio:{ready:audio.ready}})})
