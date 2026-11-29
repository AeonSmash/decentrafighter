import test from 'node:test'
import assert from 'node:assert/strict'
import {createCombat,stepCombat,NO_INPUT,type PilotInput,type PilotFighter} from '../vendor/ruwa/src/combat/runtime'
import {configurePlayable} from '../src/playable-fighter'
import {dwarfPose,dwarfArt} from '../src/dwarf-fighter-art'
import {createThroneDuel,stepThroneDuel,advanceThroneDeadline} from '../src/throne-duel'
import {duelEffects,combatEventSounds} from '../src/duel-feedback'
import {updateFireReactions} from '../src/fire-reaction'
const styles=['curtain-rigger','counterweight-rigger','midnight-marionette'] as const
function setup(gap=44,dir:1|-1=1,style:typeof styles[number]='curtain-rigger'){
 const s=createCombat([{id:0,character:'ember-dwarf',team:0,x:180,hp:140},{id:2,character:'tendai',presentation:'training',team:1,x:180+dir*gap,hp:240}],{width:500,comboSlowdown:0})
 const [h,e]=s.fighters;configurePlayable(h,'ember-dwarf');e.grappleStyle=style;h.facing=dir;e.facing=-dir as 1|-1
 const tick=(i:Partial<PilotInput>={},j:Partial<PilotInput>={})=>stepCombat(s,{0:{...NO_INPUT,...i},2:{...NO_INPUT,...j}})
 return {s,h,e,tick}
}
test('bottle plant, one kick receipt, independent burning launch and facing-safe landing: all costumes, both directions',()=>{
 for(const style of styles)for(const dir of [1,-1] as const){
  const {s,h,e,tick}=setup(44,dir,style);tick({down:true,uppercut:true})
  const poses=new Set<number>();let held=false,air=false,freeze=false
  for(let i=0;i<180;i++){
   if(h.attack?.move==='dwarf-furnace')poses.add(dwarfPose(h).frame)
   held ||= e.grabbedBy===h.id;air ||= e.y>20
   if(s.hitStop&&s.furnace){const t=s.furnace.frame;tick();assert.equal(s.furnace?.frame,t);freeze=true}else tick()
  }
  assert.ok(held&&air&&freeze,style);assert.equal(e.hp,212);assert.equal(poses.size,10)
  assert.equal(s.events.filter(e=>e.kind==='hit'&&e.move==='dwarf-furnace').length,1)
  assert.equal(s.furnace,undefined);assert.equal(e.grabbedBy,null);assert.equal(h.furnaceMotion,undefined)
  assert.equal(h.y,0);assert.equal(h.facing,Math.sign(e.x-h.x));assert.ok(h.furnaceCooldown!>0)
  tick({down:true,uppercut:true});assert.notEqual(h.attack?.move,'dwarf-furnace')
 }
})
test('windup can be guarded, evaded, interrupted; cooldown and neutral input never queue repeated plants',()=>{
 for(const mode of ['block','miss','jump','interrupt'] as const){
  const {s,h,e,tick}=setup(mode==='miss'?160:44)
  tick({down:true,uppercut:true},mode==='jump'?{jump:true}:{})
  for(let i=0;i<130;i++)tick({down:true,uppercut:true},mode==='block'?{x:1}:mode==='interrupt'&&i===0?{lp:true}:{})
  assert.equal(s.events.filter(e=>e.kind==='hit'&&e.move==='dwarf-furnace').length,0,mode)
  assert.equal(e.hp,240,mode);assert.equal(s.furnace,undefined);assert.equal(e.grabbedBy,null)
 }
})
test('contextual directional Space aliases retain original specials and fresh press rules',()=>{
 for(const character of ['tendai','ember-dwarf'] as const)for(const dir of [1,-1] as const)for(const relative of [1,-1]){
  const {h,tick}=setup(150,dir);configurePlayable(h,character)
  tick({x:dir*relative,uppercut:true})
  assert.equal(h.attack?.move,character==='tendai'?(relative===1?'palm-hp':'fireball-lp'):(relative===1?'dwarf-ram':'dwarf-breath'))
 }
})
test('lethal grounded and airborne blows launch once and land before encounter replacement',()=>{
 for(const airborne of [false,true]){
  const d=createThroneDuel(true,'run',0,'ember-dwarf');d.phase='fighting';d.combat.comboSlowdown=0
  const [h,e]=d.combat.fighters;h.x=100;e.x=145;e.hp=1;d.director.stage='recover';d.director.ticks=9999
  if(airborne){e.y=10;e.vy=0}
  stepThroneDuel(d,{...NO_INPUT,lp:true});let launched=false,landed=false,firstTransition=false,max=0
  for(let i=0;i<200&&d.encounter===1;i++){
   max=Math.max(max,e.y);if(e.hp===0&&e.y>20)launched=true
   if(launched&&e.y===0)landed=true
   if(String(d.phase)==='transition')firstTransition=true
   stepThroneDuel(d,{...NO_INPUT})
  }
  assert.ok(launched&&landed&&firstTransition);assert.ok(max>80);assert.equal(d.encounter,2)
  assert.equal(d.combat.events.filter(x=>x.target===e.id&&x.kind==='hit').length,0,'new encounter resets receipts')
 }
})
test('new fire artwork and sounds follow real receipts without increasing 32-slot effect pool',()=>{
 const d=createThroneDuel(true,'run',0,'ember-dwarf');const {s,tick}=setup();d.combat=s;d.phase='fighting'
 tick({down:true,uppercut:true});let burned=false,burst=false,planted=false
 for(let i=0;i<130;i++){
  const frozen=s.hitStop>0;tick();updateFireReactions(d,frozen)
  const fx=duelEffects(d);assert.ok(fx.length<=32);assert.ok(fx.every(e=>Number.isFinite(e.x)&&Number.isFinite(e.y)))
  burned ||= !!d.burns?.length;burst ||= fx.some(f=>f.tile!==undefined&&f.tile>=4&&f.tile<8);planted ||= !!s.furnace&&!s.furnace.released
 }
 const cues=combatEventSounds(s.events,500,1,true)
 assert.ok(burned&&burst&&planted);assert.equal(cues.filter(c=>c.name==='fire-bottle-burst').length,1);assert.equal(cues.filter(c=>c.name==='fire-bottle-plant').length,1)
 assert.equal(dwarfArt.animations['pocket-furnace'].frames.length,10)
})
test('timeout and interruption release both actors; held Space cannot restart a plant after cooldown',()=>{
 for(const stop of ['timeout','interrupt'] as const){
  const d=createThroneDuel(true,'run',0,'ember-dwarf'),f=setup();d.combat=f.s;d.phase='fighting'
  f.tick({down:true,uppercut:true});for(let i=0;i<45&&!f.s.furnace;i++)f.tick()
  assert.ok(f.s.furnace)
  if(stop==='timeout')advanceThroneDeadline(d,300)
  else {f.h.attack=null;f.h.stun=12;for(let i=0;i<8;i++)f.tick()}
  assert.equal(f.s.furnace,undefined);assert.equal(f.e.grabbedBy,null);assert.equal(f.h.furnaceMotion,undefined);assert.equal(f.e.furnaceMotion,undefined)
 }
 const f=setup();for(let i=0;i<430;i++)f.tick({down:true,uppercut:true})
 assert.equal(f.s.events.filter(e=>e.kind==='action'&&e.move==='dwarf-furnace').length,1)
})
test('Molotov victims stay in knockdown through the full burning flight and land before getting up',()=>{
 const {h,e,tick,s}=setup(150);tick({palm:true});let airborne=false,landed=false
 for(let i=0;i<150;i++){
  tick();if(e.y>1&&e.lastAttacker===h.id){airborne=true;assert.ok(e.knockdown>0&&e.stun>0)}
  if(airborne&&e.y===0)landed=true
 }
 assert.ok(airborne&&landed);assert.equal(e.hp,218);assert.equal(s.events.filter(x=>x.kind==='ground-impact'&&x.actor===e.id).length,1)
})
