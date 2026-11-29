import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createThroneDuel} from '../src/throne-duel'
import {stepCombat,NO_INPUT,attackBox,type PilotInput} from '../vendor/ruwa/src/combat/runtime'
import {ROYALTY,ROYALTY_PAW,royalRaccoons,royaltyFrame} from '../vendor/ruwa/src/combat/raccoon-royalty'
import {EmpressRoyaltyPresentation,empressArt} from '../src/empress-royalty'
import {combatEventSounds} from '../src/duel-feedback'
import {CurtainSpriteSelector} from '../src/cast-sprites'

function setup(dir:1|-1=1,gap=106,enemy:1|2|3=1){
 const d=createThroneDuel(true,'run');d.phase='fighting';d.encounter=enemy
 const s=d.combat,[h,e]=s.fighters;s.width=400;s.comboSlowdown=0
 h.empressStyle=true;h.artProfile=undefined;h.artRevision=undefined;h.grappleStyle=undefined;h.contextualControls=false
 h.x=dir===1?120:280;h.facing=dir;e.x=h.x+dir*gap;e.facing=-dir as 1|-1
 e.hp=e.maxHp=180;e.grappleStyle=(['curtain-rigger','counterweight-rigger','midnight-marionette'] as const)[enemy-1]
 const art=new EmpressRoyaltyPresentation(),selector=new CurtainSpriteSelector();art.sample(s,h)
 const tick=(input:Partial<PilotInput>={},other:Partial<PilotInput>={})=>{const frozen=s.hitStop>0;stepCombat(s,{[h.id]:{...NO_INPUT,...input},[e.id]:{...NO_INPUT,...other}});return {view:art.sample(s,h,frozen),enemy:selector.sample(d),frozen}}
 return {d,s,h,e,art,tick,move:()=>h.attack?.move}
}
test('Royalty has three real contacts, distinct reactions and 9/11/14 pauses against every cast, both facings',()=>{
 for(const dir of [1,-1] as const)for(const enemy of [1,2,3] as const){
  const t=setup(dir,106,enemy),contacts:any[]=[],seen=new Set<number>();let previous=t.art.sample(t.s,t.h)
  t.tick({down:true,uppercut:true});assert.equal(t.move(),'raccoon-royalty')
  for(let i=0;i<235;i++){
   const r=t.tick();if(r.frozen)assert.deepEqual(r.view,previous);previous=r.view
   const ev=t.s.events.find(e=>e.kind==='hit'&&e.move==='raccoon-royalty'&&!seen.has(e.id));if(!ev)continue;seen.add(ev.id)
   contacts.push({tick:t.h.attack!.frame,pose:royaltyFrame(t.h.attack!.frame),pause:t.s.hitStop,damage:ev.damage})
   assert.equal(t.e.impact!.age,0);assert.ok(r.enemy.clip.startsWith('Hit_'));assert.ok(t.e.stun);assert.ok(attackBox(t.h))
   const raccoon=r.view.raccoons.find(r=>r.id===ev.strike!-1)!
   assert.equal(raccoon.pose,4);assert.equal(raccoon.phase,'contact')
   assert.ok(Math.abs(r.view.origin.x+dir*(raccoon.x+ROYALTY_PAW.x)-ev.x)<8)
   assert.ok(Math.abs(r.view.origin.y+raccoon.y+ROYALTY_PAW.y-ev.y)<8)
  }
  assert.deepEqual(contacts,[{tick:40,pose:4,pause:9,damage:8},{tick:62,pose:5,pause:11,damage:8},{tick:84,pose:6,pause:14,damage:12}])
  assert.equal(t.e.hp,152);assert.equal(t.h.attack,null);assert.equal(previous.raccoons.length,0);assert.equal(previous.pose,0)
  const sounds=combatEventSounds(t.s.events.filter(e=>e.kind==='hit'),400,enemy)
  assert.equal(sounds.filter(s=>s.name==='hit-heavy').length,3)
 }
})
test('Guard/miss never grant follow-ups; every spawned raccoon retreats and held input cannot loop',()=>{
 for(const dir of [1,-1] as const)for(const mode of ['block','miss','held'] as const){
  const t=setup(dir,mode==='miss'?160:106);t.e.stationaryGuard=mode==='block';let retreat=false,maxCount=0
  for(let i=0;i<400;i++){
   const r=t.tick(i===0||mode==='held'?{down:true,uppercut:true}:{},mode==='block'?{x:dir}:{})
   retreat ||=r.view.phase==='retreating';maxCount=Math.max(maxCount,r.view.raccoons.length)
  }
  assert.equal(t.s.events.filter(e=>e.kind==='action'&&e.move==='raccoon-royalty').length,1)
  assert.ok(retreat);assert.ok(maxCount<=3);assert.equal(t.art.sample(t.s,t.h).raccoons.length,0)
  if(mode!=='held'){assert.equal(t.e.hp,180);assert.equal(t.s.events.filter(e=>e.kind==='hit').length,0)}
  if(mode==='block')assert.equal(t.s.events.filter(e=>e.kind==='block').length,1)
 }
})
test('Real startup interruption stops all damage and sends the animals home',()=>{
 const t=setup(1,42);t.tick({down:true,uppercut:true});let interrupted=false,returning=false
 for(let i=0;i<190;i++){
  const attack=!interrupted&&t.h.attack?.frame===24;if(attack)interrupted=true
  const r=t.tick({},attack?{lp:true}:{})
  returning ||=r.view.aborted&&r.view.raccoons.length>0
 }
 assert.ok(t.h.hp<t.h.maxHp);assert.equal(t.e.hp,180);assert.ok(returning);assert.equal(t.art.sample(t.s,t.h).raccoons.length,0)
})
test('Dead, displaced and other-plane targets cannot receive later hits',()=>{
 for(const mode of ['dead','escape','plane'] as const){
  const t=setup();if(mode==='dead')t.e.hp=8;t.tick({down:true,uppercut:true})
  for(let i=0;i<240;i++){
   if(t.h.attack?.frame===50){if(mode==='escape')t.e.x=390;if(mode==='plane')t.e.plane='elsewhere'}
   t.tick()
  }
  assert.equal(t.s.events.filter(e=>e.kind==='hit'&&e.move==='raccoon-royalty').length,1,mode)
  assert.equal(t.art.sample(t.s,t.h).raccoons.length,0)
 }
})
test('Crouch + fresh Space selects Royalty, standing selects Black Heart, and recharge cannot be bypassed',()=>{
 const standing=setup();standing.tick({uppercut:true});assert.equal(standing.move(),'black-heart')
 const t=setup();t.tick({down:true,uppercut:true})
 assert.equal(t.move(),'raccoon-royalty');for(let i=0;i<180;i++)t.tick()
 assert.ok(t.h.royaltyCooldown!>0);t.tick({down:true,uppercut:true});assert.equal(t.h.attack,null)
 for(let i=0;i<100;i++)t.tick();t.tick({down:true,uppercut:true});assert.equal(t.move(),'raccoon-royalty')
 const normal=setup();normal.tick({lp:true});assert.equal(normal.move(),'lp')
})
test('Normal retreat turns before departing, never teleports or grows, and uses all ten authored raccoon poses',()=>{
 const seen=new Set<number>();let maxStep=0
 for(let tick=0;tick<ROYALTY.duration;tick++){
  const now=royalRaccoons(tick),before=royalRaccoons(tick-1);assert.ok(now.length<=3)
  for(const r of now){seen.add(r.pose);const old=before.find(x=>x.id===r.id);if(old)maxStep=Math.max(maxStep,Math.hypot(r.x-old.x,r.y-old.y))}
 }
 assert.equal(seen.size,10);assert.ok(maxStep<10,maxStep+' units per action tick');assert.equal(royalRaccoons(138).length,0)
})
test('Atlas keeps ten distinct drawings per actor, common scales and safe bounds',()=>{
 const packed=JSON.parse(readFileSync('assets/animations/empress-royalty-v1/packing.json','utf8'))
 for(const name of ['empress','raccoon'] as const){
  assert.equal(empressArt.clips[name].length,10);assert.equal(new Set(packed[name].map((p:any)=>p.sha256)).size,10)
  assert.equal(new Set(packed[name].map((p:any)=>p.scale)).size,1)
  for(const p of packed[name]){assert.ok(p.bounds[0]>0&&p.bounds[1]>0&&p.bounds[2]<192&&p.bounds[3]<192);if(name==='empress')assert.ok(Math.abs(p.bounds[3]-168)<=1)}
 }
 assert.equal(empressArt.decodedBytesBeforeMips,3*1024*1024)
})
