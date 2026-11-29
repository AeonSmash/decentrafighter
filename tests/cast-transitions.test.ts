import test from 'node:test'
import assert from 'node:assert/strict'
import {CurtainSpriteSelector,sampleCastSprite} from '../src/cast-sprites'
import {createThroneDuel,duelRigger} from '../src/throne-duel'
const setup=()=>{const d=createThroneDuel();d.phase='fighting';const f=duelRigger(d);f.vx=1;f.facing=1;return {d,f,s:new CurtainSpriteSelector()}}

test('walk entry is phase-local, repeated render samples do not advance it, and stop plants before guard',()=>{
 for(const start of [0,7,29,108]){
  const {d,f,s}=setup();d.combat.frame=start
  const walking=s.sample(d);assert.equal(walking.frame.pose,sampleCastSprite('curtain-rigger','Walk',27).pose)
  assert.deepEqual(s.sample(d),walking)
  f.vx=0;f.guarding=true;d.combat.frame++
  const stopped=s.sample(d);assert.equal(stopped.transitioning,true);assert.equal(stopped.clip,'Guard')
  d.combat.frame+=2;assert.equal(s.sample(d).frame.pose,sampleCastSprite('curtain-rigger','Jab',17).pose)
  d.combat.frame+=4;assert.equal(s.sample(d).transitioning,false)
 }
})

test('attack contacts interrupt a settle immediately in either facing; no startup or active tick is delayed',()=>{
 for(const facing of [-1,1] as const)for(const [move,clip,start,active] of [['lp','Jab',4,3],['low-hk','Sweep',12,5],['palm-hp','Lunge',11,8]] as const){
  const {d,f,s}=setup();s.sample(d);f.vx=0;f.guarding=true;d.combat.frame++;assert.equal(s.sample(d).transitioning,true)
  f.guarding=false
  for(let tick=0;tick<start+active;tick++){
   f.attack={move,frame:tick,connected:false,confirmed:false,facing,missed:false};d.combat.frame++
   const before=JSON.stringify(d),pose=s.sample(d)
   assert.equal(pose.transitioning,false);assert.equal(pose.frame.pose,sampleCastSprite('curtain-rigger',clip,tick).pose);assert.equal(pose.facing,facing);assert.equal(JSON.stringify(d),before)
  }
 }
})

test('recovery holds the ready stance, hit/block override bridges, and pause/hitstop freeze them',()=>{
 const {d,f,s}=setup();s.sample(d);f.vx=0;f.guarding=true;d.combat.frame++;const bridge=s.sample(d)
 d.paused=true;for(let i=0;i<12;i++){d.combat.frame++;assert.equal(s.sample(d).frame,bridge.frame)}
 d.paused=false;d.combat.hitStop=5;d.combat.frame++;assert.equal(s.sample(d).frame,bridge.frame)
 f.blockStun=12;d.combat.frame++;assert.equal(s.sample(d).clip,'Block');assert.equal(s.sample(d).transitioning,false)
 f.blockStun=0;f.stun=8;f.reaction={kind:'hurt',age:0,duration:8,heavy:false,groundAge:0,facing:1};d.combat.frame++;assert.equal(s.sample(d).clip,'Hit');assert.equal(s.sample(d).transitioning,false)
 f.blockStun=0;f.hp=0;assert.equal(s.sample(d).clip,'Defeat');assert.equal(s.sample(d).transitioning,false)
 const fresh=createThroneDuel();fresh.phase='fighting';const enemy=duelRigger(fresh)
 enemy.attack={move:'lp',frame:17,connected:false,confirmed:false,facing:-1,missed:false};const tail=s.sample(fresh)
 enemy.attack=null;fresh.combat.frame++;const recovered=s.sample(fresh);assert.equal(recovered.frame.pose,tail.frame.pose)
 fresh.combat.frame+=30;assert.equal(s.sample(fresh).frame.pose,tail.frame.pose)
})

test('reversing a walk preserves the currently displayed step',()=>{
 const {d,f,s}=setup();s.sample(d);d.combat.frame=12;const forward=s.sample(d)
 f.vx=-1;d.combat.frame++;const backward=s.sample(d)
 assert.equal(backward.clip,'Walk_Back');assert.equal(backward.frame.pose,forward.frame.pose)
})

test('a new round resets transition history even if the new clock matches the old one',()=>{
 const {d,f,s}=setup();s.sample(d);f.vx=0;f.guarding=true;d.combat.frame=2;assert.equal(s.sample(d).transitioning,true)
 const other=createThroneDuel();other.combat.frame=2;duelRigger(other).vx=1
 const first=s.sample(other);assert.equal(first.transitioning,false);assert.equal(first.frame.pose,sampleCastSprite('curtain-rigger','Walk',27).pose)
})
