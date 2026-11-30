import test from 'node:test'
import assert from 'node:assert/strict'
import {SpriteBindings} from '../src/sprite-bindings'
import {TheaterAttract} from '../src/theater-attract'
import {SELECT_FIGHTERS} from '../src/fighter-select'

test('an atlas switch cannot apply new UVs to the preceding texture; returning reuses its own surface',()=>{
 let serial=0;const hidden:number[]=[],removed:number[]=[]
 const pool=new SpriteBindings(()=>++serial,e=>hidden.push(e),e=>removed.push(e),2)
 pool.begin();const a=pool.get(0,'chrono-a');pool.end()
 pool.begin();const b=pool.get(0,'chrono-b');pool.end();assert.notEqual(a,b);assert.ok(hidden.includes(a))
 pool.begin();assert.equal(pool.get(0,'chrono-a'),a);pool.end();assert.equal(pool.active(0),a)
 assert.notEqual(pool.get(1,'chrono-a'),a,'two actors never share a surface')
 pool.begin();pool.get(0,'otr');pool.end();pool.begin();pool.get(0,'empress');pool.end()
 assert.ok(removed.length>0,'inactive surfaces have a bounded cache')
 pool.clear();assert.equal(pool.active(0),undefined);assert.equal(new Set(removed).size,serial)
})

test('pending hero and enemy atlases retain their last ready surfaces until an atomic handoff',()=>{
 let serial=0;const visible=new Set<number>(),removed:number[]=[]
 const pool=new SpriteBindings(()=>++serial,e=>visible.delete(e),e=>{visible.delete(e);removed.push(e)},0,e=>visible.add(e))
 pool.begin();const hero=pool.get(0,'chrono-idle'),enemy=pool.get(1,'rigger-idle');pool.end()
 assert.deepEqual([...visible],[hero,enemy])
 let pendingHero=0,pendingEnemy=0
 for(let n=0;n<180;n++){
  pool.begin();pendingHero=pool.get(0,'chrono-kick',false);pendingEnemy=pool.get(1,'rigger-recoil',false);pool.end()
  assert.deepEqual([...visible],[hero,enemy],`loading frame ${n}`)
  assert.equal(pool.active(0),hero);assert.equal(pool.active(1),enemy)
 }
 pool.begin();pool.get(0,'chrono-kick',true);pool.get(1,'rigger-recoil',false);pool.end()
 assert.deepEqual(new Set(visible),new Set([pendingHero,enemy]))
 pool.begin();pool.get(0,'chrono-kick',true);pool.get(1,'rigger-recoil',true);pool.end()
 assert.deepEqual(new Set(visible),new Set([pendingHero,pendingEnemy]))
 assert.ok(removed.includes(hero)&&removed.includes(enemy),'only superseded surfaces are evicted')
 pool.begin();pool.end();assert.equal(visible.size,0,'leaving the stage never leaves a frozen ghost')
})

test('first use stays hidden until ready; explicit hiding and absent effects never retain a ghost',()=>{
 let serial=0;const visible=new Set<number>()
 const pool=new SpriteBindings(()=>++serial,e=>visible.delete(e),e=>visible.delete(e),4,e=>visible.add(e))
 pool.begin();const actor=pool.get(0,'idle',false);pool.end();assert.equal(visible.size,0)
 pool.begin();pool.get(0,'idle');const effect=pool.get(1,'spark');pool.end();assert.deepEqual(visible,new Set([actor,effect]))
 pool.begin();pool.get(0,'other',false,false);pool.end();assert.equal(visible.size,0)
})

test('every attract fighter produces the same pose at 30, 60 and 120 Hz',()=>{
 for(const fighter of SELECT_FIGHTERS){
  const demos=[new TheaterAttract(),new TheaterAttract(),new TheaterAttract()]
  for(let tick=0;tick<480;tick++){
   const slow=demos[0].sample(fighter,1/30)
   demos[1].sample(fighter,1/60);const normal=demos[1].sample(fighter,1/60)
   for(let i=0;i<3;i++)demos[2].sample(fighter,1/120)
   const fast=demos[2].sample(fighter,1/120)
   assert.deepEqual(slow,normal,`${fighter} 30/60 tick ${tick}`)
   assert.deepEqual(fast,normal,`${fighter} 120/60 tick ${tick}`)
  }
 }
})

test('prepared surfaces stay hidden while the native material attaches, retaining the preceding actor',()=>{
 let serial=0;const visible=new Set<number>(),hidden:number[]=[]
 const pool=new SpriteBindings(()=>++serial,e=>{visible.delete(e);hidden.push(e)},e=>visible.delete(e),8,e=>visible.add(e),2)
 pool.begin();const first=pool.prepare(0,'idle');pool.end();assert.equal(visible.size,0)
 pool.begin();pool.get(0,'idle');pool.end();assert.equal(visible.size,0)
 pool.begin();pool.get(0,'idle');pool.end();assert.deepEqual(visible,new Set([first]))
 pool.begin();const next=pool.get(0,'kick');pool.end();assert.deepEqual(visible,new Set([first]));assert.equal(hidden.at(-1),next)
 pool.begin();pool.get(0,'kick');pool.end();assert.deepEqual(visible,new Set([first]))
 pool.begin();pool.get(0,'kick');pool.end();assert.deepEqual(visible,new Set([next]))
})

test('material preparation starts after texture readiness, not when a stalled request was created',()=>{
 let serial=0;const visible=new Set<number>()
 const pool=new SpriteBindings(()=>++serial,e=>visible.delete(e),e=>visible.delete(e),8,e=>visible.add(e),2)
 pool.begin();const first=pool.prepare(0,'idle');pool.end()
 for(let n=0;n<2;n++){pool.begin();pool.get(0,'idle');pool.end()}
 for(let n=0;n<120;n++){pool.begin();pool.get(0,'kick',false);pool.end();assert.deepEqual(visible,new Set([first]))}
 for(let n=0;n<2;n++){pool.begin();pool.get(0,'kick',true);pool.end();assert.deepEqual(visible,new Set([first]))}
 pool.begin();const kick=pool.get(0,'kick',true);pool.end();assert.deepEqual(visible,new Set([kick]))
})
