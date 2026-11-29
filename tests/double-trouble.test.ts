import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createCombat,stepCombat,NO_INPUT,attackBox,type PilotInput} from '../vendor/ruwa/src/combat/runtime'
import {doubleTroubleFrame,gananaPath,GANANA_MOUNT,DOUBLE_TROUBLE_CONTACTS} from '../vendor/ruwa/src/combat/double-trouble'
import {GananaPresentation} from '../src/ontherise-partner'

test('partner art has ten distinct aligned poses per character at the existing resolution',()=>{
 const rows=JSON.parse(readFileSync('assets/animations/ontherise-double-trouble-v2/packing.json','utf8'))
 const png=readFileSync('public/art/ontherise-v2/double-trouble.png')
 assert.equal(png.readUInt32BE(16),1024);assert.equal(png.readUInt32BE(20),1024)
 for(const clip of ['ontherise','ganana']){
  const frames=rows.filter((r:any)=>r.clip===clip)
  assert.equal(frames.length,10);assert.equal(new Set(frames.map((r:any)=>r.sha256)).size,10)
  assert.equal(new Set(frames.map((r:any)=>r.scale)).size,1)
  for(const f of frames){assert.ok(f.bounds[0]>1&&f.bounds[1]>1&&f.bounds[2]<191&&f.bounds[3]<191);if(clip==='ontherise')assert.ok(Math.abs(f.bounds[3]-168)<=1)}
 }
})
function setup(dir:1|-1=1,gap=42){
 const s=createCombat([{id:0,character:'tendai',x:200},{id:2,character:'tendai',presentation:'training',x:200+dir*gap}],{width:400,comboSlowdown:0})
 s.fighters[0].partnerStyle='ganana';s.fighters[0].facing=dir;s.fighters[1].facing=-dir as 1|-1
 return s
}
function run(s:ReturnType<typeof setup>,input=(i:number):Partial<PilotInput>=>({uppercut:i===0}),enemy:Partial<PilotInput>={}){
 for(let i=0;i<220;i++){const t=s.fighters[0].attack?.frame??-1;stepCombat(s,{0:{...NO_INPUT,...input(i)},2:{...NO_INPUT,...(t>=12&&t<=18?enemy:{})}})}
 return s.events.filter(e=>e.kind==='hit')
}
test('four grounded contacts each restart reaction and freeze the pair, in both facings',()=>{
 for(const dir of [1,-1] as const){
  const s=setup(dir),zones:string[]=[],pauses:number[]=[],poses:number[]=[],ids:number[]=[]
  for(let i=0;i<220;i++){
   const frozen=s.hitStop>0,before={frame:s.fighters[0].attack?.frame,x:s.fighters[1].x,age:s.fighters[1].impact?.age}
   stepCombat(s,{0:{...NO_INPUT,uppercut:i===0},2:NO_INPUT})
   const [h,e]=s.fighters,last=s.events.at(-1)
   if(frozen){assert.equal(h.attack?.frame,before.frame);assert.equal(e.x,before.x);assert.equal(e.impact?.age,before.age)}
   assert.equal(e.y,0)
   if(last?.kind==='hit'&&!ids.includes(last.id)){
    ids.push(last.id);zones.push(e.impact!.zone);pauses.push(s.hitStop);poses.push(doubleTroubleFrame(h.attack!.frame))
    assert.equal(e.impact!.age,0);assert.ok(attackBox(h));assert.equal(h.attack!.frame,DOUBLE_TROUBLE_CONTACTS[ids.length-1].start)
   }
  }
  assert.equal(s.fighters[1].hp,76);assert.deepEqual(zones,['body','head','body','head']);assert.deepEqual(pauses,[10,12,10,14]);assert.deepEqual(poses,[2,4,6,7]);assert.equal(s.fighters[0].attack,null)
 }
})
test('block/miss/held input do not manufacture partner damage or repeat the move',()=>{
 const blocked=setup();assert.equal(run(blocked,undefined,{x:1}).length,0);assert.equal(blocked.events.filter(e=>e.kind==='block').length,1)
 assert.equal(run(setup(1,112)).length,0)
 const held=setup();assert.equal(run(held,()=>({uppercut:true})).length,4);assert.equal(held.events.filter(e=>e.kind==='action').length,1)
})
test('dead, escaped and different-plane victims cannot receive follow-up damage',()=>{
 for(const change of ['dead','escape','plane'] as const){
  const s=setup();if(change==='dead')s.fighters[1].hp=5
  for(let i=0;i<220;i++){
   stepCombat(s,{0:{...NO_INPUT,uppercut:i===0},2:NO_INPUT})
   if(s.events.some(e=>e.kind==='hit')){if(change==='escape')s.fighters[1].x=350;if(change==='plane')s.fighters[1].plane='other'}
  }
  assert.equal(s.events.filter(e=>e.kind==='hit').length,1)
 }
})
test('Ganana requires clean hits, not just blocked-contact bookkeeping',()=>{
 const s=setup();let blockedSecond=false
 for(let i=0;i<220;i++){
  const [h,e]=s.fighters
  if(h.attack?.frame===31){e.stun=0;blockedSecond=true}
  stepCombat(s,{0:{...NO_INPUT,uppercut:i===0},2:{...NO_INPUT,x:blockedSecond?1:0}})
 }
 assert.equal(blockedSecond,true);assert.equal(s.events.filter(e=>e.kind==='hit').length,1)
 assert.equal(s.events.filter(e=>e.kind==='block').length,1)
})
test('single outward-facing companion hops out and returns continuously, including interruptions',()=>{
 assert.deepEqual(gananaPath(0,false),{...GANANA_MOUNT,front:false,mounted:true,facing:-1})
 for(let t=0;t<108;t++)assert.equal(gananaPath(t,false).mounted,true)
 for(const dir of [1,-1] as const){
  const s=setup(dir),view=new GananaPresentation();let last=view.sample(s.fighters[0],0),largest=0,detached=false
  assert.equal(last.facing,-dir)
  for(let i=0;i<220;i++){
   const frozen=s.hitStop>0;stepCombat(s,{0:{...NO_INPUT,uppercut:i===0},2:NO_INPUT});const p=view.sample(s.fighters[0],s.frame,frozen)
   largest=Math.max(largest,Math.hypot(p.x-last.x,p.y-last.y));if(frozen){assert.equal(p.x,last.x);assert.equal(p.y,last.y)}
   if(!p.mounted){detached=true;assert.equal(p.facing,dir)}last=p
  }
  assert.equal(detached,true);assert.ok(largest<16);assert.equal(last.mounted,true);assert.equal(last.x,s.fighters[0].x+dir*GANANA_MOUNT.x);assert.equal(last.facing,-dir)
  for(const interruptAt of [44,65]){
   const interrupted=setup(dir),v=new GananaPresentation();let cut=false
   for(let i=0;i<220;i++){
    const frozen=interrupted.hitStop>0;stepCombat(interrupted,{0:{...NO_INPUT,uppercut:i===0},2:NO_INPUT});const h=interrupted.fighters[0]
    if(h.attack?.frame===interruptAt&&!frozen){h.attack=null;h.stun=20;cut=true}
    last=v.sample(h,interrupted.frame,frozen)
   }
   assert.equal(cut,true);assert.equal(last.mounted,true);assert.equal(last.facing,-dir)
   assert.equal(interrupted.events.filter(e=>e.kind==='hit').length,interruptAt===44?2:3)
  }
 }
})

test('missed spin keeps the pair back-to-back and shows Ganana face only when OTR exposes her back',()=>{
 for(const dir of [1,-1] as const){
  const s=setup(dir,112),view=new GananaPresentation(),seen=new Set<number>()
  for(let i=0;i<180;i++){
   const frozen=s.hitStop>0;stepCombat(s,{0:{...NO_INPUT,uppercut:i===0},2:NO_INPUT})
   const h=s.fighters[0],p=view.sample(h,s.frame,frozen),pose=h.attack?doubleTroubleFrame(h.attack.frame):-1
   seen.add(pose);assert.equal(p.mounted,true)
   assert.equal(p.mountedView,pose>=5&&pose<=7?'front':'rear')
   assert.equal(p.front,pose>=5&&pose<=7)
   assert.equal(p.facing,pose===6||pose===7?dir:-dir)
  }
  assert.ok(seen.has(5)&&seen.has(6)&&seen.has(7));assert.equal(s.events.filter(e=>e.kind==='hit').length,0)
 }
})
