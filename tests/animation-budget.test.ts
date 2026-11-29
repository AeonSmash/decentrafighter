import {CurtainSpriteSelector} from '../src/cast-sprites'
import {createThroneDuel} from '../src/throne-duel'
import test from 'node:test'
import assert from 'node:assert/strict'
import {NeutralMotion} from '../src/neutral-motion'
import {NeutralLoop} from '../src/neutral-loop'
import {RenderCache} from '../src/render-cache'
import {counterweightClips} from '../src/counterweight-motion'
import {marionetteClips} from '../src/marionette-motion'
import {createCombat,stepCombat,NO_INPUT} from '../vendor/ruwa/src/combat/runtime'
import {FightClock} from '../src/encounter'

test('neutral motion fills render gaps but snaps to hits, attacks, turns, pauses and teleports',()=>{
 const f=createCombat([{id:0,character:'tendai',x:100}]).fighters[0],m=new NeutralMotion()
 m.capture(f,0,false);f.x=102;m.capture(f,1,false)
 assert.deepEqual(m.offset(f,1,0,false),{x:-2,y:0})
 assert.deepEqual(m.offset(f,1,.5,false),{x:-1,y:0})
 assert.deepEqual(m.offset(f,1,1,false),{x:0,y:0})
 assert.deepEqual(m.offset(f,1,.5,true),{x:0,y:0})
 for(const key of ['stun','blockStun','knockdown','landing'] as const){f[key]=1;assert.deepEqual(m.offset(f,1,0,false),{x:0,y:0});f[key]=0}
 f.attack={move:'hp',frame:0,facing:1,connected:false,confirmed:false,missed:false};assert.deepEqual(m.offset(f,1,0,false),{x:0,y:0});f.attack=null
 f.facing=-1;f.x=103;m.capture(f,2,false);assert.deepEqual(m.offset(f,2,0,false),{x:0,y:0})
 f.x=200;m.capture(f,3,false);assert.deepEqual(m.offset(f,3,0,false),{x:0,y:0})
})
test('30/60/120 Hz and uneven render cadence preserve exactly the same simulation and action counts',()=>{
 const run=(deltas:number[])=>{
  const s=createCombat([{id:0,character:'tendai',x:100},{id:2,character:'tendai',presentation:'training',team:1,x:700}],{width:1000}),clock=new FightClock(),m=new NeutralMotion()
  for(const dt of deltas){clock.advance(dt,()=>{
   const tick=s.frame;stepCombat(s,{0:{...NO_INPUT,x:tick<120?1:tick<240?-1:0,lp:tick===260,hk:tick===340,uppercut:tick===420},2:NO_INPUT})
   for(const f of s.fighters)m.capture(f,s.frame,s.hitStop>0)
  });for(const f of s.fighters)m.offset(f,s.frame,clock.accumulator*60,s.hitStop>0)}
  return {s,steps:clock.steps,dropped:clock.droppedSeconds}
 }
 const base=run(Array(600).fill(1/60))
 for(const deltas of [Array(300).fill(1/30),Array(1200).fill(1/120),Array.from({length:300},()=>[1/120,1/40]).flat()])assert.deepEqual(run(deltas),base)
})
test('later enemy loops enter consistently, reverse on the same cell, and preserve raw contact frames',()=>{
 for(const clips of [counterweightClips,marionetteClips])for(const start of [0,17,109]){
  const m=new NeutralLoop(),raw=clips.Walk.frames[0]
  let first=m.sample('Walk',start,1,false,clips,raw)
  assert.equal(first,raw)
  for(let i=1;i<20;i++)first=m.sample('Walk',start+i,1,false,clips,raw)
  assert.equal(m.sample('Walk_Back',start+20,1,false,clips,raw).pose,first.pose)
  assert.equal(m.sample('Walk_Back',start+20,1,false,clips,raw).pose,first.pose)
  assert.equal(m.sample('Walk_Back',start+21,1,true,clips,raw).pose,first.pose)
  const contact=clips[clips===counterweightClips?'Drop':'Cut'].frames[2]
  assert.equal(m.sample('Attack',start+22,1,false,clips,contact),contact)
 }
})
test('material cache retains per-layer bindings and reinitializes after retry',()=>{
 const cache=new RenderCache(),updates:number[]=[]
 for(let tick=0;tick<600;tick++)if(cache.changed(1,'material','retreat-atlas'))updates.push(tick)
 assert.deepEqual(updates,[0])
 assert.equal(cache.changed(2,'material','grapple-atlas'),true)
 assert.equal(cache.changed(1,'material','grapple-atlas'),true)
 assert.equal(cache.changed(2,'material','grapple-atlas'),false)
 cache.clear();assert.equal(cache.changed(1,'material','grapple-atlas'),true)
})

test('changing the same run from Counterweight to Marionette cannot reuse a prior idle frame during a freeze',()=>{
 const d=createThroneDuel(),selector=new CurtainSpriteSelector();d.phase='fighting';d.encounter=2
 assert.equal(selector.sample(d).frame.pose,counterweightClips.Idle.frames[0].pose)
 d.encounter=3;d.phase='reveal';d.combat.hitStop=3
 assert.equal(selector.sample(d).frame.pose,marionetteClips.Idle.frames[0].pose)
})
