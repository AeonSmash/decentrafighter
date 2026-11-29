import {createThroneDuel,stepThroneDuel,advanceThroneRunClock,duelHero,duelRigger,type ThroneDuel} from '../src/throne-duel'
import {NO_INPUT} from '../vendor/ruwa/src/combat/runtime'
export function probeMarionetteRun(observe?:(d:ThroneDuel)=>void,options:{onboardingSeconds?:number;finisher?:boolean}={}){
 const d=createThroneDuel(false,'run',options.onboardingSeconds??0);const stages:number[]=[]
 for(let tick=0;tick<18180&&!['victory','defeat'].includes(d.phase);tick++){
  advanceThroneRunClock(d,tick/60)
  const h=duelHero(d),e=duelRigger(d),gap=Math.abs(e.x-h.x),toward=Math.sign(e.x-h.x),p={...NO_INPUT}
  if(!stages.includes(d.encounter))stages.push(d.encounter)
  if(!h.attack&&!h.stun&&!h.blockStun&&!h.knockdown&&!h.landing&&d.phase==='fighting'){
   if(d.encounter===3&&d.slamTarget!==null&&(d.director.stage==='tell'||e.attack?.move==='stage-slam-hp'&&e.attack.frame<18)){if(Math.abs(h.x-d.slamTarget)<55)p.x=h.x<180?1:-1}
   else if(d.combat.projectiles.some(p=>p.owner===2)){p.x=-toward;p.down=d.combat.projectiles.some(p=>p.owner===2&&p.move.startsWith('fault'))}
   else if(d.encounter===1&&d.director.stage==='approach'&&gap>=135&&d.answers.space===0)p.fireball=true
   else if(d.director.stage==='approach'&&gap>90)p.x=toward
   else if(d.encounter===1&&d.director.stage==='guard'&&!e.crouching&&d.answers.low===0){if(gap>62)p.x=toward;else{p.down=true;p.lk=true}}
   else if(d.encounter===1&&d.director.stage==='tell'&&d.director.move==='jab'&&d.director.ticks>=12&&gap<=100){p.down=true;p.uppercut=true}
   else if(d.director.stage==='recover'||e.attack&&e.attack.frame>=19&&d.director.move==='lunge'){if(gap>(d.encounter===3?90:125))p.x=toward;else p.palm=true}
   else{p.x=d.encounter===3&&gap>125&&d.director.move!=='curtain-scythe'?0:-toward;p.down=d.encounter===3?d.director.move==='curtain-scythe':d.encounter===2?d.director.move==='floorbreaker':d.director.move==='sweep'||e.crouching}
  }
  if(options.finisher&&d.phase==='finisher'&&d.finale?.released)p.uppercut=true
  stepThroneDuel(d,p)
  observe?.(d)
 }
 return {phase:d.phase,seconds:d.elapsedSeconds,hp:duelHero(d).hp,enemyHp:duelRigger(d).hp,stages,completed:d.completedRiggers,answers:d.answers,finisher:d.finale?.cast??false}
}
if(process.argv[1]?.endsWith('probe-marionette-run.ts'))console.log(JSON.stringify(probeMarionetteRun()))
