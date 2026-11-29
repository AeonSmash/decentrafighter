import test from 'node:test'
import assert from 'node:assert/strict'
import {rehearseThrow} from '../src/throw-rehearsal'
import {createThroneDuel,duelCue,advanceThroneDeadline,pauseThroneDuel,stepThroneDuel} from '../src/throne-duel'
import {stepCombat,NO_INPUT,type PilotGrab} from '../vendor/ruwa/src/combat/runtime'
import {clinchBreakWindow} from '../vendor/ruwa/src/combat/clinch'
import {directWithThrows} from '../src/enemy-throws'
import {DuelFeedback} from '../src/duel-feedback'
import {updateHype,createHype} from '../src/hype'
const cast=['curtain-rigger','counterweight-rigger','midnight-marionette'] as const
test('three grappling receipts each synchronize art, damage, sound and hitstop for every actor and facing',()=>{
 for(const enemy of cast)for(const role of ['hero','enemy'])for(const facing of [-1,1] as const){
  const take=rehearseThrow(enemy,role,facing,'hit','grapple'),hits=take.events.filter(e=>e.kind==='hit')
  assert.deepEqual(hits.map(e=>e.damage),role==='hero'?[5,6,7]:[5,5,7])
  assert.deepEqual(hits.map(e=>e.strike),[1,2,3]);assert.equal(new Set(hits.map(e=>e.actionId)).size,1)
  for(let n=0;n<3;n++){
   const f=take.frames.find(f=>f.clinch[role==='hero'?0:1]?.frame===[24,76,128][n])!
   assert.ok(f);assert.equal(f.hitStop,[8,10,12][n]);assert.equal(f.sounds.length,1)
   const ac=f.cells[role==='hero'?0:1].cell;assert.ok('pose' in ac);assert.equal(ac.pose,role==='hero'?2+n*2:n===0?2:3)
   const bc=f.cells[role==='hero'?1:0].cell;assert.ok('pose' in bc);assert.equal(bc.pose,role==='enemy'?2+n*2:n===0?5:6)
  }
  assert.equal(take.frames.at(-1)!.grab,null)
  const last=take.frames.at(-1)!.cells;assert.equal(last[0].facing,Math.sign(last[1].x-last[0].x))
 }
})
test('fresh escape stops after one or two hits; holding or early press cannot prebuffer a break',()=>{
 for(const enemy of cast)for(const role of ['hero','enemy'])for(const [scenario,count] of [['escape-first',1],['escape-second',2],['held-escape',3],['early-escape',3]] as const){
  const take=rehearseThrow(enemy,role,1,scenario,'grapple')
  assert.equal(take.events.filter(e=>e.kind==='hit').length,count,`${enemy}/${role}/${scenario}`)
  assert.equal(take.events.filter(e=>e.kind==='grapple-break').length,count<3?1:0)
 }
})
test('grapples miss, can be jumped or interrupted; ordinary guard does not stop the capture',()=>{
 for(const scenario of ['miss','jump','interrupt'])assert.equal(rehearseThrow('curtain-rigger','hero',1,scenario,'grapple').events.filter(e=>e.clinch&&e.kind==='hit').length,0)
 assert.equal(rehearseThrow('curtain-rigger','hero',1,'guard','grapple').events.filter(e=>e.kind==='hit').length,3)
})
function caught(){
 const d=createThroneDuel();d.phase='fighting';const [a,b]=d.combat.fighters;a.x=140;b.x=180
 for(let i=0;i<16;i++)stepCombat(d.combat,{0:{...NO_INPUT,grab:i===0,down:true}})
 assert.ok(d.combat.grab?.clinch);return d
}
test('pause, timeout, fatal damage and released projectile interruption leave no stuck captive',()=>{
 const paused=caught();pauseThroneDuel(paused,true);const before=JSON.stringify(paused.combat)
 stepThroneDuel(paused,NO_INPUT);assert.equal(JSON.stringify(paused.combat),before)
 advanceThroneDeadline(paused,300);assert.equal(paused.combat.grab,null);assert.ok(paused.combat.fighters.every(f=>f.grabbedBy===null&&!f.clinchMotion))
 const fatal=caught();fatal.combat.fighters[1].hp=3
 for(let i=0;i<40;i++)stepCombat(fatal.combat,{})
 assert.equal(fatal.combat.grab,null);assert.equal(fatal.combat.fighters[1].hp,0);assert.equal(fatal.combat.fighters[1].grabbedBy,null)
 const interrupted=caught(),s=interrupted.combat,[a,b]=s.fighters
 s.projectiles.push({id:++s.projectileSerial,owner:b.id,move:'fireball-lp',x:a.x,y:45,vx:0,width:24,height:24,life:4})
 stepCombat(s,{});assert.equal(s.grab,null);assert.equal(b.grabbedBy,null);assert.equal(b.hp,180)
 assert.equal(a.clinchMotion,undefined)
})
test('AI can break a hold and alternates original throws with warned grappling entries',()=>{
 const d=caught(),s=d.combat
 s.fighters[0].attack!.actionId=0 // first-rigger reacts in second window
 let broke=false
 for(let i=0;i<200;i++){const ai=directWithThrows(d,()=>({...NO_INPUT}));if(ai.grab){assert.ok(clinchBreakWindow(s.grab!.frame));broke=true}stepCombat(s,{2:ai})}
 assert.ok(broke);assert.equal(s.events.filter(e=>e.kind==='hit').length,2)
 const x=createThroneDuel();x.phase='fighting';x.enemyGrabCount=1;x.enemyThrowCooldown=0;x.director.stage='guard'
 x.combat.fighters[0].x=140;x.combat.fighters[1].x=180;x.combat.fighters[0].guarding=true
 for(let i=0;i<30;i++)directWithThrows(x,()=>({...NO_INPUT}))
 assert.equal(x.enemyThrow?.clinch,true)
 for(let i=0;i<48;i++)directWithThrows(x,()=>({...NO_INPUT}))
 assert.equal(x.combat.fighters[1].specialBuffer?.move,'throw-lp')
})
test('escape cue outranks opening coaching and release protects against immediate recapture',()=>{
 const d=caught(),s=d.combat
 while(s.grab!.frame<40)stepCombat(s,{})
 assert.match(duelCue(d),/opponent can escape/)
 stepCombat(s,{2:{...NO_INPUT,grab:true}})
 assert.equal(s.grab,null);assert.ok(s.fighters.every(f=>(f.grappleImmunity??0)>0))
 for(let i=0;i<35;i++)stepCombat(s,{0:{...NO_INPUT,grab:i%2===0,down:true}})
 assert.equal(s.events.filter(e=>e.kind==='grab').length,1)
})
test('wall pairs remain in bounds, and escape cues sound once per opportunity',()=>{
 for(const enemy of cast)for(const role of ['hero','enemy'])for(const facing of [-1,1] as const)for(const wall of ['wall','front-wall']){
  const take=rehearseThrow(enemy,role,facing,wall,'grapple')
  assert.equal(take.events.filter(e=>e.kind==='hit').length,3)
  assert.ok(take.frames.every(f=>f.cells.every(c=>c.x>=20&&c.x<=340)))
 }
 const d=caught(),s=d.combat,feedback=new DuelFeedback()
 // Reverse roles in a separate legal enemy entry.
 s.grab=null;for(const f of s.fighters){f.grabbedBy=null;f.attack=null;delete f.clinchMotion}
 s.fighters[0].x=180;s.fighters[1].x=140;s.fighters[1].facing=1
 let cueCount=0
 for(let i=0;i<210;i++){
  stepCombat(s,{2:{...NO_INPUT,grab:i===0,down:true}})
  const sounds=feedback.update(d),grip=s.grab as PilotGrab|null
  if(grip?.clinch&&clinchBreakWindow(grip.frame))cueCount+=sounds.filter(c=>c.name==='guard').length
  if(grip?.clinch&&clinchBreakWindow(grip.frame))assert.match(duelCue(d),/BREAK FREE/)
 }
 assert.equal(cueCount,2)
})
test('three clinch hits grant Hype once, and lethal contact leaves the ending clean',()=>{
 const take=rehearseThrow('curtain-rigger','hero',1,'hit','grapple'),hype=createHype()
 updateHype(hype,take.events,200,0);assert.equal(hype.meter,6)
 const d=caught();d.combat.fighters[1].hp=3
 for(let i=0;i<70;i++)stepThroneDuel(d,{...NO_INPUT})
 assert.equal(d.phase,'victory');assert.equal(d.combat.grab,null)
 assert.ok(d.combat.fighters.every(f=>!f.clinchMotion&&f.grabbedBy===null))
})
