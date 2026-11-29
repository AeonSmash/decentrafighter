import type {PilotFighter,PilotInput,PilotState,PilotEvent} from './runtime'
import {empressAttack,empressNormalFrame} from './empress-kit'
import contacts from '../../data/empress-chain-contacts.json'
import {DESCENT_CHESTS} from './descent'

export const BLACK_HEART_DAMAGE=[4,4,4,5,5,8,4,4,5,7,5,10] as const
export const BLACK_HEART_GROUND_WINDOW=60,BLACK_HEART_AIR_WINDOW=20
const authored=[3,3,3,3,4,3,3,3,3,4] as const
const beat=(clip:string,ticks:readonly number[],point:readonly number[],zone:'head'|'body'='body')=>({clip,ticks,point,zone,contact:ticks.slice(0,4).reduce((a,b)=>a+b,0),duration:ticks.reduce((a,b)=>a+b,0)})
const normal=(id:Parameters<typeof empressAttack>[0])=>{const n=empressAttack(id)!;return beat(n.clip,n.ticks,[n.x,n.y],n.y>=80?'head':'body')}
export const BLACK_HEART_BEATS=[normal('lp'),normal('hp'),normal('low-hp'),
 beat('knee',authored,contacts.knee.point),beat('hook',authored,contacts.hook.point),beat('uppercut',authored,contacts.uppercut.point,'head'),
 normal('air-lp'),normal('air-hp'),beat('royalty',authored,[46,72],'head'),normal('air-hk'),
 beat('ground-punch',authored,contacts['ground-punch'].point),beat('dumpster-finish',[4,4,4,4,5,4,4,4,4,5],[50,18])] as const
