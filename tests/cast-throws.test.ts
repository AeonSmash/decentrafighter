import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import manifest from '../src/art/cast-throws.json'
import {rehearseThrow} from '../src/throw-rehearsal'
import {fightSpriteSheets} from '../src/cast-sprites'
const cast=['curtain-rigger','counterweight-rigger','midnight-marionette'] as const

test('enemy forward throws keep a fixed body direction and finish looking at the landing',()=>{
 for(const enemy of cast)for(const facing of [-1,1] as const)for(const scenario of ['hit','wall','front-wall']){
  const take=rehearseThrow(enemy,'enemy',facing,scenario),held=take.frames.filter(f=>f.grab),landing=take.events.find(e=>e.kind==='slam')!
  assert.ok(landing,`${enemy}/${scenario}`);assert.ok(landing.x>=20&&landing.x<=340)
  for(const f of held){assert.equal(f.cells[1].facing,facing);assert.ok(f.cells[0].y>=-.01,`${enemy} receiver below floor at ${f.tick}: ${f.cells[0].y}`)}
  for(const f of take.frames.filter(f=>f.cells[1].pose!==null&&f.cells[1].pose>=24)){
   assert.equal(f.cells[1].facing,Math.sign(f.cells[0].x-f.cells[1].x))
   assert.ok(f.cells[0].y>=0)
  }
  const end=take.frames.at(-1)!;assert.equal(end.cells[0].facing,Math.sign(end.cells[1].x-end.cells[0].x));assert.equal(end.cells[1].facing,Math.sign(end.cells[0].x-end.cells[1].x))
 }
})

test('distinct throw heights, receiver sequences and strings stop at release',()=>{
 const takes=cast.map(enemy=>rehearseThrow(enemy,'enemy'))
 const heights=takes.map(t=>Math.max(...t.frames.filter(f=>f.grab).map(f=>f.cells[0].y)))
 assert.ok(heights[1]>heights[0]+30,'counterweight has a higher hoist than the trip')
 for(const [i,t] of takes.entries()){
  assert.ok(t.frames.some(f=>f.cells[0].pose===(i===0?34:i===1?38:41)))
  for(const f of t.frames){const strings=f.effects.filter(e=>e.color==='#ffe1a4'&&e.h===1)
   assert.equal(strings.length,i===2&&f.grab&&f.grab.frame/f.grab.duration<.67?2:0)
  }
 }
})

test('each enemy can miss or be interrupted without playing the successful lift',()=>{
 for(const enemy of cast)for(const facing of [-1,1] as const)for(const scenario of ['miss','jump','interrupt']){
  const take=rehearseThrow(enemy,'enemy',facing,scenario)
  assert.ok(!take.events.some(e=>e.kind==='slam'));assert.ok(!take.frames.some(f=>f.cells[0].pose!==null&&f.cells[0].pose>=32&&f.cells[0].pose<=43))
 }
})

test('all new throw sheets are installed identically and enemy preloads include them',()=>{
 for(const [id,c] of Object.entries(manifest.characters)){
  const name=c.frames[0].sheet
  for(const dir of id==='tendai'?['public/art/scene','scene/assets/art']:['public/art/marionette-sprites','scene/assets/art/marionette-sprites'])assert.equal(createHash('sha256').update(readFileSync(`${dir}/${name}`)).digest('hex'),c.atlasSha256)
  if(id!=='tendai')assert.ok(fightSpriteSheets().includes(name))
  assert.equal(new Set(c.packing.map(p=>p.uniformScale)).size,1)
 }
})
