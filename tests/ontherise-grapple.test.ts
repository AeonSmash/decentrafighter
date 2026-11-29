import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createCombat,stepCombat,NO_INPUT,type PilotInput} from '../vendor/ruwa/src/combat/runtime'
import {canBreakClinch} from '../vendor/ruwa/src/combat/clinch'
import {riseGrappleView,riseGrappleArt} from '../src/ontherise-grapple-art'
import {GananaPresentation} from '../src/ontherise-partner'
const styles=['curtain-rigger','counterweight-rigger','midnight-marionette'] as const
function setup(dir:1|-1=1,style:typeof styles[number]='curtain-rigger',x=200,gap=42){
 const s=createCombat([{id:0,character:'tendai',x},{id:2,character:'tendai',presentation:'training',x:x+dir*gap}],{width:600,comboSlowdown:0})
 const [h,e]=s.fighters;h.partnerStyle='ganana';h.grappleStyle='ontherise';h.contextualControls=true;h.facing=dir;e.facing=-dir as 1|-1;e.grappleStyle=style;e.hp=e.maxHp=180
 const partner=new GananaPresentation();let p:any
 const tick=(input:Partial<PilotInput>={},other:Partial<PilotInput>={})=>{const frozen=s.hitStop>0;stepCombat(s,{0:{...NO_INPUT,...input},2:{...NO_INPUT,...other}});const v=riseGrappleView(s);p=partner.sample(h,s.frame,frozen,v?.partner,v?{x:v.frame.back[0],y:v.frame.back[1],rotation:0,backToAudience:v.frame.backToAudience,bodyFacing:v.frame.bodyFacing as 1|-1}:undefined);return v}
 const until=(fn:()=>boolean)=>{for(let i=0;i<400&&!fn();i++)tick();assert.ok(fn(),'expected state reached')}
 return {s,h,e,tick,until,get p(){return p},grab(){tick({grab:true});until(()=>!!s.grab?.interactive&&canBreakClinch(s.grab)&&!s.hitStop)}}
}
test('40 distinct aligned original poses and seven MiB decoded budget',()=>{
 const packing=JSON.parse(readFileSync('assets/animations/ontherise-grapple-v1/packing.json','utf8'))
 assert.equal(riseGrappleArt.decodedBytesBeforeMips,7*1024*1024)
 for(const [name,frames] of Object.entries(riseGrappleArt.clips)){assert.equal(frames.length,10);const rows=packing[name];assert.equal(new Set(rows.map((r:any)=>r.sha256)).size,10);assert.equal(new Set(rows.map((r:any)=>r.scale)).size,1);for(const r of rows){assert.ok(r.bounds[0]>0&&r.bounds[1]>0&&r.bounds[2]<192&&r.bounds[3]<192)}}
})
test('three fresh presses give body / Ganana head / body with separate frozen contact and remount',()=>{
 for(const style of styles)for(const dir of [1,-1] as const){const t=setup(dir,style);t.grab()
  for(let n=0;n<3;n++){
   t.tick({lp:true,presses:['lp']});t.until(()=>t.s.events.filter(e=>e.kind==='hit').length===n+1)
   assert.equal(t.s.hitStop,[9,11,13][n]);assert.equal(t.e.impact?.zone,n===1?'head':'body')
   const v=riseGrappleView(t.s)!;assert.ok(v.contact);assert.equal(v.partner?.mounted,n!==1)
   const frozen=JSON.stringify(v);for(let i=0;i<[9,11,13][n];i++){t.tick();assert.equal(JSON.stringify(riseGrappleView(t.s)),frozen)}
   if(n<2)t.until(()=>!!t.s.grab&&canBreakClinch(t.s.grab));
  }
  t.until(()=>!t.s.grab&&!t.h.clinchMotion&&t.p.mounted);assert.equal(t.e.hp,163);assert.equal(t.s.events.filter(e=>e.kind==='hit').length,3);assert.equal(t.p.facing,-t.h.facing)
 }
})
test('both requested directions against all enemies, walls, one landing, full damage cap and facing recovery',()=>{
 for(const style of styles)for(const dir of [1,-1] as const)for(const toward of [1,-1] as const){const t=setup(dir,style,dir===1?28:572);t.grab();t.tick({lp:true,presses:['lp']});t.until(()=>!!t.s.grab&&canBreakClinch(t.s.grab)&&t.s.grab.hits===1&&!t.s.hitStop)
  t.tick({x:dir*toward});t.until(()=>!!t.h.throwMotion);const poses=new Set<number>();let maxY=0,detached=false
  for(let i=0;i<200;i++){const v=t.tick();if(v?.clip==='throw')poses.add(v.frame.pose);if(v?.enemy){maxY=Math.max(maxY,v.enemy.y);assert.ok(v.enemy.y>=0)}if(!t.p.mounted)detached=true}
  assert.equal(t.s.events.filter(e=>e.kind==='slam').length,1);assert.equal(t.e.hp,158);assert.equal(t.h.facing,Math.sign(t.e.x-t.h.x));assert.ok(maxY>20);assert.ok(detached);assert.equal(t.p.mounted,true);assert.equal(t.p.facing,-t.h.facing);assert.ok(poses.size>=9);assert.ok(t.h.x>=20&&t.h.x<=580&&t.e.x>=20&&t.e.x<=580)
 }
})
test('escape, missed reach, timeout and interruption cannot leave a captive or ghost damage',()=>{
 for(const mode of ['escape','timeout','interrupt','miss'] as const){const t=setup(1,'curtain-rigger',200,mode==='miss'?112:42)
  if(mode==='miss'){t.tick({grab:true})}else{t.grab();if(mode==='escape')t.tick({}, {grab:true});if(mode==='interrupt'){t.tick({lp:true,presses:['lp']});t.h.stun=20}}
  for(let i=0;i<350;i++)t.tick();assert.equal(t.s.grab,null);assert.equal(t.e.grabbedBy,null);assert.equal(t.e.hp,180);assert.equal(t.p.mounted,true)
  if(mode==='escape')assert.equal(t.s.events.filter(e=>e.kind==='grapple-break').length,1)
 }
})

