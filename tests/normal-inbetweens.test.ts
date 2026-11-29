// Preserved legacy-pack contract; unified runtime coverage is in art.test.ts.
import test from 'node:test'
import assert from 'node:assert/strict'
import {legacyArt as art,LegacyFighterArt as FighterArt} from '../src/art'
import {createCombat,moveFor,type MoveId} from '../vendor/ruwa/src/combat/runtime'
import baseline from '../assets/animations/tendai-normal-inbetweens-v1/baseline-scene.json'
import oldContacts from '../assets/animations/tendai-normal-inbetweens-v1/baseline-contacts.json'
import contacts from '../vendor/ruwa/data/tendai-adult-contacts-v1.json'
const moves={lp:'jab',hp:'cross',lk:'weak-kick',hk:'strong-kick','low-lp':'low-lp','low-lk':'low-lk','low-hk':'low-hk','air-lp':'air-lp','air-hp':'air-hp','air-lk':'air-lk','air-hk':'air-hk'} as const
test('each new transit pose is displayed without changing active poses or physical contacts',()=>{
 for(const facing of [1,-1] as const)for(const [move,clip] of Object.entries(moves)){
  const state=createCombat([{id:0,character:'tendai',x:400}]),f=state.fighters[0],selector=new FighterArt()
  f.artProfile='adult-tendai-v1';f.facing=facing;if(move.startsWith('air-'))f.y=50
  const m=moveFor(f,move as MoveId),old=baseline.animations[clip],now=art.animations[clip],seen=new Set<number>()
  for(let tick=0;tick<m.startup+m.active+m.recovery;tick++){
   f.attack={move:move as MoveId,frame:tick,connected:false,confirmed:false,facing,missed:false}
   const pose=selector.sample(f,tick)!
   if(pose.clip===clip)seen.add(pose.frame)
   if(tick>=m.startup&&tick<m.startup+m.active)assert.ok(old.phaseFrames.active.includes(pose.frame),`${move}/${tick}: original contact`)
  }
  assert.ok(seen.has(old.frames.length),`${move}/${facing}: new startup must be sampled`)
  assert.ok(seen.has(old.frames.length+1),`${move}/${facing}: new recovery must be sampled`)
  assert.deepEqual(now.phaseFrames.active,old.phaseFrames.active)
  assert.deepEqual(contacts[clip].frames,oldContacts[clip].frames)
 }
})
test('new cells use existing sheets and never collide with occupied cells',()=>{
 const occupied=new Set(Object.values(baseline.animations).flatMap(c=>c.frames.map(f=>`${f.sheet}:${f.x}:${f.y}`)))
 const originalSheets=new Set(Object.values(baseline.animations).flatMap(c=>c.frames.map(f=>f.sheet)))
 const added=new Set<string>()
 for(const clip of Object.values(moves))for(const f of art.animations[clip].frames.slice(baseline.animations[clip].frames.length)){
  const cell=`${f.sheet}:${f.x}:${f.y}`
  assert.ok(originalSheets.has(f.sheet));assert.ok(!occupied.has(cell));assert.ok(!added.has(cell));added.add(cell)
  assert.equal(f.w,192);assert.equal(f.h,192)
 }
 assert.equal(added.size,22)
})
