import {NO_INPUT,type PilotInput} from '../vendor/ruwa/src/combat/runtime'
import type {ThroneDuel} from './throne-duel'

export const ENEMY_TAUNTS={1:'Come on. Show me those hands!',2:'You hit like a feather.',3:'Take your bow. I pull the strings.'} as const
export interface EnemyIntro {encounter:number;tick:number;done:boolean;tauntTick:number}
/** One vulnerable retreat per encounter. Player controls and the deadline keep running.
 * Actual hit/block/grab interrupts it permanently; no scripted armor or teleport. */
export function enemyIntroInput(d:ThroneDuel):PilotInput|null{
 if(d.scope!=='run')return null
 const i=d.intro??(d.intro={encounter:d.encounter,tick:0,done:false,tauntTick:0})
 if(i.done)return null
 if(d.director.stage!=='approach'||d.director.turn>0||d.combat.fighters[1].attack){i.done=true;return null}
 const [h,e]=d.combat.fighters
 if(e.stun||e.blockStun||e.knockdown||e.grabbedBy!==null||e.hp<=0){i.done=true;return null}
 const away=h.x<e.x?1:-1
 e.stationaryGuard=false
 i.tick++
 // Use the core's ordinary jump arc, then plant before the emote.
 if(i.tick<=24)return {...NO_INPUT,x:away*.65,jump:i.tick===1}
 if(e.y>(e.floorY??0)||e.landing)return {...NO_INPUT}
 if(++i.tauntTick<=150)return {...NO_INPUT}
 i.done=true;return {...NO_INPUT}
}
export function enemyTaunting(d:ThroneDuel){return d.phase==='fighting'&&!!d.intro&&!d.intro.done&&d.intro.tauntTick>0&&!d.combat.fighters[1].stun&&!d.combat.fighters[1].knockdown&&d.combat.fighters[1].grabbedBy===null}
