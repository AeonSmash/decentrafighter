import test from 'node:test'
import assert from 'node:assert/strict'
import {createEncounter,stepEncounter,actor,HERO,BOSS,PUPPET,pauseEncounter,FightClock,ROSTER} from '../src/encounter'
import {NO_INPUT,type PilotInput} from '../vendor/ruwa/src/combat/runtime'
const step=(e:ReturnType<typeof createEncounter>,input:Partial<PilotInput>={})=>stepEncounter(e,{...NO_INPUT,...input})
test('one Tendai, one boss, one puppet; required release roster retained',()=>{
 const e=createEncounter();assert.deepEqual(ROSTER,['tendai','blessing','rie','elias']);assert.equal(e.combat.fighters.length,3);assert.equal(e.combat.comboSlowdown,0)
})
test('a heavy kick launches the puppet into its master and opens a punish window',()=>{
 const e=createEncounter(true);actor(e,HERO).x=400;actor(e,PUPPET).x=455;actor(e,BOSS).x=620
 step(e,{hk:true});let launched=false,staggered=false
 for(let i=0;i<160;i++){step(e);launched||=!!e.launch;staggered||=e.boss.stage==='stagger'}
 assert.ok(launched);assert.ok(staggered);assert.equal(e.counterHits,1);assert.equal(actor(e,BOSS).hp,206)
 assert.equal(e.combat.fighters.filter(f=>f.id===PUPPET).length,1)
})
test('a puppet launched away from the boss never awards the counter',()=>{
 const e=createEncounter(true);actor(e,HERO).x=500;actor(e,PUPPET).x=445;actor(e,BOSS).x=720;actor(e,HERO).facing=-1
 step(e,{hk:true});for(let i=0;i<140;i++)step(e)
 assert.equal(e.counterHits,0);assert.equal(actor(e,BOSS).hp,240)
})
test('pause freezes combat and clears held actions; restart does not retain a launch',()=>{
 const e=createEncounter();step(e,{lp:true});pauseEncounter(e,true);const before=JSON.stringify(e)
 for(let i=0;i<60;i++)step(e,{hp:true});assert.equal(JSON.stringify(e),before)
 pauseEncounter(e,false);assert.deepEqual(actor(e,HERO).previous,NO_INPUT);assert.equal(createEncounter().launch,null)
})
test('victory and defeat stop damage, movement and timers',()=>{
 for(const id of [HERO,BOSS]){const e=createEncounter();actor(e,id).hp=0;step(e);assert.equal(e.outcome,id===HERO?'defeat':'victory');const before=JSON.stringify(e);for(let i=0;i<50;i++)step(e,{hk:true,x:1});assert.equal(JSON.stringify(e),before)}
})
test('fixed-step results agree at 30, 60 and 144 rendered frames per second',()=>{
 const snapshots=[]
 for(const fps of [30,60,144]){const e=createEncounter(),clock=new FightClock();for(let i=0;i<fps*8;i++)clock.advance(1/fps,()=>step(e,{x:e.combat.frame<80?1:0,lp:e.combat.frame%40===0}));snapshots.push(JSON.stringify(e));assert.equal(clock.steps,480)}
 assert.equal(snapshots[0],snapshots[1]);assert.equal(snapshots[1],snapshots[2])
})
test('a suspended tab cannot produce hundreds of catch-up attacks',()=>{const c=new FightClock();let count=0;c.advance(30,()=>count++);assert.equal(count,5);assert.ok(c.droppedSeconds>29)})
test('full-speed jab-jab-cross follows the struck boss with a living puppet elsewhere',()=>{
 for(const direction of [1,-1]){
  const e=createEncounter(true);actor(e,HERO).x=direction===1?396:440;actor(e,BOSS).x=direction===1?440:396;actor(e,PUPPET).x=750
  const wait=(count:number)=>{for(let i=0;i<100&&e.combat.events.filter(ev=>ev.kind==='hit'&&ev.actor===HERO).length<count;i++)step(e);assert.equal(e.combat.events.filter(ev=>ev.kind==='hit'&&ev.actor===HERO).length,count)}
  step(e,{lp:true});wait(1);step(e,{lp:true});wait(2);step(e,{hp:true});wait(3);assert.equal(e.bestCombo,3)
 }
})
