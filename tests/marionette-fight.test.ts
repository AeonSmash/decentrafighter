import {beginMarionetteTell} from '../src/marionette-director'
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createThroneDuel,stepThroneDuel,advanceThroneDeadline,duelHero,duelRigger,bossRevealProgress,duelEnemyVisible} from '../src/throne-duel'
import {NO_INPUT,attackBox} from '../vendor/ruwa/src/combat/runtime'
import {CurtainSpriteSelector} from '../src/cast-sprites'
import {marionetteFrame,marionetteClips} from '../src/marionette-motion'
import {duelEffects,DuelFeedback} from '../src/duel-feedback'
import {hiddenStagePiece,maskShift,curtainLift} from '../src/duel-presentation'
import {DEFAULT_BLOCKOUT,blockoutGeometry} from '../src/blockout'
import {probeMarionetteRun} from '../tools/probe-marionette-run'

function boss(reveal=false){
 const d=createThroneDuel(false,'run');d.phase='fighting'
 for(let n=0;n<2;n++){duelRigger(d).hp=0;stepThroneDuel(d,NO_INPUT);for(let i=0;i<90;i++)stepThroneDuel(d,NO_INPUT)}
 assert.equal(d.encounter,3);assert.equal(d.phase,'reveal')
 if(!reveal)for(let i=0;i<120;i++)stepThroneDuel(d,NO_INPUT)
 return d
}
test('both riggers must fall before a non-interactive reveal; health and clock carry to the boss',()=>{
 const d=createThroneDuel(false,'run');d.phase='fighting';duelHero(d).hp=81;advanceThroneDeadline(d,111);d.answers.low=3
 assert.equal(bossRevealProgress(d),0)
 for(let n=0;n<2;n++){
  assert.equal(curtainLift(DEFAULT_BLOCKOUT,d),0);duelRigger(d).hp=0;stepThroneDuel(d,NO_INPUT)
  for(let i=0;i<90;i++)stepThroneDuel(d,NO_INPUT)
 }
 assert.equal(duelEnemyVisible(d),false);assert.equal(d.phase,'reveal');assert.equal(d.completedRiggers,2)
 const x=duelHero(d).x
 for(let i=0;i<120;i++)stepThroneDuel(d,{...NO_INPUT,x:1,uppercut:true})
 assert.equal(duelHero(d).x,x);assert.equal(duelHero(d).attack,null);assert.equal(duelHero(d).hp,81)
 assert.equal(d.elapsedSeconds,111);assert.equal(d.answers.low,3);assert.equal(duelRigger(d).hp,240)
 assert.equal(bossRevealProgress(d),1);assert.equal(duelEnemyVisible(d),true)
 assert.ok(hiddenStagePiece('Rigger 1 torso',d));assert.ok(hiddenStagePiece('Rigger -1 torso',d));assert.ok(hiddenStagePiece('Mask mouth',d))
 assert.ok(maskShift('Closed mask half',200,DEFAULT_BLOCKOUT,d)<0);assert.ok(maskShift('Closed mask half',300,DEFAULT_BLOCKOUT,d)>0)
 assert.ok(curtainLift(DEFAULT_BLOCKOUT,d)>0)
 assert.ok(blockoutGeometry(DEFAULT_BLOCKOUT).filter(b=>b.motion).every(b=>!b.solid),'animated scenery must never move visitor colliders')
})
test('deadline expires in reveal and final fight; an earned victory is terminal and retry is fresh',()=>{
 for(const reveal of [true,false]){const d=boss(reveal);advanceThroneDeadline(d,300);for(let i=0;i<140;i++)stepThroneDuel(d,NO_INPUT);assert.equal(d.phase,'defeat');assert.equal(duelHero(d).hp,0)}
 const d=boss();duelRigger(d).hp=0;stepThroneDuel(d,NO_INPUT);advanceThroneDeadline(d,500);assert.equal(d.phase,'victory');assert.equal(d.completedRiggers,2)
 const r=createThroneDuel(true,'run');assert.equal(r.elapsedSeconds,0);assert.equal(bossRevealProgress(r),0);assert.equal(r.encounter,1)
})
test('boss cut, low wave and slam produce one real contact in either facing with appropriate guard',()=>{
 for(const facing of [1,-1] as const)for(const move of ['conductor-cut','curtain-scythe','stage-slam'] as const)for(const correct of [true,false]){
  const d=boss(),h=duelHero(d),e=duelRigger(d);h.x=facing===1?20:340;e.x=h.x+facing*(move==='conductor-cut'?70:120);h.facing=facing;e.facing=-facing as 1|-1
  d.director={stage:'tell',move,aim:e.facing,ticks:0,turn:1};d.slamTarget=h.x
  for(let i=0;i<100;i++){
   stepThroneDuel(d,{...NO_INPUT,x:correct?-facing:0,down:correct&&move==='curtain-scythe'})
   if(d.director.stage==='recover')d.director.ticks=999
  }
  const events=d.combat.events.filter(e=>e.actor===2&&(e.kind==='hit'||e.kind==='block'))
  assert.equal(events.length,1,`${move}/${facing}/${correct}`);assert.equal(events[0].kind,correct?'block':'hit')
  assert.equal(h.hp,correct?140:140-(move==='conductor-cut'?14:move==='curtain-scythe'?10:20))
 }
})
test('slam target is locked during warning; leaving its marked lane avoids damage and the hit area is exact',()=>{
 for(const facing of [1,-1] as const){
  const d=boss(),h=duelHero(d),e=duelRigger(d);h.x=facing===1?110:250;e.x=facing===1?250:110
  beginMarionetteTell(d,'stage-slam',-facing as 1|-1)
  const target=d.slamTarget!;assert.equal(target,h.x)
  const marker=duelEffects(d).find(f=>f.w===56)!;assert.equal(marker.x,target)
  let seen=false
  for(let i=0;i<145;i++){
   stepThroneDuel(d,{...NO_INPUT,x:Math.abs(h.x-target)<60?facing:0})
   if(d.director.stage==='tell')assert.equal(d.slamTarget,target)
   const p=d.combat.projectiles.find(p=>p.move==='stage-slam-hp')
   if(p){seen=true;assert.equal(p.x,target);assert.equal(p.width,marker.w);assert.equal(p.vx,0);assert.equal(attackBox(e),null)}
   if(d.director.stage==='recover')d.director.ticks=999
  }
  assert.ok(seen);assert.equal(h.hp,140)
 }
})
test('a low interrupts the boss warning and cancels the pending stage hazard',()=>{
 const d=boss(),h=duelHero(d),e=duelRigger(d);h.x=120;e.x=164;d.slamTarget=120
 d.director={stage:'tell',move:'stage-slam',aim:-1,ticks:72,turn:3}
 stepThroneDuel(d,{...NO_INPUT,down:true,lk:true});for(let i=0;i<40;i++)stepThroneDuel(d,NO_INPUT)
 assert.ok(e.hp<240);assert.equal(d.slamTarget,null);assert.ok(!d.combat.events.some(e=>e.actor===2&&e.kind==='ground-impact'))
})
test('pose release, cut ribbon geometry, reaction hold and audio follow core contacts',()=>{
 assert.equal(marionetteFrame('Cut',14).pose,214);assert.equal(marionetteFrame('Scythe',12).pose,214);assert.equal(marionetteFrame('Slam',18).pose,218)
 const d=boss(),h=duelHero(d),e=duelRigger(d);h.x=110;e.x=250;e.attack={move:'conductor-hp',frame:14,connected:false,confirmed:false,missed:false,facing:-1}
 const box=attackBox(e)!,ribbon=duelEffects(d).find(f=>f.color==='#ffe1a4')!;assert.equal(ribbon.w,box.width);assert.equal(ribbon.x,box.x+box.width/2)
 e.attack=null;e.x=154;d.director={stage:'recover',move:'conductor-cut',aim:-1,ticks:100,turn:1}
 const selector=new CurtainSpriteSelector(),feedback=new DuelFeedback();feedback.update(d)
 stepThroneDuel(d,{...NO_INPUT,lp:true});while(!e.impact)stepThroneDuel(d,NO_INPUT)
 const pose=selector.sample(d);assert.match(pose.clip,/Hit_/);assert.ok(d.combat.hitStop>0)
 assert.equal(feedback.update(d).filter(s=>s.name.startsWith('hit-')).length,1)
 stepThroneDuel(d,NO_INPUT);assert.equal(selector.sample(d).frame,pose.frame);assert.equal(feedback.update(d).filter(s=>s.name.startsWith('hit-')).length,0)
 for(const c of Object.values(marionetteClips))for(const f of c.frames){assert.ok(f.x+f.w<=1024&&f.y+f.h<=1024);assert.deepEqual(readFileSync('public/art/marionette-sprites/'+f.sheet),readFileSync('scene/assets/art/marionette-sprites/'+f.sheet))}
})
test('a readable-kit policy clears the complete three-encounter run inside five minutes',()=>{
 const r=probeMarionetteRun();assert.equal(r.phase,'victory');assert.deepEqual(r.stages,[1,2,3]);assert.equal(r.completed,2);assert.ok(r.hp>0);assert.ok(r.seconds<260)
})

test('finisher removes released stage hazards without erasing the contact hold',()=>{
 const d=boss(),h=duelHero(d),e=duelRigger(d);h.x=50;e.x=250;d.slamTarget=180
 d.director={stage:'tell',move:'stage-slam',aim:-1,ticks:0,turn:3}
 while(!d.combat.projectiles.length)stepThroneDuel(d,NO_INPUT)
 e.hp=0;d.combat.hitStop=5;stepThroneDuel(d,NO_INPUT)
 assert.equal(d.phase,'finisher');assert.ok(d.combat.hitStop>0);assert.ok(!duelEffects(d).some(f=>f.h===150))
 for(let i=0;i<6;i++)stepThroneDuel(d,NO_INPUT)
 assert.ok(!duelEffects(d).some(f=>f.h===150))
})
