import test from 'node:test'
import assert from 'node:assert/strict'
import {rehearseThrow} from '../src/throw-rehearsal'
import {createThroneDuel} from '../src/throne-duel'
import {NO_INPUT,stepCombat} from '../vendor/ruwa/src/combat/runtime'
import {throwTransform} from '../src/paired-throw-art'
import {FighterArt} from '../src/art'
import pack from '../src/art/tendai-sacrifice-throw.json'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
test('Tendai rolls, supports with the foot, throws backward, then kips up and faces the landing',()=>{
 for(const direction of [-1,1] as const)for(const scenario of ['hit','wall']){
  const take=rehearseThrow('curtain-rigger','hero',direction,scenario)
  const poses=take.frames.map(f=>f.cells[0].pose)
  for(const p of [16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31])assert.ok(poses.includes(p),`${scenario}/${direction}/${p}`)
  const held=take.frames.filter(f=>f.grab)
  for(const f of held){assert.equal(f.cells[0].facing,direction);assert.ok((f.grab!.endX-f.cells[0].x)*direction<=0)}
  const last=take.frames.at(-1)!;assert.equal(last.cells[0].facing,Math.sign(last.cells[1].x-last.cells[0].x))
  assert.equal(take.events.filter(e=>e.kind==='hit').length,1)
 }
})
test('sacrifice entry at either rear wall moves inward smoothly without flipping or crossing bounds',()=>{
 for(const facing of [-1,1] as const){
  const d=createThroneDuel(),[h,e]=d.combat.fighters;h.x=facing===1?25:335;e.x=h.x+40*facing;h.facing=facing;e.facing=facing===1?-1:1
  let old=h.x,wasHeld=false
  for(let i=0;i<130;i++){
   stepCombat(d.combat,{0:{...NO_INPUT,grab:i===0}})
   assert.ok(h.x>=20&&h.x<=340&&e.x>=20&&e.x<=340)
   assert.ok(Math.abs(h.x-old)<9,'no instantaneous wall swap');old=h.x
   if(d.combat.grab){wasHeld=true;assert.equal(throwTransform(d.combat,h).facing,facing)}
  }
  assert.ok(wasHeld);assert.ok((e.x-h.x)*facing<0)
 }
})
test('a missed grab does not roll onto the floor or perform a kip-up',()=>{
 const t=rehearseThrow('curtain-rigger','hero',1,'miss')
 assert.ok(!t.frames.some(f=>f.cells[0].pose!==null&&f.cells[0].pose>=18))
})
test('kip-up exits into guard without replaying a stale pre-throw turn',()=>{
 const d=createThroneDuel(),[h,e]=d.combat.fighters;h.x=150;e.x=190;const a=new FighterArt();let completed=false,held=false
 for(let i=0;i<180;i++){
  stepCombat(d.combat,{0:{...NO_INPUT,grab:i===5}})
  const pose=a.sample(h,d.combat.frame)!
  if(d.combat.grab)held=true
  if(held&&!h.attack){completed=true;assert.equal(h.facing,-1);assert.ok(!/turn/i.test(pose.clip))}
 }
 assert.ok(completed)
})
test('new foot-contact atlas is installed identically in browser and native scene',()=>{
 for(const p of ['public/art/scene','scene/assets/art'])assert.equal(createHash('sha256').update(readFileSync(`${p}/tendai-sacrifice-throw-v2.png`)).digest('hex'),pack.atlasSha256)
})
test('released receiver continues toward the landing instead of following the retracting leg underground',()=>{
 for(const facing of [-1,1] as const){
  const take=rehearseThrow('curtain-rigger','hero',facing)
  const free=take.frames.filter(f=>f.grab&&f.grab.frame/f.grab.duration>=.72)
  for(let i=0;i<free.length;i++){
   assert.ok(free[i].cells[1].y>=0)
   if(i)assert.ok((free[i].cells[1].x-free[i-1].cells[1].x)*facing<=.001)
  }
 }
})
