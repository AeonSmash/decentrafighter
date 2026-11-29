import type {PlayableFighter} from './playable-fighter'
import type {ThroneDuel} from './throne-duel'

export const ARRIVAL_STEPS='1 · Take the throne   2 · Choose fighter + music   3 · Beat two riggers and their master'
export const ARRIVAL_BUDGET='Five minutes includes arrival, selection and the ending. Exploration is optional; save it for after your fight.'
export function starterLesson(fighter:PlayableFighter,native=true){
 return [
  'A/D or arrows: move · W/Up: jump · S/Down: crouch',
  '1, 2: punches · E, F: kicks · Hold away to guard',
  fighter==='tendai'?'Start close: S + Space uppercut. Release S + Space; tap Space at the airborne cue.':fighter==='ember-dwarf'?'Start close: Space, then mix punches and kicks at the cue. Hit 6 launches.':'Start close: standing Space, then release and tap Space at each cue.',
 ]
}

/** All roster members must see the opponent's telegraph before move reminders. */
export function enemyWarning(d:ThroneDuel){
 const e=d.combat.fighters[1],ai=d.director
 if(d.phase!=='fighting'||d.paused||e.hp<=0||e.stun||e.knockdown||e.grabbedBy!==null||e.timeFrozen||e.hypnosisTicks||d.combat.blackHeartPair||d.combat.twinPair||d.combat.dwarfAerial)return null
 if(ai.stage==='tell'&&d.tactics?.shotResponse)return d.encounter===1?'THREAD COUNTER · stop firing; jump or guard, then punish':d.encounter===2?'GROUND COUNTER · crouch-guard or jump, then punish':'STAGE COUNTER · leave the marked lane; it will not follow'
 if(ai.stage==='riposte')return ['floorbreaker','curtain-scythe','sweep'].includes(ai.move)?'LOW COUNTER · hold S + away to guard, or jump':'HIGH COUNTER · hold away to stand-guard'
 if(ai.stage==='tell'||ai.stage==='attack'){
  if(ai.move==='stage-slam')return 'STAGE SLAM · move clear of the marked lane'
  if(ai.move==='double-pull')return d.pullBeat===2?'SECOND PULL · keep guarding, then punish!':'DOUBLE PULL · guard both lunges, then strike'
  if(['sweep','floorbreaker','curtain-scythe'].includes(ai.move))return `${ai.move.toUpperCase().replace(/-/g,' ')} · hold S + away to guard, or jump`
  return `${ai.move.toUpperCase().replace(/-/g,' ')} · hold away to guard; strike during the recovery`
 }
 return null
}
