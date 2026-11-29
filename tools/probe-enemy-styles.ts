import {createThroneDuel,stepThroneDuel,advanceThroneDeadline,advanceThroneRunClock,duelHero,duelRigger} from '../src/throne-duel'
import {NO_INPUT} from '../vendor/ruwa/src/combat/runtime'
export const policies=['idle','uppercut','palm','fireball','low-kick','throw'] as const
export function enemyFixture(encounter:1|2|3,mirror=false){
 const d=createThroneDuel(true,'run');d.phase='fighting'
 while(d.encounter<encounter){duelRigger(d).hp=0;stepThroneDuel(d,NO_INPUT);for(let i=0;i<90;i++)stepThroneDuel(d,NO_INPUT)}
 d.phase='fighting';d.revealTicks=120;duelHero(d).hp=140
 if(mirror)for(const f of d.combat.fighters){f.x=360-f.x;f.facing=-f.facing as 1|-1}
 return d
}
export function probeEnemy(encounter:1|2|3,policy:typeof policies[number],mirror=false){
 const d=enemyFixture(encounter,mirror),startHp=duelRigger(d).hp,actions:Record<string,number>={};let serial=d.combat.eventSerial,advance=0,retreat=0,guard=0
 for(let tick=0;tick<7200&&d.phase==='fighting';tick++){
  advanceThroneDeadline(d,tick/60)
  const [h,e]=d.combat.fighters,gap=Math.abs(h.x-e.x),toward=Math.sign(e.x-h.x),p={...NO_INPUT}
  const ready=!h.attack&&!h.stun&&!h.blockStun&&!h.knockdown&&!h.landing
  if(policy!=='idle'){
   if(policy!=='fireball'&&gap>40)p.x=toward
   if(ready&&tick%2===0){if(policy==='low-kick'){p.down=true;p.lk=true}else if(policy==='throw')p.grab=true;else {p[policy]=true;if(policy==='uppercut')p.down=true}}
  }
  stepThroneDuel(d,p)
  if(e.vx*toward<-.1)advance++;else if(e.vx*toward>.1)retreat++;if(e.guarding)guard++
  for(const event of d.combat.events.filter(e=>e.id>serial&&e.kind==='action'&&e.actor===2))actions[event.move!]=(actions[event.move!]??0)+1
  serial=d.combat.eventSerial
 }
 return {encounter,policy,mirror,phase:d.phase,seconds:d.elapsedSeconds,heroHp:duelHero(d).hp,enemyHp:duelRigger(d).hp,enemyDamage:startHp-duelRigger(d).hp,advance,retreat,guard,actions}
}
if(process.argv[1]?.endsWith('probe-enemy-styles.ts'))console.log(JSON.stringify([1,2,3].flatMap(n=>policies.map(p=>probeEnemy(n as 1|2|3,p))),null,2))

/** Repeat one choice through the actual run, carrying HP and the single deadline. */
export function probeRepeatedRun(policy:typeof policies[number]){
 const d=createThroneDuel(false,'run')
 for(let tick=0;tick<18181&&!['victory','defeat'].includes(d.phase);tick++){
  advanceThroneRunClock(d,tick/60)
  const [h,e]=d.combat.fighters,p={...NO_INPUT}
  if(d.phase==='fighting'&&policy!=='idle'){
   if(policy!=='fireball'&&Math.abs(h.x-e.x)>40)p.x=Math.sign(e.x-h.x)
   if(!h.attack&&!h.stun&&!h.blockStun&&!h.knockdown&&!h.landing&&tick%2===0){
    if(policy==='low-kick'){p.down=true;p.lk=true}else if(policy==='throw')p.grab=true;else {p[policy]=true;if(policy==='uppercut')p.down=true}
   }
  }
  stepThroneDuel(d,p)
 }
 return {policy,phase:d.phase,encounter:d.encounter,seconds:d.elapsedSeconds,hp:duelHero(d).hp,enemyHp:duelRigger(d).hp}
}
