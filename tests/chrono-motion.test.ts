import test from 'node:test'
import assert from 'node:assert/strict'
import {ChronoMotion} from '../src/chrono-motion'
import {ChronoLive,chronoArt} from '../src/chrono-live'
import {createThroneDuel} from '../src/throne-duel'
import {NO_INPUT,stepCombat} from '../vendor/ruwa/src/combat/runtime'

test('Chrono selects each new head/body reaction on the actual impact tick, then freezes it',()=>{
 for(const move of ['lp','low-lp'] as const)for(const facing of [1,-1] as const){
  const d=createThroneDuel(true,'run',0,'chrono-t'),s=d.combat,[h,e]=s.fighters
  d.phase='fighting';h.x=200;e.x=h.x+facing*40;h.facing=facing;e.facing=-facing as 1|-1
  const live=new ChronoLive();live.sample(d)
  for(let i=0;i<80&&!h.impact;i++){
   stepCombat(s,{0:{...NO_INPUT},2:{...NO_INPUT,lp:i===0,down:move==='low-lp'}});live.sample(d)
  }
  assert.ok(h.impact);assert.ok(s.hitStop)
  const contact=live.sample(d)!.hero,clip=h.impact.zone==='head'||h.impact.zone==='launch'?'hit-head':'hit-body'
  assert.deepEqual(contact.cell,chronoArt.clips[clip][4])
  for(let i=0;i<Math.min(4,s.hitStop);i++){
   stepCombat(s,{0:{...NO_INPUT},2:{...NO_INPUT}})
   assert.deepEqual(live.sample(d)!.hero,contact)
  }
 }
})

test('Chrono fall progresses into a grounded pose and exact get-up seam, never upright at landing',()=>{
 const d=createThroneDuel(true,'run',0,'chrono-t'),h=d.combat.fighters[0],motion=new ChronoMotion()
 h.y=40;h.knockdown=42;h.stun=42;h.reaction={kind:'knockdown',age:12,duration:42,groundAge:-1,heavy:true,facing:1}
 assert.equal(motion.sample(h,1).pose,5)
 h.y=0;h.reaction.groundAge=0
 assert.deepEqual(motion.sample(h,2),{clip:'knockdown',pose:6})
 h.reaction.groundAge=12;assert.deepEqual(motion.sample(h,3),{clip:'knockdown',pose:9})
 h.reaction.groundAge=18;assert.deepEqual(motion.sample(h,4),{clip:'get-up',pose:0})
 const {pose:_,...down}=chronoArt.clips.knockdown[9],{pose:__,...up}=chronoArt.clips['get-up'][0]
 assert.deepEqual(up,down)
 h.hp=0;h.reaction.groundAge=50;assert.deepEqual(motion.sample(h,5),{clip:'knockdown',pose:9})
 // Launch velocity is assigned before the first travel tick/hit pause.
 h.hp=100;h.vy=590;h.reaction.age=0;h.reaction.groundAge=0
 assert.deepEqual(motion.sample(h,6),{clip:'knockdown',pose:2})
})

test('Chrono full pack uses only unified cells with distinct airborne recovery and registered guard joins',()=>{
 assert.equal(chronoArt.revision,'chrono-unified-v3')
 for(const frames of Object.values(chronoArt.clips)){
  assert.equal(frames.length,10)
  for(const f of frames)assert.match(f.sheet,/^chrono-unified-\d+\.png$/)
 }
 const seam=(cell:typeof chronoArt.clips.idle[number])=>{const {pose,...rest}=cell;return rest}
 for(const clip of ['jab','cross','front-kick','roundhouse','warp','meteor','swarm','advance','retreat'] as const){
  assert.deepEqual(seam(chronoArt.clips[clip][0]),seam(chronoArt.clips.idle[0]))
  assert.deepEqual(seam(chronoArt.clips[clip][9]),seam(chronoArt.clips.idle[0]))
 }
 for(const clip of ['air-punch','air-kick'] as const)assert.notDeepEqual(seam(chronoArt.clips[clip][9]),seam(chronoArt.clips.idle[0]))
})
