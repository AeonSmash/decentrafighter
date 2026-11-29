import test from 'node:test'
import assert from 'node:assert/strict'
import {rehearseImpact} from '../src/impact-rehearsal'
import {combatEventSounds,DuelFeedback} from '../src/duel-feedback'
import {createThroneDuel,pauseThroneDuel} from '../src/throne-duel'

test('heavy uppercut has one escalating sound per receipt in both directions; blocked and missed contact cannot celebrate',()=>{
 for(const facing of [1,-1] as const)for(const scenario of ['hit','guard','whiff']){
  const take=rehearseImpact('uppercut-hp',facing,scenario),sounds=take.frames.flatMap(f=>f.sounds)
  assert.equal(sounds.filter(c=>c.name==='uppercut-load').length,1)
  assert.equal(sounds.filter(c=>c.name==='uppercut-rise').length,1)
  assert.equal(sounds.filter(c=>c.name==='uppercut-land').length,1)
  assert.deepEqual(sounds.filter(c=>c.name.startsWith('hit-')).map(c=>c.name),scenario==='hit'?['hit-uppercut-body','hit-uppercut-chin','hit-uppercut-finish']:[])
  assert.equal(sounds.filter(c=>c.name==='block-uppercut').length,take.events.filter(e=>e.kind==='block').length)
  for(const f of take.frames){
   assert.equal(f.sounds.filter(c=>c.name.startsWith('hit-')).length,f.events.filter(e=>e.kind==='hit').length)
   if(f.events.some(e=>e.kind==='hit'))assert.equal(f.impact?.age,0)
  }
  if(scenario==='hit')assert.deepEqual(take.frames.filter(f=>f.events.some(e=>e.kind==='hit')).map(f=>f.effects.length),[4,4,8])
 }
})

test('an interrupted uppercut cannot queue later contact sounds; repeat sampling and pause stay silent',()=>{
 const d=createThroneDuel(true),feedback=new DuelFeedback()
 d.phase='fighting';feedback.update(d)
 d.combat.events.push({id:++d.combat.eventSerial,frame:1,kind:'action',actor:0,move:'uppercut-hp',x:80,y:0})
 assert.equal(feedback.update(d).filter(c=>c.name==='uppercut-load').length,1)
 for(let i=0;i<120;i++){d.combat.frame++;assert.deepEqual(feedback.update(d),[])}
 pauseThroneDuel(d,true);assert.deepEqual(feedback.update(d),[])
})

test('benchmark routing does not replace enemy or light uppercut feedback',()=>{
 for(const [actor,move] of [[2,'uppercut-hp'],[0,'uppercut-lp']] as const){
  const sounds=combatEventSounds([
   {id:1,frame:0,kind:'action',actor,move,x:80,y:0},
   {id:2,frame:1,kind:'hit',actor,move,x:80,y:50,strike:1,strikes:2},
   {id:3,frame:2,kind:'block',actor,move,x:80,y:50},
  ])
  assert.deepEqual(sounds.map(c=>c.name),['special','hit-light','block'])
 }
})
