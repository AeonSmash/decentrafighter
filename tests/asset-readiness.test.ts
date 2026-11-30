import test from 'node:test'
import assert from 'node:assert/strict'
import {AssetReadiness} from '../src/asset-readiness'

test('asset requests deduplicate, stay bounded, and prioritize combat over queued demos',()=>{
 let now=0;const started:string[]=[],done=new Map<string,(ok:boolean,value?:number)=>void>(),cancelled:string[]=[]
 const q=new AssetReadiness<number>((p,f)=>{started.push(p);done.set(p,f);return ()=>cancelled.push(p)},{concurrency:2,timeoutMs:100,retries:1,backoffMs:10},()=>now)
 for(const p of ['demo1','demo2','demo3'])q.ensure(p)
 q.ensure('hero',10);q.ensure('hero',10);q.update(now)
 assert.deepEqual(started,['hero','demo1']);assert.equal(q.snapshot().loading,2)
 done.get('hero')!(true,7);q.update(++now);assert.equal(q.value('hero'),7);assert.equal(q.snapshot().loading,2)
 assert.deepEqual(started,['hero','demo1','demo2']);assert.deepEqual(cancelled,['hero'])
 q.ensure('hero');q.update(++now);assert.equal(started.filter(p=>p==='hero').length,1)
})

test('hung requests time out, retry once, ignore stale callbacks and permit explicit recovery',()=>{
 let now=0,cleanups=0;const callbacks:((ok:boolean,value?:number)=>void)[]=[]
 const q=new AssetReadiness<number>((p,f)=>{callbacks.push(f);return ()=>cleanups++},{concurrency:1,timeoutMs:100,retries:1,backoffMs:10},()=>now)
 q.ensure('enemy');q.update(now);now=100;q.update(now);assert.equal(q.status('enemy'),'queued');assert.equal(cleanups,1)
 now=110;q.update(now);callbacks[0](true,99);assert.equal(q.status('enemy'),'loading');assert.equal(q.value('enemy'),undefined)
 now=210;q.update(now);assert.equal(q.status('enemy'),'failed');assert.equal(cleanups,2)
 now=999;q.ensure('enemy');q.update(now);assert.equal(callbacks.length,2,'no permanent retry storm')
 q.retry(['enemy']);q.update(now);callbacks[2](true,8);assert.equal(q.value('enemy'),8);assert.equal(cleanups,3)
})

test('synchronous completion and loader exceptions clean up without blocking the queue',()=>{
 let cleaned=0
 const q=new AssetReadiness<number>((p,f)=>{if(p==='bad')throw Error('offline');f(true,4);return ()=>cleaned++},{concurrency:2,timeoutMs:100,retries:0,backoffMs:0},()=>0)
 q.ensure('bad');q.ensure('good');q.update(0)
 assert.equal(q.status('bad'),'failed');assert.equal(q.value('good'),4);assert.equal(cleaned,1)
})

test('eviction cancels pending work and a stale callback cannot replace a new request',()=>{
 const callbacks:((ok:boolean,value?:number)=>void)[]=[];let cleaned=0
 const q=new AssetReadiness<number>((p,f)=>{callbacks.push(f);return ()=>cleaned++})
 q.ensure('old');q.update(0);q.forget('old');assert.equal(cleaned,1)
 q.ensure('old');q.update(1);callbacks[0](true,11);assert.equal(q.value('old'),undefined)
 callbacks[1](true,22);assert.equal(q.value('old'),22)
 q.forget('old');assert.equal(q.snapshot().total,0)
})
