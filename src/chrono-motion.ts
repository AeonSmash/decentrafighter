import {grounded,REACTION_DOWN_TICKS,REACTION_KNOCKDOWN_TICKS,type PilotFighter} from '../vendor/ruwa/src/combat/runtime'

export type ChronoMotionClip='idle'|'advance'|'retreat'|'crouch'|'block-high'|'block-low'|'jump'|'hit-body'|'hit-head'|'knockdown'|'get-up'
export interface ChronoMotionPose {clip:ChronoMotionClip;pose:number}
const clamp=(n:number)=>Math.max(0,Math.min(9,Math.floor(n)))

/** Chrono-only pose clocks. Never borrow another fighter's cells or alter physics. */
export class ChronoMotion {
 private tick=-1;private age=0;private x?:number;private phase=0;private crouch=0
 private previous?:ChronoMotionPose;private impact=-1;private blockLow=false
 private block=0;private releasing=false;private wasAir=false;private landing=0
 private walking?:'advance'|'retreat';private walkExit=0
 sample(f:PilotFighter,tick:number,frozen=false):ChronoMotionPose{
  if(tick===this.tick&&this.previous)return this.previous
  const dt=this.tick<0||frozen?0:Math.min(1,Math.max(0,tick-this.tick));this.tick=tick
  const fresh=!!f.impact&&f.impact.id!==this.impact
  if(fresh){this.impact=f.impact!.id;this.blockLow=f.crouching;this.releasing=false}
  // A contact selects its receiving pose BEFORE freezing. Old idle/attack art
  // must never hide a new reaction for the entire impact pause.
  if(frozen&&!fresh&&this.previous)return this.previous
  const dx=this.x===undefined?0:f.x-this.x;this.x=f.x;this.age+=dt
  const pose=(clip:ChronoMotionClip,n:number)=>this.previous={clip,pose:clamp(n)}
  const r=f.reaction
  if(r?.kind==='knockdown'||f.knockdown||f.hp<=0){
   this.crouch=0;this.block=0;this.walking=undefined;this.wasAir=false
   if(!grounded(f)||f.vy>0)return pose('knockdown',2+Math.min(3,(r?.age??0)/4))
   const ground=Math.max(0,r?.groundAge??0)
   if(f.hp>0&&ground>=REACTION_DOWN_TICKS)return pose('get-up',(ground-REACTION_DOWN_TICKS)*10/(REACTION_KNOCKDOWN_TICKS-REACTION_DOWN_TICKS))
   // Continue the fall at landing rather than replaying its upright beginning.
   return pose('knockdown',6+Math.min(3,ground/2))
  }
  if(f.stun&&r?.kind==='hurt'){
   this.crouch=0;this.block=0;this.walking=undefined
   return pose(f.impact?.zone==='head'||f.impact?.zone==='launch'?'hit-head':'hit-body',4+(r.age/Math.max(1,r.duration-1))*5)
  }
  if(f.blockStun){
   this.block=4+Math.min(3,(f.impact?.age??0)*3/Math.max(1,f.blockReaction?.duration??18));this.releasing=true
   return pose(this.blockLow?'block-low':'block-high',this.block)
  }
  // Paired moves and attacks select their cells in ChronoLive. Reset bridges so
  // they cannot leak a stale walking/block pose into the action's recovery.
  if(f.attack||f.twinMotion||f.caughtMotion||f.clinchMotion){
   this.crouch=f.attack?.move.startsWith('low-')?9:0;this.block=0;this.releasing=false
   this.walking=undefined;this.landing=0;this.wasAir=!grounded(f)
   return pose('idle',0)
  }
  if(!grounded(f)){
   this.wasAir=true;this.crouch=0;this.block=0;this.walking=undefined
   return pose('jump',f.vy>590?0:f.vy>470?1:f.vy>350?2:f.vy>230?3:f.vy>100?4:f.vy>-140?5:f.vy>-370?6:7)
  }
  if(this.wasAir){this.wasAir=false;this.landing=5}
  if(this.landing>0){this.landing-=dt;return pose('jump',this.landing>2?8:9)}
  if(this.releasing){
   this.block+=dt*.6
   if(this.block<9)return pose(this.blockLow?'block-low':'block-high',this.block)
   if(this.blockLow)this.crouch=9
   this.releasing=false;this.block=0
  }
  this.crouch=Math.max(0,Math.min(9,this.crouch+(f.crouching ? .6 : -.6)*dt))
  if(this.crouch>0){
   this.walking=undefined
   if(f.crouching&&f.guarding&&this.crouch>=8.5)return pose('block-low',2)
   return pose('crouch',this.crouch)
  }
  if(Math.abs(dx)>.01&&Math.abs(f.vx)>1){
   const clip=f.vx*f.facing<0?'retreat':'advance'
   if(this.walking!==clip)this.phase=0
   this.phase=(this.phase+Math.abs(dx)/74*10)%10;this.walking=clip;this.walkExit=0;this.block=0
   return pose(clip,this.phase)
  }
  if(this.walking){
   // Settle to the next planted step, then use that clip's exact guard seam.
   this.walkExit+=dt
   if(this.walkExit<=3)return pose(this.walking,this.phase<5?4:8)
   if(this.walkExit<=6)return pose(this.walking,9)
   this.walking=undefined
  }
  if(f.guarding){this.block=Math.min(2,this.block+dt*.5);return pose('block-high',this.block)}
  this.block=0;return pose('idle',Math.floor(this.age/7)%10)
 }
}
