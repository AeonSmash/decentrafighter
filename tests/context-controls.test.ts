import test from 'node:test'
import assert from 'node:assert/strict'
import {createThroneDuel,advanceThroneDeadline,pauseThroneDuel} from '../src/throne-duel'
import {stepCombat,NO_INPUT,type PilotInput} from '../vendor/ruwa/src/combat/runtime'
import {canBreakClinch} from '../vendor/ruwa/src/combat/clinch'
import {grappleFrame} from '../src/grapple-art'
import {grappleEscapePrompt,grappleLandmarks,grappleHand} from '../src/grapple-presentation'
import {throwTransform} from '../src/paired-throw-art'
import {combatEventSounds} from '../src/duel-feedback'
import {directWithThrows} from '../src/enemy-throws'

function fixture(facing:1|-1=1,gap=40){
 const d=createThroneDuel(false,'run');d.phase='fighting'
 const s=d.combat,[h,e]=s.fighters;h.x=180;e.x=180+gap*facing;h.facing=facing;e.facing=-facing as 1|-1
 const tick=(hero:Partial<PilotInput>={},enemy:Partial<PilotInput>={})=>stepCombat(s,{0:{...NO_INPUT,...hero},2:{...NO_INPUT,...enemy}})
 const wait=(until:()=>boolean,limit=500)=>{for(let n=0;n<limit&&!until();n++)tick();assert.ok(until(),'condition reached')}
 const catchHold=()=>{for(let n=0;n<50&&!s.grab;n++)tick({x:facing});assert.ok(s.grab?.interactive);wait(()=>s.grab!.interactive!.idle>=12)}
 return {d,s,h,e,tick,wait,catchHold}
}
test('context special selects crouch uppercut or opponent-relative forward palm, away fireball; never a neutral cast',()=>{
 for(const facing of [-1,1] as const)for(const mode of ['crouch','forward','away','neutral']){
  const {h,tick}=fixture(facing,100)
  tick({uppercut:true,down:mode==='crouch',x:mode==='forward'?facing:mode==='away'?-facing:0})
  assert.equal(h.attack?.move,mode==='crouch'?'uppercut-hp':mode==='forward'?'palm-hp':mode==='away'?'fireball-lp':undefined)
 }
 const f=fixture(1,100);f.tick({uppercut:true});f.tick({uppercut:true,down:true});assert.equal(f.h.attack,null)
 f.tick({down:true});f.tick({uppercut:true,down:true});assert.equal(f.s.fighters[0].attack?.move,'uppercut-hp')
})
test('walk-in catch is deliberate and does not replace guard, attacks, jump or recovery',()=>{
 for(const input of [{},{x:-1},{x:1,down:true},{x:1,lp:true},{x:1,jump:true}]){
  const f=fixture();for(let i=0;i<30;i++)f.tick(input);assert.equal(f.s.grab,null)
 }
 for(const state of ['attack','stun','landing','immunity'] as const){
  const f=fixture();if(state==='attack')f.h.attack={move:'hk',frame:0,connected:false,confirmed:false,facing:1,missed:false}
  if(state==='stun')f.h.stun=60;if(state==='landing')f.h.landing=60;if(state==='immunity')f.e.grappleImmunity=60
  for(let i=0;i<20;i++)f.tick({x:1});assert.equal(f.s.grab,null,state)
 }
 const f=fixture();for(let n=0;n<45;n++)f.tick({x:1});assert.ok(f.s.grab?.clinch);assert.equal(f.e.hp,180)
})
test('manual body/head strikes have real contact, matching recoil, one sound and hitstop; no held-button repeat',()=>{
 for(const facing of [-1,1] as const){
  const f=fixture(facing);f.catchHold()
  for(const [index,zone] of (['head','body','head'] as const).entries()){
   f.wait(()=>!!f.s.grab&&!f.s.hitStop&&!f.s.grab.interactive!.strike&&f.s.grab.interactive!.idle>=12)
   const serial=f.s.eventSerial;f.tick({lp:true,down:zone==='body',jump:zone==='head'})
   f.wait(()=>f.s.events.some(e=>e.id>serial&&e.kind==='hit'))
   const hit=f.s.events.find(e=>e.id>serial&&e.kind==='hit')!
   assert.equal(hit.contactZone,zone);assert.equal(hit.strike,index+1);assert.equal(f.s.hitStop,[8,10,12][index])
   assert.equal(grappleFrame(f.h)?.pose,zone==='body'?2:4);assert.equal(grappleFrame(f.e)?.pose,zone==='body'?5:6)
   const a=throwTransform(f.s,f.h),b=throwTransform(f.s,f.e),hand=grappleHand(f.h,zone)
   assert.equal(a.x+facing*hand.x,b.x-facing*grappleLandmarks['curtain-rigger'][zone==='body'?'receiveBody':'receiveHead'])
   assert.equal(combatEventSounds([hit]).length,1)
   const frame=f.h.clinchMotion!.frame;f.tick({lp:true});assert.equal(f.h.clinchMotion!.frame,frame)
  }
  f.wait(()=>!f.s.grab);assert.equal(f.e.hp,162)
 }
 const f=fixture();f.catchHold();for(let i=0;i<160;i++)f.tick({lp:true,down:true});assert.equal(f.s.events.filter(e=>e.kind==='hit').length,1)
})
test('each relative throw chooses the correct landing, stays in bounds and recovers facing the receiver',()=>{
 for(const facing of [-1,1] as const)for(const relative of [-1,1])for(const center of [65,180,295]){
  const f=fixture(facing);f.h.x=center;f.e.x=center+40*facing;f.catchHold();f.tick()
  f.tick({x:facing*relative});f.wait(()=>f.s.events.some(e=>e.kind==='slam'))
  assert.equal(Math.sign(f.e.x-f.h.x),facing*relative)
  assert.ok(f.h.x>=20&&f.h.x<=340&&f.e.x>=20&&f.e.x<=340)
  f.wait(()=>!f.h.attack&&!f.h.landing);assert.equal(f.h.facing,Math.sign(f.e.x-f.h.x))
  assert.equal(f.e.hp,162)
 }
})
test('strikes into throw share an 18 damage ceiling, then protect against regrab',()=>{
 const f=fixture();f.catchHold();f.tick({lp:true,down:true});f.wait(()=>f.s.grab!.hits===1)
 f.wait(()=>!f.s.hitStop&&!f.s.grab!.interactive!.strike&&f.s.grab!.interactive!.idle>=12)
 f.tick({x:-1});f.wait(()=>f.s.events.some(e=>e.kind==='slam'))
 assert.deepEqual(f.s.events.filter(e=>e.kind==='hit').map(e=>e.damage),[5,13]);assert.equal(f.e.hp,162);assert.ok(f.e.grappleImmunity!>0)
})
test('manual hold expires, accepts only legal fresh escapes, and enemy AI uses the exposed decision clock',()=>{
 const timeout=fixture();timeout.catchHold();timeout.wait(()=>!timeout.s.grab);assert.equal(timeout.e.hp,180)
 const f=fixture();f.catchHold();assert.ok(canBreakClinch(f.s.grab!));f.tick({}, {grab:true});assert.equal(f.s.grab,null)
 const ai=fixture();ai.catchHold();let escaped=false
 for(let i=0;i<100&&ai.s.grab;i++){ai.tick({},directWithThrows(ai.d,()=>({...NO_INPUT})));escaped=ai.s.events.some(e=>e.kind==='grapple-break')}
 assert.ok(escaped);assert.equal(ai.e.hp,180)
})
test('pause clears held commands, timeout cleans both paired actors, and cues only invite legal decisions',()=>{
 const f=fixture();f.catchHold();assert.equal(grappleEscapePrompt(f.d)?.mode,'open')
 f.tick({lp:true});assert.equal(grappleEscapePrompt(f.d)?.mode,'prepare')
 f.s.grab!.interactive!.command={direction:1};pauseThroneDuel(f.d,true)
 assert.equal(f.s.grab!.interactive!.command,undefined);assert.equal(grappleEscapePrompt(f.d),null)
 advanceThroneDeadline(f.d,292);assert.equal(f.s.grab,null);assert.equal(f.d.phase,'defeat')
 for(const a of f.s.fighters){assert.equal(a.grabbedBy,null);assert.equal(a.clinchMotion,undefined)}
})
