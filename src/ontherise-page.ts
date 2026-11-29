import {drawDetail,preloadDetailImages} from './detail-canvas'
import {NORMAL_KEYS} from './fighter-controls'
import {rushArt,rushPartner} from './ontherise-rush'
import {prismRushFrame} from '../vendor/ruwa/src/combat/prism-rush'
import {hypnosisArt,hypnosisPartner} from './ontherise-hypnosis'
import {hypnosisFrame} from '../vendor/ruwa/src/combat/hypnosis'
import {hypnosisEffects} from './hypnosis-effects'
import {riseGrappleView,riseGrappleArt,type RiseGrappleView} from './ontherise-grapple-art'
import {throwArt} from './paired-throw-art'
import {grappleArt} from './grapple-art'
import {canBreakClinch} from '../vendor/ruwa/src/combat/clinch'
import {createThroneDuel} from './throne-duel'
import {stepCombat,NO_INPUT,attackBox,hurtBox,type PilotInput} from '../vendor/ruwa/src/combat/runtime'
import {doubleTroubleFrame,DOUBLE_TROUBLE_CONTACTS} from '../vendor/ruwa/src/combat/double-trouble'
import {twinCue,twinCompanion} from '../vendor/ruwa/src/combat/twin-tempest'
import {GananaPresentation,type PartnerPose} from './ontherise-partner'
import {CurtainSpriteSelector,fightSpriteSheets} from './cast-sprites'
import manifest from './art/ontherise.json'
import chainArt from './art/ontherise-chain.json'
import {RiseMotion,riseMotionArt,type RisePose} from './ontherise-motion'
import {perchAnchor} from './ontherise-anchors'
import normalArt from './art/ontherise-normals.json'
import {riseNormal,riseNormalFrame,type RiseNormal} from '../vendor/ruwa/src/combat/ontherise-kit'
import type {AttackButton} from '../vendor/ruwa/src/combat/runtime'

