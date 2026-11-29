import test from 'node:test'
import assert from 'node:assert/strict'
import {openingCoach} from '../src/opening-coach'
import {ArrivalClock,quickGuide} from '../src/first-run'
import {createThroneDuel,advanceThroneRunClock,advanceThroneDeadline,stepThroneDuel,duelHero,duelRigger,COMBAT_DEADLINE_SECONDS} from '../src/throne-duel'
import {NO_INPUT} from '../vendor/ruwa/src/combat/runtime'
import {probeMarionetteRun} from '../tools/probe-marionette-run'

test('spawn reading time, countdown, pauses and transitions share the absolute five-minute budget',()=>{
 const clock=new ArrivalClock();assert.equal(clock.seconds(10),0);clock.begin(1000);clock.begin(5000)
 assert.equal(clock.seconds(21000),20)
 const d=createThroneDuel(false,'run',clock.seconds(21000))
 advanceThroneRunClock(d,2);assert.equal(d.elapsedSeconds,22);assert.equal(d.phase,'countdown')
 advanceThroneRunClock(d,3);assert.equal(d.elapsedSeconds,23);assert.equal(d.phase,'fighting')
 d.paused=true;advanceThroneRunClock(d,COMBAT_DEADLINE_SECONDS-20);assert.equal(d.phase,'defeat')
 clock.reset(100000);assert.equal(clock.seconds(100000),0)
 assert.match(quickGuide().join(' '),/2: heavy punch.*F: heavy kick/)
})

function finale(at=100){
 const d=createThroneDuel(false,'run');d.phase='fighting';d.encounter=3;d.completedRiggers=2;d.revealTicks=120
 advanceThroneDeadline(d,at);duelRigger(d).hp=0;stepThroneDuel(d,NO_INPUT)
 assert.equal(d.phase,'finisher');return d
}
test('finisher needs release and a fresh press, emits one actual cast, never resurrects the boss or spends Hype',()=>{
 const d=finale(),h=duelHero(d);d.hype.pips=2
 for(let n=0;n<10;n++)stepThroneDuel(d,{...NO_INPUT,uppercut:true})
 assert.equal(d.finale!.cast,false)
 stepThroneDuel(d,NO_INPUT);stepThroneDuel(d,{...NO_INPUT,uppercut:true})
 assert.equal(d.finale!.cast,true);assert.equal(h.attack?.move,'fireball-lp');assert.equal(duelRigger(d).hp,0)
 for(let n=0;n<150;n++)stepThroneDuel(d,{...NO_INPUT,uppercut:true})
 assert.equal(d.combat.events.filter(e=>e.actor===0&&e.kind==='action').length,1)
 assert.equal(d.hype.pips,2);advanceThroneDeadline(d,103);assert.equal(d.phase,'victory')
})
test('missing the finisher or losing focus still completes an earned win and its ending before five minutes',()=>{
 for(const paused of [false,true]){
  const d=finale(291.9);d.paused=paused;advanceThroneDeadline(d,500)
  assert.equal(d.phase,'victory');assert.equal(d.paused,false);assert.equal(d.finale!.cast,false);assert.ok(d.elapsedSeconds<=299)
  assert.equal(d.finishTicks,150);assert.equal(duelHero(d).hp,140)
 }
 const d=finale();advanceThroneDeadline(d,104);stepThroneDuel(d,NO_INPUT);stepThroneDuel(d,{...NO_INPUT,uppercut:true})
 assert.equal(d.finale!.cast,false,'late tap cannot start a cast after the prompt closes')
})
test('full run includes a 20-second welcome, both riggers, reveal, optional finisher and complete ending',()=>{
 for(const finisher of [false,true]){
  const r=probeMarionetteRun(undefined,{onboardingSeconds:20,finisher})
  assert.equal(r.phase,'victory');assert.deepEqual(r.stages,[1,2,3]);assert.ok(r.hp>0)
  assert.ok(r.seconds<250);assert.equal(r.finisher,finisher)
 }
})

test('slow welcome readers still receive the first thirty seconds of combat coaching',()=>{
 const d=createThroneDuel(false,'run',45);advanceThroneRunClock(d,3)
 assert.ok(openingCoach(d,'native'));advanceThroneRunClock(d,34);assert.equal(openingCoach(d,'native'),null)
})
