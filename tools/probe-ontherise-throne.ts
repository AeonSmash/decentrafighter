import {writeFileSync} from 'node:fs'
import {createThroneDuel,stepThroneDuel,advanceThroneRunClock} from '../src/throne-duel'
import {NO_INPUT,moveFor,type PilotInput} from '../vendor/ruwa/src/combat/runtime'
import {twinCue} from '../vendor/ruwa/src/combat/twin-tempest'
const d=createThroneDuel(true,'run',8,'ontherise'),trace:any[]=[]
let previous:PilotInput={...NO_INPUT},last='',maxHits=0
for(let tick=0;tick<18000&&!['victory','defeat'].includes(d.phase);tick++){
 advanceThroneRunClock(d,tick/60)
 const s=d.combat,[h,e]=s.fighters,g=s.grab,p=s.twinPair,gap=Math.abs(e.x-h.x),toward=e.x>=h.x?1:-1,ai=d.director
 const input={...NO_INPUT},ready=!h.attack&&!h.stun&&!h.blockStun&&!h.knockdown&&!h.landing
 if(d.phase==='finisher')input.uppercut=!previous.uppercut
 if(d.phase==='fighting'){
  if(p){const cue=twinCue(p);input.uppercut=cue.open&&!s.hitStop&&!p.pending&&!previous.uppercut;maxHits=Math.max(maxHits,p.hits)}
  else if(g?.target===0)input.grab=tick%2===0
  else if(g?.attacker===0&&g.interactive){if(g.interactive.idle>=12)input.x=-g.facing}
  else if(ready){
   const incoming=ai.stage==='tell'||e.attack&&e.attack.frame<moveFor(e,e.attack.move).startup+moveFor(e,e.attack.move).active||s.projectiles.some(p=>p.owner===2)
   if(d.encounter===3&&d.slamTarget!==null&&incoming){if(Math.abs(h.x-d.slamTarget)<55)input.x=h.x<180?1:-1}
   else if(incoming){input.x=-toward;input.down=['sweep','floorbreaker','curtain-scythe'].includes(ai.move)||s.projectiles.some(p=>p.move.startsWith('fault'))}
   else if(gap<58&&!h.twinCooldown&&!e.guarding)input.uppercut=!previous.uppercut
   else if(gap<58&&e.guarding&&!e.crouching)input.lk=!previous.lk
   else if(gap<60&&!e.knockdown&&!e.grappleImmunity)input.grab=!previous.grab
   else if(gap<70)input.hk=!previous.hk
   else input.x=toward
  }
 }
 stepThroneDuel(d,input);previous=input
 const state=d.encounter+':'+d.phase;if(state!==last){trace.push({state,time:d.elapsedSeconds,hp:h.hp});last=state}
}
const result={phase:d.phase,time:d.elapsedSeconds,hp:d.combat.fighters[0].hp,enemyHp:d.combat.fighters[1].hp,encounter:d.encounter,maxHits,trace,note:'Deterministic state-reading input policy, no health or timer edits; not a human playtest.'}
writeFileSync('review/ontherise-throne-v1/run-policy.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2))
