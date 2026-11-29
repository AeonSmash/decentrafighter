import {grounded,type PilotFighter} from '../vendor/ruwa/src/combat/runtime'
import art from './art/ontherise-motion.json'

export type RiseClip=keyof typeof art.clips
export const riseMotionArt=art
export interface RisePose {clip:RiseClip;frame:(typeof art.clips.idle)[number];facing:1|-1;transitioning:boolean}
const clamp=(n:number,lo=0,hi=9)=>Math.max(lo,Math.min(hi,n))
/** Fixed-tick presentation. Simulation retains all movement, damage and recovery authority. */
export class RiseMotion {
 private last=-1;private age=0;private x?:number;private phase=0;private crouch=0
 private previous?:RisePose;private impact=-1;private hitDuration=18;private landing=0;private wasAir=false
 private blockPose=0;private releasing=0;private walkExit=0;private blockLow=false
 sample(f:PilotFighter,tick:number,frozen=false):RisePose{
  if(tick===this.last&&this.previous)return this.previous
  const dt=this.last<0||frozen?0:Math.min(1,Math.max(0,tick-this.last));this.last=tick
  if(frozen&&this.previous)return this.previous
  this.age+=dt
  const dx=this.x===undefined?0:f.x-this.x;this.x=f.x
  const result=(clip:RiseClip,n:number,transitioning=false):RisePose=>{
   const out={clip,frame:art.clips[clip][clamp(Math.floor(n))],facing:f.reaction?.facing??f.facing,transitioning};this.previous=out;return out
  }
  // Paired moves own their own artwork; clear stale neutral bridges for their exit.
  if(f.attack||f.twinMotion){this.crouch=f.attack?.move.startsWith('low-')?9:0;this.blockPose=0;this.releasing=0;this.landing=0;this.wasAir=!grounded(f);return result('idle',0)}
  if(f.impact&&f.impact.id!==this.impact){this.impact=f.impact.id;this.hitDuration=Math.max(10,f.stun,f.blockStun);this.releasing=0;this.blockLow=f.crouching}
  const r=f.reaction
  if(r?.kind==='knockdown'||f.knockdown||f.hp<=0){
   this.crouch=0;this.blockPose=0;this.wasAir=false
   if(!grounded(f))return result('knockdown',Math.min(5,r?.age??0))
   const t=r?.groundAge??0
   if(f.hp>0&&t>=18)return result('get-up',(t-18)*10/24)
   return result('knockdown',Math.min(9,t*10/12))
  }
  if(f.stun&&r?.kind==='hurt'){
   this.crouch=0;this.blockPose=0
   return result(f.impact?.zone==='head'||f.impact?.zone==='launch'?'hit-head':'hit-body',r.age*10/Math.max(10,r.duration))
  }
  if(f.blockStun){
   this.blockPose=clamp(3+(f.impact?.age??0)*4/this.hitDuration);this.releasing=1
   return result(this.blockLow?'block-low':'block-high',this.blockPose)
  }
  if(!grounded(f)){
   this.wasAir=true;this.crouch=0;this.blockPose=0
   // Takeoff, tuck, extension follow actual vertical velocity, never a fake arc.
   return result('jump',f.vy>590?0:f.vy>470?1:f.vy>350?2:f.vy>230?3:f.vy>100?4:f.vy>-140?5:f.vy>-370?6:7)
  }
  if(this.wasAir){this.wasAir=false;this.landing=5}
  if(this.landing>0){this.landing-=dt;return result('jump',this.landing>2?8:9,true)}
  if(this.releasing){
   this.blockPose+=dt*.6
   if(this.blockPose<9)return result(this.blockLow?'block-low':'block-high',this.blockPose,true)
   if(this.blockLow)this.crouch=9
   this.releasing=0;this.blockPose=0
  }
  this.crouch=clamp(this.crouch+(f.crouching ? .6 : -.6)*dt)
  if(this.crouch>0){
   if(f.crouching&&f.guarding&&this.crouch>=8.5)return result('block-low',2)
   return result('crouch',this.crouch,this.crouch<9)
  }
  if(Math.abs(dx)>.01&&Math.abs(f.vx)>1){
   this.phase=(this.phase+Math.abs(dx)/88*10)%10;this.walkExit=3;this.blockPose=0
   return result(f.vx*f.facing<0?'retreat':'advance',this.phase)
  }
  if(this.walkExit>0&&this.previous&&(this.previous.clip==='advance'||this.previous.clip==='retreat')){
   this.walkExit-=dt;return result(this.previous.clip,this.previous.frame.pose<5?0:5,true)
  }
  if(f.guarding){this.blockPose=Math.min(2,this.blockPose+dt*.5);return result('block-high',this.blockPose)}
  this.blockPose=0;return result('idle',Math.floor(this.age/7)%10)
 }
}
