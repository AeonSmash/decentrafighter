import test from 'node:test'
import assert from 'node:assert/strict'
import {createHype,updateHype} from '../src/hype'
import {rehearseImpact} from '../src/impact-rehearsal'
import {createThroneDuel,stepThroneDuel,duelHero,duelRigger} from '../src/throne-duel'
import {NO_INPUT,stepCombat,type PilotEvent} from '../vendor/ruwa/src/combat/runtime'
import {DuelFeedback} from '../src/duel-feedback'

const hit=(id:number,actionId:number):PilotEvent=>({id,actionId,frame:id,kind:'hit',actor:0,target:2,move:'lp',damage:6,x:0,y:50})
test('Hype grants once per action, caps rolling gain, and ignores whiffs, damage taken and powered hits',()=>{
 const h=createHype()
 updateHype(h,[hit(1,1),hit(2,1),hit(3,1)],0,0);assert.equal(h.meter,6)
 updateHype(h,[hit(4,2)],1,0,new Set([2]));assert.equal(h.meter,10)
 updateHype(h,[hit(5,3)],59,0);assert.equal(h.meter,10)
 updateHype(h,[hit(6,4)],60,0);assert.equal(h.meter,16)
 updateHype(h,[{...hit(7,5),kind:'miss'},{...hit(8,6),actor:2,target:0},{...hit(9,7),empowered:true}],120,0)
 assert.equal(h.meter,16)
 updateHype(h,[{...hit(10,8),kind:'block',actor:2,target:0},{...hit(11,8),kind:'block',actor:2,target:0}],180,0)
 assert.equal(h.meter,19)
})

test('full Hype banks three casts and never spends on rejected inputs, normals or repeat event sampling',()=>{
 const d=createThroneDuel(true);d.phase='fighting';d.hype.meter=94
 updateHype(d.hype,[hit(1,1)],0,0);assert.equal(d.hype.pips,3);assert.equal(d.hype.meter,0)
 // Start the core event clock after the independent earning fixture.
 d.combat.eventSerial=1;duelHero(d).stun=10;d.director.stage='recover';d.director.ticks=999
 stepThroneDuel(d,{...NO_INPUT,uppercut:true});assert.equal(d.hype.pips,3)
 duelHero(d).stun=0;duelHero(d).specialBuffer=null;duelHero(d).previous={...NO_INPUT}
 stepThroneDuel(d,{...NO_INPUT,lp:true});assert.equal(d.hype.pips,3)
 duelHero(d).attack=null;duelHero(d).previous={...NO_INPUT}
 stepThroneDuel(d,{...NO_INPUT,uppercut:true});assert.equal(d.hype.pips,2);assert.equal(duelHero(d).attack?.empowered,true)
 const receipt=d.combat.events.find(e=>e.kind==='action'&&e.empowered)!
 updateHype(d.hype,[receipt],d.ticks,0);assert.equal(d.hype.pips,2)
 const feedback=new DuelFeedback();assert.equal(feedback.update(d).filter(c=>c.name==='hype-ready').length,1);assert.deepEqual(feedback.update(d),[])
 d.paused=true;const before=JSON.stringify(d.hype);stepThroneDuel(d,NO_INPUT);assert.equal(JSON.stringify(d.hype),before)
 assert.deepEqual(createThroneDuel(true).hype,createHype())
})

test('powered specials retain damage caps and honest hit/block/miss eligibility in both facings',()=>{
 const totals={'uppercut-hp':24,'uppercut-lp':16,'fireball-lp':12,'fireball-hp':19,'palm-lp':13,'palm-hp':22} as const
 for(const move of Object.keys(totals) as (keyof typeof totals)[])for(const facing of [1,-1] as const)for(const scenario of ['hit','guard','whiff']){
  const base=rehearseImpact(move,facing,scenario),power=rehearseImpact(move,facing,scenario,true)
  const bh=base.events.filter(e=>e.kind==='hit'),ph=power.events.filter(e=>e.kind==='hit')
  assert.equal(ph.length,move==='uppercut-hp'&&scenario==='hit'?4:bh.length);assert.equal(ph.reduce((n,e)=>n+(e.damage??0),0),scenario==='hit'?totals[move]:0)
  assert.ok(ph.every(e=>e.empowered&&e.actionId===power.events.find(e=>e.kind==='action')?.id))
  if(move!=='uppercut-hp'){
   assert.deepEqual(power.frames.map(f=>f.hitStop),base.frames.map(f=>f.hitStop))
   assert.deepEqual(power.frames.map(f=>f.hero),base.frames.map(f=>f.hero))
  }
  assert.equal(power.frames.flatMap(f=>f.sounds).filter(c=>c.name==='hype-hit').length,ph.length)
 }
})

