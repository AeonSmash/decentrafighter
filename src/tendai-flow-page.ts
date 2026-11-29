import {drawDetail,preloadDetailImages} from './detail-canvas'
import {art} from './art'
import {tendaiFlow,tendaiWalkFlow,tendaiReactionFlow,type FlowMove} from './tendai-flow-review'
import type {MoveId} from '../vendor/ruwa/src/combat/runtime'
const canvas=document.querySelector<HTMLCanvasElement>('#flow')!,ctx=canvas.getContext('2d')!,images=new Map<string,HTMLImageElement>()
const scrub=document.querySelector<HTMLInputElement>('#scrub')!,play=document.querySelector<HTMLButtonElement>('#play')!
let move:FlowMove=new URLSearchParams(location.search).has('walk')?'walk-cycle':'lk',direction:1|-1=1,frames=[tendaiWalkFlow(1),tendaiWalkFlow(-1)],tick=0,playing=true,ready=false,loops=0,error=''
function reset(){const reaction=['low-block','knockdown-cycle','landing-cycle'].includes(move);frames=move==='walk-cycle'?[tendaiWalkFlow(1),tendaiWalkFlow(-1)]:reaction?[tendaiReactionFlow(move,1),tendaiReactionFlow(move,-1)]:[tendaiFlow(move as MoveId,1,direction),tendaiFlow(move as MoveId,-1,direction)];tick=0;loops=0;playing=true;play.textContent='Pause';scrub.max=String(frames[0].length-1);document.querySelector<HTMLSelectElement>('#entry')!.disabled=move==='walk-cycle'||reaction}
document.querySelector<HTMLSelectElement>('#move')!.onchange=e=>{move=(e.target as HTMLSelectElement).value as FlowMove;reset()}
document.querySelector<HTMLSelectElement>('#entry')!.onchange=e=>{direction=Number((e.target as HTMLSelectElement).value) as 1|-1;reset()}
play.onclick=()=>{playing=!playing;play.textContent=playing?'Pause':'Play'}
scrub.oninput=()=>{playing=false;play.textContent='Play';tick=Number(scrub.value)}
async function load(){try{const urls=new Set(Object.values(art.animations).flatMap(c=>c.frames.map(f=>f.sheet)));await Promise.all([...urls].map(url=>new Promise<void>((resolve,reject)=>{const im=new Image();im.onload=()=>{images.set(url,im);resolve()};im.onerror=()=>reject(Error(url));im.src='/art/scene/'+url})));await preloadDetailImages([...urls]);ready=true}catch(e){error=String(e)}}
function draw(){
 ctx.fillStyle='#241e2c';ctx.fillRect(0,0,1100,520);ctx.imageSmoothingEnabled=false
 ctx.strokeStyle='#a28b6a';ctx.beginPath();ctx.moveTo(15,421);ctx.lineTo(1085,421);ctx.stroke()
 frames.forEach((list,i)=>{const f=list[Math.floor(tick)],s=f.selection,cell=art.animations[s.clip as keyof typeof art.animations].frames[s.frame],im=images.get(cell.sheet);if(!im)return
  const facing=i===0?1:-1,track=['walk-cycle','low-block','knockdown-cycle','landing-cycle'].includes(move),x=track?275+i*550:220+i*650+f.x*2.6
  if(move==='walk-cycle'){
   ctx.save();ctx.beginPath();ctx.rect(i*550+15,0,520,450);ctx.clip();ctx.strokeStyle='#64536f'
   for(let world=-600;world<=800;world+=40){const sx=x+(world-f.x)*2.6;ctx.beginPath();ctx.moveTo(sx,410);ctx.lineTo(sx,438);ctx.stroke()}
   ctx.restore()
  }
  ctx.save();ctx.translate(x,420-(f.y??0)*2.6);ctx.scale(facing*2.6,2.6);drawDetail(ctx,im,cell.x,cell.y,cell.w,cell.h,-96+s.offsetX,-168-s.offsetY,192,192);ctx.restore()
  ctx.fillStyle=f.active?'#ffce77':'#c8b7d0';ctx.font='18px system-ui';ctx.textAlign='center';ctx.fillText(f.phase,275+i*550,470)
 });scrub.value=String(Math.floor(tick));document.querySelector('#status')!.textContent=error||`${move.toUpperCase()} · ${Math.floor(tick)+1}/${frames[0].length} · ${frames[0][Math.floor(tick)].phase}`
}
document.querySelector<HTMLSelectElement>('#move')!.value=move
reset();void load();let last=performance.now()
function loop(now:number){const dt=Math.min((now-last)/1000,.1);last=now;if(ready&&playing){tick+=dt*60*Number(document.querySelector<HTMLSelectElement>('#speed')!.value);if(tick>=frames[0].length){loops+=Math.floor(tick/frames[0].length);tick%=frames[0].length}}draw();requestAnimationFrame(loop)}requestAnimationFrame(loop)
Object.assign(window,{tendaiFlowSnapshot:()=>({ready,error,move,direction,tick,loops,playing,contactTick:frames[0].findIndex(f=>f.active),frames:frames.map(f=>f[Math.floor(tick)])})})
