import type {PilotFighter} from '../vendor/ruwa/src/combat/runtime'
const eligible=(f:PilotFighter)=>f.hp>0&&!f.timeFrozen&&!f.attack&&!f.stun&&!f.blockStun&&!f.knockdown&&!f.landing&&!f.reaction&&!f.climbing&&!f.inactive&&f.grabbedBy===null&&!f.throwMotion&&!f.clinchMotion
/** Interpolate only uncommitted movement between two fixed simulation samples.
 * Attacks, contact holds, paired motion and reactions snap to authoritative poses.
 * Maximum presentation delay is one 60 Hz tick; no extra textures/entities. */
export class NeutralMotion {
 private samples=new WeakMap<PilotFighter,{tick:number;x:number;y:number;px:number;py:number;facing:number;eligible:boolean;smooth:boolean}>()
 capture(f:PilotFighter,tick:number,frozen:boolean){
  const old=this.samples.get(f);if(old?.tick===tick)return
  const safe=eligible(f)&&!frozen
  const smooth=!!old&&old.eligible&&safe&&tick===old.tick+1&&old.facing===f.facing&&Math.abs(f.x-old.x)<12&&Math.abs(f.y-old.y)<12
  this.samples.set(f,{tick,x:f.x,y:f.y,px:old?.x??f.x,py:old?.y??f.y,facing:f.facing,eligible:safe,smooth})
 }
 offset(f:PilotFighter,tick:number,alpha:number,frozen:boolean){
  const s=this.samples.get(f)
  if(!s||s.tick!==tick||!s.smooth||frozen||!eligible(f))return {x:0,y:0}
  const t=Math.max(0,Math.min(1,alpha))
  return {x:(s.px-s.x)*(1-t)||0,y:(s.py-s.y)*(1-t)||0}
 }
}
