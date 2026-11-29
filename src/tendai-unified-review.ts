import {drawDetail} from './detail-canvas'
type Frame={sheet:string;x:number;y:number;w:number;h:number;durationMs:number}
type Clip={frames:Frame[];durationMs:number;loop:boolean;status:string}
type Manifest={animations:Record<string,Clip>;pending:string[];counts:{builtClips:number;requiredClips:number;uniqueDrawings:number;atlases:number}}
const select=document.querySelector<HTMLSelectElement>('#clip')!,canvas=document.querySelector<HTMLCanvasElement>('#stage')!,ctx=canvas.getContext('2d')!,scrub=document.querySelector<HTMLInputElement>('#scrub')!,button=document.querySelector<HTMLButtonElement>('#play')!
const images=new Map<string,HTMLImageElement>();let manifest:Manifest,playing=true,elapsed=0,index=0,loops=0,ready=false,error=''
const speed=()=>Number(document.querySelector<HTMLSelectElement>('#speed')!.value),facing=()=>Number(document.querySelector<HTMLSelectElement>('#facing')!.value)
function reset(){elapsed=0;index=0;loops=0;draw()}
select.onchange=reset;button.onclick=()=>{playing=!playing;button.textContent=playing?'Pause':'Play'}
scrub.oninput=()=>{playing=false;button.textContent='Play';index=Number(scrub.value);draw()}
function draw(){
 if(!ready)return
 const clip=manifest.animations[select.value],f=clip.frames[index];ctx.clearRect(0,0,1280,640);ctx.imageSmoothingEnabled=false
 const floor=390,root=640,scale=3
 if(document.querySelector<HTMLInputElement>('#guides')!.checked){ctx.strokeStyle='#b49d6c';ctx.beginPath();ctx.moveTo(0,floor);ctx.lineTo(1280,floor);ctx.moveTo(root,0);ctx.lineTo(root,420);ctx.stroke()}
 ctx.save();ctx.translate(root,floor);ctx.scale(facing()*scale,scale);drawDetail(ctx,images.get(f.sheet)!,f.x,f.y,f.w,f.h,-96,-168,192,192);ctx.restore()
 for(let n=0;n<10;n++){const cell=clip.frames[n],x=32+n*124;drawDetail(ctx,images.get(cell.sheet)!,cell.x,cell.y,192,192,x,430,120,120);ctx.strokeStyle=n===index?'#f3ce59':'#51445f';ctx.strokeRect(x,430,120,120);ctx.fillStyle='#f3ead7';ctx.font='16px system-ui';ctx.fillText(String(n+1),x+48,580)}
 document.querySelector('#frame')!.textContent=`${select.value} · frame ${index+1}/10 · ${Math.round(clip.durationMs)} ms · ${clip.status}`;scrub.value=String(index)
}
async function load(){try{
 manifest=await(await fetch('/art/tendai-unified-v1/manifest.json')).json()
 for(const name of Object.keys(manifest.animations)){const o=document.createElement('option');o.value=name;o.textContent=name;select.append(o)}
 const sheets=new Set(Object.values(manifest.animations).flatMap(c=>c.frames.map(f=>f.sheet)))
 await Promise.all([...sheets].map(sheet=>new Promise<void>((resolve,reject)=>{const im=new Image();im.onload=()=>{images.set(sheet,im);resolve()};im.onerror=()=>reject(Error(sheet));im.src='/art/tendai-unified-v1/'+sheet})))
 document.querySelector('#status')!.textContent=`${manifest.counts.builtClips}/${manifest.counts.requiredClips} clips · ${manifest.counts.uniqueDrawings} drawings · 10 frames per clip`
 document.querySelector('#pending')!.textContent=manifest.pending.length?'Still pending: '+manifest.pending.join(', '):'Complete library. This sheet viewer uses equal exposures; combat rehearsals use the actual startup, contact holds and recovery timing.'
 ready=true;draw()
}catch(e){error=String(e);document.querySelector('#status')!.textContent=error}}
let last=performance.now();function animate(now:number){const dt=Math.min(100,now-last);last=now;if(ready&&playing){const c=manifest.animations[select.value];elapsed+=dt*speed();if(elapsed>=c.durationMs){elapsed%=c.durationMs;loops++}let end=0;index=c.frames.findIndex(f=>{end+=f.durationMs;return elapsed<end});index=Math.max(0,index);draw()}requestAnimationFrame(animate)}
Object.assign(window,{tendaiUnifiedSnapshot:()=>({ready,error,clip:select.value,index,loops,counts:manifest?.counts})});void load();requestAnimationFrame(animate)
