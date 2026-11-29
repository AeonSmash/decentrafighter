import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createCombat,stepCombat,NO_INPUT,type PilotInput} from '../vendor/ruwa/src/combat/runtime'
import {RiseMotion,riseMotionArt} from '../src/ontherise-motion'
import {GananaPresentation} from '../src/ontherise-partner'

function setup(dir:1|-1=1,gap=42){
 const s=createCombat([{id:0,character:'tendai',x:200},{id:2,character:'tendai',presentation:'training',x:200+dir*gap}],{width:600,comboSlowdown:0})
 const h=s.fighters[0];h.partnerStyle='ganana';h.facing=dir;s.fighters[1].facing=-dir as 1|-1
 const motion=new RiseMotion(),partner=new GananaPresentation()
 let pose=motion.sample(h,s.frame),p=partner.sample(h,s.frame,false,undefined,{x:pose.frame.back[0],y:pose.frame.back[1],rotation:pose.frame.rotation})
 return {s,motion,partner,get pose(){return pose},get p(){return p},tick(a:Partial<PilotInput>={},b:Partial<PilotInput>={}){
  const frozen=s.hitStop>0;stepCombat(s,{0:{...NO_INPUT,...a},2:{...NO_INPUT,...b}});pose=motion.sample(h,s.frame,frozen)
  p=partner.sample(h,s.frame,frozen,undefined,{x:pose.frame.back[0],y:pose.frame.back[1],rotation:pose.frame.rotation});return pose
 }}
}
test('Eleven ten-frame original clips, common density and bounded memory',()=>{
 const packing=JSON.parse(readFileSync('assets/animations/ontherise-motion-v1/packing.json','utf8'))
 assert.equal(Object.keys(riseMotionArt.clips).length,11)
 assert.equal(riseMotionArt.decodedBytesBeforeMips,18*1024*1024)
 for(const [name,frames] of Object.entries(riseMotionArt.clips)){
  assert.equal(frames.length,10);assert.equal(new Set(packing[name].map((r:any)=>r.sha256)).size,10)
  assert.equal(new Set(packing[name].map((r:any)=>r.scale)).size,1)
  for(const f of frames){assert.equal(f.w,192);assert.equal(f.h,192);assert.ok(f.back.every(Number.isFinite))}
 }
})
test('Movement uses traveled distance, idle does not walk, crouch reverses smoothly and companion stays mounted',()=>{
 for(const dir of [1,-1] as const){const t=setup(dir,180);const [h]=t.s.fighters
  for(let i=0;i<18;i++)t.tick({x:dir});assert.equal(t.pose.clip,'advance')
  const phases=new Set<number>();for(let i=0;i<40;i++){t.tick({x:-dir});phases.add(t.pose.frame.pose);assert.equal(t.pose.clip,'retreat');assert.equal(t.p.mounted,true);assert.equal(t.p.facing,-h.facing)}
  assert.equal(phases.size,10)
  for(let i=0;i<5;i++)t.tick();assert.equal(t.pose.clip,'idle')
  for(let i=0;i<17;i++)t.tick({down:true});assert.equal(t.pose.frame.pose,9);const crouchY=t.p.y
  for(let i=0;i<17;i++)t.tick();assert.equal(t.pose.clip,'idle');assert.ok(t.p.y>crouchY+20)
  assert.equal(t.p.front,false);assert.equal(t.p.mounted,true)
 }
})
test('Head/body contacts restart correct recoil and freeze both poses; recovery returns to guard',()=>{
 for(const kind of ['body','head'] as const)for(const dir of [1,-1] as const){const t=setup(dir,kind==='head'?34:42);let saw=false,held=0
  for(let i=0;i<90;i++){
   const frozen=t.s.hitStop>0,prior=t.pose,partner={...t.p}
   t.tick({},i===0?kind==='body'?{down:true,lp:true}:{down:true,hp:true}:{})
   if(frozen){assert.deepEqual(t.pose,prior);assert.deepEqual(t.p,partner);held++}
   if(t.s.fighters[0].stun){assert.equal(t.pose.clip,'hit-'+kind);saw=true}
  }
  assert.ok(saw&&held>=6);assert.equal(t.pose.clip,'idle');assert.equal(t.p.mounted,true);assert.ok(t.s.fighters[0].hp<100)
 }
})
test('High and low blocks use real block receipts without health loss, then release',()=>{
 for(const low of [false,true]){const t=setup();t.s.fighters[0].stationaryGuard=true;let blocked=false
  for(let i=0;i<100;i++){t.tick(i<55?{x:-1,down:low}:{},i===22?low?{down:true,hk:true}:{hp:true}:{})
   if(t.s.fighters[0].blockStun){blocked=true;assert.equal(t.pose.clip,low?'block-low':'block-high');assert.ok(t.s.fighters[0].impact?.blocked)}
  }
  assert.ok(blocked);assert.equal(t.s.fighters[0].hp,100);assert.equal(t.pose.clip,'idle')
 }
})
test('Sweep falls, holds the ground, gets up on ten poses; airborne jump follows physics and lands',()=>{
 const t=setup();let sawFall=false;const poses=new Set<number>()
 for(let i=0;i<120;i++){t.tick({},i===0?{down:true,hk:true}:{})
  if(t.pose.clip==='knockdown')sawFall=true
  if(t.pose.clip==='get-up')poses.add(t.pose.frame.pose)
  assert.equal(t.p.mounted,true);assert.equal(t.p.front,false)
 }
 assert.ok(sawFall);assert.equal(poses.size,10);assert.equal(t.pose.clip,'idle');assert.equal(t.s.fighters[0].y,0)
 const seen=new Set<number>();for(let i=0;i<90;i++){const pose=t.tick(i===0?{jump:true}:{});if(pose.clip==='jump')seen.add(pose.frame.pose)}
 assert.equal(seen.size,10);assert.equal(t.pose.clip,'idle');assert.equal(t.s.fighters[0].y,0)
})
