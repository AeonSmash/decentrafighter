import {curtainMotion} from '../src/cast-motion'
import {counterweightMotion} from '../src/counterweight-motion'
import {marionetteMotion} from '../src/marionette-motion'
import test from 'node:test'
import assert from 'node:assert/strict'
import {NO_INPUT} from '../vendor/ruwa/src/combat/runtime'
import {stepThroneDuel,createThroneDuel,pauseThroneDuel,duelCue} from '../src/throne-duel'
import {ENEMY_STYLES,observeEnemy,habits,tacticalFootwork,chooseEnemyMove,prepareCounter} from '../src/enemy-tactics'
import {enemyFixture,probeRepeatedRun,policies} from '../tools/probe-enemy-styles'
import {probeMarionetteRun} from '../tools/probe-marionette-run'
import {DuelFeedback} from '../src/duel-feedback'
import {beginMarionetteTell} from '../src/marionette-director'

function quiet(encounter:1|2|3=1){
 const d=enemyFixture(encounter);d.director.stage='recover';d.director.ticks=999;return d
}
test('awareness observes accepted actions after a delay, counts a multi-hit move once, and forgets it',()=>{
 const d=quiet();stepThroneDuel(d,{...NO_INPUT,down:true,uppercut:true});assert.equal(habits(d).uppercuts,0)
 stepThroneDuel(d,NO_INPUT);assert.equal(d.tactics!.pending.length,1)
 for(let n=0;n<ENEMY_STYLES[1].reaction-1;n++)stepThroneDuel(d,NO_INPUT)
 assert.equal(habits(d).uppercuts,0);stepThroneDuel(d,NO_INPUT);assert.equal(habits(d).uppercuts,1)
 for(let n=0;n<120;n++)stepThroneDuel(d,NO_INPUT)
 assert.equal(habits(d).uppercuts,1)
 for(let n=0;n<ENEMY_STYLES[1].memory;n++)stepThroneDuel(d,NO_INPUT)
 assert.equal(habits(d).uppercuts,0);assert.equal(d.tactics!.pending.length,0)
})
test('same-tick input cannot alter the enemy decision; memory is frozen with combat and reset for retry/next enemy',()=>{
 const a=enemyFixture(1),b=structuredClone(a)
 stepThroneDuel(a,NO_INPUT);stepThroneDuel(b,{...NO_INPUT,fireball:true})
 assert.deepEqual(a.tactics,b.tactics);assert.deepEqual(a.director,b.director);assert.equal(a.combat.fighters[1].vx,b.combat.fighters[1].vx)
 const before=structuredClone(a.tactics);pauseThroneDuel(a,true);for(let n=0;n<30;n++)stepThroneDuel(a,NO_INPUT)
 assert.deepEqual(a.tactics,before);pauseThroneDuel(a,false);a.combat.hitStop=5;stepThroneDuel(a,NO_INPUT);assert.deepEqual(a.tactics,before)
 assert.equal(createThroneDuel(true,'run').tactics,undefined)
 a.combat.hitStop=0;a.combat.fighters[1].hp=0;stepThroneDuel(a,NO_INPUT);for(let n=0;n<90;n++)stepThroneDuel(a,NO_INPUT)
 assert.equal(a.encounter,2);assert.equal(a.tactics,undefined)
})
test('footwork mirrors deterministically, stops at walls, and never overrides commitment or a reaction',()=>{
 for(const encounter of [1,2,3] as const){
  const a=enemyFixture(encounter),b=structuredClone(a);observeEnemy(a);observeEnemy(b)
  for(const f of b.combat.fighters){f.x=360-f.x;f.facing=-f.facing as 1|-1}
  const x=tacticalFootwork(a)!,y=tacticalFootwork(b)!;assert.equal(x.x,-y.x);assert.equal(x.down,y.down)
  a.combat.fighters[0].x=100;a.combat.fighters[1].x=319;a.tactics!.plan={kind:'retreat',aim:-1,ticks:20};a.tactics!.ready=false
  assert.equal(tacticalFootwork(a)!.x,0);assert.equal(a.tactics!.plan,undefined)
  for(const stage of ['tell','attack','recover','riposte'] as const){a.director.stage=stage;assert.equal(tacticalFootwork(a),null)}
  a.director.stage='approach';a.combat.fighters[1].stun=10;assert.equal(tacticalFootwork(a),null)
 }
})
test('range and personality select different attack families without an endlessly fixed cycle',()=>{
 const sets=[]
 for(const encounter of [1,2,3] as const){
  const d=enemyFixture(encounter);observeEnemy(d);d.specialCooldown=0;d.combat.fighters[0].x=40;d.combat.fighters[1].x=145
  const moves=Array.from({length:40},()=>chooseEnemyMove(d,'jab'));sets.push(new Set(moves))
  if(encounter!==2)for(let i=2;i<moves.length;i++)assert.ok(!(moves[i]===moves[i-1]&&moves[i]===moves[i-2]))
 }
 assert.deepEqual([...sets[0]].sort(),['double-pull','jab','lunge'])
 assert.deepEqual([...sets[1]],['floorbreaker'])
 assert.deepEqual([...sets[2]].sort(),['conductor-cut','curtain-scythe','stage-slam'])
})
test('block counters wait out blockstun, warn with matching audio, and cannot cancel committed tells/recovery',()=>{
 for(const encounter of [1,2,3] as const){
  const d=enemyFixture(encounter),[h,e]=d.combat.fighters;h.x=100;e.x=140;observeEnemy(d);d.director.stage='guard';e.blockStun=12
  prepareCounter(d,'hp',40);assert.equal(d.director.stage,'riposte');assert.equal(e.blockStun,12);assert.match(duelCue(d),/COUNTER|RIPOSTE/)
  const sound=new DuelFeedback().update(d);assert.ok(sound.some(s=>s.name===(encounter===1?'tell-jab':encounter===2?'tell-lunge':'special')))
  for(let i=0;i<12;i++){stepThroneDuel(d,NO_INPUT);assert.equal(e.attack,null)}
  let started=false;for(let i=0;i<12;i++){stepThroneDuel(d,NO_INPUT);started ||= !!e.attack}assert.ok(started)
  const untouched=quiet(encounter);observeEnemy(untouched)
  for(const stage of ['tell','attack','recover'] as const){untouched.director.stage=stage;const snapshot=structuredClone(untouched.director);prepareCounter(untouched,'hp',40);assert.deepEqual(untouched.director,snapshot)}
 }
})
test('a counter commits to its side and has a cooldown rather than tracking a cross-up',()=>{
 for(const encounter of [1,2,3] as const){
  const d=enemyFixture(encounter),[h,e]=d.combat.fighters;h.x=100;e.x=160;observeEnemy(d);d.director.stage='guard'
  prepareCounter(d,'hp',60);const ready=d.tactics!.counterReadyAt!;h.x=220
  for(let n=0;n<10;n++)stepThroneDuel(d,NO_INPUT)
  assert.equal(d.director.stage,'recover');assert.equal(e.attack,null)
  d.director.stage='guard';prepareCounter(d,'hp',60);assert.equal(d.director.stage,'guard');assert.equal(d.tactics!.counterReadyAt,ready)
 }
})
test('Marionette braces the marked slam against mids, but lows still interrupt the same body',()=>{
 for(const low of [false,true]){
  const d=enemyFixture(3),[h,e]=d.combat.fighters;h.x=100;e.x=144;beginMarionetteTell(d,'stage-slam',-1)
  stepThroneDuel(d,{...NO_INPUT,down:low,lk:low,lp:!low});for(let n=0;n<22;n++)stepThroneDuel(d,NO_INPUT)
  assert.equal(e.hp<240,low);assert.equal(d.combat.events.some(ev=>ev.actor===0&&ev.kind==='block'),!low)
  if(low)assert.equal(d.slamTarget,null)
 }
})
test('mixed readable choices beat full-run repetition on survival or completion, with unchanged health budgets',()=>{
 const read=probeMarionetteRun();assert.equal(read.phase,'victory');assert.ok(read.seconds<260)
 for(const policy of policies){const repeated=probeRepeatedRun(policy);assert.ok(repeated.phase!=='victory'||repeated.hp<read.hp||repeated.seconds>read.seconds*1.4,JSON.stringify(repeated))}
 assert.deepEqual(probeRepeatedRun('palm'),probeRepeatedRun('palm'))
})

test('guarded retreat uses registered walk-back poses, including the first rigger defensive reset',()=>{
 for(const encounter of [1,2,3] as const)for(const facing of [1,-1] as const){
  const d=enemyFixture(encounter),e=d.combat.fighters[1];e.facing=facing;e.vx=-facing;e.guarding=true;d.director.stage='reset'
  const pose=encounter===1?curtainMotion(d):encounter===2?counterweightMotion(d,0):marionetteMotion(d,0)
  assert.equal(pose.clip,'Walk_Back');assert.equal(pose.facing,facing)
 }
})
