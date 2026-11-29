import test from 'node:test'
import assert from 'node:assert/strict'
import {NO_INPUT} from '../vendor/ruwa/src/combat/runtime'
import {stepThroneDuel,duelCue} from '../src/throne-duel'
import {observeEnemy,prepareCounter,SHOT_RESPONSE} from '../src/enemy-tactics'
import {DuelFeedback,duelEffects} from '../src/duel-feedback'
import {enemyFixture,probeRepeatedRun} from '../tools/probe-enemy-styles'
import {probeFireballs} from '../tools/probe-fireball-responses'
import {probeMarionetteRun} from '../tools/probe-marionette-run'
function response(encounter:1|2|3,mirror=false,gap=140){
 const d=enemyFixture(encounter),[h,e]=d.combat.fighters;h.x=40;e.x=40+gap;h.facing=1;e.facing=-1
 if(mirror)for(const f of d.combat.fighters){f.x=360-f.x;f.facing=-f.facing as 1|-1}
 observeEnemy(d);d.director.stage='guard';d.director.ticks=30;d.blockedPressure=2
 d.tactics!.history=[{at:0,move:'fireball-lp'},{at:0,move:'fireball-lp'}]
 prepareCounter(d,'fireball-lp',gap)
 return d
}
test('repeated shots schedule distinct full warnings, not the short melee riposte',()=>{
 for(const encounter of [1,2,3] as const){
  const d=response(encounter),feedback=new DuelFeedback()
  assert.equal(d.director.stage,'tell');assert.equal(d.director.move,['thread-shot','floorbreaker','stage-slam'][encounter-1])
  assert.equal(d.director.ticks,SHOT_RESPONSE.warning[encounter]);assert.ok(d.tactics!.shotResponse)
  assert.match(duelCue(d),/COUNTER/);assert.ok(duelEffects(d).some(f=>f.w===3&&f.h===52))
  const cue=encounter===1?'special':encounter===2?'tell-sweep':'tell-lunge'
  assert.equal(feedback.update(d).filter(s=>s.name===cue).length,1)
  assert.equal(feedback.update(d).filter(s=>s.name===cue).length,0)
  for(let i=0;i<SHOT_RESPONSE.warning[encounter];i++){stepThroneDuel(d,NO_INPUT);assert.equal(d.combat.fighters[1].attack,null)}
  assert.ok(!d.combat.events.some(e=>e.actor===2&&e.kind==='projectile'))
 }
})
test('one remembered fireball does not trigger a ranged response, and a completed response has a cooldown',()=>{
 const d=enemyFixture(2);observeEnemy(d);d.tactics!.history=[{at:0,move:'fireball-lp'}];d.blockedPressure=2;d.director.stage='guard'
 prepareCounter(d,'fireball-lp',140);assert.equal(d.tactics!.shotResponse,false)
 d.tactics!.history.push({at:0,move:'fireball-lp'});prepareCounter(d,'fireball-lp',140)
 assert.ok(d.tactics!.shotResponse);const deadline=d.tactics!.counterReadyAt
 d.director.stage='guard';d.tactics!.shotResponse=false;prepareCounter(d,'fireball-lp',140)
 assert.equal(d.director.stage,'guard');assert.equal(d.tactics!.counterReadyAt,deadline)
})
test('if shooting stops, the ready guard has a finite wait and still commits to full startup/recovery',()=>{
 for(const encounter of [1,2,3] as const){
  const d=response(encounter),e=d.combat.fighters[1];let started=-1
  for(let tick=0;tick<180;tick++){stepThroneDuel(d,NO_INPUT);if(e.attack){started=tick;break}}
  assert.ok(started>=SHOT_RESPONSE.warning[encounter]+SHOT_RESPONSE.maxWait)
  assert.ok(started<=SHOT_RESPONSE.warning[encounter]+SHOT_RESPONSE.maxWait+1)
  assert.equal(e.attack!.frame,0);assert.equal(d.tactics!.shotResponse,false)
  assert.ok(!duelEffects(d).some(f=>f.w===3&&f.h===52),'high-guard cue ends before the attack')
 }
})
test('ready guard releases after a real blocked shot and real blockstun, without tracking projectile positions',()=>{
 for(const encounter of [1,2,3] as const){
  const d=response(encounter),e=d.combat.fighters[1];d.director.ticks=0
  let block=-1,action=-1,last=d.combat.eventSerial
  for(let tick=0;tick<100;tick++){
   stepThroneDuel(d,{...NO_INPUT,fireball:tick===0})
   for(const event of d.combat.events.filter(e=>e.id>last)){
    if(event.actor===0&&event.kind==='block')block=tick
    if(event.actor===2&&event.kind==='action')action=tick
   }
   last=d.combat.eventSerial
   if(action>=0)break
  }
  assert.ok(block>=0);assert.ok(action-block>=15);assert.ok(action<80);assert.equal(e.hp,e.maxHp)
 }
})
test('high-guard response can still be interrupted by a low or captured by a throw, in both facings',()=>{
 for(const encounter of [1,2,3] as const)for(const mirror of [false,true])for(const grab of [false,true]){
  const d=response(encounter,mirror,44),e=d.combat.fighters[1]
  stepThroneDuel(d,{...NO_INPUT,down:!grab,lk:!grab,grab})
  for(let i=0;i<24;i++)stepThroneDuel(d,NO_INPUT)
  if(grab)assert.ok(d.combat.events.some(ev=>ev.kind==='grab'&&ev.actor===0))
  else assert.ok(e.hp<e.maxHp)
  assert.equal(d.tactics!.shotResponse,false)
  assert.ok(!d.combat.events.some(ev=>ev.actor===2&&ev.kind==='projectile'))
 }
})
test('the projectile response never cancels a committed attack or retargets a slam lane',()=>{
 for(const encounter of [1,2,3] as const){
  const d=response(encounter),aim=d.director.aim,target=d.slamTarget
  d.combat.fighters[0].x=300
  for(let n=0;n<8;n++){stepThroneDuel(d,NO_INPUT);assert.equal(d.director.aim,aim);assert.equal(d.slamTarget,target)}
  for(const stage of ['tell','attack','recover'] as const){
   d.director.stage=stage;const before=structuredClone(d.director);d.tactics!.counterReadyAt=0;d.blockedPressure=3
   prepareCounter(d,'fireball-lp',140);assert.deepEqual(d.director,before)
  }
 }
})
test('a 300ms delayed warning response preserves health across repeated counters in both facings',()=>{
 for(const encounter of [1,2,3] as const)for(const mirror of [false,true]){
  const ignored=probeFireballs(encounter,false,mirror),reacted=probeFireballs(encounter,true,mirror)
  assert.ok(ignored.responses>=3);assert.ok(ignored.enemyHits>=3)
  assert.ok(reacted.responses>=3);assert.equal(reacted.enemyHits,0);assert.equal(reacted.hp,140)
  if(encounter!==3)assert.ok(reacted.enemyBlocks>=3)
 }
})
test('stationary repeated fireballs no longer clear the run, while a varied readable kit still wins',()=>{
 const spam=probeRepeatedRun('fireball');assert.equal(spam.phase,'defeat');assert.ok(spam.seconds<300)
 const varied=probeMarionetteRun();assert.equal(varied.phase,'victory');assert.ok(varied.hp>0);assert.ok(varied.seconds<260)
})
