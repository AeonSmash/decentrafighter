import test from 'node:test'
import assert from 'node:assert/strict'
import {createThroneDuel} from '../src/throne-duel'
import {stepCombat,NO_INPUT,attackBox,type PilotInput} from '../vendor/ruwa/src/combat/runtime'
import contacts from '../vendor/ruwa/data/shared-kick-contacts.json'
import type {PlayableFighter} from '../src/playable-fighter'
const roster:PlayableFighter[]=['tendai','ember-dwarf','ontherise','chrono-t','empress-trash']
function fixture(fighter:PlayableFighter,facing:1|-1=1,gap=40){
 const d=createThroneDuel(false,'run',0,fighter);d.phase='fighting';const s=d.combat,[h,e]=s.fighters
 h.x=180;e.x=180+gap*facing;h.facing=facing;e.facing=-facing as 1|-1
 const tick=(i:Partial<PilotInput>={})=>stepCombat(s,{0:{...NO_INPUT,...i},2:{...NO_INPUT}})
 const until=(f:()=>boolean,n=300)=>{for(let i=0;i<n&&!f();i++)tick();assert.ok(f(),fighter+' condition reached')}
 return {d,s,h,e,tick,until}
}
for(const name of roster)for(const facing of [-1,1] as const){
 test(`${name} ${facing}: directional Space is roundhouse/grab, not legacy special`,()=>{
  const f=fixture(name,facing,90);f.tick({uppercut:true,x:-facing});assert.equal(f.h.attack?.move,'hk')
  for(let n=0;n<90;n++)f.tick({uppercut:true,x:-facing})
  assert.equal(f.s.events.filter(e=>e.kind==='action').length,1,'held Space never repeats')
  const g=fixture(name,facing);g.tick({uppercut:true,x:facing});g.until(()=>!!g.s.grab?.interactive)
  assert.equal(g.s.grab?.attacker,0)
 })
 test(`${name} ${facing}: jump then fresh Space makes one air kick`,()=>{
  const f=fixture(name,facing,100);f.tick({jump:true});for(let n=0;n<5;n++)f.tick();assert.ok(f.h.y>0)
  f.tick({uppercut:true});assert.equal(f.h.attack?.move,name==='empress-trash'?'air-lk':'air-hk')
  assert.equal(f.h.airAttackUsed,true);const id=f.h.attack?.actionId
  for(let n=0;n<5;n++)f.tick({uppercut:true});assert.equal(f.h.attack?.actionId,id)
  f.until(()=>f.h.y===0&&!f.h.attack);assert.ok(f.h.hp>0)
 })
 for(const direction of [-1,1])test(`${name} ${facing}: grab then throw ${direction}`,()=>{
  const f=fixture(name,facing);f.tick({uppercut:true,x:facing});f.until(()=>!!f.s.grab?.interactive&&f.s.grab.interactive.idle>=12)
  f.tick();f.tick({x:direction});f.until(()=>f.s.events.some(e=>e.kind==='slam'))
  assert.equal(Math.sign(f.e.x-f.h.x),direction)
  assert.ok(f.e.hp<f.e.maxHp);assert.ok(f.s.events.some(e=>e.kind==='hit'))
  f.until(()=>!f.s.grab);assert.equal(f.e.grabbedBy,null)
 })
}
test('directional 3 preserves every former directional special and cooldown cannot fall back to another move',()=>{
 const moves={'ember-dwarf':['dwarf-breath','dwarf-ram'],'ontherise':['hypnosis','prism-rush'],'chrono-t':['chrono-stop','chrono-warp'],'empress-trash':['glitch-queen','rainbow-riot']} as const
 for(const [name,pair] of Object.entries(moves))for(const facing of [-1,1] as const)for(const [i,dir] of [-1,1].entries()){
  const f=fixture(name as PlayableFighter,facing,100);f.tick({fireball:true,x:facing*dir});assert.equal(f.h.attack?.move,pair[i])
  f.until(()=>!f.h.attack);f.tick();if(name==='chrono-t')f.h.chronoCooldowns={...f.h.chronoCooldowns,[pair[i]]:300};f.tick({fireball:true,x:f.h.facing*dir});assert.equal(f.h.attack,null,'recharging special must not cast another special')
 }
})

test('new flying kicks make one measured, paused contact and respect standing guard and range',()=>{
 const cases=[['ontherise',31,'ontherise-air'],['ember-dwarf',12,'dwarf-air'],['empress-trash',19,'empress-air']] as const
 for(const [name,delay,clip] of cases)for(const facing of [-1,1] as const)for(const style of ['curtain-rigger','counterweight-rigger','midnight-marionette'] as const)for(const mode of ['hit','block','miss']){
  const f=fixture(name,facing,mode==='miss'?150:60);f.e.grappleStyle=style;f.e.stationaryGuard=mode==='block'
  let contact=false
  for(let i=0;i<110;i++){
   stepCombat(f.s,{0:{...NO_INPUT,jump:i===0,uppercut:i===delay},2:{...NO_INPUT,x:mode==='block'?facing:0}})
   const ev=f.s.events.find(e=>e.actor===0&&(e.kind==='hit'||e.kind==='block'))
   if(ev&&!contact){contact=true;assert.equal(ev.kind,mode==='block'?'block':'hit');assert.ok(f.s.hitStop>0)
    const b=attackBox(f.h)!;assert.ok(b);assert.ok(Math.abs(b.x+b.width/2-f.h.x-facing*contacts[clip].x)<.01)
    assert.equal(f.e.impact?.age,0)
   }
  }
  assert.equal(contact,mode!=='miss',`${name} ${facing} ${style} ${mode}`)
  assert.ok(f.s.events.filter(e=>e.actor===0&&e.kind==='hit').length<=1);assert.equal(f.h.y,0)
 }
})
