import {canBreakClinch} from '../vendor/ruwa/src/combat/clinch'
import {NO_INPUT,type PilotInput} from '../vendor/ruwa/src/combat/runtime'
import type {ThroneDuel} from './throne-duel'
/** A readable answer to prolonged close guarding. Reads observed state only;
 * no teleport, pursuit during the tell, armor, or recovery cancellation. */
export function directWithThrows(d:ThroneDuel,ordinary:()=>PilotInput):PilotInput{
 const [hero,enemy]=d.combat.fighters
 const grip=d.combat.grab
 if(grip?.clinch){
  // React to the exposed hold clock, never to current player buttons.
  const escapeAfter=1+((hero.attack?.actionId??0)+d.encounter)%3
  if(grip.interactive)return {...NO_INPUT,grab:grip.target===enemy.id&&canBreakClinch(grip)&&grip.interactive.idle>=(hero.character==='ember-dwarf'?(d.encounter===1?58:d.encounter===2?50:44):(d.encounter===1?36:d.encounter===2?30:24))}
  const reactAt=grip.hits===1?48:100
  return {...NO_INPUT,grab:grip.target===enemy.id&&(grip.hits??0)>=escapeAfter&&canBreakClinch(grip)&&grip.frame===reactAt}
 }
 d.enemyThrowCooldown=Math.max(0,(d.enemyThrowCooldown??240)-1)
 if(enemy.stun||enemy.knockdown||enemy.grabbedBy!==null||enemy.hp<=0){
  d.enemyThrow=undefined;d.closeGuardTicks=0;return ordinary()
 }
 if(d.enemyThrow){
  const g=d.enemyThrow
  enemy.stationaryGuard=true
  if(g.stage==='tell'){
   if(--g.ticks<=0){g.stage='attack';enemy.specialBuffer={move:g.clinch?'throw-lp':'throw-hp',facing:g.aim,remaining:2}}
  }else if(!enemy.attack&&!d.combat.grab){
   d.enemyThrow=undefined;d.director.stage='recover';d.director.ticks=48
  }
  return {...NO_INPUT}
 }
 const gap=Math.abs(hero.x-enemy.x)
 d.closeGuardTicks=hero.guarding&&gap<=48?(d.closeGuardTicks??0)+1:0
 if(!d.enemyThrowCooldown&&(d.closeGuardTicks??0)>=30&&!enemy.attack&&!enemy.blockStun&&!enemy.landing&&
    !d.combat.grab&&['guard','reset'].includes(d.director.stage)){
  d.enemyGrabCount=(d.enemyGrabCount??0)+1
  d.enemyThrow={clinch:d.enemyGrabCount%2===0,stage:'tell',ticks:d.encounter===3?36:48,aim:hero.x>=enemy.x?1:-1,serial:d.ticks}
  d.enemyThrowCooldown=420;d.closeGuardTicks=0;d.slamTarget=null
  return {...NO_INPUT}
 }
 return ordinary()
}
