import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createCombat,stepCombat,NO_INPUT,type PilotInput} from '../vendor/ruwa/src/combat/runtime'
import {twinCue,TWIN_DAMAGE,TWIN_GROUND_WINDOW,TWIN_AIR_WINDOW} from '../vendor/ruwa/src/combat/twin-tempest'
function setup(dir:1|-1=1,gap=42){
 const s=createCombat([{id:0,character:'tendai',x:200},{id:2,character:'tendai',presentation:'training',x:200+dir*gap}],{width:400,comboSlowdown:0})
 const [a,b]=s.fighters;a.partnerStyle='ganana';a.partnerCombo=true;a.facing=dir;b.facing=-dir as 1|-1;b.hp=b.maxHp=180;b.grappleStyle='curtain-rigger';return s
}
const hits=(s:ReturnType<typeof setup>)=>s.events.filter(e=>e.kind==='hit'&&e.move==='twin-tempest')
function tick(s:ReturnType<typeof setup>,a:Partial<PilotInput>={},b:Partial<PilotInput>={}){stepCombat(s,{0:{...NO_INPUT,...a},2:{...NO_INPUT,...b}})}
function cueTap(s:ReturnType<typeof setup>){const p=s.twinPair;return !!p&&!s.hitStop&&twinCue(p).open&&!p.pending&&!s.fighters[0].previous.uppercut}
test('Twelve fresh Space taps, twelve damage receipts and freezes, both facings',()=>{
 for(const dir of [1,-1] as const){
  const s=setup(dir);let last=0
  for(let i=0;i<1100;i++){
   const frozen=s.hitStop>0,prior=JSON.stringify(s.fighters.map(f=>({x:f.x,y:f.y,m:f.twinMotion,impact:f.impact})))
   tick(s,{uppercut:i===0||cueTap(s)})
   if(frozen)assert.equal(JSON.stringify(s.fighters.map(f=>({x:f.x,y:f.y,m:f.twinMotion,impact:f.impact}))),prior)
   const n=hits(s).length;if(n>last){assert.equal(n,last+1);assert.equal(s.fighters[1].impact?.age,0);assert.ok(s.hitStop>=9);last=n}
   for(const f of s.fighters){assert.ok(Number.isFinite(f.x)&&Number.isFinite(f.y));assert.ok(f.x>=0&&f.x<=400);assert.ok(f.y>=0)}
  }
  assert.deepEqual(hits(s).map(e=>e.strike),Array.from({length:12},(_,i)=>i+1));assert.equal(hits(s).reduce((v,e)=>v+(e.damage??0),0),TWIN_DAMAGE.reduce((a,b)=>a+b,0))
  assert.equal(s.fighters[1].hp,123);assert.equal(s.twinPair,undefined);assert.equal(s.fighters[1].grabbedBy,null);assert.equal(s.fighters[0].attack,null);assert.equal(s.fighters[0].facing,dir)
 }
})
test('Held Space, a miss, and a blocked opener never play an automatic twelve-hit combo',()=>{
 for(const mode of ['held','miss','block'] as const){const s=setup(1,mode==='miss'?112:42);for(let i=0;i<500;i++)tick(s,{uppercut:mode==='held'||i===0},mode==='block'?{x:1}:{})
 assert.equal(hits(s).length,mode==='held'?1:0);assert.equal(s.twinPair,undefined);assert.equal(s.fighters[1].grabbedBy,null)}
})
test('Ground timing is generous; aerial continuation is bounded and early taps do not bypass it',()=>{
 assert.ok(TWIN_GROUND_WINDOW>TWIN_AIR_WINDOW*2)
 const s=setup();let early=false
 for(let i=0;i<900;i++){const p=s.twinPair;let tap=i===0||!!p&&p.hits<6&&cueTap(s);if(p?.stage==='launch'&&p.t===2&&!s.hitStop){tap=true;early=true}tick(s,{uppercut:tap})}
 assert.ok(early);assert.equal(hits(s).length,6);assert.equal(s.twinPair,undefined);assert.equal(s.fighters[1].grabbedBy,null)
})
test('Escape, interruption, plane changes and lethal damage release both actors without extra hits',()=>{
 for(const mode of ['escape','interrupt','plane','dead'] as const){const s=setup();let changed=false
 for(let i=0;i<800;i++){
  const p=s.twinPair;let escape=false
  if(p&&!changed&&p.stage==='wait'&&p.t===12){changed=true;if(mode==='escape')escape=true;if(mode==='interrupt')s.fighters[0].stun=20;if(mode==='plane')s.fighters[1].plane='other';if(mode==='dead')s.fighters[1].hp=0}
  tick(s,{uppercut:i===0},{grab:escape})
 }
 assert.ok(changed);assert.equal(hits(s).length,1);assert.equal(s.twinPair,undefined);for(const f of s.fighters){assert.equal(f.twinMotion,undefined);assert.equal(f.grabbedBy,null)}
 }
})
test('New art keeps ten distinct poses in each clip and a uniform woman scale',()=>{
 const data=JSON.parse(readFileSync('assets/animations/ontherise-twin-tempest-v1/packing.json','utf8'))
 for(const clip of ['ground','air','finish','ganana']){const rows=data.filter((r:any)=>r.clip===clip);assert.equal(rows.length,10);assert.equal(new Set(rows.map((r:any)=>r.sha256)).size,10)}
 assert.equal(new Set(data.filter((r:any)=>r.clip!=='ganana').map((r:any)=>r.scale)).size,1)
})
test('Late valid taps can finish; every lethal stage and either wall recover safely',()=>{
 for(const dir of [1,-1] as const)for(const wall of [75,325])for(const lethal of [0,6,8,10,12]){
  const s=setup(dir);const [a,b]=s.fighters;a.x=wall;b.x=wall+dir*42
  if(lethal)b.hp=TWIN_DAMAGE.slice(0,lethal).reduce((v,d)=>v+d,0)
  for(let i=0;i<1500;i++){
   const p=s.twinPair,c=p?twinCue(p):null
   const tap=i===0||!!p&&!s.hitStop&&!p.pending&&!a.previous.uppercut&&!!c?.open&&(p.stage==='wait'?c.remaining===2:p.stage==='launch'?c.remaining===2:false)
   tick(s,{uppercut:tap})
   for(const f of [a,b]){assert.ok(Number.isFinite(f.x)&&Number.isFinite(f.y));assert.ok(f.x>=0&&f.x<=400);assert.ok(f.y>=0)}
  }
  assert.equal(hits(s).length,lethal||12);assert.equal(s.twinPair,undefined);assert.equal(b.grabbedBy,null);assert.equal(a.twinMotion,undefined);assert.equal(b.twinMotion,undefined)
 }
})
test('External cancellation releases the pair; held or hitstop inputs cannot queue future hits',()=>{
 const s=setup();let cancelled=false
 for(let i=0;i<500;i++){if(s.twinPair?.hits===1&&!s.hitStop&&!cancelled){s.fighters[0].attack=null;cancelled=true}tick(s,{uppercut:i===0||s.hitStop>0})}
 assert.ok(cancelled);assert.equal(hits(s).length,1);assert.equal(s.twinPair,undefined);assert.equal(s.fighters[1].grabbedBy,null)
})
import {createThroneDuel} from '../src/throne-duel'
import {CurtainSpriteSelector} from '../src/cast-sprites'
import {GananaPresentation} from '../src/ontherise-partner'
import {perchAnchor} from '../src/ontherise-anchors'
import {twinCompanion} from '../vendor/ruwa/src/combat/twin-tempest'
test('Companion freezes with each impact and returns after both complete and interrupted chains',()=>{
 for(const stop of [0,3,7,11])for(const dir of [1,-1] as const){
  const d=createThroneDuel(true,'run');d.combat=setup(dir);d.phase='fighting'
  const selector=new CurtainSpriteSelector(),view=new GananaPresentation();let prior:any,peak=0,peakInfo:any,cut=false
  for(let i=0;i<1100;i++){
   const frozen=d.combat.hitStop>0
   if(stop&&d.combat.twinPair?.hits===stop&&!frozen&&!cut){d.combat.fighters[0].stun=20;cut=true}
   tick(d.combat,{uppercut:i===0||!cut&&cueTap(d.combat)})
   const e=d.combat.fighters[1],ep=selector.sample(d),cp=twinCompanion(d.combat,perchAnchor(ep.frame,e.x,e.y,ep.facing))
   const p=view.sample(d.combat.fighters[0],d.combat.frame,frozen,cp?{...cp,frame:cp.pose,chainPose:cp.pose}:undefined)
   if(prior){const delta=Math.hypot(p.x-prior.x,p.y-prior.y);if(delta>peak){peak=delta;peakInfo={i,pair:d.combat.twinPair,from:prior,to:p}};if(frozen){assert.equal(p.x,prior.x);assert.equal(p.y,prior.y)}}prior=p
  }
  assert.equal(prior.mounted,true);assert.equal(prior.facing,-dir);assert.ok(peak<38,`Companion root jumped ${peak}px in one tick, stop=${stop}, ${JSON.stringify(peakInfo)}`)
 }
})
