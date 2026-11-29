import {createThroneDuel,stepThroneDuel,duelHero,duelRigger} from '../src/throne-duel'
import {NO_INPUT} from '../vendor/ruwa/src/combat/runtime'
export function probeRiggerKit(policy:'read-kit'|'uppercut-spam'|'palm-spam'|'fireball-spam'|'low-kick-spam'){
 const d=createThroneDuel()
 for(let tick=0;tick<6000&&d.phase!=='victory'&&d.phase!=='defeat';tick++){
  const h=duelHero(d),e=duelRigger(d),gap=Math.abs(e.x-h.x),toward=Math.sign(e.x-h.x),p={...NO_INPUT}
  const ready=!h.attack&&!h.stun&&!h.blockStun&&!h.knockdown&&!h.landing
  if(policy!=='read-kit'){
   if(policy!=='fireball-spam'&&gap>44)p.x=toward
   if(policy==='low-kick-spam'){p.down=gap<=44;p.lk=ready&&tick%2===0}
   else if(ready&&tick%2===0)p[policy==='uppercut-spam'?'uppercut':policy==='palm-spam'?'palm':'fireball']=true
  }else if(ready){
   if(d.combat.projectiles.some(p=>p.owner===2))p.x=-toward
   else if(d.director.stage==='approach'&&gap>=135&&d.answers.space===0)p.fireball=true
   else if(d.director.stage==='approach'&&gap>90)p.x=toward
   else if(d.director.stage==='guard'&&!e.crouching&&d.answers.low===0){if(gap>62)p.x=toward;else{p.down=true;p.lk=true}}
   else if(d.director.stage==='tell'&&d.director.move==='jab'&&d.director.ticks>=12&&gap<=100)p.uppercut=true
   else if(d.director.stage==='recover'||e.attack&&e.attack.frame>=19&&d.director.move==='lunge'){if(gap>125)p.x=toward;else p.palm=true}
   else{p.x=-toward;p.down=d.director.move==='sweep'||e.crouching}
  }
  stepThroneDuel(d,p)
 }
 return {policy,phase:d.phase,seconds:d.ticks/60,hp:duelHero(d).hp,enemyHp:duelRigger(d).hp,answers:d.answers,punishes:d.punishes}
}
if(process.argv[1]?.endsWith('probe-rigger-kit.ts'))for(const policy of ['read-kit','uppercut-spam','palm-spam','fireball-spam','low-kick-spam'] as const)console.log(JSON.stringify(probeRiggerKit(policy)))
