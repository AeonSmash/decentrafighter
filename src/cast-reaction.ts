import type {ThroneDuel} from './throne-duel'
import {riseNormal} from '../vendor/ruwa/src/combat/ontherise-kit'
import {chronoNormal} from '../vendor/ruwa/src/combat/chrono-kit'

/** Map existing stun to authored recoil/settle. This never extends gameplay stun.
 * Keep the impact key for the first four unfrozen ticks; reach the ready endpoint
 * on the final remaining tick even when light/heavy attacks have different stun. */
export function reactionTick(age:number,remaining:number,duration:number){
 if(age<4)return age
 return Math.min(duration-1,4+(duration-5)*Math.max(0,age-4)/Math.max(1,age+remaining-5))
}

export function castReaction(d:ThroneDuel,getUpDuration:number){
 const f=d.combat.fighters[1],impact=f.impact,age=impact?.age??f.reaction?.age??0
 const result=(clip:string,tick:number)=>({clip,tick,facing:impact?.facing??f.reaction?.facing??f.facing})
 // Hold the receiving surface at contact; start the larger head snap/fall only
 // after the shared pause. This also covers a fatal or knocking-down assist.
 if(impact&&age===0&&d.combat.events.some(e=>e.id===impact.id&&e.kind==='hit'&&e.move==='prism-rush'))
  return d.encounter===3?result('Hit_Body',0):result('Hit_Head',d.encounter===1?7:12)
 if(impact?.blocked&&f.blockStun){
  const low=f.crouching?'_Low':''
  return result(`Block${low}${f.guarding?'':'_Release'}`,reactionTick(age,f.blockStun,18))
 }
 // Costume-specific recoil holds the planted prop; fatal hits finish a real arc.
 if(f.furnaceMotion?.role==='target')return result('Hit_Body',Math.min(15,Math.max(0,f.furnaceMotion.frame-24)))
 if(f.hp<=0){
  if(!f.defeatLaunched&&!f.reaction&&f.y<=(f.floorY??0))return null
  if(impact&&age<4)return result(impact.zone==='body'?'Hit_Body':'Hit_Launch',age)
  if(f.y>(f.floorY??0)+.5)return result('Hit_Launch',Math.min(19,age))
  return result('Defeat',Math.min(72,Math.max(0,f.reaction?.groundAge??d.finishTicks)*3))
 }
 if(f.knockdown){
  if(impact&&age<4)return result(impact.zone==='body'?'Hit_Body':impact.zone==='head'?'Hit_Head':'Hit_Launch',age)
  if(f.y>(f.floorY??0)+.5)return result('Hit_Launch',Math.min(19,age))
  if(f.knockdown<14)return result('Get_Up',(14-f.knockdown)*(getUpDuration-1)/13)
  return result('Defeat',Math.min(71,age*2))
 }
 if(f.hypnosisTicks&&f.stun){
  // Brief head recoil, readable held daze, then authored return to guard.
  const age=90-f.hypnosisTicks
  return result('Hit_Head',age<6?age:f.hypnosisTicks<14?6+(14-f.hypnosisTicks):6+Math.abs((age%20)-10)*.35)
 }
 if(impact&&f.stun){
  const clip=impact.zone==='body'?'Hit_Body':impact.zone==='head'?'Hit_Head':'Hit_Launch'
  // Hold an authored compact receiving pose, then release the larger head snap.
  // Marionette folds down to this short hook's height; no scale or root warp.
  const contact=d.combat.events.find(e=>e.id===impact.id)
  const riseContact=contact&&riseNormal(contact.move)&&d.combat.fighters.some(a=>a.id===contact.actor&&a.partnerStyle==='ganana')
  const chronoContact=contact&&(chronoNormal(contact.move)||contact.move==='chrono-warp')&&d.combat.fighters.some(a=>a.id===contact.actor&&a.chronoStyle)
  if(age===0&&(contact?.move==='double-trouble'||riseContact||chronoContact)&&impact.zone==='head')
   return d.encounter===3?result('Hit_Body',0):result('Hit_Head',d.encounter===1?7:12)
  return result(clip,reactionTick(age,f.stun,20))
 }
 return null
}
