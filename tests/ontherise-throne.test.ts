import {canBreakClinch} from '../vendor/ruwa/src/combat/clinch'
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createThroneDuel,stepThroneDuel,advanceThroneRunClock,advanceThroneDeadline,duelEnemyVisible} from '../src/throne-duel'
import {NO_INPUT,stepCombat,type PilotInput} from '../vendor/ruwa/src/combat/runtime'
import {configurePlayable} from '../src/playable-fighter'
import {RiseLive,riseSheets} from '../src/ontherise-live'
import {twinCue} from '../vendor/ruwa/src/combat/twin-tempest'
import {DuelFeedback} from '../src/duel-feedback'

function setup(dir:1|-1=1,encounter:1|2|3=1,gap=42){
 const d=createThroneDuel(true,'run',0,'ontherise');d.phase='fighting';d.encounter=encounter
 const s=d.combat,[h,e]=s.fighters;h.x=dir===1?120:240;e.x=h.x+dir*gap;h.facing=dir;e.facing=-dir as 1|-1
 e.grappleStyle=(['curtain-rigger','counterweight-rigger','midnight-marionette'] as const)[encounter-1]
 const art=new RiseLive(),audio=new DuelFeedback()
 const tick=(input:Partial<PilotInput>={},other:Partial<PilotInput>={})=>{stepCombat(s,{0:{...NO_INPUT,...input},2:{...NO_INPUT,...other}});return art.sample(d)!}
 return {d,s,h,e,art,audio,tick}
}
test('live OTR can choose either partner special without changing mode',()=>{
 for(const key of ['uppercut','fireball'] as const)for(const dir of [1,-1] as const){
  const t=setup(dir);let v=t.tick({[key]:true});assert.equal(t.h.attack?.move,key==='uppercut'?'twin-tempest':'double-trouble')
  let contact=0,sounds=0,previous=false
  for(let i=0;i<1000;i++){
   const cue=t.s.twinPair?twinCue(t.s.twinPair):null
   const tap:boolean=!!cue?.open&&!t.s.hitStop&&!t.s.twinPair?.pending&&!previous;previous=tap
   v=t.tick({uppercut:tap});sounds+=t.audio.update(t.d).filter(x=>x.file?.startsWith('tendai-hit')).length
   for(const p of [v.hero,v.partner]){assert.ok(p.path.startsWith('ontherise-'));assert.ok(p.cell.y+p.cell.h<=p.height);assert.ok(Number.isFinite(p.x)&&Number.isFinite(p.y))}
   contact=Math.max(contact,t.s.events.filter(e=>e.kind==='hit'&&e.actor===0).length)
  }
  assert.equal(contact,key==='uppercut'?12:4);assert.equal(sounds,contact);assert.ok(!t.s.twinPair)
  assert.equal(v.partner.facing,-t.h.facing);assert.equal(v.partner.depth,2)
 }
})
test('live OTR holds, strikes and throws all three enemies both ways with identical contact freeze',()=>{
 for(const encounter of [1,2,3] as const)for(const dir of [1,-1] as const){
  const t=setup(dir,encounter);t.tick({grab:true})
  for(let i=0;i<100&&!t.s.grab?.interactive;i++)t.tick()
  assert.ok(t.s.grab?.interactive)
  for(let i=0;i<15;i++)t.tick()
  t.tick({lp:true,presses:['lp']})
  for(let i=0;i<100&&!t.s.hitStop;i++)t.tick()
  const contact=t.art.sample(t.d)!;assert.ok(contact.contact);assert.ok(contact.enemy)
  for(let i=0;i<8;i++)assert.deepEqual(t.tick(),contact)
  for(let i=0;i<100&&(!t.s.grab||!canBreakClinch(t.s.grab)||t.s.hitStop);i++)t.tick()
  assert.ok(t.s.grab&&canBreakClinch(t.s.grab))
  for(let i=0;i<14;i++)t.tick({x:-dir})
  let airborne=false
  for(let i=0;i<160;i++){const v=t.tick();airborne ||= !!v.enemy&&v.enemy.y>15}
  assert.ok(airborne);assert.ok(t.s.events.some(e=>e.kind==='slam'));assert.equal(t.e.grabbedBy,null);assert.equal(t.h.facing,Math.sign(t.e.x-t.h.x))
 }
})
test('incoming enemy throws retain OTR identity and exactly one attached Ganana',()=>{
 for(const encounter of [1,2,3] as const){const t=setup(1,encounter);t.e.specialBuffer={move:'throw-hp',remaining:2,facing:-1};let caught=false
  for(let i=0;i<180;i++){const v=t.tick();caught ||= t.h.grabbedBy!==null;assert.ok(v.hero.path.startsWith('ontherise-'));assert.ok(v.partner);assert.equal(v.enemy,undefined)}
  assert.ok(caught);assert.ok(t.h.hp<140);assert.equal(t.h.grabbedBy,null)
 }
})
test('OTR persists through encounters and optional victory; timeout clears captured partner state',()=>{
 const d=createThroneDuel(false,'run',7,'ontherise');advanceThroneRunClock(d,3);d.combat.fighters[0].hp=101
 for(let i=1;i<=2;i++){d.combat.fighters[1].hp=0;stepThroneDuel(d,{...NO_INPUT});for(let n=0;n<90;n++)stepThroneDuel(d,{...NO_INPUT});assert.equal(d.combat.fighters[0].partnerStyle,'ganana');assert.equal(d.combat.fighters[0].hp,101)}
 assert.equal(d.encounter,3);assert.equal(d.phase,'reveal');assert.equal(duelEnemyVisible(d),false)
 for(let i=0;i<120;i++)stepThroneDuel(d,{...NO_INPUT});assert.equal(duelEnemyVisible(d),true)
 d.combat.fighters[1].hp=0;stepThroneDuel(d,{...NO_INPUT});stepThroneDuel(d,{...NO_INPUT});stepThroneDuel(d,{...NO_INPUT,uppercut:true})
 assert.equal(d.finale?.cast,true);advanceThroneDeadline(d,14);assert.equal(d.phase,'victory')
 const t=setup();t.tick({uppercut:true});for(let i=0;i<50&&!t.s.twinPair;i++)t.tick();assert.ok(t.s.twinPair)
 advanceThroneDeadline(t.d,292);assert.equal(t.d.phase,'defeat');assert.ok(!t.s.twinPair);assert.equal(t.e.grabbedBy,null)
 configurePlayable(t.h,'tendai');assert.equal(t.h.partnerStyle,undefined);assert.equal(t.h.partnerCombo,undefined)
})
test('every OTR atlas is byte identical across editions, including short sheets',()=>{
 assert.ok(Object.values(riseSheets).some(x=>x.height<1024))
 for(const path of Object.keys(riseSheets))assert.deepEqual(readFileSync('public/art/'+path),readFileSync('scene/assets/art/'+path))
})
