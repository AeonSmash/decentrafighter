import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createThroneDuel} from '../src/throne-duel'
import {stepCombat,NO_INPUT,type PilotInput} from '../vendor/ruwa/src/combat/runtime'
import {BLACK_HEART_BEATS,BLACK_HEART_DAMAGE,blackHeartCue} from '../vendor/ruwa/src/combat/black-heart'
import {EmpressLive,empressChainCue} from '../src/empress-live'
function setup(dir:1|-1=1,enemy:1|2|3=1,gap=52){
 const d=createThroneDuel(true,'run',0,'empress-trash'),s=d.combat,[h,e]=s.fighters;s.comboSlowdown=0;s.width=360;d.phase='fighting';d.encounter=enemy
 h.x=dir===1?110:250;h.facing=dir;e.x=h.x+dir*gap;e.facing=-dir as 1|-1;e.hp=e.maxHp=180;e.grappleStyle=(['curtain-rigger','counterweight-rigger','midnight-marionette'] as const)[enemy-1]
 const art=new EmpressLive();art.sample(d)
 const tick=(i:Partial<PilotInput>={},j:Partial<PilotInput>={})=>{stepCombat(s,{[h.id]:{...NO_INPUT,...i},[e.id]:{...NO_INPUT,...j}});return art.sample(d)!}
 const tap=()=>!!s.blackHeartPair&&!s.hitStop&&!h.previous.uppercut&&blackHeartCue(s.blackHeartPair).open
 return {d,s,h,e,art,tick,tap}
}
test('Black Heart: twelve real contacts, ten poses per action, both facings and all enemies',()=>{
 for(const dir of [1,-1] as const)for(const enemy of [1,2,3] as const){
  const t=setup(dir,enemy),poses=new Map<number,Set<number>>(),heights=new Map<number,number>();let previous:any,newHits=0,bin=false,raccoon=false
  for(let i=0;i<1000;i++){
   const frozen=t.s.hitStop>0,v=t.tick({uppercut:i===0||t.tap()}),m=t.h.blackHeartMotion,p=t.s.blackHeartPair
   if(frozen)assert.deepEqual(v,previous);previous=structuredClone(v)
   if(m&&p?.stage==='strike'){const set=poses.get(m.beat)??new Set();set.add(m.pose);poses.set(m.beat,set)}
   bin||=v.extras.some(e=>e.path.includes('disposal'));raccoon||=v.extras.some(e=>e.path.includes('royalty'))
   const hits=t.s.events.filter(e=>e.kind==='hit'&&e.actor===0)
   if(hits.length>newHits){newHits=hits.length;assert.ok(t.s.hitStop>=9);assert.equal(t.e.impact?.age,0);heights.set(newHits,t.h.y);assert.equal(m?.pose,4)}
   assert.ok(t.h.x>=0&&t.h.x<=360&&t.e.x>=0&&t.e.x<=360)
  }
  const hits=t.s.events.filter(e=>e.kind==='hit'&&e.actor===0);assert.equal(hits.length,12);assert.deepEqual(hits.map(e=>e.strike),Array.from({length:12},(_,i)=>i+1));assert.equal(t.e.hp,180-BLACK_HEART_DAMAGE.reduce((a,b)=>a+b,0))
  for(let b=2;b<=12;b++)assert.equal(poses.get(b)?.size,10,'poses beat '+b)
  assert.ok(heights.get(7)!>heights.get(8)!&&heights.get(8)!>heights.get(9)!);assert.ok(bin&&raccoon);assert.equal(t.h.y,0);assert.equal(t.e.y,0);assert.equal(t.s.blackHeartPair,undefined);assert.equal(t.e.grabbedBy,null);assert.equal(previous.extras.length,0)
 }
})
test('Black Heart: block, miss, interruption, held Space, dropped timing and escape cannot auto-chain',()=>{
 for(const mode of ['block','miss','interrupt','held','drop','early-air','escape'] as const){
  const t=setup(1,1,mode==='miss'?160:52);t.e.stationaryGuard=mode==='block'
  for(let i=0;i<1000;i++){
   const p=t.s.blackHeartPair
   const follow=mode==='early-air'?!!p&&p.hits<6&&t.tap():false
   t.tick({uppercut:i===0||mode==='held'||follow||(mode==='early-air'&&p?.stage==='launch'&&p.t===4)},mode==='block'?{x:1}:mode==='interrupt'&&i===0?{lp:true}:mode==='escape'&&p?.stage==='wait'&&p.t===12?{grab:true}:{})
  }
  const hits=t.s.events.filter(e=>e.kind==='hit'&&e.actor===0)
  assert.equal(hits.length,mode==='block'||mode==='miss'||mode==='interrupt'?0:mode==='early-air'?6:1,mode)
  assert.equal(t.s.blackHeartPair,undefined);assert.equal(t.e.grabbedBy,null);assert.equal(t.h.y,0);assert.equal(t.e.y,0)
 }
})
test('Black Heart: death at each beat and external cancellation always release the pair and effects',()=>{
 for(let stop=1;stop<=12;stop++){
  const t=setup(-1,3);t.e.hp=BLACK_HEART_DAMAGE.slice(0,stop).reduce((a,b)=>a+b,0)
  for(let i=0;i<1100;i++)t.tick({uppercut:i===0||t.tap()})
  assert.equal(t.e.hp,0);assert.equal(t.s.events.filter(e=>e.kind==='hit'&&e.actor===0).length,stop);assert.equal(t.s.blackHeartPair,undefined);assert.equal(t.e.grabbedBy,null);assert.equal(t.e.y,0);assert.equal(t.art.sample(t.d)!.extras.length,0)
 }
 for(const mode of ['stun','plane','attack','inactive'] as const){const t=setup();for(let i=0;i<200;i++){if(i===30){if(mode==='stun')t.h.stun=12;if(mode==='plane')t.e.plane='roof';if(mode==='attack')t.h.attack=null;if(mode==='inactive')t.e.inactive=true}t.tick({uppercut:i===0})}assert.equal(t.s.blackHeartPair,undefined);assert.equal(t.e.grabbedBy,null)}
})
test('New original clips retain full drawings, one scale and transparent registration gutters',()=>{
 const p=JSON.parse(readFileSync('assets/animations/empress-chain-v1/packing.json','utf8'))
 assert.equal(Object.keys(p).length,5)
 for(const frames of Object.values(p) as any[][]){assert.equal(frames.length,10);assert.equal(new Set(frames.map(f=>f.scale)).size,1);assert.equal(new Set(frames.map(f=>f.sha256)).size,10);for(const f of frames)assert.ok(f.bounds[0]>0&&f.bounds[1]>0&&f.bounds[2]<192&&f.bounds[3]<192)}
 for(const b of BLACK_HEART_BEATS)assert.equal(b.ticks.length,10)
})
