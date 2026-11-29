import test from 'node:test'
import assert from 'node:assert/strict'
import {createEncounter,stepEncounter,actor,HERO,BOSS,PUPPET} from '../src/encounter'
import {createCombat,NO_INPUT,type PilotInput} from '../vendor/ruwa/src/combat/runtime'
const step=(e:ReturnType<typeof createEncounter>,input:Partial<PilotInput>={})=>stepEncounter(e,{...NO_INPUT,...input})
function duel(practice=true,direction=1){
 const e=createEncounter(practice)
 actor(e,HERO).x=400;actor(e,BOSS).x=400+direction*55;actor(e,PUPPET).inactive=true;e.puppet.ticks=9999
 e.boss={stage:'guard',ticks:100,turn:0,aim:direction===1?-1:1}
 return e
}
test('duel buffer expires early presses while legacy defaults remain unchanged',()=>{
 const e=duel();assert.equal(e.combat.inputBufferTicks,3)
 assert.equal(createCombat([]).inputBufferTicks,10)
 assert.throws(()=>createCombat([],{inputBufferTicks:0}))
 step(e,{hk:true});step(e,{lp:true})
 for(let i=0;i<100;i++)step(e)
 assert.deepEqual(e.combat.events.filter(v=>v.kind==='action'&&v.actor===HERO).map(v=>v.move),['hk'])
})
test('holding an attack never repeats it automatically',()=>{
 const e=duel();for(let i=0;i<150;i++)step(e,{lp:true})
 assert.equal(e.combat.events.filter(v=>v.kind==='action'&&v.actor===HERO).length,1)
})
test('practice standing guard blocks a jab; lows require crouch guard in both facings',()=>{
 for(const dir of [1,-1])for(const low of [false,true]){
  const e=duel(true,dir);e.practiceGuard=low?'low':'high'
  step(e,{lp:true});for(let i=0;i<50;i++)step(e)
  assert.equal(actor(e,BOSS).hp,240)
  step(e,{down:true,lk:true});for(let i=0;i<50;i++)step(e)
  assert.equal(actor(e,BOSS).hp,low?240:233)
 }
})
test('a blocked close heavy earns an ordinary jab reply before recovery ends',()=>{
 for(const dir of [1,-1]){
  const e=duel(false,dir)
  actor(e,BOSS).x=400+dir*40
  step(e,{hp:true});for(let i=0;i<70;i++)step(e,{x:-dir})
  assert.ok(e.combat.events.some(v=>v.kind==='block'&&v.actor===HERO))
  assert.ok(e.combat.events.some(v=>v.kind==='hit'&&v.actor===BOSS&&v.move==='lp'))
  assert.ok(actor(e,HERO).hp<140)
 }
})
test('spacing a blocked heavy outside jab range lets the reply whiff',()=>{
 const e=duel(false);step(e,{hp:true});for(let i=0;i<65;i++)step(e,{x:-1})
 assert.ok(e.combat.events.some(v=>v.kind==='action'&&v.actor===BOSS&&v.move==='lp'))
 assert.equal(actor(e,HERO).hp,140)
})
test('guard commitment does not follow a new low attack before contact',()=>{
 const e=duel(false);step(e,{down:true,lk:true})
 assert.equal(actor(e,BOSS).crouching,false)
 for(let i=0;i<14;i++)step(e)
 assert.ok(actor(e,BOSS).hp<240)
})
test('hitting attack recovery records a punish without bonus damage',()=>{
 const e=duel();const boss=actor(e,BOSS)
 boss.attack={move:'hk',frame:19,connected:false,confirmed:false,facing:-1,missed:false}
 step(e,{lp:true});for(let i=0;i<25;i++)step(e)
 assert.equal(e.punishes,1);assert.equal(boss.hp,234)
})
test('boss and puppet never begin overlapping offensive commitments',()=>{
 const e=createEncounter();actor(e,HERO).hp=actor(e,HERO).maxHp=10000
 const offensive=(stage:string)=>['tell','release','riposte'].includes(stage)
 for(let i=0;i<1200;i++){
  step(e,{x:-1})
  assert.ok(!(offensive(e.boss.stage)&&offensive(e.puppet.stage)),`overlap at ${i}`)
 }
})
