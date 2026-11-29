import test from 'node:test'
import assert from 'node:assert/strict'
import {art,FighterArt} from '../src/art'
import measured from '../src/art/tendai-transition-anchors.json'
import {createCombat,moveFor} from '../vendor/ruwa/src/combat/runtime'
import type {SpriteSelection} from '../vendor/ruwa/src/pilot/sprite-timing'

function fresh(facing:1|-1=1){
 const f=createCombat([{id:0,character:'tendai',x:400}]).fighters[0]
 f.artProfile='adult-tendai-v1';f.artRevision='unified-v1';f.facing=facing
 return f
}
test('transition measurements belong to every current source clip, without extra textures',()=>{
 for(const [clip,hash] of Object.entries(measured.hashes))assert.equal(art.animations[clip as keyof typeof art.animations].contentHash,hash,clip)
 assert.equal(art.counts.atlases,19)
})
test('idle and guard keep their supporting sole fixed across full breathing loops and guard changes',()=>{
 for(const facing of [1,-1] as const){
  const f=fresh(facing),selector=new FighterArt();let plant:number|undefined
  for(let tick=0;tick<300;tick++){
   f.guarding=tick>=85&&tick<200
   const p=selector.sample(f,tick)!,foot=p.contact!
   assert.ok(foot);plant??=foot.worldX
   assert.ok(Math.abs(foot.worldX-plant)<.001,`${facing}/${tick}`)
   assert.equal(foot.worldY,0);assert.equal(p.clip,f.guarding?'guard':'idle')
   assert.deepEqual(selector.sample(f,tick),p)
  }
 }
})
test('all stride exits settle from the shown pose and accept an attack immediately with exact contact geometry',()=>{
 for(const facing of [1,-1] as const)for(const direction of [1,-1])for(let duration=1;duration<=25;duration++)for(const move of ['lp','hp','lk','hk','palm-lp','fireball-lp'] as const){
  const f=fresh(facing),selector=new FighterArt();let tick=0,p=selector.sample(f,tick++)!
  for(let n=0;n<duration;n++){f.vx=120*direction*facing;f.x+=f.vx/60;p=selector.sample(f,tick++)!}
  f.vx=0;assert.deepEqual(selector.sample(f,tick++),p)
  const m=moveFor(f,move)
  for(let frame=0;frame<m.startup+m.active;frame++){
   f.attack={move,frame,facing,connected:false,confirmed:false,missed:false}
   p=selector.sample(f,tick++)!;assert.ok(!['idle','guard','walk','walk-back'].includes(p.clip))
   if(frame<m.startup){assert.ok(Math.abs(p.offsetX)<=12);continue}
   assert.equal(p.frame,move.startsWith('fireball')?5:4)
   assert.equal(p.offsetX,0);assert.equal(p.offsetY,0)
   const held=selector.sample(f,tick++,true)!;assert.deepEqual(held,p)
  }
 }
})
test('recovery returns to guard without a foot reset, and a new step cancels settling',()=>{
 for(const facing of [1,-1] as const)for(const move of ['lp','hp','lk','hk','palm-hp','fireball-hp'] as const){
  const f=fresh(facing),selector=new FighterArt(),m=moveFor(f,move);let tick=0,p:SpriteSelection
  for(let frame=0;frame<m.startup+m.active+m.recovery;frame++){
   f.attack={move,frame,facing,connected:false,confirmed:false,missed:false};p=selector.sample(f,tick++)!
  }
  const last=p!;f.attack=null;f.guarding=true
  assert.deepEqual(selector.sample(f,tick++),last);assert.deepEqual(selector.sample(f,tick++),last)
  const at=selector.sample(f,tick++)!;assert.equal(at.clip,'guard')
  const sole=measured.feet[last.clip as keyof typeof measured.feet][last.frame].rear!
  assert.ok(Math.abs(at.contact!.worldX-(f.x+facing*(sole.x+last.offsetX)))<.001)
  f.vx=-facing*120;f.x+=f.vx/60;assert.equal(selector.sample(f,tick++)!.clip,'walk-back')
 }
})
test('crouch reverses progress instead of restarting, and landing never shows an airborne apex',()=>{
 const f=fresh(),selector=new FighterArt();selector.sample(f,0);f.crouching=true
 let down=selector.sample(f,1)!
 for(let tick=2;tick<=6;tick++)down=selector.sample(f,tick)!
 f.crouching=false;const up=selector.sample(f,7)!
 assert.equal(up.clip,'crouch-transition');assert.ok(up.frame<down.frame&&down.frame-up.frame<=2)
 f.landing=3;f.landingDuration=3;assert.equal(selector.sample(f,8)!.clip,'landing')
})
