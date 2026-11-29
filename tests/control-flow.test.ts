import test from 'node:test'
import assert from 'node:assert/strict'
import {FighterArt,art} from '../src/art'
import {DuelInput} from '../src/duel-input'
import {createCombat,stepCombat,NO_INPUT,moveFor,attackRecovery,type PressAction} from '../vendor/ruwa/src/combat/runtime'

const down={held:true,down:true,up:false},up={held:false,down:false,up:true},held={held:true,down:false,up:false}
function setup(){const s=createCombat([{id:0,character:'tendai',team:0,x:400},{id:1,character:'tendai',team:1,x:850}],{width:1000,inputBufferTicks:6});s.fighters[0].artProfile='adult-tendai-v1';return s}
const freshInput=()=>{const i=new DuelInput();i.setFocus(true);i.observe({});return i}

test('releasing and re-pressing between fixed ticks preserves a fresh edge exactly once',()=>{
 for(const key of ['lp','hp','lk','hk','uppercut','fireball','palm','grab','jump'] as PressAction[]){
  const i=freshInput();i.observe({[key]:down});assert.equal(i.consume()[key],true)
  i.observe({[key]:up});i.observe({[key]:down});assert.deepEqual(i.consume().presses,[key])
  i.observe({[key]:held});assert.equal(i.consume().presses,undefined)
  i.setFocus(false);i.setFocus(true);i.observe({[key]:down});assert.equal(i.consume().presses,undefined)
 }
})

test('six-tick recovery buffer accepts a late tap but expires an early tap and never repeats a hold',()=>{
 for(const remaining of [1,6,7,12]){
  const s=setup(),f=s.fighters[0];stepCombat(s,{0:{...NO_INPUT,hk:true},1:NO_INPUT})
  const attack=f.attack!,m=moveFor(f,attack.move),end=m.startup+m.active+attackRecovery(attack)
  while(f.attack!.frame<end-remaining)stepCombat(s,{0:NO_INPUT,1:NO_INPUT})
  stepCombat(s,{0:{...NO_INPUT,lp:true},1:NO_INPUT})
  for(let n=1;n<remaining;n++)stepCombat(s,{0:{...NO_INPUT,lp:true},1:NO_INPUT})
  assert.equal(f.attack?.move,remaining<=6?'lp':undefined,`remaining ${remaining}`)
  for(let n=0;n<80;n++)stepCombat(s,{0:{...NO_INPUT,lp:true},1:NO_INPUT})
  assert.equal(s.events.filter(e=>e.kind==='action'&&e.actor===0&&e.move==='lp').length,remaining<=6?1:0)
 }
})

test('fresh re-press refreshes the existing buffer without cancelling committed recovery',()=>{
 const s=setup(),f=s.fighters[0],i=freshInput();i.observe({hk:down});stepCombat(s,{0:i.consume(),1:NO_INPUT});i.observe({hk:up})
 const committed=f.attack!,m=moveFor(f,committed.move),end=m.startup+m.active+attackRecovery(committed)
 while(f.attack!.frame<end-7)stepCombat(s,{0:i.consume(),1:NO_INPUT})
 i.observe({lp:down});stepCombat(s,{0:i.consume(),1:NO_INPUT});assert.equal(f.attack,committed)
 i.observe({lp:up});i.observe({lp:down});stepCombat(s,{0:i.consume(),1:NO_INPUT});assert.equal(f.attack,committed)
 while(f.attack===committed)stepCombat(s,{0:i.consume(),1:NO_INPUT})
 assert.equal(f.attack?.move,'lp');assert.equal(f.attack?.frame,0)
 for(let n=0;n<80;n++)stepCombat(s,{0:i.consume(),1:NO_INPUT})
 assert.equal(s.events.filter(e=>e.kind==='action'&&e.actor===0&&e.move==='lp').length,1)
})

test('movement reversal follows the supporting foot across every forward and retreat stride phase',()=>{
 for(const facing of [1,-1] as const)for(const direction of [1,-1])for(let ticks=1;ticks<=32;ticks++){
  const f=setup().fighters[0],selector=new FighterArt();f.facing=facing;selector.sample(f,0)
  let before=selector.sample(f,0)!
  for(let t=1;t<=ticks;t++){f.vx=direction*facing*120;f.x+=f.vx/60;before=selector.sample(f,t)!}
  f.vx=-direction*facing*120;f.x+=f.vx/60;const after=selector.sample(f,ticks+1)!
  assert.equal(after.clip,direction===1?'walk-back':'walk')
  const contact=(s:typeof after)=>art.review.clips[s.clip as 'walk'|'walk-back'].locomotion.contacts[s.frame]
  assert.equal(contact(after).foot,contact(before).foot,`${direction}/${ticks}/${facing}`)
  assert.ok(Math.abs(after.contact!.worldX-before.contact!.worldX)<.001,`${direction}/${ticks}/${facing}: planted sole moved`)
  assert.deepEqual(selector.sample(f,ticks+1),after)
 }
})

test('stopping holds the actual outgoing pose; moving or attacking interrupts settling immediately',()=>{
 for(const facing of [1,-1] as const){
  const f=setup().fighters[0],selector=new FighterArt();f.facing=facing;selector.sample(f,0)
  f.vx=120*facing;f.x+=f.vx/60;const outgoing=selector.sample(f,1)!
  f.vx=0;assert.deepEqual(selector.sample(f,2),outgoing)
  f.vx=-120*facing;f.x+=f.vx/60;assert.equal(selector.sample(f,3)?.clip,'walk-back')
  f.vx=0;selector.sample(f,4);f.attack={move:'hk',frame:0,facing,connected:false,confirmed:false,missed:false}
  assert.equal(selector.sample(f,5)?.clip,'strong-kick')
 }
})
