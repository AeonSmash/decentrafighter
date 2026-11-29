import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DuelInput,type DuelInputFrame,type DuelKeyState} from '../src/duel-input'
import {FightClock} from '../src/encounter'
import {createThroneDuel,duelHero,stepThroneDuel,pauseThroneDuel} from '../src/throne-duel'
import {NO_INPUT,clearPilotInputs} from '../vendor/ruwa/src/combat/runtime'

const held:DuelKeyState={held:true,down:false,up:false}
const down:DuelKeyState={held:true,down:true,up:false}
const up:DuelKeyState={held:false,down:false,up:true}
const tap:DuelKeyState={held:false,down:true,up:true}
function ready(){const input=new DuelInput();input.setFocus(true);input.observe({});return input}

test('menu swallowing a right-key release cannot keep the fighter walking',()=>{
 const input=ready(),duel=createThroneDuel()
 input.observe({right:down});stepThroneDuel(duel,input.consume())
 const x=duelHero(duel).x;assert.ok(x>110)
 input.setFocus(false);clearPilotInputs(duel.combat)
 // Explorer never delivered UP; its isPressed cache still says true.
 input.observe({right:held});assert.deepEqual(input.consume(),NO_INPUT)
 input.setFocus(true);assert.equal(input.observe({right:held}),false)
 for(let i=0;i<20;i++){input.observe({right:held});stepThroneDuel(duel,input.consume())}
 assert.equal(duelHero(duel).x,x)
 input.observe({right:down});stepThroneDuel(duel,input.consume())
 assert.ok(duelHero(duel).x>x,'a fresh press works even if cached held never went false')
})

test('opposite fresh direction works independently of a stale held key',()=>{
 const input=ready();input.observe({left:down});assert.equal(input.consume().x,-1)
 input.setFocus(false);input.setFocus(true);input.observe({left:held})
 input.observe({left:held,right:down});assert.equal(input.consume().x,1)
 input.observe({left:held,right:up});assert.equal(input.consume().x,0)
 input.observe({left:held});assert.equal(input.consume().x,0)
 input.observe({left:down});assert.equal(input.consume().x,-1)
})

test('opposed held directions do not hide a stale key across focus changes',()=>{
 const input=ready();input.observe({left:down,right:down});assert.equal(input.consume().x,0)
 input.setFocus(false);input.setFocus(true);input.observe({left:held,right:held})
 input.observe({left:held,right:up});assert.equal(input.consume().x,0)
})

test('menu input and focus-return edges cannot leak attacks, crouch, jump or retry',()=>{
 const input=ready()
 input.observe({lp:tap,jump:tap,retry:down});input.setFocus(false)
 input.observe({hp:down,down,lk:down,hk:down,retry:down})
 assert.equal(input.takeRetry(),false);assert.deepEqual(input.consume(),NO_INPUT)
 input.setFocus(true)
 assert.equal(input.observe({hp:down,down,lk:down,hk:down,retry:down}),false)
 input.observe({hp:held,down:held,lk:held,hk:held,retry:held})
 assert.equal(input.takeRetry(),false);assert.deepEqual(input.consume(),NO_INPUT)
 input.observe({hp:tap,jump:tap});assert.equal(input.consume().hp,true)
 assert.deepEqual(input.consume(),NO_INPUT)
})

test('short action taps survive render frames and fire once at the next fixed tick',()=>{
 const input=ready();input.observe({lp:tap,jump:tap})
 input.observe({});input.observe({})
 assert.deepEqual(input.consume(),{...NO_INPUT,lp:true,jump:true})
 assert.deepEqual(input.consume(),NO_INPUT)
 input.observe({hp:down});assert.equal(input.consume().hp,true)
 input.observe({hp:held});assert.equal(input.consume().hp,true)
 input.observe({hp:up});assert.equal(input.consume().hp,false)
})

test('manual pause, retry and stop resets do not wait forever for a lost release',()=>{
 const input=ready();input.observe({right:down,lp:tap});input.reset()
 input.observe({right:held});input.observe({right:held,lk:down})
 assert.deepEqual(input.consume(),{...NO_INPUT,lk:true})
 input.observe({retry:down});assert.equal(input.takeRetry(),true);assert.equal(input.takeRetry(),false)
 input.reset();input.observe({retry:held});input.observe({retry:held});assert.equal(input.takeRetry(),false)
})

test('suspension freezes both fighters and resume discards elapsed menu time',()=>{
 const input=ready(),clock=new FightClock(),duel=createThroneDuel()
 function update(focused:boolean,dt:number,frame:DuelInputFrame={}){
  if(input.setFocus(focused)){clock.reset();clearPilotInputs(duel.combat)}
  if(input.suspended||duel.paused){clock.reset();input.reset();return}
  if(input.observe(frame))clock.advance(dt,()=>stepThroneDuel(duel,input.consume()))
  else clock.reset()
 }
 update(true,1/60,{right:down});const before=JSON.stringify(duel)
 update(false,10,{right:held});const frozen=JSON.stringify(duel)
 // Only the input buffers may be cleared at the boundary, never an attack/pose.
 assert.equal(duel.ticks,JSON.parse(before).ticks)
 for(let i=0;i<20;i++)update(false,1,{right:held})
 assert.equal(JSON.stringify(duel),frozen)
 update(true,30,{right:held});assert.equal(JSON.stringify(duel),frozen)
 update(true,1/60,{right:held});assert.equal(duel.ticks,JSON.parse(before).ticks+1)
 pauseThroneDuel(duel,true);const manual=JSON.stringify(duel)
 update(false,5);update(true,5);assert.equal(JSON.stringify(duel),manual)
 assert.equal(duel.paused,true,'returning focus does not resume a manual pause')
})

test('no focus information fails closed; holding after release/repress behaves normally',()=>{
 const input=new DuelInput();input.observe({right:down});assert.deepEqual(input.consume(),NO_INPUT)
 input.setFocus(true);input.observe({});input.observe({right:down})
 for(let i=0;i<4;i++){input.observe({right:held});assert.equal(input.consume().x,1)}
 input.observe({right:up});assert.equal(input.consume().x,0)
 input.observe({right:down});assert.equal(input.consume().x,1)
})
