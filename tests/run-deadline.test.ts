import test from 'node:test'
import assert from 'node:assert/strict'
import {createThroneDuel,advanceThroneDeadline,duelTimeLabel,stepThroneDuel,pauseThroneDuel,duelHero,duelRigger} from '../src/throne-duel'
import {NO_INPUT} from '../vendor/ruwa/src/combat/runtime'

test('run deadline includes arrival, menus, pauses and contact holds; expiry defeats immediately',()=>{
 const d=createThroneDuel();assert.equal(duelTimeLabel(d),'5:00')
 advanceThroneDeadline(d,2.5);assert.equal(d.phase,'arrival');assert.equal(duelTimeLabel(d),'4:58')
 d.phase='fighting';pauseThroneDuel(d,true);d.combat.hitStop=12
 advanceThroneDeadline(d,299.99);assert.equal(duelTimeLabel(d),'0:01');assert.equal(duelHero(d).hp,140)
 advanceThroneDeadline(d,300);assert.equal(d.phase,'defeat');assert.equal(duelHero(d).hp,0)
 assert.equal(d.paused,false);assert.equal(d.combat.hitStop,0);assert.equal(duelTimeLabel(d),'0:00');assert.match(d.lastFailure,/TIME UP/)
 const hp=duelRigger(d).hp;stepThroneDuel(d,{...NO_INPUT,palm:true});assert.equal(duelRigger(d).hp,hp)
})
test('a suspended window catches up in one update; invalid or backwards clock readings do not grant time',()=>{
 const d=createThroneDuel();advanceThroneDeadline(d,10);advanceThroneDeadline(d,2);advanceThroneDeadline(d,NaN)
 assert.equal(d.elapsedSeconds,10);advanceThroneDeadline(d,420);assert.equal(d.phase,'defeat');assert.equal(d.elapsedSeconds,300)
})
test('completed outcomes stay completed; retry gets a fresh five-minute run',()=>{
 const d=createThroneDuel();advanceThroneDeadline(d,95);d.phase='victory';advanceThroneDeadline(d,301)
 assert.equal(d.phase,'victory');assert.equal(duelHero(d).hp,140);assert.equal(duelTimeLabel(d),'3:25')
 const loss=createThroneDuel();duelHero(loss).hp=0;stepThroneDuel(loss,NO_INPUT);const reason=loss.lastFailure
 advanceThroneDeadline(loss,301);assert.equal(loss.lastFailure,reason)
 const retry=createThroneDuel(true);assert.equal(duelTimeLabel(retry),'5:00');assert.equal(duelHero(retry).hp,140)
})
