import test from 'node:test'
import assert from 'node:assert/strict'
import {createCombat,stepCombat,NO_INPUT,moveFor,type PilotInput} from '../vendor/ruwa/src/combat/runtime'
import {configurePlayable} from '../src/playable-fighter'
import {dwarfPose,dwarfArt} from '../src/dwarf-fighter-art'
import {createThroneDuel,advanceThroneDeadline} from '../src/throne-duel'
import {duelEffects,combatEventSounds} from '../src/duel-feedback'
import {dwarfChainCue} from '../src/dwarf-chain-presentation'
import {updateFireReactions,fireReactionEffects} from '../src/fire-reaction'
import {fireProjectileEffects} from '../src/fire-projectiles'
const styles=['curtain-rigger','counterweight-rigger','midnight-marionette'] as const
function fixture(gap=40,dir:1|-1=1,style:typeof styles[number]='curtain-rigger'){
 const s=createCombat([{id:0,character:'ember-dwarf',team:0,x:200,hp:140},{id:2,character:'tendai',presentation:'training',team:1,x:200+dir*gap,hp:300}],{width:600,comboSlowdown:0,inputBufferTicks:6})
 const [h,e]=s.fighters;configurePlayable(h,'ember-dwarf');e.grappleStyle=style;h.facing=dir;e.facing=-dir as 1|-1
 const tick=(i:Partial<PilotInput>={},j:Partial<PilotInput>={})=>stepCombat(s,{0:{...NO_INPUT,...i},2:{...NO_INPUT,...j}})
 return {s,h,e,tick}
}
test('distinct contextual commands, ten drawings and mirrored contact outcomes',()=>{
 for(const dir of [1,-1] as const)for(const [relative,move,clip,gap] of [[0,'dwarf-call','brawlers-call',40],[1,'dwarf-ram','cinder-ram',100],[-1,'dwarf-breath','backdraft',105]] as const){
  const {s,h,e,tick}=fixture(gap,dir);tick({x:relative*dir,...(relative?{fireball:true}:{uppercut:true})});assert.equal(h.attack?.move,move)
  const frames=new Set<number>();for(let i=0;i<150;i++){if(h.attack?.move===move)frames.add(dwarfPose(h).frame);tick()}
  assert.equal(frames.size,10,clip);assert.equal(dwarfArt.animations[clip].frames.length,10)
  assert.ok(e.hp<300,move);assert.equal(s.events.filter(e=>e.kind==='hit'&&e.move===move).length,1)
  assert.equal(h.y,0);assert.equal(h.facing,Math.sign(e.x-h.x));assert.ok(h.chainCooldown||h.ramCooldown||h.breathCooldown)
 }
})
test('opener can miss, be blocked, be interrupted and cannot loop by holding Space',()=>{
 for(const mode of ['miss','block','interrupt','hold'] as const){
  const {s,h,e,tick}=fixture(mode==='miss'?180:40);tick({uppercut:true},mode==='block'?{x:1}:{})
  for(let i=0;i<160;i++)tick({uppercut:true},mode==='block'?{x:1}:mode==='interrupt'&&i===0?{lp:true}:{})
  assert.equal(s.events.filter(e=>e.kind==='action'&&e.move==='dwarf-call').length,1)
  if(mode!=='hold'){assert.equal(e.hp,300,mode);assert.equal(h.dwarfChain,undefined)}
  else {assert.equal(e.hp,292);assert.equal(h.dwarfChain,undefined);assert.equal(e.stun,0)}
 }
})
test('six alternating confirmed attacks chain with real pause, count, recoil and bounded finish in both facings/all costumes',()=>{
 for(const style of styles)for(const dir of [1,-1] as const){
  const {s,h,e,tick}=fixture(40,dir,style);tick({uppercut:true})
  const inputs:Partial<PilotInput>[]=[{hp:true},{lp:true},{lk:true},{lp:true},{x:dir,uppercut:true}]
  let next=0,holds=0
  for(let i=0;i<350;i++){
   const a=h.attack
   if(s.hitStop){const frame=a?.frame,x=e.x;tick();assert.equal(h.attack?.frame,frame);assert.equal(e.x,x);holds++;continue}
   if(a?.confirmed&&a.frame>=moveFor(h,a.move).startup+moveFor(h,a.move).active&&next<inputs.length)tick(inputs[next++]);else tick()
  }
  const hits=s.events.filter(e=>e.kind==='hit'&&e.actor===0)
  assert.equal(hits.length,6,JSON.stringify(hits.map(e=>[e.move,e.combo])))
  assert.deepEqual(hits.map(e=>e.combo),[1,2,3,4,5,6]);assert.ok(hits.every(e=>e.chain));assert.ok(holds>=48)
  assert.equal(h.dwarfChain,undefined);assert.ok(e.hp>200,'scaled combo cannot delete an enemy');assert.equal(e.stun,0)
 }
})
test('fire breath can be ducked, guarded or interrupted; ram respects bodies and walls',()=>{
 for(const defense of ['duck','guard','miss'] as const){
  const {s,e,tick}=fixture(defense==='miss'?240:100);tick({x:-1,fireball:true})
  for(let i=0;i<120;i++)tick({},defense==='duck'?{down:true}:defense==='guard'?{x:1}:{})
  assert.equal(e.hp,300,defense);assert.equal(s.events.filter(e=>e.kind==='hit'&&e.move==='dwarf-breath').length,0)
 }
 const interrupt=fixture(40);interrupt.tick({x:-1,fireball:true},{lp:true});for(let i=0;i<90;i++)interrupt.tick()
 assert.equal(interrupt.e.hp,300);assert.ok(interrupt.h.hp<140);assert.equal(interrupt.s.events.filter(e=>e.kind==='launch'&&e.move==='dwarf-breath').length,0)
 for(const dir of [1,-1] as const){const {h,e,tick}=fixture(40,dir);h.x=dir===1?520:80;e.x=h.x+dir*40;tick({x:dir,fireball:true});for(let i=0;i<120;i++){tick();assert.ok(h.x>=20&&h.x<=580);assert.ok((e.x-h.x)*dir>=0)}}
})
test('Pocket Furnace can finish a confirmed chain; timeout releases all chain state',()=>{
 for(const dir of [1,-1] as const){
  const {s,h,e,tick}=fixture(40,dir);tick({uppercut:true});let sent=false
  for(let i=0;i<230;i++){
   const a=h.attack
   if(!sent&&!s.hitStop&&a?.confirmed&&a.frame>=moveFor(h,a.move).startup+moveFor(h,a.move).active){tick({down:true,uppercut:true});sent=true}else tick()
  }
  const hits=s.events.filter(e=>e.kind==='hit'&&e.actor===0)
  assert.deepEqual(hits.map(e=>[e.move,e.combo,e.chain]),[['dwarf-call',1,true],['dwarf-furnace',2,true]])
  assert.equal(s.furnace,undefined);assert.equal(h.dwarfChain,undefined);assert.equal(e.grabbedBy,null);assert.equal(h.y,0)
 }
 const {s,h,tick}=fixture();const d=createThroneDuel(true,'run',0,'ember-dwarf');d.phase='fighting';d.combat=s
 tick({uppercut:true});for(let i=0;i<18;i++)tick();assert.ok(h.dwarfChain)
 advanceThroneDeadline(d,301);assert.equal(h.dwarfChain,undefined);assert.equal(d.phase,'defeat')
})
test('counter uses confirmed hit receipts and effects stay bounded',()=>{
 const {s,tick,h}=fixture();const d=createThroneDuel(true,'run',0,'ember-dwarf');d.phase='fighting';d.combat=s
 assert.equal(dwarfChainCue(d),null);tick({uppercut:true});for(let i=0;i<18;i++)tick()
 assert.equal(dwarfChainCue(d)?.count,1);assert.equal(dwarfChainCue(d)?.open,true)
 assert.ok(combatEventSounds(s.events,600,1,true).some(e=>e.name==='dwarf-heavy'))
 for(let i=0;i<200;i++){tick();assert.ok(duelEffects(d).length<=32)}assert.equal(dwarfChainCue(d),null)
 assert.equal(h.dwarfChain,undefined)
})
test('breath leaves the authored mouth and flames stay on the upright victim through impact pause',()=>{
 const {s,h,e,tick}=fixture(105);const d=createThroneDuel(true,'run',0,'ember-dwarf');d.phase='fighting';d.combat=s
 tick({x:-1,fireball:true});for(let i=0;i<70&&!s.events.some(e=>e.kind==='hit');i++)tick()
 updateFireReactions(d,false);assert.ok(s.hitStop>0);assert.equal(e.impact?.age,0)
 const breath=fireProjectileEffects(d).find(f=>f.tile!==undefined&&f.tile<4)!
 assert.ok(breath);assert.equal(breath.y-h.y,59);assert.equal(breath.x-breath.w/2-h.x,15)
 const fire=fireReactionEffects(d);assert.equal(fire.length,6);assert.ok(fire.some(f=>f.y-e.y>80),'flames cover the torso rather than collapsing to the feet before falling')
})
