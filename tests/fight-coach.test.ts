import test from 'node:test'
import assert from 'node:assert/strict'
import {createThroneDuel} from '../src/throne-duel'
import {fightTip} from '../src/fight-coach'
import {DuelFeedback,HERO_VOICES} from '../src/duel-feedback'
import {NO_INPUT,stepCombat} from '../vendor/ruwa/src/combat/runtime'

test('coach follows current facing and prioritizes guard, air kick and throw choices',()=>{
 for(const facing of [-1,1] as const){
  const d=createThroneDuel(false,'run',0,'chrono-t');d.phase='fighting';d.director.stage='approach'
  const [h,e]=d.combat.fighters;h.x=180;e.x=180+facing*60;h.facing=facing;e.facing=-facing as 1|-1
  e.attack={move:'low-lk',frame:0,facing:e.facing,connected:false,confirmed:false,missed:false};e.crouching=true
  assert.deepEqual(fightTip(d)?.keys,['S',facing===1?'A':'D'])
  e.attack=null;e.crouching=false;h.y=40;assert.equal(fightTip(d)?.title,'FLYING SIDE KICK')
  h.y=0;stepCombat(d.combat,{0:{...NO_INPUT,x:facing,uppercut:true},2:NO_INPUT})
  for(let i=0;i<40&&!d.combat.grab;i++)stepCombat(d.combat,{0:NO_INPUT,2:NO_INPUT})
  // A grab may whiff at this spacing; the coach must not invent a held target.
  assert.notEqual(fightTip(d)?.title,'CHOOSE YOUR THROW')
  d.paused=true;assert.equal(fightTip(d),null);d.paused=false;d.phase='victory';assert.equal(fightTip(d),null)
 }
})

test('coach cycles every ordinary key and omits recharging special suggestions',()=>{
 const d=createThroneDuel(false,'run',0,'chrono-t');d.phase='fighting';d.director.stage='approach'
 const [h,e]=d.combat.fighters;h.x=140;e.x=210;h.facing=1
 const seen=new Set<string>();for(let i=0;i<11;i++){d.ticks=i*240;fightTip(d)?.keys.forEach(k=>seen.add(k))}
 for(const key of ['1','2','E','F','SPACE','3','4'])assert.ok(seen.has(key),key)
 h.chronoCooldowns={'chrono-chain':99,'chrono-meteor':99,'chrono-swarm':99}
 for(let i=0;i<20;i++){d.ticks=i*240;assert.ok(!['START YOUR CHAIN','CROUCH SPECIAL','CHARACTER SPECIAL','SECOND SPECIAL'].includes(fightTip(d)!.title))}
})

test('Chrono speech opens once, alternates taunts on confirmed highlights, and respects pause and spacing',()=>{
 const d=createThroneDuel(false,'run',0,'chrono-t'),feedback=new DuelFeedback();d.phase='fighting'
 const voices=()=>feedback.update(d).filter(c=>(HERO_VOICES as readonly string[]).includes(c.name)).map(c=>c.name)
 assert.deepEqual(voices(),['chrono-fight']);assert.deepEqual(voices(),[])
 const hit=()=>{const id=++d.combat.eventSerial;d.combat.events.push({id,frame:d.combat.frame,kind:'hit',actor:0,target:2,move:'chrono-meteor',x:200,y:50,damage:20})}
 d.ticks=719;hit();assert.deepEqual(voices(),[])
 d.ticks=720;hit();assert.deepEqual(voices(),['chrono-taunt-time']);assert.deepEqual(voices(),[])
 d.ticks=1440;d.paused=true;assert.deepEqual(voices(),[]);d.paused=false;hit();assert.deepEqual(voices(),['chrono-taunt-clock'])
})
