import type {PilotFighter,PilotInput,PilotState,PilotEvent} from './runtime'
import {DESCENT_CHESTS} from './descent'
import {CHRONO_STATURE} from './chrono-kit'

export const TWIN_GROUND_WINDOW=66,TWIN_AIR_WINDOW=24,TWIN_LAUNCH_OPEN=22,TWIN_LAUNCH_CLOSE=52
export const TWIN_DAMAGE=[4,4,4,4,4,8,3,3,5,7,4,7] as const
export type TwinStage='strike'|'wait'|'launch'|'exit'
export interface TwinPair {attacker:number;target:number;facing:1|-1;stage:TwinStage;t:number;age:number;beat:number;hits:number;pending:boolean;ax:number;bx:number;floor:number;ay:number;by:number;exitAir:boolean;landed:boolean}
export interface TwinMotion {role:'attacker'|'target';clip:'ground'|'air'|'finish';pose:number;receiver:number;facing:1|-1;airborneTarget?:boolean}
export interface TwinCompanion {x:number;y:number;pose:number;facing:1|-1;front:boolean;mounted:boolean;perched:boolean}
type Emit=(s:PilotState,e:Omit<PilotEvent,'id'|'frame'>)=>void
const ease=(v:number)=>{const u=Math.min(1,Math.max(0,v));return u*u*(3-2*u)}
const actor=(s:PilotState,id:number)=>s.fighters.find(f=>f.id===id)
const alive=(a?:PilotFighter,b?:PilotFighter)=>!!a&&!!b&&!a.inactive&&!b.inactive&&a.hp>0&&a.plane===b.plane
export function twinCue(p:TwinPair){
 if(p.stage==='wait')return {open:true,remaining:(p.hits<6?TWIN_GROUND_WINDOW:TWIN_AIR_WINDOW)-p.t,total:p.hits<6?TWIN_GROUND_WINDOW:TWIN_AIR_WINDOW,next:p.hits+1}
 if(p.stage==='launch')return {open:p.t>=TWIN_LAUNCH_OPEN&&p.t<TWIN_LAUNCH_CLOSE,remaining:TWIN_LAUNCH_CLOSE-p.t,total:TWIN_LAUNCH_CLOSE-TWIN_LAUNCH_OPEN,next:7}
 // Early ground taps have a short recovery buffer. The aerial half is cue-only.
 return {open:p.stage==='strike'&&p.beat<6&&p.t>=18,remaining:0,total:1,next:p.hits+1}
}
export function beginTwin(s:PilotState,a:PilotFighter,b:PilotFighter){
 if(s.twinPair||s.dwarfAerial||s.descent||s.grab||s.furnace||!alive(a,b)||b.hp<=0||a.stun||a.knockdown||b.y>(b.floorY??0))return false
 s.twinPair={attacker:a.id,target:b.id,facing:a.attack!.facing,stage:'strike',t:12,age:0,beat:1,hits:1,pending:false,ax:a.x,bx:b.x,floor:a.floorY??0,ay:a.y,by:b.y,exitAir:false,landed:false}
 a.twinCooldown=240;b.grabbedBy=a.id
 for(const f of [a,b]){f.vx=f.vy=0;f.buffer=null;f.specialBuffer=null;f.jumpBuffer=0;f.motion=[];f.stun=0;f.knockdown=0;f.guarding=false;f.crouching=false;delete f.recoil;delete f.reaction}
 b.attack=null;b.stun=30;a.twinMotion={role:'attacker',clip:'ground',pose:2,receiver:0,facing:a.facing};b.twinMotion={role:'target',clip:'ground',pose:2,receiver:0,facing:-a.facing as 1|-1}
 return true
}
export function sampleTwin(s:PilotState,f:PilotFighter,input:PilotInput,fresh:(key:'uppercut'|'grab')=>boolean){
 const p=s.twinPair;if(!p||f.id!==p.attacker&&f.id!==p.target)return false
 if(f.id===p.attacker&&fresh('uppercut')&&!s.hitStop&&twinCue(p).open)p.pending=true
 // The perch is escapable during the generous ground-choice interval.
 if(f.id===p.target&&p.stage==='wait'&&p.hits<6&&p.t>=10&&fresh('grab')&&!s.hitStop)clearTwin(s)
 return true
}
export function clearTwin(s:PilotState,settled=false){
 const p=s.twinPair;if(!p)return
 const a=actor(s,p.attacker),b=actor(s,p.target)
 for(const f of [a,b])if(f){delete f.twinMotion;f.grabbedBy=null;f.buffer=null;f.specialBuffer=null;f.jumpBuffer=0;f.vx=0;if(settled){f.y=f.floorY??0;f.vy=0}else if(f.y>(f.floorY??0))f.vy=-110}
 if(a){a.attack=null;a.landing=8;a.landingDuration=8;if(b)a.facing=b.x>=a.x?1:-1}
 if(b){
  const down=p.hits>=6||b.y>(b.floorY??0)||b.hp<=0
  b.stun=down?42:12;b.knockdown=down?42:0;b.invulnerable=down?50:12;b.grappleImmunity=90
  b.reaction={kind:down?'knockdown':'hurt',age:0,duration:b.stun,heavy:down,groundAge:settled?18:-1,facing:b.facing}
  if(b.hp<=0&&settled)b.defeatLaunched=true
 }
 delete s.twinPair
}
function receiverChest(b:PilotFighter,index:number){return DESCENT_CHESTS[b.grappleStyle&&b.grappleStyle!=='chrono-t'&&b.grappleStyle!=='ember-dwarf'&&b.grappleStyle!=='ontherise'?b.grappleStyle:'curtain-rigger'][index]}
export function updateTwin(s:PilotState,emit:Emit){
 const p=s.twinPair;if(!p||s.hitStop)return
 const a=actor(s,p.attacker),b=actor(s,p.target)
 if(!alive(a,b)||!a||!b||a.stun||a.blockStun||a.knockdown||b.grabbedBy!==a.id||(a.attack?.move!=='chrono-chain'&&a.attack?.move!=='twin-tempest')||b.lastAttacker!==a.id){clearTwin(s);return}
 if(++p.age>1200){clearTwin(s);return}p.t++
 const stage=(next:TwinStage)=>{p.stage=next;p.t=0;p.pending=false;p.ay=a.y;p.by=b.y;p.bx=b.x;if(next==='strike')p.beat=p.hits+1;if(next==='exit')p.exitAir=a.y>p.floor||p.hits>=6}
 if(b.hp<=0&&p.stage!=='exit')stage('exit')
 const d=p.facing,fl=p.floor,chrono=!!a.chronoStyle,move=chrono?'chrono-chain' as const:'twin-tempest' as const
 a.facing=d;b.facing=-d as 1|-1;a.vx=a.vy=b.vx=b.vy=0
 let clip:TwinMotion['clip']='ground',pose=1,receiver=0,hit=false,hand={x:52,y:66}
 if(p.stage==='wait'){
  const air=p.hits>=6&&p.hits<10,ground=p.hits>=10
  clip=air?'air':ground?'finish':'ground';pose=air?1:ground?1:3;receiver=ground?3:0
  if(air){a.y=Math.max(fl+36,a.y-.18);const c=receiverChest(b,0);b.x=a.x+d*(48+c.x);b.y=a.y+93-c.y}
  if(p.pending)stage('strike')
  else if(p.t>=(p.hits<6?TWIN_GROUND_WINDOW:TWIN_AIR_WINDOW))stage('exit')
 }else if(p.stage==='launch'){
  clip='air';pose=p.t<8?0:1;receiver=0
  a.y=fl+90*ease(p.t/22);b.y=p.by+(fl+110-p.by)*ease(p.t/22)
  if(p.pending)stage('strike');else if(p.t>=TWIN_LAUNCH_CLOSE)stage('exit')
 }else if(p.stage==='strike'){
  const beat=p.beat,t=p.t
  if(beat<=5){pose=t<5?1:t<12?3:t<17?(beat%2?2:4):3;hand={x:beat%2?57:43,y:66};hit=t===12&&beat>1}
  else if(beat===6){pose=t<6?5:t<12?6:t<20?7:8;hand={x:29,y:116};hit=t===16;if(t>=16){const mask=b.grappleStyle==='counterweight-rigger'?{x:-21,y:82}:b.grappleStyle==='midnight-marionette'?{x:-20,y:87}:{x:-16,y:82};b.x=a.x+d*(hand.x+mask.x);b.y=fl+hand.y-mask.y+20*ease((t-16)/12)}}
  else if(beat<=9){
   clip='air';pose=beat===9?(t<6?1:t<12?2:t<17?3:4):1;receiver=t>=12&&t<17?1:0;hand={x:beat===9?57:56,y:beat===9?96:93};hit=t===12
   a.y=p.ay-(beat===9?26:9)*ease(t/28)
   const c=receiverChest(b,receiver);b.x=p.bx+(a.x+d*(hand.x+c.x)-p.bx)*ease(t/12);b.y=Math.max(fl+15,p.by+(a.y+hand.y-c.y-p.by)*ease(t/12))
  }else if(beat===10){
   clip='air';pose=t<6?4:t<12?5:t<19?6:t<24?7:9;receiver=t<16?0:t<20?2:3;hand={x:51,y:10};hit=t===16
   a.y=t<=16?p.ay+(fl+15-p.ay)*ease(t/16):fl+15*(1-ease((t-16)/12));b.y=p.by+(fl-p.by)*ease(t/16);b.x=p.bx
  }else{
   clip='finish';pose=t<6?1:t<12?2:t<17?3:4;receiver=t>=16&&t<20?2:3;hand={x:33,y:5};hit=t===12;a.y=fl;b.y=fl+(t>=16&&t<20?3:0)
   const c=receiverChest(b,receiver);b.x=a.x+d*(hand.x+c.x)
  }
  if(t>=28){if(p.beat===6)stage('launch');else if(p.hits>=12)stage('exit');else{const pending=p.pending;stage('wait');p.pending=pending}}
 }else{
  // Ground chains recover in place; completed/aerial chains backflip clear.
  const u=Math.min(1,p.t/36);clip=p.exitAir?'finish':'ground';pose=p.exitAir?(p.t<6?4:p.t<12?5:p.t<20?6:p.t<27?7:p.t<32?8:9):p.t<8?3:9;receiver=p.hits>=6?3:0
  a.x=p.ax-d*(p.exitAir?58:0)*ease(u);a.y=fl+(p.ay-fl)*(1-ease(u))+(p.exitAir?48*Math.sin(Math.PI*u):0)
  b.y=p.by+(fl-p.by)*ease(Math.min(1,p.t/16))
  if(p.t>=16&&!p.landed&&p.hits>=6){p.landed=true;emit(s,{kind:'land',actor:b.id,move,x:b.x,y:fl})}
  if(p.t>=36){clearTwin(s,true);return}
 }
 // Chrono owns separate kick-led choreography over the same tested input/receipt clock.
 if(chrono){
  const t=p.t,beat=p.beat
  if(p.stage==='strike'){
   if(beat<=5){const contact=beat===5?6:beat%2?2:4;pose=t<5?1:t<12?Math.max(1,contact-1):t<17?contact:3;hand={x:beat===5?84:beat%2?87:62,y:beat===5?115:beat%2?79:100}}
   else if(beat===6){pose=t<6?5:t<12?7:t<20?8:9;hand={x:61,y:129}}
   else if(beat<=9){const contact=beat===7?3:beat===8?5:8;pose=t<6?1:t<12?contact-1:t<17?contact:Math.min(9,contact+1);hand={x:beat===8?44:beat===9?43:57,y:beat===8?105:beat===9?20:79}}
   else if(beat===10){pose=t<6?7:t<16?8:9;hand={x:51,y:10}}
   else {pose=t<6?0:t<12?1:t<17?2:3;hand={x:14,y:5}}
   hand={x:hand.x*CHRONO_STATURE,y:hand.y*CHRONO_STATURE}
   // Re-register the receiver AFTER selecting Chrono's actual contact surface.
   // This preserves the shared clock while avoiding OTR's old hand coordinates.
   if(beat>=7&&beat<=9){const c=receiverChest(b,receiver);b.x=p.bx+(a.x+d*(hand.x+c.x)-p.bx)*ease(t/12);b.y=Math.max(fl+3,p.by+(a.y+hand.y-c.y-p.by)*ease(t/12))}
   else if(beat>=11){const c=receiverChest(b,3);b.x=a.x+d*(hand.x+c.x);b.y=fl;receiver=3}
   else if(beat===6&&t>=16){const mask=b.grappleStyle==='midnight-marionette'?{x:-20,y:87}:b.grappleStyle==='counterweight-rigger'?{x:-21,y:82}:{x:-16,y:82};b.x=a.x+d*(hand.x+mask.x);b.y=fl+hand.y-mask.y+20*ease((t-16)/12)}
  }else if(p.stage==='wait'){pose=p.hits>=10?0:p.hits>=6?1:3}
 }
 const min=Math.min(a.x-60,b.x-60),max=Math.max(a.x+60,b.x+60),w=s.width??960,shift=min<0?-min:max>w?w-max:0
 if(shift){a.x+=shift;b.x+=shift;p.ax+=shift;p.bx+=shift}
 if(hit&&b.hp>0){
  const damage=Math.min(b.hp,TWIN_DAMAGE[p.beat-1]);b.hp-=damage;p.hits=p.beat;b.hitsTaken=p.hits;b.lastAttacker=a.id;a.combo=p.hits
  s.hitStop=p.beat===6?14:p.beat===10||p.beat===12?16:p.beat>=7?10:9
  emit(s,{kind:'hit',chain:true,actor:a.id,target:b.id,move,x:a.x+d*hand.x,y:a.y+hand.y,damage,combo:p.hits,direction:d,strike:p.hits,strikes:12})
  b.impact={id:s.eventSerial,age:0,zone:p.beat<=5||p.beat>=10?'body':'head',facing:-d as 1|-1}
  if(p.beat===10)emit(s,{kind:'ground-impact',actor:b.id,target:b.id,move,x:b.x,y:fl})
 }
 a.twinMotion={role:'attacker',clip,pose,receiver,facing:d};b.twinMotion={role:'target',clip,pose,receiver,facing:-d as 1|-1,airborneTarget:p.beat===6&&p.t>=16}
 // Ground receiver uses normal authored hurt/recovery; airborne pairing owns it.
 if(p.hits<6)b.stun=30
}
/** Visual companion position: same shared phase, one creature, never duplicated. */
export function twinCompanion(s:PilotState,headAnchor?:{x:number;y:number}):TwinCompanion|undefined{
 const p=s.twinPair;if(!p)return
 const a=actor(s,p.attacker),b=actor(s,p.target);if(!a||!b||a.chronoStyle)return
 const d=p.facing,m=a.twinMotion,back=m?.clip==='finish'?[[-15,82],[-16,73],[-16,75],[-15,60],[-16,75],[-9,94],[-12,60],[0,53],[-15,82],[-9,103]][m.pose]:m?.clip==='air'?[-12,100]:[-9,103],mount={x:a.x+d*back[0],y:a.y+back[1]},head=headAnchor??{x:b.x-d*15,y:b.y+120}
 let x=head.x,y=head.y,pose=3,front=true,perched=p.hits<6,mounted=false,facing=d
 if(p.beat===1&&p.stage==='strike'&&p.t<24){const u=ease((p.t-12)/12);x=mount.x+(head.x-mount.x)*u;y=mount.y+(head.y-mount.y)*u+30*Math.sin(Math.PI*u);pose=p.t<16?1:p.t<21?2:3;perched=p.t>=21;front=p.t>=17;if(p.t>=21)facing=-d as 1|-1}
 else if(p.stage==='strike'&&p.beat===6&&p.t>=8){const u=ease((p.t-8)/8);x=head.x+(a.x+d*95-head.x)*u;y=head.y+(p.floor+150-head.y)*u;pose=5;perched=false;front=false}
 else if(p.hits<6){pose=3;facing=-d as 1|-1}
 else if(p.stage==='launch'){
  const u=ease(p.t/20);x=a.x+d*(95-58*u);y=p.floor+150+(a.y+93-p.floor-150)*u+18*Math.sin(Math.PI*u);pose=p.t<12?5:6;perched=false
 }else if(p.hits>=6&&p.hits<=8&&(p.stage==='wait'||p.stage==='strike'&&p.beat<=8)){
  pose=p.stage==='strike'&&p.t>=12&&p.t<17?(p.beat===7?7:8):6
  x=a.x+d*37;y=a.y+93;perched=false
 }else if(p.stage==='strike'&&p.beat===9){
  const u=ease(p.t/22);x=a.x+d*37+(mount.x-a.x-d*37)*u;y=a.y+93+(mount.y-a.y-93)*u+24*Math.sin(Math.PI*u)
  pose=p.t<13?5:9;front=p.t<18;mounted=p.t>=22;perched=false;facing=(p.t>=18?-d:d) as 1|-1
 }else{x=mount.x;y=mount.y;pose=9;perched=false;front=false;mounted=true;facing=-d as 1|-1}
 if(p.stage==='exit'&&p.hits<9){
  const from=p.hits<6?head:{x:a.x+d*37,y:a.y+93},u=ease(p.t/20)
  x=from.x+(mount.x-from.x)*u;y=from.y+(mount.y-from.y)*u+28*Math.sin(Math.PI*u);pose=p.t<12?5:9;front=p.t<18;mounted=p.t>=20;perched=false;facing=(p.t>=18?-d:d) as 1|-1
 }
 return {x,y,pose,facing,front,mounted,perched}
}
