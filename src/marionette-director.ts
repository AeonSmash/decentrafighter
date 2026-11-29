import {tacticalFootwork,tacticalLowGuard,defendRepetition,waitForShotWindow,chooseEnemyMove} from './enemy-tactics'
import {NO_INPUT,type PilotInput} from '../vendor/ruwa/src/combat/runtime'
import type {ThroneDuel} from './throne-duel'

export const MARIONETTE_PATTERN=['conductor-cut','curtain-scythe','stage-slam'] as const
export const MARIONETTE_TELLS={'conductor-cut':42,'curtain-scythe':48,'stage-slam':72} as const
/** Lock direction and the slam lane once when a visible warning starts. */
export function beginMarionetteTell(d:ThroneDuel,move:typeof MARIONETTE_PATTERN[number],aim:1|-1){
 const ai=d.director;ai.turn++;ai.move=move;ai.stage='tell';ai.aim=aim;ai.ticks=MARIONETTE_TELLS[move]
 d.slamTarget=move==='stage-slam'?Math.max(28,Math.min(332,d.combat.fighters[0].x)):null
}
/** A deliberate conductor: no input reading, homing, armor or recovery cancels. */
export function directMarionette(d:ThroneDuel):PilotInput{
 const [h,f]=d.combat.fighters,ai=d.director,toward:1|-1=h.x>=f.x?1:-1,gap=Math.abs(h.x-f.x)
 const guard={...NO_INPUT,x:-toward,down:tacticalLowGuard(d)};f.stationaryGuard=true
 if(f.blockStun)return d.tactics?.shotResponse?{...guard,down:false}:guard
 if(f.stun||f.knockdown||f.grabbedBy!==null){ai.stage='reset';ai.ticks=28;d.slamTarget=null;return guard}
 if(f.attack)return {...NO_INPUT}
 const defense=defendRepetition(d);if(defense)return defense
 if(ai.ticks>0){
  ai.ticks--
  // The conductor braces against mids while marking the floor. A close low or
  // throw still interrupts; the marked lane never follows the player.
  if(ai.stage==='tell'&&ai.move==='stage-slam')return {...guard,down:false}
  return ai.stage==='guard'||ai.stage==='reset'||ai.stage==='riposte'?guard:{...NO_INPUT}
 }
 if(ai.stage==='riposte'){
  if(toward!==ai.aim){ai.stage='recover';ai.ticks=36;return {...NO_INPUT}}
  ai.stage='attack';f.specialBuffer={move:ai.move==='conductor-cut'?'conductor-hp':'fault-lk',facing:ai.aim,remaining:2};return {...NO_INPUT}
 }
 if(ai.stage==='reset'||ai.stage==='recover'){ai.stage='approach';d.slamTarget=null;return {...NO_INPUT}}
 if(ai.stage==='attack'){ai.stage='recover';ai.ticks=ai.move==='stage-slam'?66:48;d.slamTarget=null;return {...NO_INPUT}}
 if(ai.stage==='guard'){
  const move=chooseEnemyMove(d,MARIONETTE_PATTERN[ai.turn%3]) as typeof MARIONETTE_PATTERN[number]
  beginMarionetteTell(d,move,toward)
  return {...NO_INPUT}
 }
 if(ai.stage==='tell'){
  if(waitForShotWindow(d))return {...guard,down:false}
  if(ai.move!=='stage-slam'&&toward!==ai.aim){ai.stage='recover';ai.ticks=36;return {...NO_INPUT}}
  ai.stage='attack'
  f.specialBuffer={move:ai.move==='conductor-cut'?'conductor-hp':ai.move==='curtain-scythe'?'fault-lk':'stage-slam-hp',facing:ai.aim,remaining:2,targetX:d.slamTarget??undefined}
  return {...NO_INPUT}
 }
 const footwork=tacticalFootwork(d);if(footwork)return footwork
 const reach=260
 if(gap>reach){f.stationaryGuard=false;return {...NO_INPUT,x:toward*.8}}
 ai.stage='guard';ai.ticks=24;ai.aim=toward;return guard
}