test('a lethal body or Ganana strike keeps the actual contact through freeze and then returns safely',()=>{
 for(const n of [1,2,3]){const t=setup();t.grab()
  for(let i=1;i<=n;i++){
   if(i===n)t.e.hp=1
   t.tick({lp:true,presses:['lp']});t.until(()=>t.s.events.filter(e=>e.kind==='hit').length===i)
   if(i<n)t.until(()=>!!t.s.grab&&canBreakClinch(t.s.grab)&&!t.s.hitStop)
  }
  assert.equal(t.e.hp,0);assert.equal(t.s.grab,null);const v=riseGrappleView(t.s)!;assert.ok(v.contact);assert.equal(v.partner?.mounted,n!==2)
  const frozen=JSON.stringify(v);while(t.s.hitStop>0){t.tick();assert.equal(JSON.stringify(riseGrappleView(t.s)),frozen)}
  for(let i=0;i<100;i++)t.tick();assert.equal(t.p.mounted,true);assert.equal(t.e.grabbedBy,null);assert.equal(t.s.events.filter(e=>e.kind==='hit').length,n)
 }
})

test('close guard can be grabbed, while distance, jump and held punch do not bypass decisions',()=>{
 const guarded=setup();guarded.e.stationaryGuard=true;guarded.tick({grab:true},{x:1});guarded.until(()=>!!guarded.s.grab);assert.ok(guarded.s.grab?.clinch)
 for(const who of ['hero','enemy'] as const){const t=setup();t[who==='hero'?'h':'e'].y=80;t[who==='hero'?'h':'e'].vy=1;t.tick({grab:true});for(let i=0;i<75;i++)t.tick();assert.equal(t.e.hp,180);assert.equal(t.s.events.some(e=>e.kind==='grab'),false)}
 const t=setup();t.grab();t.tick({lp:true});for(let i=0;i<140;i++)t.tick({lp:true});assert.equal(t.s.events.filter(e=>e.kind==='hit').length,1)
})
