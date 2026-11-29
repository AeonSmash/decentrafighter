import {createThroneDuel,stepThroneDuel,advanceThroneDeadline,duelHero,duelRigger} from '../src/throne-duel'
import {NO_INPUT} from '../vendor/ruwa/src/combat/runtime'
export function probeTwoRiggers(){
 const d=createThroneDuel(false,'underlings');const stages:number[]=[]
 for(let tick=0;tick<18000&&!['victory','defeat'].includes(d.phase);tick++){
  advanceThroneDeadline(d,tick/60)
  const h=duelHero(d),e=duelRigger(d),gap=Math.abs(e.x-h.x),toward=Math.sign(e.x-h.x),p={...NO_INPUT}
  if(!stages.includes(d.encounter))stages.push(d.encounter)
  if(!h.attack&&!h.stun&&!h.blockStun&&!h.knockdown&&!h.landing&&d.phase==='fighting'){
   if(d.combat.projectiles.some(p=>p.owner===2)){p.x=-toward;p.down=d.encounter===2}
   else if(d.encounter===1&&d.director.stage==='approach'&&gap>=135&&d.answers.space===0)p.fireball=true
   else if(d.director.stage==='approach'&&gap>90)p.x=toward
   else if(d.encounter===1&&d.director.stage==='guard'&&!e.crouching&&d.answers.low===0){if(gap>62)p.x=toward;else{p.down=true;p.lk=true}}
   else if(d.encounter===1&&d.director.stage==='tell'&&d.director.move==='jab'&&d.director.ticks>=12&&gap<=100)p.uppercut=true
   else if(d.director.stage==='recover'||e.attack&&e.attack.frame>=19&&d.director.move==='lunge'){if(gap>125)p.x=toward;else p.palm=true}
   else{p.x=-toward;p.down=d.encounter===2?d.director.move==='floorbreaker':d.director.move==='sweep'||e.crouching}
  }
  stepThroneDuel(d,p)
 }
 return {phase:d.phase,seconds:d.elapsedSeconds,hp:duelHero(d).hp,enemyHp:duelRigger(d).hp,stages,completed:d.completedRiggers,answers:d.answers}
}
if(process.argv[1]?.endsWith('probe-two-riggers.ts'))console.log(JSON.stringify(probeTwoRiggers()))
