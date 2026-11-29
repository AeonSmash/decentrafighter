import test from 'node:test'
import assert from 'node:assert/strict'
import {createThroneDuel,advanceThroneRunClock,duelCue} from '../src/throne-duel'
import {openingCoach} from '../src/opening-coach'
import {starterLesson} from '../src/player-onboarding'
import {dwarfChainCue} from '../src/dwarf-chain-presentation'
import {stepCombat,NO_INPUT} from '../vendor/ruwa/src/combat/runtime'
import {SELECT_FIGHTERS} from '../src/fighter-select'
import {probeJourney} from '../tools/probe-player-journey'

test('every new fighter sees incoming attacks and grabs before generic move reminders',()=>{
 for(const fighter of ['ember-dwarf','ontherise','chrono-t'] as const){
  const d=createThroneDuel(false,'run',20,fighter);advanceThroneRunClock(d,5);d.intro=undefined
  for(const [encounter,move,word] of [[1,'sweep','S + away'],[2,'double-pull','both lunges'],[3,'stage-slam','marked lane']] as const){
   d.encounter=encounter;d.director.stage='tell';d.director.move=move
   assert.ok(duelCue(d,'native').includes(word),fighter+' '+move)
  }
  d.encounter=1;d.director.move='jab';d.enemyThrow={stage:'tell',ticks:20,aim:1,serial:1}
  assert.match(duelCue(d),/GRAB INCOMING/)
  d.paused=true;assert.equal(duelCue(d),'PAUSED');assert.equal(openingCoach(d),null)
 }
})
test('new-fighter lessons respect range, guard, cooldown, local bindings and the first-encounter window',()=>{
 for(const fighter of ['ember-dwarf','ontherise','chrono-t'] as const){
  const d=createThroneDuel(false,'run',45,fighter);advanceThroneRunClock(d,5);d.director.stage='recover'
  const [h,e]=d.combat.fighters;h.x=100;e.x=240
  assert.match(openingCoach(d)!.text,/MOVE CLOSER/)
  e.x=150;e.guarding=true;assert.match(openingCoach(d,'native')!.text,/E attacks low/);assert.match(openingCoach(d,'browser')!.text,/E attacks low/)
  e.guarding=false;assert.match(openingCoach(d)!.text,/Standing SPACE/)
  h.chainCooldown=60;h.twinCooldown=60;h.chronoCooldowns={'chrono-chain':60}
  assert.match(openingCoach(d,'native')!.text,/1 \/ 2/);assert.match(openingCoach(d,'browser')!.text,/1 \/ 2/)
  d.encounter=2;assert.equal(openingCoach(d),null)
 }
 for(const f of SELECT_FIGHTERS){assert.match(starterLesson(f,true)[1],/E, F/);assert.match(starterLesson(f,false)[1],/E, F/)}
})
test('actual connected chains show the correct key and suppress prompts during pause and endings',()=>{
 for(const fighter of ['ember-dwarf','ontherise','chrono-t'] as const){
  const d=createThroneDuel(false,'run',0,fighter);advanceThroneRunClock(d,5)
  const [h,e]=d.combat.fighters;h.x=100;e.x=140
  let shown=false
  for(let i=0;i<150;i++){
   stepCombat(d.combat,{0:{...NO_INPUT,uppercut:i===0},2:NO_INPUT})
   const cue=dwarfChainCue(d,false)
   if(!cue?.open)continue
   assert.equal(cue.key,fighter==='ember-dwarf'?'1 / 2 / E / F':'SPACE')
   assert.equal(dwarfChainCue(d,true)!.key,fighter==='ember-dwarf'?'1 / 2 / E / F':'SPACE')
   d.paused=true;assert.equal(dwarfChainCue(d),null);d.paused=false
   d.phase='defeat';assert.equal(dwarfChainCue(d),null);shown=true;break
  }
  assert.ok(shown,fighter)
 }
})
test('four ordinary-input runs include 20-second onboarding, both riggers, reveal and optional finisher under five minutes',()=>{
 for(const f of SELECT_FIGHTERS){const r=probeJourney(f);assert.equal(r.phase,'victory',f);assert.equal(r.completedRiggers,2);assert.equal(r.finisher,true);assert.ok(r.seconds<300);assert.ok(r.trace.some(t=>t.state==='3:reveal'))}
})
