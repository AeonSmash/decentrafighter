import {unifiedTendaiContacts} from '../vendor/ruwa/src/combat/unified-tendai-contact'
import test from 'node:test'
import assert from 'node:assert/strict'
import {createThroneDuel,advanceThroneDeadline,pauseThroneDuel,stepThroneDuel} from '../src/throne-duel'
import {stepCombat,NO_INPUT,type PilotInput} from '../vendor/ruwa/src/combat/runtime'
import {DESCENT_HITS,DESCENT_HANDS,DESCENT_CHESTS,descentEligible,descentPose} from '../vendor/ruwa/src/combat/descent'
import {descentFrame,descentPrompt} from '../src/descent-art'
import {combatEventSounds} from '../src/duel-feedback'
import {updateHype,createHype} from '../src/hype'

function fixture(facing:1|-1=1,powered=false,x=160){
 const d=createThroneDuel(false,'run');d.phase='fighting'
 const s=d.combat,[a,b]=s.fighters;a.x=x;b.x=x+45*facing;a.facing=facing;b.facing=-facing as 1|-1;a.empowerSpecial=powered
 const tick=(input:Partial<PilotInput>={},enemy:Partial<PilotInput>={})=>stepCombat(s,{0:{...NO_INPUT,...input},2:{...NO_INPUT,...enemy}})
 const wait=(condition:()=>boolean,limit=450)=>{for(let i=0;i<limit&&!condition();i++)tick();assert.ok(condition(),'condition reached')}
 const launch=()=>{tick({down:true,uppercut:true});wait(()=>!!s.descentWindow&&!s.hitStop)}
 const start=()=>{launch();tick();tick({uppercut:true});assert.ok(s.descent)}
 return {d,s,a,b,tick,wait,launch,start}
}
test('confirmed launch accepts only a released, fresh airborne special; held/early/crouched/missed/blocked inputs never trigger',()=>{
 const f=fixture();f.launch();assert.equal(descentPrompt(f.d)?.mode,'open');f.tick({down:true,uppercut:true});assert.equal(f.s.descent,undefined)
 f.tick({uppercut:true});assert.equal(f.s.descent,undefined);f.tick();f.tick({uppercut:true});assert.ok(f.s.descent)
 const held=fixture();for(let i=0;i<200;i++)held.tick({down:i<55,uppercut:true});assert.equal(held.s.descent,undefined);assert.equal(held.s.events.filter(e=>e.descent).length,0)
 const early=fixture();early.tick({down:true,uppercut:true});early.wait(()=>!!early.s.descentWindow);early.tick({uppercut:true});while(early.s.hitStop)early.tick({uppercut:true});early.tick({uppercut:true});assert.equal(early.s.descent,undefined)
 for(const type of ['miss','block']){const g=fixture();if(type==='miss')g.b.x=310;for(let i=0;i<160;i++)g.tick({down:i===0,uppercut:i===0},{x:type==='block'?1:0});assert.equal(g.s.descentWindow,undefined);assert.equal(g.s.descent,undefined);assert.equal(g.b.hp,180)}
 const expired=fixture();expired.launch();expired.wait(()=>!expired.s.descentWindow);expired.tick({uppercut:true});assert.equal(expired.s.descent,undefined)
})
test('all cast receivers, both facings and powered launches get exactly three air contacts and one ground punch, with matched art/pause/sound',()=>{
 for(const style of ['curtain-rigger','counterweight-rigger','midnight-marionette'] as const)for(const dir of [-1,1] as const)for(const powered of [false,true]){
  const f=fixture(dir,powered,180);f.b.grappleStyle=style;f.start();let serial=f.s.eventSerial,count=0
  while(f.s.descent){
   const previousPose=descentFrame(f.b)?.pose
   f.tick()
   for(const hit of f.s.events.filter(e=>e.id>serial&&e.descent&&e.kind==='hit')){
    const i=hit.strike!-1;assert.equal(f.s.descent!.frame,DESCENT_HITS[i]);assert.equal(f.s.hitStop,[8,9,10,14][i]);assert.equal(descentFrame(f.a)?.pose,[1,3,5,7][i]);assert.equal(hit.damage,[3,3,4,6][i]);assert.equal(combatEventSounds([hit]).filter(e=>e.name!=='hype-hit').length,1)
    const hand=unifiedTendaiContacts.descentHands[i],chest=DESCENT_CHESTS[style][descentPose(f.b.descentMotion!)]
    assert.ok(Math.abs(f.a.x+dir*hand.x-(f.b.x-dir*chest.x))<.01)
    assert.ok(Math.abs(f.a.y+hand.y-(f.b.y+chest.y))<(i===3?3.01:.01),`${style} hit ${i} vertical contact`)
    assert.equal(f.b.impact?.id,hit.id);assert.equal(f.b.impact?.age,0)
    assert.notEqual(descentFrame(f.b)?.pose,previousPose,'each contact starts a fresh receiver recoil pose')
    if(i<3)assert.ok(f.b.y>0);else assert.equal(f.b.y,0)
    const snapshot=[f.a.x,f.a.y,f.b.x,f.b.y,f.a.descentMotion!.frame]
    f.tick();assert.deepEqual([f.a.x,f.a.y,f.b.x,f.b.y,f.a.descentMotion!.frame],snapshot)
    count++
   }
   serial=f.s.eventSerial
  }
  assert.equal(count,4);assert.equal(f.b.hp,180-(powered?24:20)-16);assert.equal(f.b.grabbedBy,null)
  assert.equal(f.a.facing,Math.sign(f.b.x-f.a.x));assert.equal(f.a.descentMotion,undefined);assert.ok(f.a.landing>0)
  assert.ok(f.s.events.some(e=>e.descent&&e.kind==='jump'));assert.ok(f.s.events.some(e=>e.descent&&e.kind==='land'))
  const h=createHype();updateHype(h,f.s.events,100,0);assert.equal(h.meter,powered?0:6,'follow-up reuses accepted action receipt')
 }
})

