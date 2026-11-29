import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {CurtainSpriteSelector,spriteClips,fightSpriteSheets,type CastSpriteClip} from '../src/cast-sprites'
import {counterweightClips} from '../src/counterweight-motion'
import {marionetteClips} from '../src/marionette-motion'
import {createThroneDuel,duelRigger} from '../src/throne-duel'
import type {MoveId} from '../vendor/ruwa/src/combat/runtime'
const read=(p:string)=>JSON.parse(readFileSync(p,'utf8'))
const root='assets/animations/cast-attack-inbetweens-v1/'
const baseline=[read(root+'baseline-base.json').characters['curtain-rigger'].animations,read(root+'baseline-counterweight.json').animations,read(root+'baseline-marionette.json').animations]
const installed=[spriteClips('curtain-rigger'),counterweightClips,marionetteClips]
const entries:[1|2|3,string,MoveId,number,number][]=[[1,'Jab','lp',4,7],[1,'Sweep','low-hk',12,17],[1,'Lunge','palm-hp',11,19],[2,'Drop','weight-drop-hp',18,23],[2,'Floorbreaker','fault-hk',20,21],[3,'Cut','conductor-hp',14,19],[3,'Slam','stage-slam-hp',18,24],[3,'Scythe','fault-lk',12,13]]
const at=(c:CastSpriteClip,t:number)=>{for(const f of c.frames){if(t<f.ticks)return f;t-=f.ticks}return c.frames.at(-1)!}
test('cast in-betweens preserve complete action clocks, active pixels and release frames',()=>{
 for(const [encounter,clip,,start,end] of entries){
  const old=baseline[encounter-1][clip],now=installed[encounter-1][clip]
  assert.equal(now.duration,old.duration);assert.equal(now.frames.length,old.frames.length+2)
  assert.equal(now.frames.reduce((n,f)=>n+f.ticks,0),old.duration)
  for(let t=start;t<end;t++)assert.deepEqual(at(now,t),at(old,t),`${clip}/${t}`)
 }
})
test('new poses reach live selectors in both directions, freeze, and do not mutate combat',()=>{
 for(const facing of [1,-1] as const)for(const [encounter,clip,move] of entries){
  const d=createThroneDuel();d.phase='fighting';d.encounter=encounter;const f=duelRigger(d),s=new CurtainSpriteSelector(),seen=new Set<number>();f.facing=facing
  const c=installed[encounter-1][clip]
  for(let t=0;t<c.duration;t++){
   f.attack={move,frame:t,connected:false,confirmed:false,facing,missed:false};d.combat.frame++
   const before=JSON.stringify(d),p=s.sample(d);assert.equal(JSON.stringify(d),before);assert.equal(p.clip,clip);assert.equal(p.facing,facing);seen.add(p.frame.pose)
   assert.deepEqual(s.sample(d),p,'repeat render is idempotent')
   if(p.frame.pose>=300){d.paused=true;d.combat.frame++;assert.deepEqual(s.sample(d).frame,p.frame);d.paused=false}
  }
  assert.equal([...seen].filter(p=>p>=300).length,2,`${clip}/${facing}: both additions sampled`)
 }
})
test('cast packing uses existing loaded atlases and calibrated support/hover anchors',()=>{
 const sheets=(sets:Record<string,CastSpriteClip>[])=>[...new Set(sets.flatMap(set=>Object.values(set).flatMap(clip=>clip.frames.map(f=>f.sheet))))].sort()
 for(const sheet of sheets(installed))assert.ok(read('assets/animations/cast-reactions-v1/baseline-loaded-sheets.json').includes(sheet),'reaction overlays may reuse already-loaded paired sheets')
 for(const sheet of sheets(baseline))assert.ok(sheets(installed).includes(sheet))
 const audit=read(root+'packing.json'),used=new Set<string>();let poses=0
 for(const actor of Object.values(audit.characters) as any[]){
  assert.ok(fightSpriteSheets().includes(actor.atlas));assert.deepEqual(actor.dimensions,[1024,1024]);poses+=actor.newUniquePoses
  for(const a of actor.audit){
   for(const err of a.anchorError)assert.ok(Math.abs(err)<=.500001,`${a.clip}/${a.phase}: anchor rounding`)
   if(a.anchorRole==='rear-sole')assert.equal(a.actualAnchor[1],168)
   assert.ok(a.bounds.every((n:number)=>n>=0&&n<=192))
   const key=`${a.atlas.sheet}:${a.atlas.x}:${a.atlas.y}`;assert.ok(!used.has(key));used.add(key)
  }
  const bytes=readFileSync('public/art/marionette-sprites/'+actor.atlas)
  assert.equal(createHash('sha256').update(bytes).digest('hex'),actor.sha256)
  assert.deepEqual(bytes,readFileSync('scene/assets/art/marionette-sprites/'+actor.atlas))
 }
 assert.equal(poses,15);assert.equal(audit.newAtlasCount,0);assert.equal(audit.oldPixelsPreserved,true)
})
