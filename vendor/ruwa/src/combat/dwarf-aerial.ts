import type {PilotFighter,PilotInput,PilotState,PilotEvent} from './runtime'
import {DESCENT_CHESTS} from './descent'

export const AERIAL_WINDOW=48
export const AERIAL_CHOICE=60
export const AERIAL_LIMIT=12
// Measured knuckles in the packed contact drawings, relative to (96,168).
// On the ground the dwarf kneels on the victim's torso (15-unit support).
export const AERIAL_HAND={x:48,y:55},GROUND_HAND={x:26,y:7},GROUND_SUPPORT=15
export type AerialStage='launch'|'chase'|'wait'|'strike'|'drop'|'flip'
export interface DwarfAerial {attacker:number;target:number;facing:1|-1;stage:AerialStage;t:number;age:number;hits:number;beat:number;ax:number;bx:number;floor:number;released:boolean;pending:boolean;startY:number;targetStartY:number;targetStartX:number}
export interface DwarfAerialMotion {role:'attacker'|'target';clip:'skybreaker'|'air-punch'|'front-slam'|'ground-finish';pose:number;receiver:number;facing:1|-1;angle?:number}
// Measured two-hand grips in front-slam's fixed 192px cells. Receiver rotation
// is around that shared grip, not its sprite origin or the stage floor.
export const SLAM_GRIPS=[{x:40,y:58},{x:28,y:55},{x:14,y:40},{x:8,y:32},{x:-17,y:37},{x:-19,y:57},{x:2,y:68},{x:29,y:35},{x:23,y:7},{x:33,y:11}]
export const SLAM_ANGLES=[0,0,30,65,130,205,270,270,0,0]
export const SLAM_CONTACT=32,SLAM_END=44
export function aerialCanBuffer(p:DwarfAerial){return p.stage==='wait'||p.stage==='chase'&&p.t>=8||p.stage==='strike'&&p.t>=(p.beat===9?38:18)}
type Emit=(s:PilotState,e:Omit<PilotEvent,'id'|'frame'>)=>void
const ease=(v:number)=>{const t=Math.max(0,Math.min(1,v));return t*t*(3-2*t)}
const actor=(s:PilotState,id:number)=>s.fighters.find(f=>f.id===id)
export function beginDwarfAerial(s:PilotState,a:PilotFighter,b:PilotFighter){
 if(s.dwarfAerial||s.descent||s.grab||s.furnace||a.hp<=0||b.hp<=0||a.stun||a.knockdown)return false
 s.dwarfAerial={attacker:a.id,target:b.id,facing:a.attack!.facing,stage:'launch',t:0,age:0,hits:6,beat:6,ax:a.x,bx:b.x,floor:a.floorY??0,released:false,pending:false,startY:a.y,targetStartY:b.y,targetStartX:b.x}
 delete a.dwarfChain
 for(const f of [a,b]){f.vx=0;f.vy=0;f.buffer=null;f.specialBuffer=null;f.jumpBuffer=0;f.motion=[];f.guarding=false;f.crouching=false;f.stun=0;f.knockdown=0;f.invulnerable=0;delete f.recoil;delete f.reaction;delete f.clinchMotion;delete f.caughtMotion;delete f.throwMotion}
 b.attack=null;b.grabbedBy=a.id
 a.dwarfAerialMotion={role:'attacker',clip:'skybreaker',pose:4,receiver:0,facing:a.facing}
 b.dwarfAerialMotion={role:'target',clip:'air-punch',pose:0,receiver:0,facing:-a.facing as 1|-1}
 return true
}
export function sampleDwarfAerial(s:PilotState,f:PilotFighter,input:PilotInput,fresh:(key:'uppercut'|'lp'|'hp')=>boolean){
 const p=s.dwarfAerial;if(!p||f.id!==p.attacker&&f.id!==p.target)return false
 if(f.id===p.attacker){
  if(!input.uppercut)p.released=true
  if(p.stage==='launch'&&p.released&&fresh('uppercut')&&!input.down)p.pending=true
  // One fresh punch may buffer into the next beat, including during impact pause.
  // Holding or spamming before the recovery cannot enqueue the whole sequence.
  if(aerialCanBuffer(p)&&(fresh('lp')||fresh('hp')))p.pending=true
 }
 return true
}
export function clearDwarfAerial(s:PilotState,ground=false){
 const p=s.dwarfAerial;if(!p)return
 const a=actor(s,p.attacker),b=actor(s,p.target)
 for(const f of [a,b])if(f){
  delete f.dwarfAerialMotion;f.grabbedBy=null;f.buffer=null;f.specialBuffer=null;f.jumpBuffer=0;f.vx=0
  if(ground){f.y=f.floorY??0;f.vy=0}else if(f.y>(f.floorY??0))f.vy=-100
 }
 if(a){a.attack=null;a.landing=ground?8:0;a.landingDuration=8;if(b)a.facing=b.x>=a.x?1:-1}
 if(b){b.stun=42;b.knockdown=42;b.invulnerable=54;b.grappleImmunity=90;b.reaction={kind:'knockdown',age:0,duration:42,heavy:true,groundAge:ground?18:-1,facing:b.facing};if(a)b.facing=-a.facing as 1|-1;if(b.hp<=0)b.defeatLaunched=true}
 delete s.dwarfAerial
}
export function updateDwarfAerial(s:PilotState,emit:Emit){
 const p=s.dwarfAerial;if(!p||s.hitStop)return
 const a=actor(s,p.attacker),b=actor(s,p.target)
 if(!a||!b||a.inactive||b.inactive||a.hp<=0||a.stun||a.blockStun||a.knockdown||a.plane!==b.plane){clearDwarfAerial(s);return}
 p.t++;p.age++
 if(p.age>420){clearDwarfAerial(s);return}
 const stage=(next:AerialStage)=>{p.stage=next;p.t=0;p.pending=false;p.startY=a.y;p.targetStartY=b.y;p.targetStartX=b.x;if(next==='strike')p.beat=p.hits+1}
 if(b.hp<=0&&p.stage!=='strike'&&p.stage!=='drop'&&p.stage!=='flip')stage('drop')
 let clip:DwarfAerialMotion['clip']='air-punch',pose=0,receiver=0,hitNow=false,receiverAngle=0
 const dir=p.facing,fl=p.floor
 a.facing=dir;b.facing=-dir as 1|-1;a.vx=a.vy=b.vx=b.vy=0
 if(p.stage==='launch'){
  clip='skybreaker';pose=Math.min(9,4+Math.floor(p.t/5));a.y=fl
  b.y=fl+130*ease(p.t/24);b.x=p.bx;receiver=0
  if(p.pending){stage('chase');emit(s,{kind:'jump',actor:a.id,move:'dwarf-launch',x:a.x,y:a.y})}
  else if(p.t>=AERIAL_WINDOW){clearDwarfAerial(s);return}
 }else if(p.stage==='chase'){
  a.y=p.startY+(fl+126-p.startY)*ease(p.t/16);b.y=p.targetStartY+(fl+126-p.targetStartY)*ease(p.t/16)
  b.x=p.bx+(p.ax+dir*48-p.bx)*ease(p.t/16)
  if(p.t>=16){const pending=p.pending;stage('wait');p.pending=pending}
 }else if(p.stage==='wait'){
  const ground=p.hits>=9;clip=ground?'ground-finish':'air-punch';pose=ground?3:0
  receiver=ground?3:0
  // Retain the achieved height: neither punch recovery nor the next prompt
  // may snap the pair back to the top of the jump. Choice time drifts down too.
  a.y=ground?fl+GROUND_SUPPORT:Math.max(fl+36,a.y-.12)
  if(p.pending){stage('strike');emit(s,{kind:'action',actor:a.id,move:'dwarf-aerial',x:a.x,y:a.y+55})}
  else if(p.t>=AERIAL_CHOICE){stage(ground?'flip':'drop')}
 }else if(p.stage==='strike'){
  const next=p.beat,slam=next===9,ground=next>=10
  clip=slam?'front-slam':ground?'ground-finish':'air-punch'
  // Each punch gets chamber -> contact -> release. Impact happens at pose4.
  if(slam){
   pose=p.t<32?Math.floor(p.t/4):p.t<38?8:9
   // Catch, chin tuck, forward rotation, then put the receiver's BACK down.
   // No extra counted hit for grabbing or turning; hit9 is the floor contact.
   a.y=p.startY+(fl+GROUND_SUPPORT-p.startY)*ease(p.t/SLAM_CONTACT)
   receiver=p.t<32?0:p.t<38?2:3
   receiverAngle=SLAM_ANGLES[pose]?-dir*SLAM_ANGLES[pose]*Math.PI/180:0
   hitNow=p.t===SLAM_CONTACT&&b.hp>0
  }else{
   pose=ground?(p.t<12?3:p.t<18?4:5):Math.min(9,Math.floor(p.t/3))
   a.y=ground?fl+GROUND_SUPPORT:p.startY-Math.min(next===7?30:34,Math.max(0,p.startY-fl-38))*ease(p.t/30)
   receiver=ground?(p.t>=12&&p.t<18?2:3):(p.t>=12&&p.t<18?1:0)
   hitNow=p.t===12&&b.hp>0
  }
  if(p.t>=(slam?SLAM_END:30)){const pending=p.pending;if(p.hits>=12||b.hp<=0)stage(p.hits>=9?'flip':'drop');else{stage('wait');p.pending=pending}}
 }else if(p.stage==='drop'){
  clip='ground-finish';pose=Math.min(2,Math.floor(p.t/4));receiver=3
  a.y=p.startY+(fl-p.startY)*ease(p.t/12);b.y=p.targetStartY+(fl-p.targetStartY)*ease(p.t/12)
  if(p.t>=12){emit(s,{kind:'land',actor:a.id,move:'dwarf-aerial',x:a.x,y:fl});stage('flip')}
 }else{
  clip='ground-finish';pose=Math.min(9,6+Math.floor(p.t/8));receiver=3
  a.x=p.ax-dir*64*ease(p.t/30);a.y=fl+(p.startY-fl)*(1-ease(p.t/30))+Math.sin(Math.PI*Math.min(1,p.t/30))*48;b.y=fl
  if(p.t===1)emit(s,{kind:'jump',actor:a.id,move:'dwarf-aerial',x:a.x,y:a.y})
  if(p.t>=32){emit(s,{kind:'land',actor:a.id,move:'dwarf-aerial',x:a.x,y:fl});clearDwarfAerial(s,true);return}
 }
 if(p.stage==='wait'||p.stage==='strike'){
  const c=DESCENT_CHESTS[b.grappleStyle&&b.grappleStyle!=='chrono-t'&&b.grappleStyle!=='ember-dwarf'&&b.grappleStyle!=='ontherise'?b.grappleStyle:'curtain-rigger'][receiver]
  const slam=p.stage==='strike'&&p.beat===9,ground=p.stage==='strike'?p.beat>=10:p.hits>=9
  const hand=slam?SLAM_GRIPS[pose]:ground?GROUND_HAND:AERIAL_HAND
  const targetX=p.ax+dir*(hand.x+c.x)
  if(slam&&p.t<32){
   const x=-dir*c.x,y=c.y-72,cos=Math.cos(receiverAngle),sin=Math.sin(receiverAngle)
   const bx=a.x+dir*hand.x-(x*cos-y*sin),by=a.y+hand.y-(x*sin+y*cos)-72
   const entry=ease(p.t/4)
   b.x=p.targetStartX+(bx-p.targetStartX)*entry;b.y=p.targetStartY+(by-p.targetStartY)*entry
  }else{
   b.x=targetX;b.y=ground||slam?fl:Math.max(fl,a.y+hand.y-c.y)
  }
 }
 const min=Math.min(a.x-52,b.x-52),max=Math.max(a.x+52,b.x+52),width=s.width??960
 const shift=min<0?-min:max>width?width-max:0
 if(shift){a.x+=shift;b.x+=shift;p.ax+=shift;p.bx+=shift;p.targetStartX+=shift}
 // Emit after contact registration and wall adjustment, so sparks and sound
 // agree with the visible knuckles even at either stage boundary.
 if(hitNow){
  const ground=p.beat>=9,hand=p.beat===9?SLAM_GRIPS[8]:ground?GROUND_HAND:AERIAL_HAND
  const damage=Math.min(b.hp,[3,3,4,4,4,6][p.hits-6]);b.hp-=damage;p.hits++;b.hitsTaken=p.hits;b.lastAttacker=a.id;a.combo=p.hits
  s.hitStop=p.hits===9?16:p.hits===12?14:p.hits>=10?11:9
  emit(s,{kind:'hit',chain:true,actor:a.id,target:b.id,move:'dwarf-aerial',x:a.x+dir*hand.x,y:a.y+hand.y,damage,combo:p.hits,direction:dir,strike:p.hits-6,strikes:6})
  b.impact={id:s.eventSerial,age:0,zone:ground?'body':'head',facing:-dir as 1|-1}
  if(p.hits===9)emit(s,{kind:'ground-impact',actor:b.id,target:b.id,move:'dwarf-aerial',x:b.x,y:fl})
 }
 a.dwarfAerialMotion={role:'attacker',clip,pose,receiver,facing:dir};b.dwarfAerialMotion={role:'target',clip,pose,receiver,facing:-dir as 1|-1,angle:receiverAngle}
}
