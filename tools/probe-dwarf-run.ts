/** Automated policy using current state and ordinary inputs, never HP/phase edits. */
import {writeFileSync} from 'node:fs'
import {createThroneDuel,advanceThroneRunClock,stepThroneDuel} from '../src/throne-duel'
import {NO_INPUT,moveFor} from '../vendor/ruwa/src/combat/runtime'
const results=[]
for(let strategy=0;strategy<3;strategy++){
 const d=createThroneDuel(false,'run',12,'ember-dwarf'),trace:any[]=[],moves=new Set<string>();let last='',released=false
 for(let tick=0;tick<60*300;tick++){
  advanceThroneRunClock(d,tick/60)
  const [h,e]=d.combat.fighters,gap=Math.abs(e.x-h.x),dir=e.x>=h.x?1:-1,ai=d.director,input={...NO_INPUT}
  if(d.phase==='finisher'){input.uppercut=released;released=true}
  if(d.phase==='fighting'){
   const g=d.combat.grab
   if(g?.attacker===h.id&&g.clinch)input.uppercut=!!g.interactive&&g.interactive.idle>=26
   else if(g?.target===h.id)input.grab=tick%2===0
   else if(!h.attack&&!h.stun&&!h.knockdown&&!h.blockStun&&!h.landing){
    const active=e.attack&&e.attack.frame<moveFor(e,e.attack.move).startup+moveFor(e,e.attack.move).active
    const incoming=ai.stage==='tell'||!!active||d.combat.projectiles.some(p=>p.owner===e.id)
    if(d.encounter===3&&d.slamTarget!==null&&incoming){if(Math.abs(h.x-d.slamTarget)<55)input.x=h.x<180?1:-1}
    else if(incoming){input.x=-dir;input.down=ai.move==='sweep'||ai.move==='floorbreaker'||ai.move==='curtain-scythe'||d.combat.projectiles.some(p=>p.move.startsWith('fault'))}
    else if(!h.molotovCooldown&&gap>=105&&gap<=210&&strategy!==2)input.palm=true
    else if(gap<55&&!e.stun&&!e.knockdown&&!e.grappleImmunity)input.grab=true
    else if(gap<60&&e.guarding&&!e.crouching)input.lk=true
    else if(gap<=100&&(!e.guarding||e.stun||e.knockdown))input.hk=true
    else if(strategy===1&&!h.smokeCooldown&&gap<78&&!e.guarding)input.fireball=true
    else input.x=dir
   }
  }
  stepThroneDuel(d,input)
  for(const event of d.combat.events)if(event.actor===0&&event.kind==='action'&&event.move)moves.add(event.move)
  const state=`${d.encounter}:${d.phase}`
  if(state!==last){trace.push({state,time:d.elapsedSeconds,hp:h.hp});last=state}
  if(d.phase==='victory'||d.phase==='defeat')break
 }
 results.push({strategy,phase:d.phase,seconds:d.elapsedSeconds,heroHP:d.combat.fighters[0].hp,enemyHP:d.combat.fighters[1].hp,trace,moves:[...moves]})
}
writeFileSync('review/dwarf-throne-v1/policy-runs.json',JSON.stringify({note:'Deterministic state-reading policy, 12s onboarding, normal combat clocks, no HP edits or phase skips. Not a human/crowd test.',results},null,2))
console.log(JSON.stringify(results))
