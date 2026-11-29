import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {Box3,Vector3} from 'three'
import {DEFAULT_BLOCKOUT,type Point} from '../src/blockout'
import {TheaterRide} from '../src/theater-ride'
import {transitPosition,transitStops,TRANSIT_SECONDS,type TransitStop} from '../src/theater-transit'
const c=DEFAULT_BLOCKOUT,stops=transitStops(c)

test('ride boards locally, lands at both destinations and restores movement',async()=>{
 for(const origin of ['throne','stage'] as TransitStop[]){
  let p:Point=[...stops[origin].floor];const locks:boolean[]=[],calls:{point:Point;seconds?:number}[]=[]
  const ride=new TheaterRide(c,{position:()=>p,lock:v=>locks.push(v),move:async(point,seconds)=>{calls.push({point,seconds});p=point;return true}})
  assert.equal(await ride.board(origin),true);assert.equal(ride.busy,false);assert.deepEqual(locks,[true,false])
  const end=stops[origin==='throne'?'stage':'throne'].floor
  assert.deepEqual(p,[end[0]-2.8,end[1]+.12,end[2]]);assert.equal(calls.reduce((sum,v)=>sum+(v.seconds??0),0),15)
 }
})
test('cannot board remotely or start a second ride; timeout releases an unresolved renderer move',async()=>{
 let p:Point=[0,0,0];let moves=0,locked=false
 const ride=new TheaterRide(c,{position:()=>p,lock:v=>{locked=v},move:async(point,seconds)=>{moves++;if(!seconds){p=point;return true}return new Promise(()=>{})}})
 assert.equal(await ride.board('throne'),false);assert.equal(moves,0)
 p=[...stops.throne.floor];void ride.board('throne');assert.equal(locked,true)
 assert.equal(await ride.board('throne'),false);ride.update(21)
 assert.equal(moves,2);assert.match(ride.message,/timed out/)
 // Even a renderer that never resolves recovery must not retain the input lock.
 ride.update(6);assert.equal(locked,false);assert.equal(ride.busy,false)
})
test('rejection, false success and invalid arrival each recover without leaving controls locked',async()=>{
 for(const failure of ['reject','false','wrong-position']){
  let p:Point=[...stops.throne.floor],locked=false
  const ride=new TheaterRide(c,{position:()=>p,lock:v=>{locked=v},move:async(point,seconds)=>{if(!seconds){p=point;return true}if(failure==='reject')throw Error('denied');return failure!=='false'}})
  assert.equal(await ride.board('throne'),false);assert.match(ride.message,/interrupted/)
  ride.update(6);assert.equal(locked,false);assert.equal(ride.busy,false)
 }
})
test('cancel ignores late completion of the old journey and remains usable',async()=>{
 let p:Point=[...stops.throne.floor],resolve:(v:boolean)=>void=()=>{},locked=false,calls=0
 const ride=new TheaterRide(c,{position:()=>p,lock:v=>{locked=v},move:(point)=>{if(++calls>1){p=point;return Promise.resolve(true)}return new Promise(r=>{resolve=r})}})
 const pending=ride.board('throne');ride.cancel();resolve(true);assert.equal(await pending,false);ride.update(.8)
 assert.equal(locked,false);assert.equal(ride.busy,false)
})
test('cancel holds controls through recovery and retries an overwritten return',()=>{
 let p:Point=[...stops.throne.floor],locked=false,calls=0
 const ride=new TheaterRide(c,{position:()=>p,lock:v=>{locked=v},move:async point=>{if(++calls===1)return new Promise(()=>{});p=point;return true}})
 void ride.board('throne');ride.cancel();assert.equal(locked,true)
 p=[...stops.stage.floor] // A stale renderer update wins after the first return.
 ride.update(1);assert.equal(ride.busy,true);assert.equal(locked,true)
 ride.update(1.1);assert.equal(calls,3);assert.equal(locked,true)
 ride.update(.7);assert.equal(ride.busy,false);assert.equal(locked,false)
 assert.deepEqual(p,[stops.throne.floor[0]-2.8,stops.throne.floor[1]+.12,stops.throne.floor[2]])
 assert.match(ride.message,/Returned/)
})
test('full gondola envelope clears authored scenery in both directions',()=>{
 const review=JSON.parse(fs.readFileSync('review/theater-lantern-sway-v1/geometry.json','utf8'))
 const records=review.records.filter((r:any)=>r.group!=='gondola.glb'&&!['Walkway marquetry border','Landing compass inlay'].includes(r.name))
 for(const origin of ['throne','stage'] as TransitStop[])for(let i=0;i<=280;i++){
  const p=transitPosition(c,origin,TRANSIT_SECONDS*i/280)
  const bounds=new Box3(new Vector3(p[0]-2.1,p[1]+.08,p[2]-2.1),new Vector3(p[0]+2.1,p[1]+3.3,p[2]+2.1))
  for(const r of records)assert.ok(!bounds.intersectsBox(new Box3(new Vector3(...r.bounds[0]),new Vector3(...r.bounds[1]))),`${origin} ${i}: ${r.name}`)
 }
})
