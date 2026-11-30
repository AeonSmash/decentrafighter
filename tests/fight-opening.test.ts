import test from 'node:test'
import assert from 'node:assert/strict'
import {createThroneDuel,advanceThroneRunClock,countdownCue,stepThroneDuel,duelTimeLabel,duelHero,duelRigger,pauseThroneDuel} from '../src/throne-duel'
import {NO_INPUT} from '../vendor/ruwa/src/combat/runtime'
import {OpeningFeedback} from '../src/duel-feedback'
import {ShowEvents,showCountdown} from '../src/theater-show'

test('native instant start releases input immediately, preserves real elapsed time and announces FIGHT once',()=>{
 for(const fighter of ['tendai','ember-dwarf','ontherise','chrono-t','empress-trash'] as const){
  const d=createThroneDuel(false,'run',12,fighter,true),audio=new OpeningFeedback()
  assert.equal(advanceThroneRunClock(d,0),true)
  assert.equal(d.phase,'fighting');assert.equal(d.paused,false);assert.equal(d.elapsedSeconds,12)
  assert.equal(countdownCue(d),'fight')
  assert.deepEqual(audio.update(d).map(c=>c.name),['fight-start'])
  assert.deepEqual(audio.update(d),[])
  const show=new ShowEvents()
  assert.equal(showCountdown(show.frame(d,[],[],0)),'fight')
  stepThroneDuel(d,{...NO_INPUT,x:1});assert.ok(duelHero(d).x>110)
  advanceThroneRunClock(d,.8);assert.equal(countdownCue(d),null)
  assert.equal(showCountdown(show.frame(d,[],[],800)),null)
  advanceThroneRunClock(d,280);assert.equal(d.phase,'defeat');assert.equal(d.elapsedSeconds,292)
 }
})

test('3, 2, 1 locks both fighters, damage, simulation until FIGHT; countdown consumes the total budget',()=>{
 const d=createThroneDuel(false,'run'),initial=JSON.stringify(d.combat)
 for(const [seconds,cue] of [[0,'3'],[.999,'3'],[1,'2'],[1.999,'2'],[2,'1'],[2.999,'1']] as const){
  assert.equal(advanceThroneRunClock(d,seconds),false)
  for(let i=0;i<60;i++)stepThroneDuel(d,{...NO_INPUT,x:1,uppercut:true,palm:true,fireball:true})
  assert.equal(countdownCue(d),cue);assert.equal(d.elapsedSeconds,seconds)
  assert.equal(JSON.stringify(d.combat),initial);assert.equal(d.ticks,0)
 }
 assert.equal(advanceThroneRunClock(d,3),true);assert.equal(d.phase,'fighting');assert.equal(countdownCue(d),'fight')
 assert.equal(duelTimeLabel(d),'4:49');assert.equal(advanceThroneRunClock(d,3),false)
 stepThroneDuel(d,{...NO_INPUT,x:1});assert.ok(duelHero(d).x>110);assert.ok(duelRigger(d).x>250) // retreat gives the player room at FIGHT
 advanceThroneRunClock(d,3.8);assert.equal(countdownCue(d),null)
})

test('intro clock is monotonic; a stalled frame cannot grant extra time or replay the opening',()=>{
 const d=createThroneDuel(false,'run')
 advanceThroneRunClock(d,2);advanceThroneRunClock(d,NaN);advanceThroneRunClock(d,1);assert.equal(countdownCue(d),'1')
 assert.equal(advanceThroneRunClock(d,8),true);assert.equal(d.elapsedSeconds,8);assert.equal(countdownCue(d),null)
 advanceThroneRunClock(d,4);assert.equal(d.elapsedSeconds,8)
 d.encounter=2;d.phase='transition';advanceThroneRunClock(d,90);assert.equal(d.elapsedSeconds,90)
 d.encounter=3;d.phase='reveal';advanceThroneRunClock(d,160);assert.equal(d.elapsedSeconds,160)
 pauseThroneDuel(d,true);advanceThroneRunClock(d,291.99);assert.equal(duelTimeLabel(d),'0:01')
 advanceThroneRunClock(d,292);assert.equal(d.phase,'defeat');assert.equal(duelHero(d).hp,0)
 const retry=createThroneDuel(true,'run');assert.equal(countdownCue(retry),'3');assert.equal(duelTimeLabel(retry),'4:52')
})

test('pause does not restart countdown or extend deadline; completed results remain stable',()=>{
 const d=createThroneDuel(false,'run');pauseThroneDuel(d,true)
 advanceThroneRunClock(d,3);assert.equal(d.phase,'fighting');assert.equal(d.paused,true)
 stepThroneDuel(d,{...NO_INPUT,x:1});assert.equal(duelHero(d).x,110)
 advanceThroneRunClock(d,4);assert.equal(d.elapsedSeconds,4)
 pauseThroneDuel(d,false);stepThroneDuel(d,{...NO_INPUT,x:1});assert.ok(duelHero(d).x>110)
 d.phase='victory';advanceThroneRunClock(d,400);assert.equal(d.phase,'victory');assert.equal(d.elapsedSeconds,4)
})
