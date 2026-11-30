import {test} from 'node:test'
import assert from 'node:assert/strict'
import {TheaterLoadMonitor} from '../src/theater-loading'
test('a slow or failed model never becomes ready merely because time passed',()=>{
 const m=new TheaterLoadMonitor()
 m.update([{id:1,path:'assets/theater-v1/bay-0-0.glb',state:'pending'},{id:2,path:'assets/theater-v1/curtain.glb',state:'failed'},{id:3,path:'assets/theater-v1/lanterns.glb',state:'ready'}],0)
 assert.equal(m.summary(44000).stalled,0)
 const s=m.summary(46000);assert.equal(s.ready,1);assert.equal(s.failed,1);assert.equal(s.stalled,1);assert.equal(s.canRetry,true);assert.match(s.detail,/curtain/)
})
test('late completion recovers and a rebuild removes obsolete model failures',()=>{
 const m=new TheaterLoadMonitor();m.update([{id:1,path:'old.glb',state:'failed'}],0)
 m.update([{id:2,path:'new.glb',state:'pending'}],1000);assert.equal(m.summary(1000).failed,0)
 m.update([{id:2,path:'new.glb',state:'ready'}],60000)
 const s=m.summary(60000);assert.equal(s.total,1);assert.equal(s.ready,1);assert.equal(s.canRetry,false)
})
test('explicit retry restarts waiting without changing successful models',()=>{
 const m=new TheaterLoadMonitor();m.update([{id:1,path:'one.glb',state:'failed'},{id:2,path:'two.glb',state:'ready'}],0)
 m.reset([1],50000);assert.equal(m.summary(60000).ready,1);assert.equal(m.summary(60000).failed,0);assert.equal(m.summary(60000).stalled,0)
 assert.equal(m.summary(95000).stalled,1)
})
