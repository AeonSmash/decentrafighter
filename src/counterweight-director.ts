import {tacticalFootwork,tacticalLowGuard,defendRepetition,waitForShotWindow,chooseEnemyMove} from './enemy-tactics'
import {NO_INPUT,type PilotInput} from '../vendor/ruwa/src/combat/runtime'
import type {ThroneDuel} from './throne-duel'

/** Heavy counterpart: fixed tells, committed direction, ordinary interruptible body. */
export function directCounterweight(d:ThroneDuel):PilotInput{
 const [h,f]=d.combat.fighters,ai=d.director,delta=h.x-f.x,toward:1|-1=delta>=0?1:-1,gap=Math.abs(delta)
 const guard={...NO_INPUT,x:-toward,down:tacticalLowGuard(d)};f.stationaryGuard=true
 if(f.blockStun)return d.tactics?.shotResponse?{...guard,down:false}:guard
 if(f.stun||f.knockdown||f.grabbedBy!==null){ai.stage='reset';ai.ticks=30;return guard}
 if(f.attack)return {...NO_INPUT}
 const defense=defendRepetition(d);if(defense)return defense
 if(ai.ticks>0){
  ai.ticks--
  if(ai.stage==='tell'&&d.tactics?.shotResponse)return {...guard,down:false}
  return ai.stage==='guard'||ai.stage==='reset'||ai.stage==='riposte'?guard:{...NO_INPUT}
 }
 if(ai.stage==='riposte'){
  if(toward!==ai.aim){ai.stage='recover';ai.ticks=40;return {...NO_INPUT}}
  ai.stage='attack';f.specialBuffer={move:ai.move==='weight-drop'?'weight-drop-hp':'fault-hk',facing:ai.aim,remaining:2};return {...NO_INPUT}
 }
 if(ai.stage==='reset'||ai.stage==='recover'){ai.stage='approach';return {...NO_INPUT}}
 if(ai.stage==='attack'){ai.stage='recover';ai.ticks=ai.move==='weight-drop'?60:48;return {...NO_INPUT}}
 if(ai.stage==='guard'){
  ai.move=chooseEnemyMove(d,ai.turn%2===0?'weight-drop':'floorbreaker');ai.turn++;ai.stage='tell';ai.aim=toward;ai.ticks=ai.move==='weight-drop'?66:48
  return {...NO_INPUT}
 }
 if(ai.stage==='tell'){
  if(waitForShotWindow(d))return {...guard,down:false}
  if(toward!==ai.aim){ai.stage='recover';ai.ticks=40;return {...NO_INPUT}}
  ai.stage='attack';f.specialBuffer={move:ai.move==='weight-drop'?'weight-drop-hp':'fault-hk',facing:ai.aim,remaining:2}
  return {...NO_INPUT}
 }
 const footwork=tacticalFootwork(d);if(footwork)return footwork
 const reach=210
 if(gap>reach){f.stationaryGuard=false;return {...NO_INPUT,x:toward*.65}}
 ai.stage='guard';ai.ticks=24;ai.aim=toward;return guard
}