test('a released powered projectile owns its charge after the caster starts another move',()=>{
 const d=createThroneDuel(true),h=duelHero(d),enemy=duelRigger(d)
 h.x=50;enemy.x=300;h.empowerSpecial=true
 h.specialBuffer={move:'fireball-lp',facing:1,remaining:6}
 for(let i=0;i<13;i++)stepCombat(d.combat,{0:NO_INPUT,2:NO_INPUT})
 const p=d.combat.projectiles[0];assert.ok(p?.empowered);const actionId=p.actionId
 h.attack=null;h.empowerSpecial=false
 stepCombat(d.combat,{0:{...NO_INPUT,lp:true},2:NO_INPUT})
 for(let i=0;i<70&&!d.combat.events.some(e=>e.kind==='hit'&&e.actionId===actionId);i++)stepCombat(d.combat,{0:NO_INPUT,2:NO_INPUT})
 const event=d.combat.events.find(e=>e.kind==='hit'&&e.actionId===actionId)
 assert.equal(event?.empowered,true);assert.equal(event?.damage,12)
})

test('Hype survives both encounter handoffs; retry clears it',()=>{
 const d=createThroneDuel(true,'run');d.phase='fighting';d.hype.pips=2;d.hype.readySerial=1
 duelRigger(d).hp=0;stepThroneDuel(d,NO_INPUT)
 for(let i=0;i<100;i++)stepThroneDuel(d,NO_INPUT)
 assert.equal(d.encounter,2);assert.equal(d.hype.pips,2)
 d.phase='fighting';duelRigger(d).hp=0;stepThroneDuel(d,NO_INPUT)
 for(let i=0;i<100;i++)stepThroneDuel(d,NO_INPUT)
 assert.equal(d.encounter,3);assert.equal(d.hype.pips,2)
 const before=JSON.stringify(d.hype);for(let i=0;i<10;i++)stepThroneDuel(d,NO_INPUT)
 assert.equal(JSON.stringify(d.hype),before)
 assert.equal(createThroneDuel(true,'run').hype.pips,0)
})

test('three accepted misses spend exactly three charges; the fourth cast is ordinary',()=>{
 const d=createThroneDuel(true),h=duelHero(d),e=duelRigger(d)
 d.phase='fighting';d.hype.pips=3;d.combat.width=2400;h.x=100;e.x=2200;d.director.stage='recover';d.director.ticks=9999
 const actions:PilotEvent[]=[];let serial=0
 for(let i=0;i<650&&actions.length<4;i++){
  const ready=!h.attack&&!h.landing&&!h.stun&&!h.blockStun&&h.y===0
  stepThroneDuel(d,{...NO_INPUT,uppercut:ready&&i%2===0})
  actions.push(...d.combat.events.filter(e=>e.id>serial&&e.kind==='action'&&e.actor===0));serial=d.combat.eventSerial
 }
 assert.equal(actions.length,4);assert.deepEqual(actions.map(e=>!!e.empowered),[true,true,true,false])
 assert.equal(d.hype.pips,0);assert.equal(d.hype.meter,0);assert.equal(e.hp,180)
})

test('an empowered startup can be interrupted and never refunds or fabricates contact',()=>{
 const d=createThroneDuel(true),h=duelHero(d),e=duelRigger(d)
 d.phase='fighting';d.hype.pips=3;h.x=100;e.x=144;e.facing=-1;h.empowerSpecial=true
 const events:PilotEvent[]=[];let serial=0
 for(let i=0;i<65;i++){
  stepCombat(d.combat,{0:{...NO_INPUT,uppercut:i===0},2:{...NO_INPUT,lp:i===0}})
  updateHype(d.hype,d.combat.events,i,0)
  events.push(...d.combat.events.filter(e=>e.id>serial));serial=d.combat.eventSerial
 }
 assert.equal(d.hype.pips,2);assert.ok(events.some(e=>e.kind==='hit'&&e.actor===2))
 assert.equal(events.filter(e=>e.kind==='hit'&&e.actor===0).length,0);assert.equal(e.hp,180)
})