export interface BlackHeartPair {attacker:number;target:number;facing:1|-1;stage:'strike'|'wait'|'launch'|'exit';t:number;age:number;beat:number;hits:number;pending:boolean;floor:number;ax:number;bx:number;ay:number;by:number}
export interface BlackHeartMotion {role:'attacker'|'target';beat:number;pose:number;receiver:number;air:boolean;facing:1|-1}
type Emit=(s:PilotState,e:Omit<PilotEvent,'id'|'frame'>)=>void
const ease=(v:number)=>{const u=Math.max(0,Math.min(1,v));return u*u*(3-2*u)}
export function blackHeartCue(p:BlackHeartPair){
 const window=p.hits<6?BLACK_HEART_GROUND_WINDOW:BLACK_HEART_AIR_WINDOW
 if(p.stage==='wait')return {open:true,next:p.hits+1,remaining:window-p.t,total:window}
 if(p.stage==='launch')return {open:p.t>=14&&p.t<38,next:7,remaining:38-p.t,total:24}
 const a=BLACK_HEART_BEATS[p.beat-1]
 return {open:p.stage==='strike'&&p.beat<6&&p.t>=a.contact+5,next:p.hits+1,remaining:0,total:1}
}
export function beginBlackHeart(s:PilotState,a:PilotFighter,b:PilotFighter){
 if(s.blackHeartPair||s.twinPair||s.grab||s.descent||s.furnace||s.dwarfAerial||!a.empressStyle||a.hp<=0||b.hp<=0||a.stun||a.knockdown||a.plane!==b.plane||b.y>(b.floorY??0))return false
 const facing=a.attack!.facing
 s.blackHeartPair={attacker:a.id,target:b.id,facing,stage:'strike',t:BLACK_HEART_BEATS[0].contact,age:0,beat:1,hits:1,pending:false,floor:a.floorY??0,ax:a.x,bx:b.x,ay:a.y,by:b.y}
 a.blackHeartCooldown=300;b.grabbedBy=a.id
 for(const f of [a,b]){f.vx=f.vy=0;f.buffer=null;f.specialBuffer=null;f.jumpBuffer=0;f.motion=[];f.stun=0;f.knockdown=0;f.guarding=false;f.crouching=false;delete f.recoil;delete f.reaction}
 b.attack=null;b.stun=30
 a.blackHeartMotion={role:'attacker',beat:1,pose:4,receiver:0,air:false,facing}
 b.blackHeartMotion={...a.blackHeartMotion,role:'target',facing:-facing as 1|-1}
 return true
}
export function sampleBlackHeart(s:PilotState,f:PilotFighter,input:PilotInput,fresh:(key:'uppercut'|'grab')=>boolean){
 const p=s.blackHeartPair;if(!p||f.id!==p.attacker&&f.id!==p.target)return false
 if(!s.hitStop&&f.id===p.attacker&&fresh('uppercut')&&blackHeartCue(p).open)p.pending=true
 if(!s.hitStop&&f.id===p.target&&p.stage==='wait'&&p.hits<6&&p.t>=10&&fresh('grab'))clearBlackHeart(s)
 return true
}
export function clearBlackHeart(s:PilotState,settled=false){
 const p=s.blackHeartPair;if(!p)return
 const a=s.fighters.find(f=>f.id===p.attacker),b=s.fighters.find(f=>f.id===p.target)
 for(const f of [a,b])if(f){delete f.blackHeartMotion;f.grabbedBy=null;f.buffer=null;f.specialBuffer=null;f.jumpBuffer=0;f.vx=0;if(settled){f.y=f.floorY??0;f.vy=0}else if(f.y>(f.floorY??0))f.vy=-110}
 if(a){a.attack=null;a.landing=a.landingDuration=9;if(b)a.facing=b.x>=a.x?1:-1}
 if(b){const down=p.hits>=6||b.y>(b.floorY??0)||b.hp<=0;b.stun=down?42:12;b.knockdown=down?42:0;b.invulnerable=down?50:12;b.grappleImmunity=90;b.reaction={kind:down?'knockdown':'hurt',age:0,duration:b.stun,heavy:down,groundAge:settled?18:-1,facing:b.facing};if(settled&&b.hp<=0)b.defeatLaunched=true}
 delete s.blackHeartPair
}
export function updateBlackHeart(s:PilotState,emit:Emit){
 const p=s.blackHeartPair;if(!p||s.hitStop)return
 const a=s.fighters.find(f=>f.id===p.attacker),b=s.fighters.find(f=>f.id===p.target)
 if(!a||!b||a.hp<=0||a.inactive||b.inactive||a.plane!==b.plane||a.stun||a.blockStun||a.knockdown||b.grabbedBy!==a.id||b.lastAttacker!==a.id||a.attack?.move!=='black-heart'||++p.age>1100){clearBlackHeart(s);return}
 p.t++
 const stage=(v:BlackHeartPair['stage'])=>{p.stage=v;p.t=0;p.pending=false;p.ax=a.x;p.bx=b.x;p.ay=a.y;p.by=b.y;if(v==='strike')p.beat=p.hits+1}
 if(b.hp<=0&&p.stage!=='exit')stage('exit')
 const d=p.facing,fl=p.floor; a.facing=d;b.facing=-d as 1|-1;a.vx=a.vy=b.vx=b.vy=0
 let pose=0,receiver=0,air=p.hits>=6,hit=false
 const spec=BLACK_HEART_BEATS[p.beat-1],hand={x:spec.point[0],y:spec.point[1]}
 const style=b.grappleStyle==='counterweight-rigger'||b.grappleStyle==='midnight-marionette'?b.grappleStyle:'curtain-rigger'
 if(p.stage==='strike'){
  pose=empressNormalFrame(spec.ticks,p.t);hit=p.beat>1&&p.t===spec.contact
  if(p.beat<=5){a.y=fl;b.y=fl;air=false;b.x=p.bx+(a.x+d*(hand.x+23)-p.bx)*ease(p.t/spec.contact)}
  else if(p.beat===6){
   air=p.t>=spec.contact;receiver=1
   // The outward recoil drawing presents the chin toward the rising fist.
   // The suspended drawing folds the body behind Empress and obscures impact.
   if(air){const mask=DESCENT_CHESTS[style][1];b.x=a.x+d*(hand.x+mask.x);b.y=fl+hand.y-mask.y+26*ease((p.t-spec.contact)/(spec.duration-spec.contact))}
  }else if(p.beat<=9){
   // Each accepted aerial action loses height; the bodies never hover on punches.
   a.y=Math.max(fl+12,p.ay-(p.beat===9?18:14)*ease(p.t/spec.duration));receiver=p.t>=spec.contact&&p.t<spec.contact+4?1:0
   const c=DESCENT_CHESTS[style][receiver];b.x=p.bx+(a.x+d*(hand.x+c.x)-p.bx)*ease(p.t/spec.contact);b.y=Math.max(fl+4,p.by+(a.y+hand.y-c.y-p.by)*ease(p.t/spec.contact))
  }else if(p.beat===10){
   a.y=p.t<=spec.contact?p.ay+(fl+10-p.ay)*ease(p.t/spec.contact):fl+10*(1-ease((p.t-spec.contact)/(spec.duration-spec.contact)))
   b.y=p.by+(fl-p.by)*ease(p.t/spec.contact);receiver=p.t>=spec.contact&&p.t<spec.contact+4?2:3
   const c=DESCENT_CHESTS[style][receiver];b.x=p.bx+(a.x+d*(hand.x+c.x)-p.bx)*ease(p.t/spec.contact)
  }else {a.y=b.y=fl;receiver=p.t>=spec.contact&&p.t<spec.contact+4?2:3;const c=DESCENT_CHESTS[style][3];b.x=p.bx+(a.x+d*(hand.x+c.x)-p.bx)*ease(p.t/spec.contact)}
 }else if(p.stage==='launch'){
  air=true;receiver=1;pose=Math.min(4,Math.floor(p.t/4));a.y=fl+82*ease(p.t/14);b.y=p.by+(fl+100-p.by)*ease(p.t/14)
 }else if(p.stage==='wait'){
  pose=9;receiver=p.hits>=10?3:0
  if(p.hits>=6&&p.hits<10){const fall=Math.min(12,p.t*.5);a.y=p.ay-fall;b.y=Math.max(fl+3,p.by-fall)}
 }else{
  pose=9;receiver=p.hits>=10?3:0
  a.y=p.ay+(fl-p.ay)*ease(p.t/28);b.y=p.by+(fl-p.by)*ease(p.t/28)
  a.x=p.ax-d*18*ease(p.t/28)
  if(p.t>=32){clearBlackHeart(s,true);return}
 }
 const lo=Math.min(a.x,b.x)-60,hi=Math.max(a.x,b.x)+60,w=s.width??960,shift=lo<0?-lo:hi>w?w-hi:0
 if(shift){a.x+=shift;b.x+=shift;p.ax+=shift;p.bx+=shift}
 if(hit&&b.hp>0){
  const damage=Math.min(b.hp,BLACK_HEART_DAMAGE[p.beat-1]);b.hp-=damage;p.hits=p.beat;b.hitsTaken=p.hits;b.lastAttacker=a.id;a.combo=p.hits
  s.hitStop=p.beat===12?18:p.beat===6||p.beat===10?14:p.beat>=7?10:9
  emit(s,{kind:'hit',chain:true,actor:a.id,target:b.id,move:'black-heart',x:a.x+d*hand.x,y:a.y+hand.y,damage,combo:p.hits,direction:d,strike:p.hits,strikes:12})
  b.impact={id:s.eventSerial,age:0,zone:spec.zone,facing:-d as 1|-1}
  if(p.beat>=10)emit(s,{kind:'ground-impact',actor:b.id,target:b.id,move:'black-heart',x:b.x,y:fl})
 }
 a.blackHeartMotion={role:'attacker',beat:p.beat,pose,receiver,air,facing:d};b.blackHeartMotion={...a.blackHeartMotion,role:'target',facing:-d as 1|-1}
 b.stun=30
 if(p.stage==='strike'&&p.t>=spec.duration){if(p.beat===12)stage('exit');else if(p.beat===6)stage('launch');else if(p.pending)stage('strike');else stage('wait')}
 else if(p.stage==='wait'){if(p.pending)stage('strike');else if(p.t>=(p.hits<6?BLACK_HEART_GROUND_WINDOW:BLACK_HEART_AIR_WINDOW))stage('exit')}
 else if(p.stage==='launch'){if(p.pending)stage('strike');else if(p.t>=38)stage('exit')}
 if(p.stage==='strike'&&p.t===0)a.blackHeartMotion={...a.blackHeartMotion,beat:p.beat,pose:0}
}