const $=<T extends HTMLElement>(id:string)=>document.getElementById(id) as T
const canvas=$<HTMLCanvasElement>('stage'),ctx=canvas.getContext('2d')!,images=new Map<string,HTMLImageElement>()
let duel=createThroneDuel(true,'run'),selector=new CurtainSpriteSelector(),partner=new GananaPresentation()
let facing:1|-1=1,ready=false,paused=false,muted=true,tick=0,pending=false,serial=0,acc=0,last=performance.now(),scrubbing=false,escapePending=false
let motion=new RiseMotion(),heroPose:RisePose,keys=new Set<string>(),jumpPending=false,incoming:'body'|'head'|'sweep'|null=null
let partnerPose:PartnerPose,enemyPose:ReturnType<CurtainSpriteSelector['sample']>
let normalPose:{clip:keyof typeof normalArt.clips;frame:(typeof normalArt.clips.jab)[number];facing:1|-1}|undefined
let grapplePose:RiseGrappleView|undefined,grabPending=false,throwDirection=0
const normalPress=new Set<AttackButton>(),normalKeys:Record<string,AttackButton>=NORMAL_KEYS
const audio=new Map<string,HTMLAudioElement>(),audioErrors:string[]=[],played:number[]=[]
let Z=2.3,FLOOR=610,OX=140
const chainLabels=['BODY!','GUT PUNCH!','BODY!','RIGHT HOOK!','BODY!','UPPERCUT!','GANANA JAB!','GANANA CROSS!','AIR PUNCH!','DOWN KICK!','GROUND PUNCH!','TWIN TEMPEST!']
const isMotion=()=>$<HTMLSelectElement>('move').value==='movement'
const isBasics=()=>$<HTMLSelectElement>('move').value==='basics'
const isGrapple=()=>$<HTMLSelectElement>('move').value==='grapples'
const isHypnosis=()=>$<HTMLSelectElement>('move').value==='hypnosis'
let specialContext:'forward'|'back'|'down'|null=null
const isFree=()=>isMotion()||isBasics()||isGrapple()||isHypnosis()
const isChain=()=>$<HTMLSelectElement>('move').value!=='double-trouble'
function response(){return $<HTMLSelectElement>('response').value}
function sample(frozen=false){
 enemyPose=selector.sample(duel)
 heroPose=motion.sample(duel.combat.fighters[0],duel.combat.frame,frozen)
 const h=duel.combat.fighters[0],a=h.attack,n=riseNormal(a?.move)
 normalPose=n&&a?{clip:n.clip,frame:normalArt.clips[n.clip][riseNormalFrame(a.move as RiseNormal,a.frame)],facing:a.facing}:undefined
 const e=duel.combat.fighters[1],cp=twinCompanion(duel.combat,perchAnchor(enemyPose.frame,e.x,e.y,enemyPose.facing))
 grapplePose=riseGrappleView(duel.combat)
 const socket=(a?.move==='prism-rush'?rushArt.clips.ontherise[prismRushFrame(a.frame)]:undefined)??(a?.move==='hypnosis'?hypnosisArt.clips.ontherise[hypnosisFrame(a.frame)]:undefined)??grapplePose?.frame??normalPose?.frame??(!h.attack?heroPose.frame:undefined)
 partnerPose=partner.sample(h,duel.combat.frame,frozen,grapplePose?.partner??rushPartner(h)??hypnosisPartner(h)??(cp?{...cp,frame:cp.pose,chainPose:cp.pose}:undefined),socket?{x:socket.back[0],y:socket.back[1],rotation:'rotation' in socket?socket.rotation:0,backToAudience:grapplePose?.frame.backToAudience??normalPose?.frame.backToAudience??false,bodyFacing:grapplePose?.frame.bodyFacing as 1|-1|undefined}:undefined)
}
function reset(){
 for(const a of audio.values()){a.pause();a.currentTime=0}
 duel=createThroneDuel(true,'run');duel.phase='fighting';duel.encounter=Number($<HTMLSelectElement>('enemy').value) as 1|2|3;duel.combat.width=400;duel.combat.comboSlowdown=0
 const [h,e]=duel.combat.fighters;h.partnerStyle='ganana';h.partnerCombo=isChain();h.artProfile=undefined;h.artRevision=undefined;h.contextualControls=isGrapple();h.grappleStyle=isGrapple()?'ontherise':undefined
 h.x=facing===1?166:234;h.facing=facing;e.x=h.x+facing*(response()==='miss'?(isHypnosis()?160:112):isMotion()?100:isBasics()||isHypnosis()?56:42);e.facing=-facing as 1|-1;e.hp=e.maxHp=180
 e.grappleStyle=(['curtain-rigger','counterweight-rigger','midnight-marionette'] as const)[duel.encounter-1]
 selector=new CurtainSpriteSelector();partner=new GananaPresentation();motion=new RiseMotion();keys.clear();jumpPending=false;incoming=null;tick=0;pending=false;specialContext=null;serial=0;acc=0;played.length=0;escapePending=false
 normalPress.clear();normalPose=undefined;grapplePose=undefined;grabPending=false;throwDirection=0
 Z=isChain()?2.3:2.7;FLOOR=isChain()?610:550;OX=isChain()?140:60;$<HTMLInputElement>('scrub').disabled=isChain();$('defenseTools').hidden=!isFree();$('grappleTools').hidden=!isGrapple()
 $('attack').textContent=isGrapple()?'Space · Partner combo':'Tap SPACE';$('defenseHint').hidden=isGrapple();
 $('modeIntro').textContent=isHypnosis()?'PARTNER SPECIALS · Forward + Space Prism Rush · Back + Space Hypnosis · S + Space Double Trouble · Neutral Space Twin Tempest':isGrapple()?'PRISM CLINCH · Grab, partner strike, choose your throw.':isBasics()?'BASIC ATTACKS · Fast hands. Sharp kicks. Ganana stays on her back.':isMotion()?'MOVEMENT & DEFENSE · Move, guard and recover together.':isChain()?'TWIN TEMPEST · One key. Twelve hits. Two partners.':'DOUBLE TROUBLE · Turn, strike and reunite.';sample()
}
function playSound(file:string,volume:number){
 if(muted||scrubbing)return
 let a=audio.get(file);if(!a){a=new Audio('/audio/duel/'+file);audio.set(file,a)}
 a.currentTime=0;a.volume=volume;void a.play().catch(e=>audioErrors.push(String(e)))
}
function feedback(){
 for(const e of duel.combat.events.filter(e=>e.id>serial)){
  if(e.move==='prism-rush'){
   if(e.kind==='action')playSound('cloth.wav',.4)
   if(e.kind==='hit'){playSound(e.strike===2?'tendai-hit-08.ogg':'tendai-hit-09.ogg',e.strike===2?.96:.82);played.push(e.id)}
   if(e.kind==='block')playSound('block.wav',.6)
   continue
  }
  if(e.move==='hypnosis'){if(e.kind==='action')playSound('hype-ready.wav',.38);if(e.kind==='hit'){playSound('hype-ignite.wav',.55);played.push(e.id)}if(e.kind==='block')playSound('guard.wav',.5);continue}
  if(e.move!=='double-trouble'&&e.move!=='twin-tempest'&&!(e.actor===0&&riseNormal(e.move))&&e.target!==0&&e.kind!=='land'&&e.kind!=='ground-impact'&&!(isGrapple()&&(e.actor===0||e.kind==='grapple-break')))continue
  if(e.kind==='land'||e.kind==='ground-impact')playSound('tendai-hit-06.ogg',.38)
  if(e.kind==='action')playSound('cloth.wav',.35)
  if(e.kind==='hit'){
   const normal=e.actor===0&&riseNormal(e.move),button=e.move?.replace('low-',''),index=normal?['lp','hp','lk','hk'].indexOf(button!):((e.strike??1)-1)%4
   playSound(isGrapple()&&e.actor===0&&e.move==='throw-hp'?'tendai-hit-08.ogg':isGrapple()&&e.clinch&&e.strike===3?'tendai-hit-06.ogg':['tendai-hit-04.ogg','tendai-hit-09.ogg','tendai-hit-07-short.ogg','tendai-hit-06.ogg'][index],normal?(button==='hp'||button==='hk' ? .94 : .78):[4,6,12].includes(e.strike??0)?.94:.83);played.push(e.id)
  }
  if(e.kind==='grab')playSound('cloth.wav',.45)
  if(e.kind==='block')playSound('block.wav',.6)
 }
 serial=duel.combat.eventSerial
}
function step(){
 const [h,e]=duel.combat.fighters,frozen=duel.combat.hitStop>0
 const held=(...names:string[])=>names.some(n=>keys.has(n))
 const input:Partial<PilotInput>={x:Number(held('KeyD','ArrowRight'))-Number(held('KeyA','ArrowLeft')),down:held('KeyS','ArrowDown'),jump:jumpPending||held('KeyW','ArrowUp'),uppercut:pending,grab:grabPending};grabPending=false;if(throwDirection){input.x=throwDirection;throwDirection=0}pending=false;jumpPending=false
 if(specialContext){input.uppercut=true;if(specialContext==='back'||specialContext==='forward'){input.x=specialContext==='back'?-h.facing:h.facing;input.down=false}else input.down=true;specialContext=null}
 input.presses=[...normalPress];for(const [key,button] of Object.entries(normalKeys))input[button]=held(key)||normalPress.has(button);normalPress.clear()
 h.stationaryGuard=false
 const enemyInput:Partial<PilotInput>=response()==='low-block'?{x:h.facing,down:true}:response()==='block'&&(isFree()||h.attack&&h.attack.frame>=12&&h.attack.frame<=22)?{x:h.facing}:{}
 e.stationaryGuard=isFree()&&(response()==='block'||response()==='low-block')
 if(incoming){Object.assign(enemyInput,incoming==='body'?{down:true,lp:true}:incoming==='head'?{down:true,hp:true}:{down:true,hk:true});incoming=null}
 if(escapePending||response()==='escape'&&duel.combat.grab&&canBreakClinch(duel.combat.grab)||response()==='escape'&&duel.combat.twinPair?.stage==='wait'&&duel.combat.twinPair.t===12)enemyInput.grab=true;escapePending=false
 if(response()==='interrupt'&&duel.combat.grab?.interactive?.strike?.age===4&&!frozen)h.stun=18
 if(response()==='interrupt'&&duel.combat.twinPair?.hits===3&&!frozen)h.stun=18
 if(response()==='interrupt'&&(h.attack?.move==='hypnosis'||h.attack?.move==='prism-rush')&&h.attack.frame===10&&!frozen){e.x=h.x+h.facing*40;enemyInput.lp=true}
 if(response()==='interrupt'&&h.attack?.move==='double-trouble'&&h.attack.frame===65&&!frozen){h.attack=null;h.stun=18;h.buffer=null;h.specialBuffer=null}
 stepCombat(duel.combat,{0:{...NO_INPUT,...input},2:{...NO_INPUT,...enemyInput}})
 sample(frozen);feedback();tick++;if(e.hp<=0)duel.finishTicks++
}
function drawCell(path:string,c:{x:number;y:number;w:number;h:number},x:number,y:number,dir:1|-1,rootY=168,rotation=0){
 const im=images.get(path);if(!im)return
 ctx.save();ctx.translate(OX+x*Z,FLOOR-y*Z);ctx.scale(dir,1);ctx.rotate(rotation*Math.PI/180);drawDetail(ctx,im,c.x,c.y,c.w,c.h,-96*Z,-rootY*Z,192*Z,192*Z);ctx.restore()
}
function box(b:{x:number;y:number;width:number;height:number},color:string){ctx.strokeStyle=color;ctx.lineWidth=2;ctx.strokeRect(OX+b.x*Z,FLOOR-(b.y+b.height)*Z,b.width*Z,b.height*Z)}
function render(){
 ctx.clearRect(0,0,1200,680);ctx.imageSmoothingEnabled=false
 ctx.strokeStyle='#846d82';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(0,FLOOR);ctx.lineTo(1200,FLOOR);ctx.stroke()
 const [h,e]=duel.combat.fighters,a=h.attack?.move==='double-trouble'?h.attack:null,pose=a?doubleTroubleFrame(a.frame):0,p=partnerPose
 const drawPartner=()=>{const rc=!p.mounted&&p.rushPose!==undefined?rushArt.clips.ganana[p.rushPose]:null;if(rc){drawCell('ontherise-rush-v1/'+rc.sheet,rc,p.x,p.y,p.facing,96);return}const hc=p.hypnosisPose!==undefined?hypnosisArt.clips.ganana[p.hypnosisPose]:null;if(hc){drawCell('ontherise-hypnosis-v1/'+hc.sheet,hc,p.x,p.y,p.facing,96);return}const mounted=p.mountedView?manifest.mountedViews[p.mountedView]:null,gc=!mounted&&p.grappleClip&&p.grapplePose!==undefined?riseGrappleArt.clips[p.grappleClip][p.grapplePose]:null,c=!mounted&&p.chainPose!==undefined?chainArt.clips.ganana[p.chainPose]:null;drawCell(gc?'ontherise-grapple-v1/'+gc.sheet:c?'ontherise-chain-v1/'+c.sheet:'ontherise-v2/'+manifest.sheet,mounted??gc??c??manifest.clips.ganana[p.frame],p.x,p.y,p.facing,96,-(p.rotation??0))}
 const heroInFront=grapplePose?.enemy?!grapplePose.enemy.front:!!a&&a.frame<38||!!h.twinMotion&&h.twinMotion.clip==='ground'
 const drawEnemy=()=>{const r=grapplePose?.enemy;drawCell('marionette-sprites/'+(r?.frame??enemyPose.frame).sheet,r?.frame??enemyPose.frame,r?.x??e.x,r?.y??e.y,r?.facing??enemyPose.facing)}
 if(!p.front&&!p.perched)drawPartner()
 if(heroInFront||p.perched)drawEnemy()
 if(p.perched)drawPartner()
 const m=h.twinMotion,entry=h.attack?.move==='twin-tempest'?(h.attack.frame<8?0:h.attack.frame<16?1:h.attack.frame<22?2:h.attack.frame<30?3:h.attack.frame<38?1:0):0,c=m?chainArt.clips[m.clip][m.pose]:isChain()?chainArt.clips.ground[entry]:null
 if(grapplePose)drawCell('ontherise-grapple-v1/'+grapplePose.frame.sheet,grapplePose.frame,h.x,h.y,grapplePose.facing)
 else if(h.attack?.move==='prism-rush')drawCell('ontherise-rush-v1/rush.png',rushArt.clips.ontherise[prismRushFrame(h.attack.frame)],h.x,h.y,h.attack.facing)
 else if(h.attack?.move==='hypnosis')drawCell('ontherise-hypnosis-v1/hypnosis.png',hypnosisArt.clips.ontherise[hypnosisFrame(h.attack.frame)],h.x,h.y,h.attack.facing)
 else if(normalPose)drawCell('ontherise-normals-v1/'+normalPose.frame.sheet,normalPose.frame,h.x,h.y,normalPose.facing)
 else if(!h.attack&&!h.twinMotion)drawCell('ontherise-motion-v1/'+heroPose.frame.sheet,heroPose.frame,h.x,h.y,heroPose.facing)
 else drawCell(c?'ontherise-chain-v1/'+c.sheet:'ontherise-v2/'+manifest.sheet,c??manifest.clips.ontherise[pose],h.x,h.y,a?.facing??h.facing)
 if(!heroInFront&&!p.perched)drawEnemy()
 if(p.front&&!p.perched)drawPartner()
 const impacted=(h.impact?.id??-1)>(e.impact?.id??-1)?h:e
 if($<HTMLInputElement>('effects').checked&&impacted.impact&&impacted.impact.age<9){
  const receipt=duel.combat.events.find(ev=>ev.id===impacted.impact?.id)
  if(receipt){const contact=grapplePose?.contact??receipt;ctx.strokeStyle=receipt.kind==='block'?'#86e5ff':receipt.strike===2?'#ff9ee5':'#ffe992';ctx.lineWidth=3
   for(let i=0;i<6;i++){const angle=i*Math.PI/3,rad=10+impacted.impact.age;ctx.beginPath();ctx.moveTo(OX+contact.x*Z+Math.cos(angle)*rad,FLOOR-contact.y*Z+Math.sin(angle)*rad);ctx.lineTo(OX+contact.x*Z+Math.cos(angle)*(rad+12),FLOOR-contact.y*Z+Math.sin(angle)*(rad+12));ctx.stroke()}}
 }
 if($<HTMLInputElement>('effects').checked)for(const fx of hypnosisEffects(duel.combat)){ctx.save();ctx.translate(OX+fx.x*Z,FLOOR-fx.y*Z);ctx.rotate(fx.angle);ctx.globalAlpha=fx.opacity;ctx.fillStyle=fx.color;ctx.fillRect(-fx.w*Z/2,-fx.h*Z/2,fx.w*Z,fx.h*Z);ctx.restore()}
 if(grapplePose?.hypnosis&&$<HTMLInputElement>('effects').checked){const q=grapplePose.hypnosis;ctx.strokeStyle='#f6a9ff';ctx.lineWidth=2;for(let i=0;i<2;i++){ctx.beginPath();ctx.ellipse(OX+q.x*Z,FLOOR-q.y*Z,(9+q.age+i*6)*Z,7*Z,0,0,Math.PI*2);ctx.stroke()}}
 if(h.throwMotion&&h.attack?.confirmed&&e.impact&&e.impact.age<18&&$<HTMLInputElement>('effects').checked){const age=e.impact.age;ctx.strokeStyle='#f7d0a8';ctx.lineWidth=3*(1-age/18);ctx.beginPath();ctx.ellipse(OX+e.x*Z,FLOOR-4*Z,(28+age*2)*Z,6*Z,0,Math.PI,Math.PI*2);ctx.stroke()}
 if($<HTMLInputElement>('guides').checked){const b=attackBox(h);if(b)box(b,'#82ffad');box(hurtBox(e),'#f6bc75');ctx.fillStyle='#9ee6ff';ctx.fillRect(OX+p.x*Z-2,FLOOR-p.y*Z-2,4,4)}
 const hits=duel.combat.events.filter(ev=>ev.kind==='hit'&&(ev.move==='prism-rush'||ev.move==='double-trouble'||ev.move==='twin-tempest')),lastHit=hits.at(-1)
 const pair=duel.combat.twinPair,cue=pair?twinCue(pair):null,open=!!cue?.open&&!duel.combat.hitStop&&!pair?.pending
 $('chainPrompt').hidden=$('count').hidden=!isChain()||isFree()&&!pair&&h.attack?.move!=='twin-tempest'
 if(isChain()){
  $('count').innerHTML=`${lastHit?.strike??0}<small> / 12 HITS</small>`
  $('chainPrompt').classList.toggle('open',open)
  $('timing').textContent=open?'PRESS NOW!':pair?.pending?'QUEUED!':pair?.stage==='exit'?'FINISHED':pair?'WAIT…':'READY'
  $('detail').textContent=open?`Hit ${cue!.next} · ${cue!.next<=6?'easy rhythm':'timed finish'}`:pair?'Release Space between hits':'Tap Space to start'
  $('window').style.width=`${open?Math.min(1,cue!.remaining/cue!.total)*100:0}%`
  $('cue').textContent=duel.combat.hitStop>0&&lastHit?chainLabels[(lastHit.strike??1)-1]:pair?.stage==='launch'?'UP IN THE AIR — WATCH FOR SPACE!':pair?.stage==='exit'?(pair.hits===12?'12 HITS · BACK TOGETHER!':'CHAIN ENDED · RESET AND TRY AGAIN'):pair?(pair.hits<6?'GANANA HAS THE PERCH · KEEP THE RHYTHM':'TIMED FINISH · TAP ON THE CUE'):hits.length?'Tap SPACE to try again':'Tap SPACE · Twin Tempest'
 }else $('cue').textContent=duel.combat.hitStop>0&&lastHit?`${lastHit.strike} · ${DOUBLE_TROUBLE_CONTACTS[(lastHit.strike??1)-1].label}!`:a?(a.frame<38?'LOW → RIGHT SWING':a.frame<82?'TURN → GANANA × 2':'BACK TOGETHER'):p.mounted?'Tap SPACE · Double Trouble':'GANANA RETURNING'
 $('status').textContent=`${paused?'Paused · ':''}${p.perched?'Ganana covering their eyes':p.mounted?'Ganana mounted':'Ganana assisting'} · ${lastHit?.strike??0}/${isChain()?12:4} hits · ${180-e.hp} damage · Opponent ${e.hp}/180`
 for(const kind of ['body','head','sweep'])$<HTMLButtonElement>('test-'+kind).disabled=!!(h.attack||h.stun||h.blockStun||h.knockdown||h.invulnerable||h.y>0||e.attack||h.hp<=0||pair)
 if(isFree()&&!pair&&!grapplePose&&(!h.attack||normalPose)){
  const recent=duel.combat.events.filter(ev=>ev.actor===0&&riseNormal(ev.move)&&['hit','block','miss'].includes(ev.kind)).at(-1)
  $('cue').textContent=normalPose?`${riseNormal(h.attack?.move)!.label.toUpperCase()}${duel.combat.hitStop&&recent?' · '+recent.kind.toUpperCase()+'!':''}`:h.hp<=0?'DOWN · PRESS R TO RESET':h.knockdown?'FALL → GET UP':h.blockStun?'BLOCKED!':h.stun?'HIT!':isBasics()?'1 JAB · 2 CROSS · E LOW KICK · F ROUNDHOUSE':heroPose.clip.toUpperCase().replaceAll('-',' ')
  $('status').textContent=`${paused?'Paused · ':''}OnTheRise ${h.hp}/${h.maxHp} · ${normalPose?.clip??heroPose.clip} ${(normalPose?.frame.pose??heroPose.frame.pose)+1}/10 · Opponent ${e.hp}/180 · Ganana mounted · S + attack: crouching variant`
 }
 if(isGrapple()){
  const g=duel.combat.grab,held=g?.interactive,canEscape=!!g&&canBreakClinch(g)&&!duel.combat.hitStop;
  $('chainPrompt').hidden=false;$('count').hidden=true;$('chainPrompt').classList.toggle('open',canEscape);$('chainPrompt').querySelector('kbd')!.textContent=canEscape?'SHIFT':held?.strike?'HIT!':h.throwMotion?'SLAM':'G';
  $('timing').textContent=canEscape?'BREAK FREE!':held?.strike?'CONTACT':h.throwMotion?'THROW!':'GET CLOSE';$('detail').textContent=canEscape?'Target: tap Shift to escape':g?'Each impact stops both fighters':'Shift grab · 1 / 2 punch · A / D throw';$('window').style.width=canEscape?'100%':'0%';
  $('cue').textContent=duel.combat.hitStop>0?(g?.clinch?(g.hits===2?'GANANA!':'BODY BLOW!'):'SLAM!'):held?.strike?'PARTNER STRIKE':held?'1 / 2 STRIKE · A / D THROW':g?'OVER THE HIP → SLAM':grapplePose?'BACK TOGETHER':partnerPose.mounted?'SHIFT GRAB · OR WALK INTO RANGE':'GANANA RETURNING';
  $('status').textContent=`${paused?'Paused · ':''}Prism Clinch · ${held?.damage??180-e.hp} damage · ${g?.hits??0}/3 strikes · Opponent ${e.hp}/180 · ${p.mounted?'Ganana back-to-back':'Ganana assisting'}`
 }else $('chainPrompt').querySelector('kbd')!.textContent='SPACE'
 if(isHypnosis()&&!pair){$('chainPrompt').hidden=$('count').hidden=true;$('cue').textContent=e.hypnosisTicks?'HYPNOTIZED! STRIKE NOW':h.attack?.move==='prism-rush'?(h.attack.frame<42?'PRISM RUSH · PALM':'GANANA · KNOCKBACK'):h.attack?.move==='hypnosis'?'HYPNOSIS':h.hypnosisCooldown?'RECHARGING':'CHOOSE DIRECTION + SPACE';$('status').textContent=`Hypnosis ${h.hypnosisCooldown?Math.ceil(h.hypnosisCooldown/60)+'s':'READY'} · Damage ends daze · Forward+Space Prism Rush ${h.rushCooldown?Math.ceil(h.rushCooldown/60)+'s':'READY'} · S+Space Double Trouble · Neutral Space Twin Tempest`}
 $('health').style.width=`${e.hp/e.maxHp*100}%`;$<HTMLInputElement>('scrub').value=String(Math.min(190,tick))
}
function attack(){if(!ready)return;if(duel.combat.twinPair)pending=true;else if(!duel.combat.fighters[0].attack){if(!isFree())reset();pending=true;paused=false;$('pause').textContent='Pause'}canvas.focus()}
function grab(){if(!ready||!isGrapple())return;grabPending=true;paused=false;$('pause').textContent='Pause';canvas.focus()}
$('grab').onclick=grab;for(const [id,dir] of [['throw-left',-1],['throw-right',1]] as const)$(id).onclick=()=>{throwDirection=dir;canvas.focus()};$('break-free').onclick=()=>{escapePending=true;canvas.focus()}
function normalAttack(button:AttackButton){if(!ready)return;normalPress.add(button);paused=false;$('pause').textContent='Pause';canvas.focus()}
function receive(kind:'body'|'head'|'sweep'){if(!ready||!isFree())return;const [h,e]=duel.combat.fighters;if(h.attack||h.stun||h.blockStun||h.knockdown||h.invulnerable||h.y>0||e.attack||h.hp<=0||duel.combat.twinPair)return;e.x=Math.max(20,Math.min(380,h.x+h.facing*(kind==='head'?34:42)));e.facing=-h.facing as 1|-1;incoming=kind;canvas.focus()}
for(const button of ['lp','hp','lk','hk'] as const)$('normal-'+button).onclick=()=>normalAttack(button)
for(const kind of ['body','head','sweep'] as const)$('test-'+kind).onclick=()=>receive(kind)
$('prism-rush').onclick=()=>{specialContext='forward';paused=false;canvas.focus()};$('hypnosis').onclick=()=>{specialContext='back';paused=false;canvas.focus()};$('double-trouble').onclick=()=>{specialContext='down';paused=false;canvas.focus()};
$('attack').onclick=attack;$('reset').onclick=()=>{reset();render()}
$('pause').onclick=()=>{paused=!paused;$('pause').textContent=paused?'Play':'Pause'}
$('mirror').onclick=()=>{facing=facing===1?-1:1;$('mirror').textContent=facing===1?'Face left':'Face right';reset();render()}
$('sound').onclick=()=>{muted=!muted;$('sound').textContent=muted?'Sound: off':'Sound: on';if(muted)for(const a of audio.values())a.pause()}
for(const id of ['enemy','response','move'])$(id).onchange=()=>{reset();render()}
$<HTMLInputElement>('scrub').oninput=e=>{const to=Number((e.target as HTMLInputElement).value);reset();scrubbing=true;pending=true;for(let i=0;i<to;i++)step();scrubbing=false;paused=true;$('pause').textContent='Play';render()}
window.addEventListener('keydown',e=>{
 if((e.target as HTMLElement).matches('input,select,textarea'))return
 if(!['Space','KeyG','KeyR','KeyP','ShiftLeft','ShiftRight','KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyB','KeyH','KeyK',...Object.keys(normalKeys)].includes(e.code))return
 e.preventDefault();keys.add(e.code);if(e.repeat)return
 if(e.code==='KeyW'||e.code==='ArrowUp')jumpPending=true
 if(normalKeys[e.code])normalAttack(normalKeys[e.code])
 if(e.code==='KeyG'||e.code.startsWith('Shift'))grab();if(e.code==='Space')attack()
 if(e.code==='KeyR'){reset();render()}if(e.code==='KeyP')$('pause').click()
 if(e.code==='KeyB')receive('body');if(e.code==='KeyH')receive('head');if(e.code==='KeyK')receive('sweep')
})
window.addEventListener('keyup',e=>keys.delete(e.code))
window.addEventListener('blur',()=>{keys.clear();normalPress.clear();jumpPending=false;incoming=null;pending=false;paused=true;$('pause').textContent='Play';for(const a of audio.values())a.pause()})
const paths=['ontherise-rush-v1/rush.png','ontherise-hypnosis-v1/hypnosis.png',...new Set(Object.values(riseGrappleArt.clips).flat().map(c=>'ontherise-grapple-v1/'+c.sheet)),...new Set(Object.entries(throwArt.characters).filter(([name])=>name!=='tendai').map(([,c])=>c).flatMap(c=>c.frames.map(f=>'marionette-sprites/'+f.sheet))),...new Set(Object.entries(grappleArt).filter(([name])=>name!=='tendai').map(([,c])=>c).flatMap(c=>c.frames.map(f=>'marionette-sprites/'+f.sheet))),...new Set(Object.values(normalArt.clips).flat().map(c=>'ontherise-normals-v1/'+c.sheet)),...new Set(Object.values(riseMotionArt.clips).flat().map(c=>'ontherise-motion-v1/'+c.sheet)),'ontherise-v2/'+manifest.sheet,...new Set(Object.values(chainArt.clips).flat().map(c=>'ontherise-chain-v1/'+c.sheet)),...fightSpriteSheets().map(s=>'marionette-sprites/'+s)]
void Promise.all(paths.map(path=>new Promise<void>((resolve,reject)=>{const im=new Image();im.onload=()=>{images.set(path,im);resolve()};im.onerror=()=>reject(Error(path));im.src='/art/'+path}))).then(()=>preloadDetailImages(paths)).then(()=>{ready=true;reset();render()}).catch(e=>{$('status').textContent=`Could not load rehearsal: ${String(e)}`})
function loop(now:number){acc+=Math.min(.1,(now-last)/1000)*Number($<HTMLSelectElement>('speed').value);last=now;while(acc>=1/60){if(ready&&!paused)step();acc-=1/60}if(ready)render();requestAnimationFrame(loop)}requestAnimationFrame(loop)
Object.assign(window,{ontheriseReview:()=>({ready,tick,paused,heroPose,normalPose,grapplePose,grab:duel.combat.grab,pair:duel.combat.twinPair,cue:duel.combat.twinPair?twinCue(duel.combat.twinPair):null,hero:duel.combat.fighters[0],enemy:duel.combat.fighters[1],partner:partnerPose,enemyPose,hitStop:duel.combat.hitStop,events:duel.combat.events,played,audioErrors,characterFrames:manifest.clips.ontherise.length,companionFrames:manifest.clips.ganana.length})})
