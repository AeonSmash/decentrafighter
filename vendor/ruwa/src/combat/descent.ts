import type {PilotState,PilotFighter,PilotInput,PilotEvent} from './runtime'
import {unifiedTendaiContacts} from './unified-tendai-contact'

/** Confirmed airborne continuation. All clocks exclude hitstop; no raw-time damage. */
export const DESCENT_WINDOW=42
// A short readable aerial confirm; normal flight resumes on acceptance/expiry.
export const DESCENT_FLIGHT_RATE=.6
export const DESCENT_HITS=[12,28,44,68] as const
export const DESCENT_END=112
export interface DescentWindow {attacker:number;target:number;actionId:number;age:number;released:boolean}
export interface DescentPair {
 attacker:number;target:number;actionId:number;empowered:boolean;frame:number;facing:1|-1
 ax:number;ay:number;bx:number;by:number;floor:number;hits:number
}
export interface DescentMotion {frame:number;role:'attacker'|'target';facing:1|-1}
type Emit=(s:PilotState,e:Omit<PilotEvent,'id'|'frame'>)=>void
const actor=(s:PilotState,id:number)=>s.fighters.find(f=>f.id===id)
const ease=(t:number)=>{const u=Math.max(0,Math.min(1,t));return u*u*(3-2*u)}
export function descentPose(m:DescentMotion){
 const t=m.frame
 if(m.role==='target'){
  if(t>=56)return t>=68&&t<74?2:3
  // Recoil begins on EACH receipt, then releases. A third hit must not reuse
  // an already-held second-hit drawing with no new visible response.
  return DESCENT_HITS.slice(0,3).some(hit=>t>=hit&&t<hit+4)?1:t>=48?1:0
 }
 return t<6?0:t<12?1:t<16?2:t<22?3:t<28?4:t<32?5:t<38?6:t<44?4:t<50?7:t<58?8:t<68?9:t<74?10:t<80?11:t<86?12:t<100?13:t<106?14:15
}
// Packed sprite landmarks relative to (96,168). Whole-pose placement only.
// Individual knuckles and receiving upper-body/mask surfaces, not stretched hitboxes.
export const DESCENT_HANDS=[{x:37,y:40},{x:31,y:53},{x:36,y:31},{x:76,y:22}]
export const DESCENT_CHESTS={
 'curtain-rigger':[{x:-5,y:70},{x:31,y:66},{x:28,y:22},{x:29,y:9}],
 'counterweight-rigger':[{x:-6,y:66},{x:28,y:63},{x:25,y:22},{x:28,y:16}],
 'midnight-marionette':[{x:-7,y:72},{x:29,y:64},{x:27,y:22},{x:28,y:9}],
 tendai:[{x:0,y:70},{x:24,y:65},{x:25,y:16},{x:25,y:12}]
}
export function descentEligible(s:PilotState){
 const w=s.descentWindow;if(!w||s.descent||s.grab||w.age>=DESCENT_WINDOW)return false
 const a=actor(s,w.attacker),b=actor(s,w.target)
 return !!a&&!!b&&!a.inactive&&!b.inactive&&a.hp>0&&b.hp>0&&a.plane===b.plane&&
  a.attack?.actionId===w.actionId&&a.attack.move==='uppercut-hp'&&!a.stun&&!a.blockStun&&!a.knockdown&&
  a.y>(a.floorY??0)+8&&b.y>(b.floorY??0)+8&&b.lastAttacker===a.id&&b.grabbedBy===null&&
  Math.abs(a.x-b.x)<130&&Math.abs(a.y-b.y)<160
}
export function sampleDescent(s:PilotState,f:PilotFighter,input:PilotInput,fresh:boolean){
 const w=s.descentWindow
 if(w?.attacker===f.id&&descentEligible(s)){
  if(!input.down&&(!input.uppercut||input.presses?.includes('uppercut')))w.released=true
  if(w.released&&!input.down&&fresh&&!s.hitStop){
   const b=actor(s,w.target)!,a=f.attack!
   s.descent={attacker:f.id,target:b.id,actionId:w.actionId,empowered:!!a.empowered,frame:0,facing:a.facing,ax:f.x,ay:f.y,bx:b.x,by:b.y,floor:Math.max(f.floorY??0,b.floorY??0),hits:0}
   delete s.descentWindow
   b.grabbedBy=f.id;b.attack=null
   for(const v of [f,b]){v.buffer=null;v.specialBuffer=null;v.jumpBuffer=0;v.motion=[];v.vx=0;v.vy=0;v.guarding=false;v.crouching=false;v.stun=0;v.knockdown=0;v.invulnerable=0;delete v.recoil;delete v.reaction;delete v.clinchMotion;delete v.caughtMotion;delete v.throwMotion;delete v.specialLanding}
   f.descentMotion={frame:0,role:'attacker',facing:a.facing};b.descentMotion={frame:0,role:'target',facing:-a.facing as 1|-1}
  }
 }
 return !!s.descent&&(s.descent.attacker===f.id||s.descent.target===f.id)
}
/** Interruption and expiry must release both participants, including a dead target. */
export function clearDescent(s:PilotState,ground=false){
 const pair=s.descent;delete s.descentWindow;delete s.descent
 for(const f of s.fighters){
  if(!f.descentMotion)continue
  delete f.descentMotion
  if(f.grabbedBy===pair?.attacker)f.grabbedBy=null
  if(f.id===pair?.attacker){f.attack=null;f.landing=Math.max(f.landing,12)}
  if(ground){f.y=f.floorY??0;f.vy=0;f.vx=0}
  f.buffer=null;f.specialBuffer=null;f.jumpBuffer=0
 }
}
export function updateDescent(s:PilotState,emit:Emit){
 if(s.descentWindow){if(!descentEligible(s))delete s.descentWindow;else if(!s.hitStop)s.descentWindow.age++}
 const p=s.descent;if(!p)return
 const a=actor(s,p.attacker),b=actor(s,p.target)
 if(!a||!b||a.hp<=0||a.inactive||b.inactive||a.stun||a.blockStun||a.plane!==b.plane||a.attack?.actionId!==p.actionId){
  clearDescent(s)
  if(b&&b.hp>0){b.stun=24;b.knockdown=24;b.invulnerable=30;b.reaction={kind:'knockdown',age:0,duration:42,heavy:true,groundAge:-1,facing:b.facing}}
  return
 }
 if(s.hitStop)return
 const t=++p.frame,dir=p.facing
 a.descentMotion={frame:t,role:'attacker',facing:dir};b.descentMotion={frame:t,role:'target',facing:-dir as 1|-1}
 a.facing=dir;b.facing=-dir as 1|-1
 // Smooth entry from the actual launch; then descend together. Jump-off is
 // committed retreat, clamped as a pair at walls, never a screen teleport.
 const retreat=64*ease((t-80)/20)
 a.x=p.ax-dir*retreat
 const peak=Math.max(120,p.ay-p.floor),heights=[[0,p.ay-p.floor],[10,peak],[12,peak],[28,85],[44,48],[56,0]]
 let height=0
 for(let i=1;i<heights.length;i++)if(t<=heights[i][0]){const [from,y]=heights[i-1],[to,z]=heights[i];height=y+(z-y)*ease((t-from)/(to-from));break}
 a.y=p.floor+(t<56?height:t<80?0:t<100?Math.sin(Math.PI*(t-80)/20)*40:0)
 const hands=a.artRevision==='unified-v1'?unifiedTendaiContacts.descentHands:DESCENT_HANDS
 const index=t<22?0:t<38?1:t<58?2:3,hand=hands[index]
 const pose=descentPose(b.descentMotion),chest=DESCENT_CHESTS[b.grappleStyle&&b.grappleStyle!=='chrono-t'&&b.grappleStyle!=='ember-dwarf'&&b.grappleStyle!=='ontherise'?b.grappleStyle:'curtain-rigger'][pose]
 let bx=p.ax+dir*(hand.x+chest.x)
 if(t>=50&&t<68){const old=DESCENT_CHESTS[b.grappleStyle&&b.grappleStyle!=='chrono-t'&&b.grappleStyle!=='ember-dwarf'&&b.grappleStyle!=='ontherise'?b.grappleStyle:'curtain-rigger'][1];bx=p.ax+dir*((hands[2].x+old.x)+(hands[3].x+DESCENT_CHESTS[b.grappleStyle&&b.grappleStyle!=='chrono-t'&&b.grappleStyle!=='ember-dwarf'&&b.grappleStyle!=='ontherise'?b.grappleStyle:'curtain-rigger'][2].x-hands[2].x-old.x)*ease((t-50)/18))}
 const by=t<56?Math.max(p.floor+3,a.y+hand.y-chest.y):p.floor
 const entry=ease(t/12)
 b.x=p.bx+(bx-p.bx)*entry;b.y=p.by+(by-p.by)*entry
 // Kneeling support stays on the floor; the ground contact uses the mask's
 // upper surface, clear of Tendai's planted foot.
 const min=Math.min(a.x-(dir===1?50:85),b.x-65),max=Math.max(a.x+(dir===1?85:50),b.x+65),width=s.width??960
 const shift=min<0?-min:max>width?width-max:0
 a.x+=shift;b.x+=shift
 const hit=DESCENT_HITS.indexOf(t as typeof DESCENT_HITS[number])
 if(hit>=0&&p.hits===hit){
  p.hits++
  if(b.hp>0){
   const damage=Math.min(b.hp,[3,3,4,6][hit]);b.hp-=damage;b.lastAttacker=a.id;b.hitsTaken++;a.combo=b.hitsTaken
   s.hitStop=[8,9,10,14][hit]
   emit(s,{kind:'hit',descent:true,actionId:p.actionId,empowered:p.empowered,actor:a.id,target:b.id,move:'uppercut-hp',x:a.x+dir*hand.x,y:a.y+hand.y,damage,combo:b.hitsTaken,direction:dir,strike:hit+1,strikes:4})
   b.impact={id:s.eventSerial,age:0,zone:'body',facing:-dir as 1|-1}
  }
 }
 if(t===56)emit(s,{kind:'ground-impact',descent:true,actor:b.id,target:b.id,x:b.x,y:p.floor})
 if(t===80)emit(s,{kind:'jump',descent:true,actor:a.id,x:a.x,y:a.y})
 if(t===100)emit(s,{kind:'land',descent:true,actor:a.id,x:a.x,y:p.floor})
 if(t>=DESCENT_END){
  clearDescent(s,true)
  a.facing=b.x>=a.x?1:-1;b.facing=-a.facing as 1|-1
  b.knockdown=42;b.stun=42;b.invulnerable=54;b.grappleImmunity=90
  b.reaction={kind:'knockdown',age:0,duration:42,heavy:true,groundAge:18,facing:b.facing,source:'throw',throwStyle:'tendai'}
 }
}
