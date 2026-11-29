import {createThroneDuel,stepThroneDuel,duelHero,duelRigger} from '../src/throne-duel'
import {NO_INPUT,MOVES} from '../vendor/ruwa/src/combat/runtime'
export function probeDuel(mode:'low-spam'|'read-and-counter'){
 const d=createThroneDuel();let blocks=0,hits=0,enemyActions=0,serial=0
 for(let i=0;i<60*100&&!['victory','defeat'].includes(d.phase);i++){
  const h=duelHero(d),e=duelRigger(d),toward=Math.sign(e.x-h.x),gap=Math.abs(e.x-h.x),input={...NO_INPUT}
  const recovery=e.attack&&e.attack.frame>=MOVES[e.attack.move].startup+MOVES[e.attack.move].active
  if(mode==='low-spam'){input.x=gap>40?toward:0;input.down=gap<=40;input.lp=i%14===0}
  else if(d.enemyThrow?.stage==='tell'){input.jump=true;input.x=-toward}
  else if(recovery||d.director.stage==='recover'||(e.stun&&!e.knockdown)){
   if(gap>46)input.x=toward
   else if(i%2===0){if(h.combo>=2)input.hp=true;else input.lp=true}
  }else if(gap>120)input.x=toward
  else {input.x=-toward;input.down=true}
  stepThroneDuel(d,input)
  for(const e of d.combat.events.filter(e=>e.id>serial)){if(e.kind==='block'&&e.actor===0)blocks++;if(e.kind==='hit'&&e.actor===0)hits++;if(e.kind==='action'&&e.actor===2)enemyActions++}serial=d.combat.eventSerial
 }
 return {phase:d.phase,seconds:d.ticks/60,hp:duelHero(d).hp,enemyHp:duelRigger(d).hp,bestCombo:d.bestCombo,punishes:d.punishes,blocks,hits,enemyActions}
}
if(process.argv[1]?.endsWith('probe-duel.ts'))for(const mode of ['low-spam','read-and-counter'] as const)console.log(mode,JSON.stringify(probeDuel(mode)))
