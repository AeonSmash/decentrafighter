import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createThroneDuel} from '../src/throne-duel'
import {stepCombat,NO_INPUT,type PilotInput} from '../vendor/ruwa/src/combat/runtime'
import {ROYAL_DISPOSAL as MOVE} from '../vendor/ruwa/src/combat/royal-disposal'
import {EmpressDisposalPresentation} from '../src/empress-disposal'
import {combatEventSounds} from '../src/duel-feedback'
function setup(dir:1|-1=1,enemy:1|2|3=1,gap=44,wall=false){
 const d=createThroneDuel(true,'run'),s=d.combat,[h,e]=s.fighters;s.comboSlowdown=0;s.width=360;d.encounter=enemy;d.phase='fighting'
 h.empressStyle=true;h.artProfile=undefined;h.artRevision=undefined;h.grappleStyle=undefined;h.contextualControls=false
 h.x=dir===1?(wall?20:110):(wall?340:250);h.facing=dir;e.x=h.x+dir*gap;e.facing=-dir as 1|-1;e.hp=e.maxHp=180
 e.grappleStyle=(['curtain-rigger','counterweight-rigger','midnight-marionette'] as const)[enemy-1]
 const art=new EmpressDisposalPresentation()
 const tick=(input:Partial<PilotInput>={},enemy:Partial<PilotInput>={})=>{const frozen=s.hitStop>0;stepCombat(s,{[h.id]:{...NO_INPUT,...input},[e.id]:{...NO_INPUT,...enemy}});return {view:art.sample(s,h,frozen),frozen}}
 return {s,h,e,art,tick}
}
test('Royal Disposal grabs every cast in both facings, presents ten poses, lands once and holds a heavy impact',()=>{
 for(const dir of [1,-1] as const)for(const enemy of [1,2,3] as const)for(const wall of [false,true]){
  const t=setup(dir,enemy,44,wall),poses=new Set<number>();let previous:any,contact=false,bin=false
  for(let i=0;i<190;i++){
   const r=t.tick({grab:i===0});if(r.frozen)assert.deepEqual(r.view,previous);previous=r.view
   if(r.view){poses.add(r.view.pose);bin||=!!r.view.dumpster}
   if(r.view?.receiver){assert.ok(Number.isFinite(r.view.receiver.x));assert.ok(Number.isFinite(r.view.receiver.y))}
   if(!contact&&t.s.events.some(e=>e.kind==='slam')){contact=true;assert.equal(t.s.hitStop,MOVE.hitPause);assert.equal(r.view?.pose,7);assert.equal(r.view?.dumpster?.pose,5);assert.equal(t.e.reaction?.source,'throw');assert.equal(t.e.impact?.age,0)}
   assert.ok(t.h.x>=20&&t.h.x<=340&&t.e.x>=20&&t.e.x<=340)
  }
  assert.ok(contact&&bin);assert.equal(poses.size,10);assert.equal(t.e.hp,180-MOVE.damage);assert.equal(t.s.grab,null);assert.equal(t.e.grabbedBy,null);assert.equal(previous,undefined);assert.equal(t.h.facing,-dir)
  const hits=t.s.events.filter(e=>e.kind==='hit'&&e.actor===0);assert.equal(hits.length,1);assert.equal(hits[0].damage,MOVE.damage)
  const cues=combatEventSounds(t.s.events,360,enemy,false,false,false,true);assert.equal(cues.filter(c=>c.name==='hit-heavy').length,1);assert.equal(cues.filter(c=>c.name==='land').length,1)
 }
})
test('Grab bypasses guard but misses spacing/jump and loses to an earlier jab, with no phantom dumpster or damage',()=>{
 for(const mode of ['guard','miss','jump','interrupt'] as const){
  const t=setup(1,1,mode==='miss'?160:44);t.e.stationaryGuard=mode==='guard';let bin=false
  for(let i=0;i<180;i++){const r=t.tick({grab:i===0},mode==='guard'?{x:1}:i===0?mode==='jump'?{jump:true}:mode==='interrupt'?{lp:true}:{}:{});bin||=!!r.view?.dumpster}
  assert.equal(t.s.events.some(e=>e.kind==='hit'&&e.actor===0),mode==='guard');assert.equal(bin,mode==='guard')
  assert.equal(t.e.hp,mode==='guard'?156:180);assert.equal(t.s.grab,null);if(mode==='interrupt')assert.ok(t.h.hp<t.h.maxHp)
 }
})
test('Held Shift does not repeat, KO settles, and interrupted lift clears both actors and the dumpster',()=>{
 for(const mode of ['held','ko','interrupted-lift'] as const){
  const t=setup();if(mode==='ko')t.e.hp=10
  for(let i=0;i<220;i++){
   if(mode==='interrupted-lift'&&i===35){t.h.attack=null;t.h.stun=12}
   const r=t.tick({grab:i===0||mode==='held'})
   if(mode==='interrupted-lift'&&i>36)assert.equal(r.view?.dumpster,undefined)
  }
  assert.equal(t.s.grab,null);assert.equal(t.e.grabbedBy,null);assert.equal(t.h.throwMotion,undefined)
  assert.equal(t.s.events.filter(e=>e.kind==='action'&&e.actor===0).length,1)
  assert.equal(t.s.events.filter(e=>e.kind==='hit'&&e.actor===0).length,mode==='interrupted-lift'?0:1)
  if(mode==='ko'){assert.equal(t.e.hp,0);assert.equal(t.e.y,0)}
 }
})
test('Twenty distinct authored drawings have uniform per-sheet scale, transparent gutters and measured hand anchors',()=>{
 const packed=JSON.parse(readFileSync('assets/animations/empress-disposal-v1/packing.json','utf8'))
 for(const frames of Object.values(packed) as any[][]){assert.equal(frames.length,10);assert.equal(new Set(frames.map(f=>f.sha256)).size,10);assert.equal(new Set(frames.map(f=>f.scale)).size,1);for(const f of frames)assert.ok(f.bounds[0]>0&&f.bounds[1]>0&&f.bounds[2]<192&&f.bounds[3]<192)}
 for(const f of packed.empress)assert.equal(f.sourceGrip.length,2)
})
test('Tip range is exact, air grabs are rejected and recovery cannot be cancelled by ordinary attacks',()=>{
 for(const dir of [1,-1] as const)for(const gap of [48,49]){
  const t=setup(dir,1,gap)
  for(let i=0;i<150;i++)t.tick({grab:i===0,lp:i===85})
  assert.equal(t.s.events.filter(e=>e.kind==='grab').length,gap===48?1:0)
  if(gap===48)assert.equal(t.s.events.filter(e=>e.kind==='action'&&e.move==='lp').length,0)
 }
 const t=setup();t.h.y=25;t.h.vy=150;t.tick({grab:true});assert.equal(t.h.attack,null)
})
