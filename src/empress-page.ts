import {drawDetail,preloadDetailImages} from './detail-canvas'
import {NORMAL_KEYS} from './fighter-controls'
import {EmpressLive,empressSheets,empressChainCue,type EmpressLiveView} from './empress-live'
import {blackHeartCue} from '../vendor/ruwa/src/combat/black-heart'
import {EmpressDisposalPresentation,empressDisposalArt,type DisposalView} from './empress-disposal'
import {createThroneDuel} from './throne-duel'
import {stepCombat,NO_INPUT,attackBox,hurtBox,grounded,type PilotInput} from '../vendor/ruwa/src/combat/runtime'
import {ROYALTY} from '../vendor/ruwa/src/combat/raccoon-royalty'
import {EmpressRoyaltyPresentation,empressArt,type EmpressView} from './empress-royalty'
import {CurtainSpriteSelector,fightSpriteSheets} from './cast-sprites'
import {BrowserDuelAudio} from './duel-audio-browser'
import {combatEventSounds} from './duel-feedback'
import {EmpressNormalPresentation,empressNormalArt,type EmpressNormalPose} from './empress-normal-art'
import {empressAttack,type EmpressNormal,type EmpressAirNormal} from '../vendor/ruwa/src/combat/empress-kit'
import {EmpressMovementPresentation,empressMovementArt,type EmpressMovementPose} from './empress-movement'

