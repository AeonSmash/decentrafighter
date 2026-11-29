import {unifiedContact} from '../vendor/ruwa/src/combat/unified-tendai-contact'
import {tendaiSpecialPose} from '../vendor/ruwa/src/pilot/special-motion'
import test from 'node:test'
import assert from 'node:assert/strict'
import {rehearseImpact} from '../src/impact-rehearsal'
import {FighterArt,art} from '../src/art'
import {createThroneDuel,duelHero,duelRigger} from '../src/throne-duel'
import {NO_INPUT,stepCombat,attackBox,moveFor,type PilotEvent} from '../vendor/ruwa/src/combat/runtime'
import phoenix from '../vendor/ruwa/data/tendai-phoenix-v1.json'
import {enemyFixture} from '../tools/probe-enemy-styles'
import {CurtainSpriteSelector} from '../src/cast-sprites'

test('Phoenix fourth contact shares its fist, recoil, four distinct sounds and held pose',()=>{
 for(const facing of [1,-1] as const){
  const r=rehearseImpact('uppercut-hp',facing,'hit',true)
  const hits=r.events.filter(e=>e.kind==='hit')
  assert.deepEqual(hits.map(e=>e.damage),[5,5,6,8]);assert.deepEqual(hits.map(e=>e.strike),[1,2,3,4])
  assert.deepEqual(r.frames.flatMap(f=>f.sounds.filter(s=>s.name.startsWith('hit-')).map(s=>s.name)),['hit-uppercut-body','hit-uppercut-chin','hit-heavy','hit-uppercut-finish'])
  for(const [i,hit] of hits.entries()){
   const at=r.frames.findIndex(f=>f.events.some(e=>e.id===hit.id)),frame=r.frames[at]
   assert.equal(frame.hitStop,[8,9,10,13][i]);assert.equal(frame.impact?.id,hit.id)
   for(const held of r.frames.slice(at,at+frame.hitStop)){
    assert.deepEqual(held.pose,frame.pose);assert.deepEqual(held.hero,frame.hero)
    assert.deepEqual(held.enemy,frame.enemy);assert.deepEqual(held.rigger,frame.rigger)
   }
  }
  const fourth=r.frames.find(f=>f.events.some(e=>e.strike===4&&e.kind==='hit'))!
  assert.equal(fourth.pose.clip,'phoenix-rise');assert.equal(fourth.pose.frame,6)
  const end=r.frames.at(-1)!;assert.equal(end.hero.y,0);assert.equal(end.move,'')
 }
})

test('powered art and contact bounds agree; retraction poses cannot cause damage',()=>{
 const d=createThroneDuel(true),h=duelHero(d),selector=new FighterArt()
 assert.equal(art.animations['phoenix-rise'].source,art.animations['uppercut-hp'].source)
 for(const facing of [1,-1] as const){
  h.attack={move:'uppercut-hp',frame:0,empowered:true,connected:false,confirmed:false,facing,missed:false}
  const m=moveFor(h,'uppercut-hp')
  for(let frame=m.startup;frame<m.startup+m.active;frame++){
   h.attack.frame=frame;const pose=selector.sample(h,frame+100*(facing+1))!,box=attackBox(h)
   const special=tendaiSpecialPose(h)!,c=unifiedContact(h,special.profile.frames[special.frame].strike)
   if(!c){assert.equal(box,null);continue}
   assert.ok(box);assert.equal(box.x,h.x+(facing===1?c.near:-c.far));assert.equal(box.y,h.y+c.bottom)
  }
 }
})

test('retreat escapes Phoenix; its blocked landing remains punishable without a refund',()=>{
 for(const facing of [1,-1] as const)for(const mode of ['retreat','punish']){
  const d=createThroneDuel(true),h=duelHero(d),e=duelRigger(d);d.combat.width=2400
  h.x=1200;e.x=h.x+44*facing;h.facing=facing;e.facing=-facing as 1|-1;h.empowerSpecial=true
  const events:PilotEvent[]=[];let serial=0,punished=false,landingSeen=false
  for(let i=0;i<220;i++){
   e.stationaryGuard=mode==='punish'&&i<75
   const away=Math.sign(e.x-h.x),input={...NO_INPUT,x:mode==='retreat'?away:i<75?away:-away}
   if(mode==='punish'&&h.landing){landingSeen=true;input.x=-away;input.lp=true}
   stepCombat(d.combat,{0:{...NO_INPUT,uppercut:i===0},2:input})
   const fresh=d.combat.events.filter(e=>e.id>serial);serial=d.combat.eventSerial;events.push(...fresh)
   if(landingSeen&&fresh.some(e=>e.kind==='hit'&&e.actor===2))punished=true
  }
  if(mode==='retreat')assert.equal(events.filter(e=>e.kind==='hit'&&e.actor===0).length,0)
  else {assert.ok(events.some(e=>e.kind==='block'));assert.ok(punished,'blocked rise must permit a legal landing punish')}
 }
})

test('both underlings and Marionette restart their own recoil for every Phoenix contact',()=>{
 for(const encounter of [1,2,3] as const)for(const facing of [1,-1] as const){
  const d=enemyFixture(encounter),h=duelHero(d),e=duelRigger(d),selector=new CurtainSpriteSelector()
  d.combat.width=2400;h.x=1200;e.x=1200+44*facing;h.facing=facing;e.facing=-facing as 1|-1
  h.empowerSpecial=true;e.attack=null;e.stun=0;e.knockdown=0;e.invulnerable=0
  let serial=d.combat.eventSerial;const impacts:number[]=[]
  for(let i=0;i<160;i++){
   stepCombat(d.combat,{0:{...NO_INPUT,down:i===16,uppercut:i===16},2:NO_INPUT});d.ticks++
   const pose=selector.sample(d)
   for(const event of d.combat.events.filter(ev=>ev.id>serial&&ev.kind==='hit'&&ev.actor===0)){
    impacts.push(event.strike!);assert.equal(e.impact?.id,event.id);assert.equal(e.impact?.age,0)
    assert.ok(pose.clip.startsWith('Hit_'),`${encounter}: ${pose.clip}`)
   }
   serial=d.combat.eventSerial
  }
  assert.deepEqual(impacts,[1,2,3,4])
 }
})
