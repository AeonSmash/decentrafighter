import {enemyFixture} from './probe-enemy-styles'
import {stepThroneDuel,advanceThroneDeadline} from '../src/throne-duel'
import {NO_INPUT} from '../vendor/ruwa/src/combat/runtime'
export function probeFireballs(encounter:1|2|3,react=false,mirror=false,gap=140,cadence=2){
 const d=enemyFixture(encounter);const [h,e]=d.combat.fighters
 h.x=40;e.x=40+gap
 if(mirror)for(const f of d.combat.fighters){f.x=360-f.x;f.facing=-f.facing as 1|-1}
 let warning=-1,turn=-1,responses=0,dodge=1,target=0,lastSerial=d.combat.eventSerial,enemyHits=0,enemyBlocks=0
 for(let tick=0;tick<7200&&d.phase==='fighting';tick++){
  advanceThroneDeadline(d,tick/60)
  if(d.tactics?.shotResponse&&d.director.turn!==turn){turn=d.director.turn;warning=tick;responses++;target=d.slamTarget??h.x;dodge=h.x<180?1:-1}
  const p={...NO_INPUT},ready=!h.attack&&!h.stun&&!h.blockStun&&!h.knockdown&&!h.landing,toward=Math.sign(e.x-h.x)
  if(react&&warning>=0&&tick-warning>=18){
   if(encounter===3){if(Math.abs(h.x-target)<60)p.x=dodge}
   else{p.x=-toward;p.down=encounter===2}
   if(d.director.stage==='recover'&&!d.combat.projectiles.some(p=>p.owner===2)){warning=-1}
  }else if(ready&&tick%cadence===0)p.fireball=true
  stepThroneDuel(d,p)
  for(const ev of d.combat.events.filter(ev=>ev.id>lastSerial&&ev.actor===2)){if(ev.kind==='hit')enemyHits++;if(ev.kind==='block')enemyBlocks++}
  lastSerial=d.combat.eventSerial
 }
 return {encounter,react,mirror,gap,cadence,phase:d.phase,seconds:d.elapsedSeconds,hp:h.hp,enemyHp:e.hp,responses,enemyHits,enemyBlocks}
}
if(process.argv[1]?.endsWith('probe-fireball-responses.ts'))console.log(JSON.stringify([1,2,3].flatMap(n=>[false,true].flatMap(mirror=>[80,140,220].flatMap(gap=>[2,12,30].flatMap(cadence=>[false,true].map(react=>probeFireballs(n as 1|2|3,react,mirror,gap,cadence)))))),null,2))
