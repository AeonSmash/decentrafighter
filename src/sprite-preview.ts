import {drawDetail,preloadDetailImages} from './detail-canvas'
import {castSprites,spriteClips,type SpriteCharacter,type CastSpriteFrame} from './cast-sprites'
import {art} from './art'
import {transitionReview} from './cast-transition-review'
import {counterweightClips} from './counterweight-motion'
import {marionetteClips} from './marionette-motion'
import type {CastSpriteClip} from './cast-sprites'
const attackReview=new URLSearchParams(location.search).has('attacks')
const legacyReview=new URLSearchParams(location.search).has('legacy')
let before:Partial<Record<SpriteCharacter,Record<string,CastSpriteClip>>>={}
const liveNames:Record<SpriteCharacter,string[]>={'curtain-rigger':['Jab','Sweep','Lunge'],'counterweight-rigger':['Drop','Floorbreaker'],'midnight-marionette':['Cut','Slam','Scythe']}
const liveClips=(id:SpriteCharacter):Record<string,CastSpriteClip>=>id==='curtain-rigger'?spriteClips(id):id==='counterweight-rigger'?counterweightClips:marionetteClips
function sampleClip(c:CastSpriteClip,time:number){let t=Math.floor(time)%c.duration;for(const f of c.frames){if(t<f.ticks)return f;t-=f.ticks}return c.frames.at(-1)!}
const currentClips=(id:SpriteCharacter)=>legacyReview?spriteClips(id):liveClips(id)
const currentFrame=(id:SpriteCharacter,name:string,time:number)=>sampleClip(currentClips(id)[name],time)
const $=<T extends HTMLElement>(id:string)=>document.getElementById(id) as T
const canvas=$<HTMLCanvasElement>('stage'),ctx=canvas.getContext('2d')!,images=new Map<string,HTMLImageElement>()
const ids=Object.keys(castSprites.characters) as SpriteCharacter[]
let selected:SpriteCharacter='curtain-rigger',clip='Idle',tick=0,clock=0,playing=true,facing=-1,ready=false,error='',loops=0
const idle=(id:SpriteCharacter)=>legacyReview&&id==='midnight-marionette'?'Idle_Hover':'Idle'
const flow=()=>selected==='curtain-rigger'&&clip==='Flow_Test'
const duration=()=>flow()?transitionReview.length:currentClips(selected)[clip].duration
const flowFrame=()=>transitionReview[Math.floor(tick)%transitionReview.length]
function choose(){const names=attackReview?[...liveNames[selected]]:Object.keys(currentClips(selected));if(!attackReview&&selected==='curtain-rigger')names.push('Flow_Test');$<HTMLSelectElement>('clip').replaceChildren(...names.map(n=>new Option(n==='Flow_Test'?'Walk → attack → guard':n.replaceAll('_',' '),n)));clip=attackReview?names[0]:idle(selected);$<HTMLSelectElement>('clip').value=clip;reset()}
function reset(){tick=0;loops=0;$<HTMLInputElement>('scrub').max=String(duration()-1)}
function pause(){playing=false;$('play').textContent='Play'}
$<HTMLSelectElement>('character').onchange=e=>{selected=(e.target as HTMLSelectElement).value as SpriteCharacter;choose()}
$<HTMLSelectElement>('clip').onchange=e=>{clip=(e.target as HTMLSelectElement).value;reset()}
$('play').onclick=()=>{playing=!playing;$('play').textContent=playing?'Pause':'Play'}
$('flip').onclick=()=>{facing*=-1}
$('step').onclick=()=>{pause();tick=(Math.floor(tick)+1)%duration()}
$<HTMLInputElement>('scrub').oninput=e=>{pause();tick=Number((e.target as HTMLInputElement).value)}
function draw(frame:Pick<CastSpriteFrame,'sheet'|'x'|'y'|'w'|'h'>,prefix:string,x:number,flip:number,detail=true){const image=images.get(prefix+frame.sheet);if(!image)return;ctx.save();ctx.translate(x,404);ctx.scale(flip*2.25,2.25);if(detail)drawDetail(ctx,image,frame.x,frame.y,frame.w,frame.h,-96,-168,192,192);else ctx.drawImage(image,frame.x,frame.y,frame.w,frame.h,-96,-168,192,192);ctx.restore()}
function previousFrame(id:SpriteCharacter,name:string,time:number){return before[id]?.[name]?sampleClip(before[id]![name],time):currentFrame(id,name,time)}
function guide(x:number){if(!$<HTMLInputElement>('guides').checked)return;ctx.strokeStyle='#69bbbe';ctx.setLineDash([4,6]);ctx.beginPath();ctx.moveTo(x,70);ctx.lineTo(x,420);ctx.stroke();ctx.setLineDash([]);ctx.fillStyle='#69bbbe';ctx.fillRect(x-3,401,6,6)}
function render(){
 if(!ready){$('status').textContent=error||'Loading current enemy artwork…';return}
 const comparing=$<HTMLInputElement>('compare').checked,compact=canvas.clientWidth<600,width=compact&&!comparing?560:1120;if(canvas.width!==width)canvas.width=width
 ctx.imageSmoothingEnabled=false;ctx.fillStyle='#211c29';ctx.fillRect(0,0,width,490);ctx.strokeStyle='#7e5e48';ctx.beginPath();ctx.moveTo(20,405);ctx.lineTo(width-20,405);ctx.stroke();ctx.textAlign='center'
 const hero=art.animations.idle.frames[Math.floor(clock/9)%art.animations.idle.frames.length];draw(hero,'/art/scene/',140,1);guide(140)
 ctx.font='17px Georgia';ctx.fillStyle='#eadcc6';ctx.fillText('Tendai',140,444)
 if(comparing){
  draw(flow()?flowFrame().raw:previousFrame(selected,clip,tick),'/art/marionette-sprites/',530,facing,flow());guide(530)
  draw(flow()?flowFrame().frame:currentFrame(selected,clip,tick),'/art/marionette-sprites/',890,facing);guide(890)
  ctx.font='17px Georgia';ctx.fillStyle='#b7a5b8';ctx.fillText(flow()?'Direct switches':attackReview||legacyReview?'Archived comparison':'Previous resolution',530,444);ctx.fillStyle='#f5cc80';ctx.fillText(flow()?'Connected transitions':'Current source detail',890,444);ctx.font='12px system-ui';ctx.fillText(flow()?flowFrame().phase:clip.replaceAll('_',' '),890,465)
 }else (compact?[selected]:ids).forEach((id,i)=>{const active=id===selected,x=420+i*280;const current=active?clip:idle(id);draw(active&&flow()?flowFrame().frame:currentFrame(id,current,active?tick:clock),'/art/marionette-sprites/',x,facing);guide(x);ctx.fillStyle=active?'#f5cc80':'#b7a5b8';ctx.font='17px Georgia';ctx.fillText(id.replaceAll('-',' '),x,444);ctx.font='12px system-ui';ctx.fillText(active&&flow()?flowFrame().phase:current.replaceAll('_',' '),x,465)})
 $<HTMLInputElement>('scrub').value=String(Math.floor(tick));$('status').textContent=ready?`${flow()?flowFrame().phase:clip.replaceAll('_',' ')} · tick ${Math.floor(tick)} / ${duration()} · ${castSprites.characters[selected].poses} selected poses`:'Loading sprite sheets…'
}
async function load(){try{
 if(attackReview){const [base,weight,master]=await Promise.all([import('../assets/animations/cast-attack-inbetweens-v1/baseline-base.json'),import('../assets/animations/cast-attack-inbetweens-v1/baseline-counterweight.json'),import('../assets/animations/cast-attack-inbetweens-v1/baseline-marionette.json')]);before={'curtain-rigger':base.default.characters['curtain-rigger'].animations,'counterweight-rigger':weight.default.animations,'midnight-marionette':master.default.animations}}
 else if(legacyReview){const old=(await import('../assets/animations/marionette-sprites-v1/manifest.json')).default;for(const id of ids)before[id]=old.characters[id].animations}
 const urls=new Set<string>();for(const id of ids)for(const c of [...Object.values(currentClips(id)),...Object.values(before[id]??{})])for(const f of c.frames)urls.add('/art/marionette-sprites/'+f.sheet)
 for(const f of art.animations.idle.frames)urls.add('/art/scene/'+f.sheet)
 await Promise.all([...urls].map(url=>new Promise<void>((resolve,reject)=>{const image=new Image();image.onload=async()=>{try{await image.decode();images.set(url,image);resolve()}catch(e){reject(e)}};image.onerror=()=>reject(new Error('Cannot load '+url));image.src=url})))
 await preloadDetailImages([...urls].map(url=>url.replace(/^\/art\/(?:scene\/)?/,'')))
 ready=true
}catch(e){error=String(e);$('error').textContent=error}}
if(attackReview){$<HTMLInputElement>('compare').checked=true;$<HTMLInputElement>('guides').checked=true}
choose();void load();let previous=performance.now()
function update(now:number){const dt=Math.min((now-previous)/1000,.1);previous=now;if(playing&&ready){const advance=dt*60*Number($<HTMLSelectElement>('speed').value);clock+=advance;tick+=advance;const length=duration();if(tick>=length){loops+=Math.floor(tick/length);tick%=length}}render();requestAnimationFrame(update)}requestAnimationFrame(update)
Object.assign(window,{spriteSnapshot:()=>({ready,error,legacyReview,selected,clip,tick,playing,facing,loops,comparing:$<HTMLInputElement>('compare').checked,guides:$<HTMLInputElement>('guides').checked,loadedSheets:images.size,frame:flow()?flowFrame().frame:currentFrame(selected,clip,tick),transitioning:flow()&&flowFrame().transitioning})})
