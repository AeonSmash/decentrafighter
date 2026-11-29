import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createCombat,stepCombat,NO_INPUT,attackBox,moveFor,type PilotInput,type AttackButton} from '../vendor/ruwa/src/combat/runtime'
import {RISE_NORMALS,riseNormalFrame,type RiseNormal} from '../vendor/ruwa/src/combat/ontherise-kit'
import art from '../src/art/ontherise-normals.json'
import {RiseMotion} from '../src/ontherise-motion'
import {GananaPresentation} from '../src/ontherise-partner'

function setup(dir:1|-1=1,gap=56){
 const s=createCombat([{id:0,character:'tendai',x:200},{id:2,character:'tendai',presentation:'training',x:200+dir*gap}],{width:600,comboSlowdown:0})
 const [h,e]=s.fighters;h.partnerStyle='ganana';h.facing=dir;e.facing=-dir as 1|-1;e.stationaryGuard=true
 return {s,h,e,tick(a:Partial<PilotInput>={},b:Partial<PilotInput>={}){stepCombat(s,{0:{...NO_INPUT,...a},2:{...NO_INPUT,...b}})}}
}
const moves=Object.keys(RISE_NORMALS) as RiseNormal[]
test('80 unique aligned poses, uniform per-clip scale, intact cells and measured contact metadata',()=>{
 const packing=JSON.parse(readFileSync('assets/animations/ontherise-normals-v1/packing.json','utf8'))
 assert.equal(art.decodedBytesBeforeMips,13*1024*1024)
 for(const move of moves){const n=RISE_NORMALS[move],rows=packing[n.clip]
  assert.equal(art.clips[n.clip].length,10);assert.equal(new Set(rows.map((r:any)=>r.sha256)).size,10)
  assert.equal(new Set(rows.map((r:any)=>r.scale)).size,1)
  assert.deepEqual(art.contacts[n.clip].local,[n.x,n.y])
  for(const r of rows){assert.ok(r.bounds[0]>=0&&r.bounds[1]>=0&&r.bounds[2]<=192&&r.bounds[3]<=170)}
 }
})
test('Eight moves connect once in either facing; contact, receiver reaction and mounted companion freeze together',()=>{
 for(const dir of [1,-1] as const)for(const move of moves){
  const t=setup(dir),n=RISE_NORMALS[move],low=move.startsWith('low-'),button=move.replace('low-','') as AttackButton
  const motion=new RiseMotion(),partner=new GananaPresentation();let held=0,seen=new Set<number>(),previous:any
  for(let i=0;i<120;i++){
   const frozen=t.s.hitStop>0;t.tick({down:low,...(i===0?{[button]:true}:{})})
   const a=t.h.attack,m=motion.sample(t.h,t.s.frame,frozen),pose=a?riseNormalFrame(move,a.frame):undefined,frame=pose===undefined?m.frame:art.clips[n.clip][pose]
   const backToAudience=pose!==undefined&&move==='hk'&&pose>=2&&pose<=7
   const p=partner.sample(t.h,t.s.frame,frozen,undefined,{x:frame.back[0],y:frame.back[1],rotation:frame.rotation,backToAudience:pose===undefined?false:art.clips[n.clip][pose].backToAudience})
   assert.equal(p.mounted,true);assert.equal(p.front,backToAudience);assert.equal(p.facing,-dir)
   assert.equal(p.mountedView,backToAudience?'front':'rear')
   if(pose!==undefined)seen.add(pose)
   if(attackBox(t.h))assert.equal(pose,4)
   if(frozen){assert.deepEqual({pose,p,impact:t.e.impact,x:t.e.x},previous);held++}
   previous={pose,p:{...p},impact:t.e.impact?{...t.e.impact}:undefined,x:t.e.x}
  }
  const hits=t.s.events.filter(e=>e.kind==='hit');assert.equal(hits.length,1,move);assert.equal(hits[0].move,move)
  assert.equal(t.e.hp,100-moveFor(t.h,move).damage);assert.ok(held>=6);assert.equal(seen.size,10)
  assert.equal(t.h.attack,null);assert.equal(motion.sample(t.h,t.s.frame).clip,low?'crouch':'idle')
 }
})
test('Low checks beat high guard, low guard stops low attacks, head attacks can be ducked, misses do not pause',()=>{
 for(const move of moves)for(const dir of [1,-1] as const)for(const response of ['high','low','miss'] as const){
  const t=setup(dir,response==='miss'?130:56),n=RISE_NORMALS[move],button=move.replace('low-','') as AttackButton
  for(let i=0;i<100;i++)t.tick({down:move.startsWith('low-'),...(i===0?{[button]:true}:{})},response==='miss'?{}:{x:dir,down:response==='low'})
  const hit=t.s.events.filter(e=>e.kind==='hit'),block=t.s.events.filter(e=>e.kind==='block')
  if(response==='miss'||response==='low'&&n.y-n.r>=66){assert.equal(hit.length,0);assert.equal(block.length,0);assert.equal(t.e.hp,100)}
  else if(response==='high'&&n.height==='low'){assert.equal(hit.length,1);assert.equal(block.length,0)}
  else {assert.equal(block.length,1);assert.equal(hit.length,0);assert.equal(t.e.hp,100)}
 }
})
test('Holding an attack does not repeat; fast re-press is buffered; ordinary input cannot invoke Tendai specials',()=>{
 const t=setup();for(let i=0;i<120;i++)t.tick({lp:true});assert.equal(t.s.events.filter(e=>e.kind==='action').length,1)
 t.tick({lp:true,presses:['lp']});assert.equal(t.h.attack?.move,'lp')
 for(let i=0;i<40;i++)t.tick()
 t.tick({down:true});t.tick({down:true,x:1});t.tick({x:1,hp:true});assert.equal(t.h.attack?.move,'hp')
 const j=setup();j.tick({jump:true});j.tick({hp:true});assert.equal(j.h.attack,null)
})
test('Receiving an interrupt cancels the attack cleanly without a stray contact',()=>{
 const t=setup();t.tick({hk:true},{lp:true});for(let i=0;i<100;i++)t.tick()
 assert.equal(t.h.attack,null);assert.equal(t.s.events.filter(e=>e.actor===0&&e.kind==='hit').length,0)
 assert.ok(t.h.hp<100)
})