const $=<T extends HTMLElement>(id:string)=>document.getElementById(id) as T
const canvas=$<HTMLCanvasElement>('stage'),ctx=canvas.getContext('2d')!,images=new Map<string,HTMLImageElement>()
const audio=new BrowserDuelAudio(),keys=new Set<string>(),Z=2.4,FLOOR=580,OX=168
let live=new EmpressLive(),liveView:EmpressLiveView|undefined
let directionPending:number|undefined
let chainPending=false
const chainPractice=()=>$<HTMLSelectElement>('practice').value==='chain'
type Button='lp'|'hp'|'lk'|'hk'
const normalKeys:Record<string,Button>=NORMAL_KEYS
const normalPress=new Map<Button,boolean>()
const down=()=>keys.has('KeyS')||keys.has('ArrowDown')||$<HTMLInputElement>('crouch').checked
const basics=()=>$<HTMLSelectElement>('practice').value==='basics'
const disposalPractice=()=>$<HTMLSelectElement>('practice').value==='disposal'
const defense=()=>$<HTMLSelectElement>('practice').value==='defense'
const horizontal=()=>Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'))
let disposal=new EmpressDisposalPresentation(),disposalView:DisposalView|undefined,grabPending=false
let normalPresentation=new EmpressNormalPresentation(),normalPose:EmpressNormalPose|undefined
let movement=new EmpressMovementPresentation(),movementPose:EmpressMovementPose|undefined
let reviewMove:EmpressNormal|EmpressAirNormal|'raccoon-royalty'|'throw-hp'|'black-heart'|'rainbow-riot'|'glitch-queen'='lp',reviewAirDelay=1
let jumpPending=false,pendingEnemy:Partial<PilotInput>|undefined
let duel=createThroneDuel(true,'run'),selector=new CurtainSpriteSelector(),presentation=new EmpressRoyaltyPresentation()
let view:EmpressView,enemyPose:ReturnType<CurtainSpriteSelector['sample']>,facing:1|-1=1
let ready=false,paused=false,pending=false,tick=0,serial=0,last=performance.now(),acc=0,scrubbing=false,interrupted=false
const played:{id:number;kind:string;strike?:number}[]=[]
const response=()=>$<HTMLSelectElement>('response').value
function sample(frozen=false){disposalView=disposal.sample(duel.combat,duel.combat.fighters[0],frozen);view=presentation.sample(duel.combat,duel.combat.fighters[0],frozen);normalPose=normalPresentation.sample(duel.combat,duel.combat.fighters[0],frozen);movementPose=movement.sample(duel.combat,duel.combat.fighters[0],frozen);enemyPose=selector.sample(duel);liveView=live.sample(duel)}
function reset(){
 if(defense())$<HTMLSelectElement>('enemy').value='1'
 $<HTMLSelectElement>('enemy').disabled=defense()
 audio.stop();directionPending=undefined;keys.clear();normalPress.clear();pending=false;chainPending=false;grabPending=false;jumpPending=false;pendingEnemy=undefined;tick=0;serial=0;acc=0;interrupted=false;played.length=0
 duel=createThroneDuel(true,'run');duel.phase='fighting';duel.fighter='empress-trash';live=new EmpressLive();duel.encounter=Number($<HTMLSelectElement>('enemy').value) as 1|2|3
 duel.combat.width=360;duel.combat.comboSlowdown=0
 const [h,e]=duel.combat.fighters
 h.empressStyle=true;h.artProfile=undefined;h.artRevision=undefined;h.grappleStyle=undefined;h.contextualControls=false
 h.stationaryGuard=defense()
 h.x=facing===1?110:250;h.facing=facing
 e.x=h.x+facing*(response()==='miss'?160:response()==='interrupt'?42:disposalPractice()?44:basics()||defense()||chainPractice()?52:106);e.facing=-facing as 1|-1
 e.hp=response()==='ko'?(basics()?5:disposalPractice()?20:28):180;e.maxHp=180;e.stationaryGuard=response()==='block'
 e.grappleStyle=(['curtain-rigger','counterweight-rigger','midnight-marionette'] as const)[duel.encounter-1]
 h.crouching=down();disposal=new EmpressDisposalPresentation();selector=new CurtainSpriteSelector();presentation=new EmpressRoyaltyPresentation();normalPresentation=new EmpressNormalPresentation();movement=new EmpressMovementPresentation();sample();render()
}
function step(){
 const s=duel.combat,[h,e]=s.fighters,frozen=s.hitStop>0
 const enemyInput:Partial<PilotInput>=response()==='block'?{x:-e.facing,down:empressAttack(h.attack?.move??reviewMove)?.height==='low'}:{}
 // Same committed special buffer used by the throne's Rigger director. Enemy
 // pilots do not consume the hero-only single-button palm shortcut.
 if(pendingEnemy?.palm&&!e.attack&&!e.stun&&!e.knockdown&&grounded(e)&&e.hp>0)e.specialBuffer={move:'palm-hp',facing:e.facing,remaining:2}
 else if(pendingEnemy)Object.assign(enemyInput,pendingEnemy)
 if(response()==='interrupt'&&!interrupted&&!frozen&&(h.attack?.move==='raccoon-royalty'?h.attack.frame>=24:h.attack||normalPress.size||grabPending)){enemyInput.lp=true;interrupted=true}
 const input:PilotInput={...NO_INPUT,grab:grabPending||keys.has('ShiftLeft')||keys.has('ShiftRight'),x:directionPending??horizontal(),jump:jumpPending||keys.has('KeyW')||keys.has('ArrowUp'),down:pending||down(),uppercut:pending||chainPending,presses:[...normalPress.keys(),...(jumpPending?['jump' as const]:[])],intents:{}}
 for(const [key,button] of Object.entries(normalKeys))input[button]=keys.has(key)||normalPress.has(button)
 for(const [button,crouching] of normalPress)input.intents![button]={x:input.x,down:crouching}
 stepCombat(s,{[h.id]:input,[e.id]:{...NO_INPUT,...enemyInput}})
 normalPress.clear();directionPending=undefined
 pending=false;chainPending=false;grabPending=false;jumpPending=false;pendingEnemy=undefined;sample(frozen);tick++;if(e.hp<=0&&!frozen)duel.finishTicks++
 const events=s.events.filter(e=>e.id>serial);serial=s.eventSerial
 if(!scrubbing){audio.play(combatEventSounds(events,360,duel.encounter,false,false,false,true));for(const e of events)if(e.kind==='hit'||e.kind==='block')played.push({id:e.id,kind:e.kind,strike:e.strike})}
}
function cell(path:string,c:{x:number;y:number;w:number;h:number},x:number,y:number,dir:1|-1,rootY=168,alpha=1,rootX=96){
 const im=images.get(path);if(!im)return
 ctx.save();ctx.globalAlpha=alpha;ctx.translate(OX+x*Z,FLOOR-y*Z);ctx.scale(dir,1);drawDetail(ctx,im,c.x,c.y,c.w,c.h,-rootX*Z,-rootY*Z,c.w*Z,c.h*Z);ctx.restore()
}
function box(b:{x:number;y:number;width:number;height:number},color:string){ctx.strokeStyle=color;ctx.lineWidth=2;ctx.strokeRect(OX+b.x*Z,FLOOR-(b.y+b.height)*Z,b.width*Z,b.height*Z)}
function render(){
 if(!view)return
 ctx.clearRect(0,0,1200,640);ctx.imageSmoothingEnabled=true
 ctx.strokeStyle='#75607b';ctx.beginPath();ctx.moveTo(0,FLOOR);ctx.lineTo(1200,FLOOR);ctx.stroke()
 const [h,e]=duel.combat.fighters,fx=$<HTMLInputElement>('effects').checked
 // A small code-native ellipse identifies the entry/return point, never a hitbox.
 if(view.raccoons.length){ctx.save();ctx.translate(OX+(view.origin.x-view.facing*24)*Z,FLOOR-5);ctx.lineWidth=3;const colors=['#f58bd3','#f1cf73','#8ee0ac','#87c7ff','#b795ff'];for(let i=0;i<5;i++){ctx.strokeStyle=colors[i];ctx.beginPath();ctx.ellipse(0,0,22+i*2,5+i,0,i*Math.PI*.4,(i+1)*Math.PI*.4);ctx.stroke()}ctx.restore()}
 const draw=(p:EmpressLiveView['hero'])=>{if(!fx&&p.path==='empress-specials-v1/specials.png'&&p.cell.w===64)return;cell(p.path,p.cell,p.x,p.y,p.facing,p.rootY,p.opacity??1,p.rootX??96)}
 if(liveView){
  liveView.extras.filter(p=>p.depth>1).forEach(draw)
  if(liveView.enemy)draw(liveView.enemy)
  else cell('marionette-sprites/'+enemyPose.frame.sheet,enemyPose.frame,e.x,e.y,enemyPose.facing)
  draw(liveView.hero);liveView.extras.filter(p=>p.depth<=1).forEach(draw)
 }
 const impact=e.impact&&(!h.impact||e.impact.id>h.impact.id)?e:h
 if(fx&&impact.impact&&impact.impact.age<9){
  const receipt=duel.combat.events.find(ev=>ev.id===impact.impact?.id)
  if(receipt){ctx.strokeStyle=receipt.kind==='block'?'#8cdeff':receipt.strike===3?'#ffe195':'#ffa9e9';ctx.lineWidth=3
   for(let i=0;i<8;i++){const angle=i*Math.PI/4,rad=8+impact.impact.age;ctx.beginPath();ctx.moveTo(OX+receipt.x*Z+Math.cos(angle)*rad,FLOOR-receipt.y*Z+Math.sin(angle)*rad);ctx.lineTo(OX+receipt.x*Z+Math.cos(angle)*(rad+14),FLOOR-receipt.y*Z+Math.sin(angle)*(rad+14));ctx.stroke()}
  }
 }
 if($<HTMLInputElement>('guides').checked){const a=attackBox(h);if(a)box(a,'#8bffa9');box(hurtBox(e),'#ffc97f')}
 const hits=duel.combat.events.filter(ev=>ev.kind==='hit'&&ev.actor===h.id),latest=hits.at(-1),normal=empressAttack(h.attack?.move)
 $('cue').textContent=paused?'PAUSED':duel.combat.hitStop&&latest&&latest.id===e.impact?.id?(latest.move==='throw-hp'?'ROYAL DISPOSAL!':empressAttack(latest.move)?.label.toUpperCase()??`${latest.strike} · ${latest.strike===3?'ROYAL POUNCE!':'RACCOON HIT!'}`):disposalView?disposalView.phase==='reach'?'ROYAL DISPOSAL · CATCH':disposalView.phase==='lift'?'CROWN STAYS ON.':'ROYAL DISPOSAL!':disposalPractice()?'SHIFT · ROYAL DISPOSAL':normal?normal.label.toUpperCase():view.phase==='retreating'?'BACK TO THE EMPRESS!':view.phase==='summoning'?'RACCOON ROYALTY!':view.phase==='attacking'?'ROYAL RUCKUS!':basics()?'1 · JAB    F · CROSS    E · FRONT KICK    2 · HIGH KICK':h.royaltyCooldown?'THE COURT IS RESTING…':'S + SPACE · RACCOON ROYALTY'
 $('dispose').toggleAttribute('disabled',!ready||!!h.attack||!!h.stun||e.hp<=0)
 $('status').textContent=`${hits.length} hits · ${hits.reduce((n,e)=>n+(e.damage??0),0)} damage · ${view.raccoons.length} raccoons ${view.phase==='retreating'?'returning':'on stage'} · Crown and bunny secured${h.royaltyCooldown?` · Summon ready in ${(h.royaltyCooldown/60).toFixed(1)}s`:''}`
 $<HTMLProgressElement>('health').value=e.hp
 $<HTMLProgressElement>('heroHealth').max=h.maxHp;$<HTMLProgressElement>('heroHealth').value=h.hp
 const chainCue=empressChainCue(duel);if(chainCue){$('cue').textContent=chainCue.title;$('status').textContent=(chainCue.count?chainCue.count+' / 12 · ':'')+chainCue.detail}else if(chainPractice()&&!h.attack)$('cue').textContent=h.blackHeartCooldown?'BLACK HEART BREAKDOWN · RECHARGING':'STANDING SPACE · BLACK HEART BREAKDOWN'
 if(h.hp<=0)$('cue').textContent='CROWN STAYS ON. · R TO RESET'
 else if(movementPose&&!h.attack)$('cue').textContent=h.blockStun?'CROWN STAYS ON · BLOCKED':h.reaction?.kind==='knockdown'?'BACK ON HER FEET':h.reaction?'SHAKE IT OFF':!grounded(h)?'1 / F / E / 2 · AIR ATTACK':defense()?'HOLD BACK TO GUARD · BACK + S FOR LOWS':$('cue').textContent
 $<HTMLButtonElement>('cast').disabled=!ready||!!h.attack||!!h.stun||!!h.royaltyCooldown||e.hp<=0
 for(const id of ['lp','hp','lk','hk'])$<HTMLButtonElement>(id).disabled=!ready||e.hp<=0
 for(const id of ['incomingHigh','incomingBody','incomingLow'])$<HTMLButtonElement>(id).disabled=!ready||!defense()||h.hp<=0||!!e.attack||!!e.stun||!!e.knockdown
 if(!scrubbing){const scrub=$<HTMLInputElement>('scrub');scrub.value=String(Math.min(Number(scrub.max),tick))}
 $('reviewTick').textContent=String(tick)
}
function dispose(){if(!ready)return;reviewMove='throw-hp';grabPending=true;paused=false;$('pause').textContent='Pause';canvas.focus();void audio.unlock()}
$('dispose').onclick=dispose
function chainAttack(){if(!ready)return;reviewMove='black-heart';chainPending=true;paused=false;$('pause').textContent='Pause';canvas.focus();void audio.unlock()}
$('chain').onclick=chainAttack
function directional(sign:1|-1){reviewMove=sign===1?'rainbow-riot':'glitch-queen';directionPending=sign*duel.combat.fighters[0].facing;chainPending=true;paused=false;$('pause').textContent='Pause';canvas.focus();void audio.unlock()}
$('riot').onclick=()=>directional(1)
$('glitch').onclick=()=>directional(-1)
function cast(){if(!ready)return;reviewMove='raccoon-royalty';pending=true;paused=false;$('pause').textContent='Pause';canvas.focus();void audio.unlock()}
function normalAttack(button:Button){if(!ready)return;const crouching=down(),h=duel.combat.fighters[0];reviewMove=(!grounded(h)?'air-'+button:crouching?'low-'+button:button) as EmpressNormal|EmpressAirNormal;reviewAirDelay=Math.max(1,duel.combat.frame-([...duel.combat.events].reverse().find(e=>e.kind==='jump'&&e.actor===h.id)?.frame??duel.combat.frame));normalPress.set(button,crouching);paused=false;$('pause').textContent='Pause';canvas.focus();void audio.unlock()}
function jump(){if(!ready)return;jumpPending=true;paused=false;$('pause').textContent='Pause';canvas.focus();void audio.unlock()}
$('jump').onclick=jump
// Use the Rigger's authored moves, rather than borrowing unsupported cast normals.
for(const [id,attack] of Object.entries({incomingHigh:{lp:true},incomingBody:{palm:true},incomingLow:{hk:true,down:true}}))$(id).onclick=()=>{pendingEnemy=attack;paused=false;$('pause').textContent='Pause';canvas.focus();void audio.unlock()}
$('cast').onclick=cast
for(const button of ['lp','hp','lk','hk'] as const)$(button).onclick=()=>normalAttack(button)
$('reset').onclick=()=>{reset();canvas.focus()}
$('pause').onclick=()=>{paused=!paused;$('pause').textContent=paused?'Play':'Pause';if(paused)audio.stop();render()}
$('mirror').onclick=()=>{facing=facing===1?-1:1;$('mirror').textContent=facing===1?'Face left':'Face right';reset()}
$('sound').onclick=()=>{audio.toggle();$('sound').textContent=audio.muted?'Sound: off':'Sound: on'}
for(const id of ['enemy','response'])$(id).onchange=reset
$('practice').onchange=()=>{reviewMove=chainPractice()?'black-heart':disposalPractice()?'throw-hp':basics()||defense()?'lp':'raccoon-royalty';reset()}
$('crouch').onchange=()=>{paused=false;$('pause').textContent='Pause';canvas.focus()}
$<HTMLInputElement>('scrub').oninput=e=>{const to=Number((e.target as HTMLInputElement).value);reset();scrubbing=true;const airborne=reviewMove.startsWith('air-');if(airborne)jumpPending=true;else if(reviewMove==='rainbow-riot'||reviewMove==='glitch-queen'){directionPending=(reviewMove==='rainbow-riot'?1:-1)*facing;chainPending=true;}else if(reviewMove==='black-heart')chainPending=true;else if(reviewMove==='raccoon-royalty')pending=true;else if(reviewMove==='throw-hp')grabPending=true;else normalPress.set(reviewMove.replace('low-','') as Button,reviewMove.startsWith('low-'));for(let i=0;i<to;i++){if(reviewMove==='glitch-queen'&&duel.combat.fighters[0].attack?.frame===14)chainPending=true;if(reviewMove==='black-heart'&&duel.combat.blackHeartPair&&!duel.combat.hitStop&&!duel.combat.fighters[0].previous.uppercut&&blackHeartCue(duel.combat.blackHeartPair).open)chainPending=true;if(airborne&&i===reviewAirDelay)normalPress.set(reviewMove.replace('air-','') as Button,false);step()}scrubbing=false;paused=true;$('pause').textContent='Play';render()}
window.addEventListener('keydown',e=>{
 if((e.target as HTMLElement).matches('input,select,textarea,button'))return
 if(!['KeyA','KeyD','KeyW','ArrowLeft','ArrowRight','ArrowUp','KeyS','ArrowDown','Space','KeyR','KeyP','ShiftLeft','ShiftRight',...Object.keys(normalKeys)].includes(e.code))return
 e.preventDefault();keys.add(e.code);if(e.repeat)return
 if(e.code==='ShiftLeft'||e.code==='ShiftRight')dispose()
 if(e.code==='Space'){if(down()&&!duel.combat.blackHeartPair)cast();else if(!duel.combat.fighters[0].attack&&horizontal())directional(horizontal()*duel.combat.fighters[0].facing>0?1:-1);else chainAttack()}
 if(e.code==='KeyW'||e.code==='ArrowUp')jump()
 if(normalKeys[e.code])normalAttack(normalKeys[e.code])
 if(e.code==='KeyR')reset();if(e.code==='KeyP')$('pause').click()
})
window.addEventListener('keyup',e=>keys.delete(e.code))
window.addEventListener('blur',()=>{keys.clear();normalPress.clear();pending=false;chainPending=false;grabPending=false;jumpPending=false;pendingEnemy=undefined;paused=true;audio.stop();$('pause').textContent='Play'})
const paths=[...Object.keys(empressSheets),'empress-disposal-v1/'+empressDisposalArt.sheet,'empress-royalty-v1/'+empressArt.sheet,...empressNormalArt.sheets.map(s=>'empress-normals-v1/'+s),...empressMovementArt.sheets.map(s=>'empress-movement-v1/'+s),...fightSpriteSheets().map(s=>'marionette-sprites/'+s)]
void Promise.all(paths.map(path=>new Promise<void>((resolve,reject)=>{const im=new Image();im.onload=()=>{images.set(path,im);resolve()};im.onerror=()=>reject(Error(path));im.src='/art/'+path}))).then(()=>preloadDetailImages(paths)).then(()=>{ready=true;reset()}).catch(e=>{$('status').textContent=String(e)})
function loop(now:number){acc+=Math.min(.1,(now-last)/1000)*Number($<HTMLSelectElement>('speed').value);last=now;while(acc>=1/60){if(ready&&!paused)step();acc-=1/60}if(ready)render();requestAnimationFrame(loop)}requestAnimationFrame(loop)
Object.assign(window,{empressReview:()=>({ready,paused,tick,view,disposalView,liveView,blackHeartPair:duel.combat.blackHeartPair,blackHeartCue:empressChainCue(duel),grab:duel.combat.grab,normalPose,movementPose,reviewMove,enemyPose,hero:duel.combat.fighters[0],enemy:duel.combat.fighters[1],hitStop:duel.combat.hitStop,events:duel.combat.events,played,audio:{ready:audio.ready,played:audio.played,error:audio.error},duration:ROYALTY.duration})})
