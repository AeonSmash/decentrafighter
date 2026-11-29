import test from 'node:test'
import assert from 'node:assert/strict'
import {GroundReturn,isInGroundReturnArea,SPAWN_POSITION} from '../src/ground-return'
import scene from '../scene/scene.json'

test('ground return covers the hall floor and below-floor falls, but never galleries',()=>{
 for(const x of [0,256,512])for(const z of [0,256,512]){
  assert.ok(isInGroundReturnArea({x,y:2,z}))
  assert.ok(isInGroundReturnArea({x,y:-30,z}))
  assert.ok(!isInGroundReturnArea({x,y:70,z}))
 }
 assert.ok(!isInGroundReturnArea({x:-1,y:2,z:256}))
 assert.ok(!isInGroundReturnArea({x:NaN,y:2,z:256}))
 assert.deepEqual(SPAWN_POSITION,scene.spawnPoints[0].position)
})
test('return requests do not overlap and failed moves retry after cooldown',async()=>{
 let calls=0,finish:()=>void=()=>{}
 const ground={x:250,y:2,z:96},flush=()=>new Promise<void>(resolve=>setImmediate(resolve))
 const guard=new GroundReturn(()=>{calls++;return new Promise<void>(resolve=>{finish=resolve})})
 guard.update(.1,undefined);guard.update(.1,SPAWN_POSITION);await flush();assert.equal(calls,0)
 guard.update(.1,ground);await flush();assert.equal(calls,1)
 guard.update(3,ground);await flush();assert.equal(calls,1)
 finish();await flush();guard.update(.1,SPAWN_POSITION);assert.equal(calls,1)
 let retries=0
 const failing=new GroundReturn(async()=>{retries++;throw Error('temporary failure')})
 failing.update(.1,ground);await flush();failing.update(.1,ground);await flush();assert.equal(retries,1)
 failing.update(2,ground);await flush();assert.equal(retries,2)
})
