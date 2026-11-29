import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {rehearseImpact} from '../src/impact-rehearsal'
import {probeRiggerKit} from './probe-rigger-kit'

const dir='review/uppercut-feedback-v1'
mkdirSync(dir,{recursive:true})
const baseline=JSON.parse(readFileSync(`${dir}/baseline.json`,'utf8'))
// Hype adds receipt identity; this historical comparison concerns base combat only.
const baseData=(value:unknown)=>JSON.parse(JSON.stringify(value,(key,v)=>key==='actionId'||key==='empowered'?undefined:v))
const cases=['hit','guard','whiff'].flatMap(scenario=>([1,-1] as const).map(facing=>{
 const r=rehearseImpact('uppercut-hp',facing,scenario)
 return {scenario,facing,events:r.events,frames:r.frames.map((f,tick)=>({tick,sounds:f.sounds,events:f.events,hitStop:f.hitStop,hp:f.enemy.hp,pose:f.pose.clip,receiver:f.rigger.clip}))}
}))
// Compare simulation, damage and presentation timing to the captured pre-edit run.
for(let i=0;i<cases.length;i++){
 assert.deepEqual(baseData(cases[i].events),baseline.cases[i].events)
 assert.deepEqual(cases[i].frames.map(({sounds,...f})=>baseData(f)),baseline.cases[i].frames.map(({sounds,...f}:any)=>f))
}
const probes=(['read-kit','uppercut-spam'] as const).map(probeRiggerKit)
assert.deepEqual(probes,baseline.probes)
writeFileSync(`${dir}/current.json`,JSON.stringify({cases,probes,baselineCombatUnchanged:true},null,2)+'\n')
console.log(JSON.stringify({cases:cases.length,baselineCombatUnchanged:true,probes},null,2))
