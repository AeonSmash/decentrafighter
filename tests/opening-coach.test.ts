import test from 'node:test'
import assert from 'node:assert/strict'
import {createThroneDuel,stepThroneDuel,duelCue,riggerWindupTicks,advanceThroneRunClock} from '../src/throne-duel'
import {openingCoach,updateOpeningCoach} from '../src/opening-coach'
import {NO_INPUT} from '../vendor/ruwa/src/combat/runtime'
const fight=()=>{const d=createThroneDuel(true,'run');advanceThroneRunClock(d,3);return d}

test('opening cues use local controls, actual range/guard and expire after thirty seconds',()=>{
 const d=fight(),[h,e]=d.combat.fighters
 assert.match(duelCue(createThroneDuel(true,'run')),/2 RIGGERS/)
 d.director.stage='tell';d.director.move='jab'
 assert.match(openingCoach(d,'native')!.text,/Space uppercut/);assert.match(openingCoach(d,'browser')!.text,/Space uppercut/)
 e.x=h.x+44;e.guarding=true;d.director.stage='guard'
 assert.equal(openingCoach(d)?.focus,'low');assert.match(openingCoach(d,'browser')!.text,/S \+ E/)
 e.crouching=true;assert.equal(openingCoach(d)?.focus,undefined)
 e.crouching=false;e.x=h.x+120;assert.equal(openingCoach(d)?.focus,undefined)
 d.elapsedSeconds=33;assert.equal(openingCoach(d),null)
 d.elapsedSeconds=0;d.encounter=2;assert.equal(openingCoach(d),null)
})

test('actual first earned meter and first answer are acknowledged once without changing meter',()=>{
 const d=fight(),[h,e]=d.combat.fighters;d.openingSeconds=4;h.x=100;e.x=144
 d.director.stage='guard';d.director.ticks=90;e.guarding=true;e.stationaryGuard=true
 for(let i=0;i<90;i++)stepThroneDuel(d,{...NO_INPUT,down:true,lk:i===0})
 assert.ok(d.answers.low>0);assert.ok(d.hype.meter>0);assert.deepEqual(d.coach.seen,['counter'])
 assert.match(d.coach.notice,/LOW KICK WORKED/)
 const meter=d.hype.meter;d.ticks=d.coach.until;updateOpeningCoach(d)
 assert.deepEqual(d.coach.seen,['counter','hype']);assert.match(d.coach.notice,/HYPE GAINED/);assert.equal(d.hype.meter,meter)
 const until=d.coach.until;updateOpeningCoach(d);assert.equal(d.coach.until,until)
 assert.deepEqual(createThroneDuel(true,'run').coach,{seen:[],notice:'',until:0})
})

test('danger, pause, endings and concealed later phases outrank onboarding celebration',()=>{
 const d=fight();d.openingSeconds=4;d.coach.notice='HYPE GAINED';d.coach.until=500
 d.director.stage='tell';d.director.move='sweep';assert.match(duelCue(d,'native'),/LOW SWEEP/)
 d.director.move='double-pull';d.pullBeat=2;assert.match(duelCue(d),/SECOND PULL/)
 d.enemyThrow={stage:'tell',ticks:20,aim:-1,serial:1};assert.match(duelCue(d),/GRAB INCOMING/)
 d.paused=true;assert.equal(openingCoach(d),null);assert.equal(duelCue(d),'PAUSED')
 d.paused=false;d.phase='defeat';assert.equal(openingCoach(d),null);assert.match(duelCue(d),/DEFEAT/)
 d.phase='reveal';assert.equal(openingCoach(d),null);assert.match(duelCue(d),/master takes/)
})

test('only the first ordinary rigger warning receives extra ticks; opening counts toward the budget',()=>{
 const d=createThroneDuel(true,'run');advanceThroneRunClock(d,2.9)
 assert.equal(d.elapsedSeconds,2.9);assert.equal(d.phase,'countdown')
 advanceThroneRunClock(d,3.5);assert.equal(d.elapsedSeconds,3.5)
 d.director.move='jab';d.director.turn=1;assert.equal(riggerWindupTicks(d),40)
 d.director.turn=2;assert.equal(riggerWindupTicks(d),22)
 d.director.turn=1;d.encounter=2;assert.equal(riggerWindupTicks(d),22)
 d.encounter=1;d.director.move='sweep';assert.equal(riggerWindupTicks(d),54)
 d.director.move='thread-shot';assert.equal(riggerWindupTicks(d),54)
})
