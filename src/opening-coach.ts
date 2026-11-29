import type {ThroneDuel} from './throne-duel'
import {moveFor} from '../vendor/ruwa/src/combat/runtime'

export type CoachFocus='low'|'uppercut'|'palm'|'fireball'
export type CoachEdition='native'|'browser'|'generic'
export interface OpeningCoachState {seen:string[];notice:string;until:number}
export const createOpeningCoach=():OpeningCoachState=>({seen:[],notice:'',until:0})
const active=(d:ThroneDuel)=>d.encounter===1&&d.phase==='fighting'&&Math.max(d.elapsedSeconds-d.onboardingSeconds-(d.scope==='run'?3:0),d.ticks/60)<30
/** Receipts/counters only; never grant meter, change AI, or require a lesson. */
export function updateOpeningCoach(d:ThroneDuel){
 if(d.fighter!=='tendai'||!active(d))return
 const c=d.coach
 if(c.until>d.ticks)return
 const answer=d.answers.low?'LOW KICK WORKED · You caught high guard.':d.answers.intercept?'INTERCEPT · Your uppercut stopped the step-in.':d.answers.palm?'PALM PUNISH · You caught the recovery.':'SPACE CONTROL · Your fireball stopped the approach.'
 const achievements:[string,boolean,string][]=[
  ['counter',Object.values(d.answers).some(n=>n>0),answer],
  ['hype',d.hype.meter>0||d.hype.pips>0,'HYPE GAINED · Reach 100 for three powered specials.'],
 ]
 for(const [key,earned,text] of achievements)if(earned&&!c.seen.includes(key)){
  c.seen.push(key);c.notice=text;c.until=d.ticks+120;break
 }
}
/** One suggestion at a time. Real danger always outranks a celebration. */
export function openingCoach(d:ThroneDuel,edition:CoachEdition='generic'):{text:string;focus?:CoachFocus}|null{
 if(!active(d)||d.paused)return null
 const [h,e]=d.combat.fighters,ai=d.director,gap=Math.abs(h.x-e.x)
 if(d.fighter!=='tendai'){
  if(h.stun||h.blockStun||h.knockdown||h.grabbedBy!==null||d.combat.grab||d.combat.twinPair||d.combat.dwarfAerial||d.enemyThrow?.stage==='tell'||['tell','attack','riposte'].includes(ai.stage))return null
  const punch=edition==='generic'?'punch':'1 / 2',low=edition==='generic'?'low kick':'E'
  if(h.attack||h.landing)return {text:'LET THE MOVE FINISH · Then move or hold away to guard.'}
  if(gap>75)return {text:'MOVE CLOSER · A / D or arrows. Forward means toward the opponent; back means away.'}
  if(e.guarding&&!e.crouching)return {text:`HIGH GUARD · ${d.fighter==='chrono-t'?'S + ':''}${low} attacks low`,focus:'low'}
  if(e.guarding&&e.crouching)return {text:'LOW GUARD · Wait for an opening; hold away to protect yourself.'}
  const cooldown=d.fighter==='chrono-t'?(h.chronoCooldowns?.['chrono-chain']??0):d.fighter==='ontherise'?(h.twinCooldown??0):(h.chainCooldown??0)
  if(cooldown)return {text:`CHAIN RECHARGING · Use ${punch} punches or kicks; guard between openings.`}
  return {text:d.fighter==='ember-dwarf'?'OPENING · Standing SPACE starts a chain. Follow with punches and kicks at the cue.':'OPENING · Standing SPACE starts your combo. Release, then tap SPACE at each cue.',focus:'uppercut'}
 }
 const key=edition==='native'?{low:'S + E',uppercut:h.contextualControls?'S + Space':'Space',palm:'4',fireball:'3',jump:'W / Up'}:edition==='browser'?{low:'S + E',uppercut:h.contextualControls?'S + Space':'Space',palm:'4',fireball:'3',jump:'W'}:{low:'Low kick',uppercut:'Uppercut',palm:'Palm',fireball:'Fireball',jump:'jump'}
 if(h.stun||h.knockdown||h.grabbedBy!==null)return null
 if(d.enemyThrow?.stage==='tell'||d.tactics?.shotResponse||ai.stage==='riposte')return null
 if(ai.move==='double-pull'&&(ai.stage==='tell'||ai.stage==='attack'))return null
 if(!e.stun&&!e.knockdown&&e.grabbedBy===null){
  if(ai.stage==='tell'){
   if(ai.move==='jab')return {text:`STEP-IN · ${key.uppercut} uppercut early, or hold away to guard`,focus:'uppercut'}
   if(ai.move==='sweep')return {text:`LOW SWEEP · Hold S + away to guard, or ${key.jump} to jump`}
   if(ai.move==='lunge')return {text:'LUNGE · Hold away to guard. Wait for the recovery.'}
   if(ai.move==='thread-shot')return gap<=56?{text:`HIGH CHARGE · ${key.low} low kick the exposed legs`,focus:'low'}:{text:`THREAD SHOT · Hold away to guard, or ${key.jump} to jump`}
   return null // Preserve the existing two-pull warning and all other tells.
  }
  if(e.attack){const m=moveFor(e,e.attack.move);if(e.attack.frame<m.startup+m.active)return {text:e.crouching?'LOW ATTACK · Hold S + away to guard':'ATTACK INCOMING · Hold away to guard'}}
 }
 if(d.coach.until>d.ticks)return {text:d.coach.notice}
 if(h.attack||h.landing)return {text:'LET THE MOVE FINISH · Then move or guard.'}
 if(ai.stage==='recover'&&!e.stun&&!e.knockdown)return gap<=90?{text:`OPENING · ${key.palm} palm to punish the recovery`,focus:'palm'}:{text:'OPENING · Move closer with A / D. Stay ready to guard.'}
 if(e.guarding&&!e.crouching&&!e.stun)return gap<=56?{text:`HIGH GUARD · ${key.low} low kick the exposed legs`,focus:'low'}:{text:'HIGH GUARD · Move closer with A / D for a low kick.'}
 if(e.guarding&&e.crouching)return {text:'LOW GUARD · Wait for the next attack; watch for an opening.'}
 if(gap>=130)return {text:`MAKE SPACE · ${key.fireball} fireball controls the approach`,focus:'fireball'}
 return {text:'WATCH THE RIGGER · Hold away to guard; answer its opening.'}
}
