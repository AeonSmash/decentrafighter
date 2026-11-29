// Preserved legacy-pack contract; unified runtime coverage is in art.test.ts.
import test from 'node:test'
import assert from 'node:assert/strict'
import {LegacyFighterArt as FighterArt,legacyArt as art} from '../src/art'
import {createCombat,NO_INPUT,stepCombat,MOVES,moveFor,attackBox,type MoveId} from '../vendor/ruwa/src/combat/runtime'
import {tendaiSpecialPose} from '../vendor/ruwa/src/pilot/special-motion'
import {selectPilotSprite,type SpriteAtlas,type SpriteReview} from '../vendor/ruwa/src/pilot/sprite-timing'
const fresh=()=>{const s=createCombat([{id:0,character:'tendai',x:400},{id:1,character:'tendai',presentation:'training',team:1,x:700}]);s.fighters[0].artProfile='adult-tendai-v1';return s}
const raw=(f:ReturnType<typeof fresh>['fighters'][0],tick:number)=>selectPilotSprite(f,tick,art as SpriteAtlas,art.review as SpriteReview)

test('walk entry is planted, stops settle, repeated render calls are idempotent',()=>{
 for(const facing of [1,-1] as const)for(const direction of [1,-1]){
  const f=fresh().fighters[0],a=new FighterArt();f.facing=facing;a.sample(f,0)
  f.vx=direction*facing*120;f.x+=f.vx/60
  const start=a.sample(f,1)!;assert.equal(start.clip,direction===1?'walk':'walk-back');assert.equal(start.frame,direction===1?3:5)
  for(let t=2;t<10;t++){f.x+=f.vx/60;a.sample(f,t)}
  f.vx=0;const stopped=a.sample(f,10)!;assert.match(stopped.clip,/^walk/)
  assert.deepEqual(a.sample(f,10),stopped)
  assert.equal(a.sample(f,14)?.clip,'guard');assert.equal(a.sample(f,16)?.clip,'idle')
 }
})
test('all attack contact and recovery exposures survive a walking entry in either facing',()=>{
 for(const facing of [1,-1] as const)for(const move of ['lp','hp','lk','hk','low-lp','low-hp','low-lk','low-hk','air-lp','air-hp','air-lk','air-hk','fireball-lp','fireball-hp','uppercut-lp','uppercut-hp','palm-lp','palm-hp'] as MoveId[]){
  const f=fresh().fighters[0],a=new FighterArt(),m=moveFor(f,move);f.facing=facing;f.vx=120*facing;a.sample(f,0);f.x+=2;a.sample(f,1);f.vx=0
  if(move.startsWith('air-'))f.y=50
  f.attack={move,frame:0,connected:false,confirmed:false,facing,missed:false}
  for(let i=0;i<m.startup+m.active+m.recovery;i++){
   f.attack.frame=i;const selected=a.sample(f,i+2)
   assert.deepEqual(selected,raw(f,i+2),`${move}/${i}/${facing}`)
   if(i>=m.startup&&i<m.startup+m.active&&!move.startsWith('fireball')){
    const p=tendaiSpecialPose(f),contact=!move.startsWith('uppercut')||p?.profile.frames[p.frame].strike!==undefined
    assert.equal(!!attackBox(f),contact,`${move}/${i}: only drawn contact poses can damage`)
   }
  }
 }
})
test('guard settling freezes and an attack interrupts it immediately',()=>{
 const f=fresh().fighters[0],a=new FighterArt();f.vx=120;a.sample(f,0);f.x+=2;a.sample(f,1);f.vx=0
 const start=a.sample(f,2,true);assert.deepEqual(a.sample(f,3,true),start);assert.deepEqual(a.sample(f,4),start)
 f.attack={move:'hp',frame:2,connected:false,confirmed:false,facing:1,missed:false}
 assert.deepEqual(a.sample(f,5),raw(f,5))
})
test('presentation never changes combat outcomes; fresh fighters have no stale transition',()=>{
 const a=fresh(),b=fresh(),selector=new FighterArt()
 for(let t=0;t<300;t++){
  const input={...NO_INPUT,x:t<30?1:0,lk:t===35,hk:t===85,lp:t===150}
  stepCombat(a,{0:input,1:NO_INPUT});stepCombat(b,{0:input,1:NO_INPUT})
  selector.sample(a.fighters[0],a.frame,a.hitStop>0);selector.sample(a.fighters[0],a.frame,a.hitStop>0)
 }
 assert.deepEqual(a,b)
 assert.equal(selector.sample(fresh().fighters[0],0)?.clip,'idle')
})
test('high kicks strike standing heads, can be ducked, and retain original action budgets',()=>{
 for(const facing of [1,-1] as const)for(const move of ['lk','hk'] as const)for(const crouch of [false,true]){
  const s=fresh(),f=s.fighters[0],enemy=s.fighters[1];f.facing=facing;enemy.x=f.x+facing*(move==='lk'?42:72)
  enemy.facing=-facing as 1|-1
  for(let t=0;t<50;t++)stepCombat(s,{0:{...NO_INPUT,[move]:t===0},1:{...NO_INPUT,down:crouch}})
  const hits=s.events.filter(e=>e.kind==='hit'&&e.actor===0)
  assert.equal(hits.length,crouch?0:1,`${move}/${facing}/${crouch}`)
  if(hits.length)assert.ok(hits[0].y>=84,`contact ${hits[0].y}`)
 }
 assert.deepEqual([MOVES.lk.startup,MOVES.lk.active,MOVES.lk.recovery],[6,4,14])
 assert.deepEqual([MOVES.hk.startup,MOVES.hk.active,MOVES.hk.recovery],[12,5,25])
})
