import test from 'node:test'
import assert from 'node:assert/strict'
import {mobileLayout,mobileFightFov,touchKey,type TouchFightKey} from '../src/mobile-controls'
import {NativeFightInput} from '../src/native-fight-input'
import {SELECT_FIGHTERS} from '../src/fighter-select'
import {createThroneDuel,stepThroneDuel,advanceThroneRunClock,duelHero} from '../src/throne-duel'
import {DUEL_KEYS,type DuelInputFrame} from '../src/duel-input'
import {NO_INPUT} from '../vendor/ruwa/src/combat/runtime'

const phones=[
 {w:320,h:568,insets:{}},{w:568,h:320,insets:{}},{w:360,h:640,insets:{top:24,bottom:24}},
 {w:390,h:844,insets:{top:47,bottom:34}},{w:844,h:390,insets:{left:47,right:47,bottom:21}},
 {w:430,h:932,insets:{top:59,bottom:34}},{w:932,h:430,insets:{left:59,right:59,bottom:24}},
 {w:1024,h:768,insets:{}},
]
test('portrait field of view keeps the whole arena visible without moving the camera through walls',()=>{
 for(const p of phones){const fov=mobileFightFov(p.w,p.h,180,240,p.insets)
  const available=p.w-('left'in p.insets?p.insets.left!:0)-('right'in p.insets?p.insets.right!:0)-16
  const visible=2*180*Math.tan(fov*Math.PI/360)*available/p.h
  assert.ok(visible>=264-.001,`${p.w}x${p.h}: ${visible}`);assert.ok(fov>=60&&fov<=120)
 }
 assert.equal(mobileFightFov(844,390,180,240,{left:47,right:47}),60)
})
test('all phone targets fit safe margins, remain 44px or larger, and never overlap',()=>{
 for(const p of phones){const l=mobileLayout(p.w,p.h,p.insets);assert.ok(l.playable,JSON.stringify(p))
  for(const b of l.buttons){
   assert.ok(b.w>=44&&b.h>=44,b.id)
   assert.ok(b.x>=l.left&&b.x+b.w<=p.w-l.right&&b.y>=l.top+80&&b.y+b.h<=p.h-l.bottom,b.id)
   for(const c of l.buttons.filter(c=>c!==b))assert.ok(b.x+b.w<=c.x||c.x+c.w<=b.x||b.y+b.h<=c.y||c.y+c.h<=b.y,`${b.id}/${c.id}`)
  }
  assert.deepEqual(new Set(l.buttons.flatMap(b=>b.keys)),new Set(DUEL_KEYS.filter(k=>k!=='retry')))
 }
 assert.equal(mobileLayout(300,220).playable,false)
})
function touchFrame(now:TouchFightKey[],before:TouchFightKey[]):DuelInputFrame{
 return Object.fromEntries(DUEL_KEYS.map(k=>[k,{held:now.includes(k as TouchFightKey),down:now.includes(k as TouchFightKey)&&!before.includes(k as TouchFightKey),up:!now.includes(k as TouchFightKey)&&before.includes(k as TouchFightKey)}]))
}
test('touch normals use the same grounded/crouching moves for all five fighters',()=>{
 for(const fighter of SELECT_FIGHTERS)for(const crouch of [false,true])for(const key of ['lp','hp','lk','hk'] as const){
  const d=createThroneDuel(true,'run',0,fighter),input=new NativeFightInput()
  input.start();input.countdownSample();advanceThroneRunClock(d,3)
  const keys:TouchFightKey[]=crouch?['down',key]:[key]
  input.observe(touchFrame(keys,[]));stepThroneDuel(d,input.consume())
  assert.equal(duelHero(d).attack?.move,(crouch&&fighter!=='ember-dwarf'?'low-':'')+key,`${fighter} ${keys}`)
 }
})
test('simultaneous down/away and special touches preserve intent through short taps',()=>{
 const input=new NativeFightInput();input.start();input.countdownSample()
 input.observe(touchFrame(['left','down'],[]));assert.equal(input.consume().x,-1)
 input.observe(touchFrame(['left','down','uppercut'],['left','down']))
 input.observe(touchFrame([],['left','down','uppercut']))
 const command=input.consume();assert.equal(command.uppercut,true)
 assert.deepEqual(command.intents?.uppercut,{x:-1,down:true})
 assert.deepEqual(input.consume(),NO_INPUT)
})
test('cancelled touch and hidden pause controls cannot leave movement or attacks held',()=>{
 const input=new NativeFightInput();input.start();input.countdownSample()
 input.observe(touchFrame(['right','hk'],[]));input.consume()
 input.observe(touchFrame([],['right','hk']));assert.deepEqual(input.consume(),NO_INPUT)
 input.observe(touchFrame(['left','uppercut'],[]));input.consume();input.reset();input.countdownSample()
 input.observe({left:{held:true,down:false,up:false},uppercut:{held:true,down:false,up:false}})
 assert.deepEqual(input.consume(),NO_INPUT)
 input.observe(touchFrame([],['left','uppercut']));input.observe(touchFrame(['uppercut'],[]))
 assert.equal(input.consume().uppercut,true)
 input.stop();input.observe(touchFrame(['hk'],[]));assert.deepEqual(input.consume(),NO_INPUT)
})
test('combo prompts distinguish punch taps from specials and grab escapes',()=>{
 assert.equal(touchKey('1 / 2 / E / F'),'JAB / CROSS / KICK / HEAVY')
 assert.equal(touchKey('A'),'←');assert.equal(touchKey('D'),'→');assert.equal(touchKey('A / D'),'←/→')
 assert.equal(touchKey('SPACE'),'SPECIAL');assert.equal(touchKey('SHIFT'),'GRAB')
})
