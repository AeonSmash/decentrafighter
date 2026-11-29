import {mkdirSync,writeFileSync} from 'node:fs'
import {probeMarionetteRun} from './probe-marionette-run'
import {createHype} from '../src/hype'
let ready=0,serial=0
const charges:unknown[]=[],casts:unknown[]=[]
const powered=probeMarionetteRun(d=>{
 if(d.hype.readySerial>ready){ready=d.hype.readySerial;charges.push({at:d.elapsedSeconds,encounter:d.encounter,pips:d.hype.pips})}
 for(const e of d.combat.events.filter(e=>e.id>serial))if(e.kind==='action'&&e.empowered)casts.push({at:d.elapsedSeconds,encounter:d.encounter,move:e.move,id:e.id})
 serial=d.combat.eventSerial
})
// Diagnostic baseline only: suppress banked power between ticks, never edit live runtime.
const base=probeMarionetteRun(d=>{d.hype=createHype()})
const dir=process.env.HYPE_REVIEW_DIR??'review/tendai-hype-v2'
mkdirSync(dir,{recursive:true})
const result={policy:'Existing scripted read-and-counter full-run probe; uses simulation state, not human balance evidence.',base,powered,charges,casts}
writeFileSync(`${dir}/full-run.json`,JSON.stringify(result,null,2)+'\n')
console.log(JSON.stringify(result,null,2))
