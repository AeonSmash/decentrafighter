import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createThroneDuel,stepThroneDuel,advanceThroneDeadline,duelHero,duelRigger} from '../src/throne-duel'
import {NO_INPUT} from '../vendor/ruwa/src/combat/runtime'
import {CurtainSpriteSelector} from '../src/cast-sprites'
import {counterweightClips,counterweightFrame} from '../src/counterweight-motion'
import {isActiveRiggerBlock,maskShift} from '../src/duel-presentation'
import {DEFAULT_BLOCKOUT} from '../src/blockout'
import {probeTwoRiggers} from '../tools/probe-two-riggers'

function second(){
 const d=createThroneDuel(false,'run');d.phase='fighting';duelRigger(d).hp=0;stepThroneDuel(d,NO_INPUT)
 for(let i=0;i<90;i++)stepThroneDuel(d,NO_INPUT)
 assert.equal(d.encounter,2);return d
}
test('first defeat transitions with health, deadline and score intact, and clears transient combat state',()=>{
 const d=createThroneDuel(false,'run');d.phase='fighting';duelHero(d).hp=73;d.punishes=3;d.answers.low=2;advanceThroneDeadline(d,61)
 duelRigger(d).hp=0;d.combat.hitStop=7;stepThroneDuel(d,NO_INPUT);assert.equal(d.phase,'transition')
 for(let i=0;i<20;i++)stepThroneDuel(d,{...NO_INPUT,palm:true})
 advanceThroneDeadline(d,62);assert.equal(d.phase,'transition')
 for(let i=0;i<85;i++)stepThroneDuel(d,NO_INPUT)
 assert.equal(d.encounter,2);assert.equal(d.phase,'fighting');assert.equal(duelHero(d).hp,73);assert.equal(duelHero(d).maxHp,140)
 assert.equal(d.elapsedSeconds,62);assert.equal(d.punishes,3);assert.equal(d.answers.low,2);assert.equal(d.completedRiggers,1)
 assert.equal(d.combat.projectiles.length,0);assert.equal(d.combat.grab,null)
 assert.equal(isActiveRiggerBlock('Rigger -1 torso',d),true);assert.equal(maskShift('Opaque rear curtain',256,DEFAULT_BLOCKOUT,d),0)
})
test('timeout can defeat during transition or second fight; retry starts from the first rigger',()=>{
 const d=createThroneDuel(false,'run');d.phase='fighting';duelRigger(d).hp=0;stepThroneDuel(d,NO_INPUT)
 advanceThroneDeadline(d,300);for(let i=0;i<100;i++)stepThroneDuel(d,NO_INPUT);assert.equal(d.phase,'defeat');assert.equal(d.encounter,1)
 const e=second();advanceThroneDeadline(e,300);assert.equal(e.phase,'defeat');assert.equal(duelHero(e).hp,0)
 const r=createThroneDuel(true,'run');assert.equal(r.encounter,1);assert.equal(r.completedRiggers,0);assert.equal(r.elapsedSeconds,0)
})
test('heavy overhead and low wave demand opposite guards, in either facing',()=>{
 for(const facing of [1,-1] as const)for(const move of ['weight-drop','floorbreaker'] as const)for(const correct of [true,false]){
  const d=second(),h=duelHero(d),e=duelRigger(d);h.x=facing===1?20:340;e.x=h.x+facing*(move==='weight-drop'?40:120);h.facing=facing;e.facing=-facing as 1|-1
  d.director={stage:'tell',move,aim:e.facing,ticks:0,turn:1}
  for(let i=0;i<120;i++){stepThroneDuel(d,{...NO_INPUT,x:-facing,down:correct?move==='floorbreaker':move==='weight-drop'});if(d.director.stage==='recover')d.director.ticks=999}
  const contacts=d.combat.events.filter(e=>e.actor===2&&(e.kind==='hit'||e.kind==='block'))
  assert.equal(contacts.length,1,`${move}/${facing}/${correct}`);assert.equal(contacts[0].kind,correct?'block':'hit')
  assert.equal(h.hp,correct?140:move==='weight-drop'?122:124)
 }
})
test('heavy actions are interruptible, committed, and their release matches the planted sprite',()=>{
 for(const move of ['weight-drop','floorbreaker'] as const){
  const d=second(),h=duelHero(d),e=duelRigger(d);h.x=120;e.x=164;d.director={stage:'tell',move,aim:-1,ticks:48,turn:1}
  stepThroneDuel(d,{...NO_INPUT,down:true,lk:true});for(let i=0;i<25;i++)stepThroneDuel(d,NO_INPUT)
  assert.ok(e.hp<170);assert.ok(!d.combat.events.some(e=>e.actor===2&&e.kind==='action'))
  d.director={stage:'tell',move,aim:-1,ticks:0,turn:1};e.stun=0;h.x=240;stepThroneDuel(d,NO_INPUT)
  assert.equal(d.director.stage,'recover');assert.equal(e.attack,null)
 }
 assert.equal(counterweightFrame('Drop',18).pose,118);assert.equal(counterweightFrame('Floorbreaker',20).pose,27)
})
test('Floorbreaker is jumpable and Weight Drop cannot reach a retreating target',()=>{
 for(const facing of [1,-1] as const)for(const move of ['floorbreaker','weight-drop'] as const){
  const d=second(),h=duelHero(d),e=duelRigger(d);h.x=facing===1?80:280;e.x=h.x+facing*120
  d.director={stage:'tell',move,aim:-facing as 1|-1,ticks:0,turn:1};let jumped=false
  for(let i=0;i<120;i++){
   const p={...NO_INPUT}
   if(move==='floorbreaker'&&!jumped&&e.attack?.frame===15){p.jump=true;jumped=true}
   stepThroneDuel(d,p);if(d.director.stage==='recover')d.director.ticks=999
  }
  assert.equal(h.hp,140);assert.equal(d.combat.events.filter(e=>e.kind==='hit'&&e.actor===2).length,0)
  if(move==='floorbreaker')assert.ok(jumped)
 }
})
test('second sprite reacts immediately, holds through contact pause, and uses identical bounded runtime atlases',()=>{
 const d=second(),selector=new CurtainSpriteSelector(),h=duelHero(d),e=duelRigger(d);h.x=120;e.x=164;d.director={stage:'recover',move:'weight-drop',aim:-1,ticks:100,turn:1}
 stepThroneDuel(d,{...NO_INPUT,lp:true});while(!e.impact)stepThroneDuel(d,NO_INPUT)
 const hit=selector.sample(d);assert.match(hit.clip,/Hit_/);assert.ok(d.combat.hitStop>0)
 stepThroneDuel(d,NO_INPUT);assert.equal(selector.sample(d).frame,hit.frame)
 for(const c of Object.values(counterweightClips))for(const f of c.frames){assert.ok(f.x+f.w<=1024&&f.y+f.h<=1024);assert.deepEqual(readFileSync('public/art/marionette-sprites/'+f.sheet),readFileSync('scene/assets/art/marionette-sprites/'+f.sheet))}
})
test('reading both underlings wins within the shared run without restoring health',()=>{
 const r=probeTwoRiggers();assert.equal(r.phase,'victory');assert.deepEqual(r.stages,[1,2]);assert.equal(r.completed,2);assert.ok(r.hp>0);assert.ok(r.seconds<180)
})