test('late follow-up remains airborne and accepts near the end of the wider cue, in both facings and power states',()=>{
 for(const dir of [-1,1] as const)for(const powered of [false,true]){
  const f=fixture(dir,powered,180);f.launch()
  while((f.s.descentWindow?.age??-1)<40){assert.ok(f.s.descentWindow,'confirm must not end early on landing');f.tick()}
  assert.ok(descentEligible(f.s));assert.equal(descentPrompt(f.d,false,true)?.key,'SPACE')
  assert.equal(descentPrompt(f.d)?.mode,'open');assert.ok(f.a.y>8&&f.b.y>8)
  f.tick({uppercut:true});assert.ok(f.s.descent,'late fresh press accepted')
 }
})
test('near either wall, paired travel stays inside arena and recovers facing opponent',()=>{
 for(const [x,dir] of [[22,1],[338,-1],[290,1],[70,-1]] as const){const f=fixture(dir,false,x);f.start();while(f.s.descent){f.tick();for(const a of f.s.fighters)assert.ok(a.x>=20&&a.x<=340)}assert.equal(f.a.facing,dir)}
})
test('lethal follow-up stops damage but finishes the descent and jump-off before encounter transition',()=>{
 const f=fixture();f.start();f.b.hp=2
 f.wait(()=>!!f.s.descent&&f.s.descent.frame>=6);assert.equal(descentPrompt(f.d),null,'large cue clears before contact instead of covering airborne fighters')
 f.wait(()=>f.b.hp===0);assert.ok(f.s.descent);assert.equal(f.s.events.filter(e=>e.descent&&e.kind==='hit').length,1)
 f.wait(()=>!f.s.descent);assert.equal(f.s.events.filter(e=>e.descent&&e.kind==='hit').length,1);assert.equal(f.b.grabbedBy,null)
 const live=fixture();live.start();live.b.hp=2
 for(let i=0;i<260&&live.d.phase==='fighting';i++){stepThroneDuel(live.d,{...NO_INPUT});if(live.s.descent)assert.equal(live.d.phase,'fighting')}
 assert.equal(live.d.phase,'transition');assert.equal(live.s.descent,undefined)
})
test('incoming projectile interrupts the attacker, pause hides cue, and expiry releases every paired field',()=>{
 const f=fixture();f.start();f.s.projectiles.push({id:1,owner:f.b.id,move:'fireball-lp',x:f.a.x,y:f.a.y+45,vx:0,width:30,height:40,life:30})
 f.tick();assert.equal(f.s.descent,undefined);assert.equal(f.b.grabbedBy,null);assert.ok(f.a.hp<140)
 const paused=fixture();paused.launch();pauseThroneDuel(paused.d,true);assert.equal(descentPrompt(paused.d),null);assert.equal(paused.s.descentWindow!.released,false)
 const expiry=fixture();expiry.start();advanceThroneDeadline(expiry.d,292);assert.equal(expiry.d.phase,'defeat');assert.equal(expiry.s.descent,undefined);assert.equal(expiry.s.descentWindow,undefined);for(const a of expiry.s.fighters){assert.equal(a.descentMotion,undefined);assert.equal(a.grabbedBy,null);assert.equal(a.y,0)}
})
