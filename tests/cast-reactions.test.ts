import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {CurtainSpriteSelector,fightSpriteSheets,spriteClips} from '../src/cast-sprites'
import {counterweightClips} from '../src/counterweight-motion'
import {marionetteClips} from '../src/marionette-motion'
import {createThroneDuel,duelRigger} from '../src/throne-duel'
import {castReaction,reactionTick} from '../src/cast-reaction'
import {rehearseImpact,TENDAI_MOVES} from '../src/impact-rehearsal'
import {MOVES} from '../vendor/ruwa/src/combat/runtime'
const sets=[spriteClips('curtain-rigger'),counterweightClips,marionetteClips]
const root='assets/animations/cast-reactions-v1/'
const read=(name:string)=>JSON.parse(readFileSync(root+name,'utf8'))

test('reaction timing preserves the contact hold and reaches its final pose for short/long stun',()=>{
 for(let duration=8;duration<=42;duration++){
  const samples=Array.from({length:duration},(_,age)=>reactionTick(age,duration-age,20))
  assert.deepEqual(samples.slice(0,4),[0,1,2,3]);assert.equal(samples.at(-1),19)
  assert.ok(samples.every((n,i)=>i===0||n>=samples[i-1]))
 }
})

test('body/head impacts remain distinct throughout stun; ready endpoints and new contacts never wait for a bridge',()=>{
 for(const encounter of [1,2,3] as const)for(const facing of [1,-1] as const)for(const zone of ['body','head'] as const){
  const d=createThroneDuel(true);d.encounter=encounter;d.phase='fighting'
  const f=duelRigger(d),s=new CurtainSpriteSelector(),clip=zone==='body'?'Hit_Body':'Hit_Head',c=sets[encounter-1][clip]
  f.impact={id:1,age:0,zone,facing};f.facing=facing
  for(let age=0;age<29;age++){
   f.stun=29-age;f.impact.age=age;d.combat.frame++
   const before=JSON.stringify(d),p=s.sample(d);assert.equal(JSON.stringify(d),before)
   assert.equal(p.clip,clip);assert.equal(p.facing,facing);assert.deepEqual(s.sample(d),p)
   if(age===0){assert.equal(p.frame.pose,c.frames[0].pose);d.combat.hitStop=8;d.combat.frame++;assert.equal(s.sample(d).frame.pose,p.frame.pose);d.combat.hitStop=0}
   if(age===28)assert.equal(p.frame.pose,c.frames.at(-1)!.pose)
  }
  f.stun=0;d.combat.frame++;const ready=s.sample(d);assert.equal(ready.frame.pose,c.frames.at(-1)!.pose)
  f.stun=18;f.impact={id:2,age:0,zone,facing};d.combat.hitStop=8;d.combat.frame++
  assert.equal(s.sample(d).frame.pose,c.frames[0].pose)
 }
})

test('get-up cannot start in flight, reaches its last cell, and never masks an accepted attack',()=>{
 for(const encounter of [1,2,3] as const){
  const d=createThroneDuel(true);d.encounter=encounter;d.phase='fighting';const f=duelRigger(d),s=new CurtainSpriteSelector()
  f.impact={id:1,age:30,zone:'launch',facing:-1};f.y=30;f.knockdown=5;f.stun=5
  assert.equal(s.sample(d).clip,'Hit_Launch');f.y=0;d.combat.frame++;assert.equal(s.sample(d).clip,'Get_Up')
  f.knockdown=1;f.stun=1;d.combat.frame++;assert.equal(s.sample(d).frame.pose,sets[encounter-1].Get_Up.frames.at(-1)!.pose)
  f.knockdown=0;f.stun=0;f.attack={move:encounter===1?'lp':encounter===2?'weight-drop-hp':'conductor-hp',frame:0,connected:false,confirmed:false,missed:false,facing:-1};d.combat.frame++
  assert.equal(s.sample(d).clip,encounter===1?'Jab':encounter===2?'Drop':'Cut')
  f.attack=null;f.hp=0;f.knockdown=10;f.impact.age=40;assert.equal(castReaction(d,42),null);assert.equal(s.sample(d).clip,'Defeat')
 }
})

test('all Tendai contacts produce immediate enemy recoil and retain damage and per-contact pauses across the cast',()=>{
 for(const encounter of [1,2,3] as const)for(const facing of [1,-1] as const)for(const move of TENDAI_MOVES){
  const take=rehearseImpact(move,facing,'hit',false,encounter),hits=take.events.filter(e=>e.kind==='hit')
  assert.equal(hits.reduce((n,e)=>n+(e.damage??0),0),MOVES[move].damage,`${encounter}/${move}`)
  for(const hit of hits){
   const i=take.frames.findIndex(f=>f.events.some(e=>e.id===hit.id)),f=take.frames[i]
   assert.match(f.rigger.clip,/^Hit_/);assert.equal(f.impact?.age,0);assert.equal(f.impact?.id,hit.id)
   for(let j=1;j<=f.hitStop;j++)assert.deepEqual(take.frames[i+j].rigger.frame,f.rigger.frame)
  }
  for(const f of take.frames)if(f.enemy.stun&&!f.enemy.knockdown&&f.impact&&!f.impact.blocked){
   assert.equal(f.rigger.clip,f.impact.zone==='body'?'Hit_Body':f.impact.zone==='head'?'Hit_Head':'Hit_Launch')
  }
 }
})

test('recovery atlas overlay preserves loaded-sheet budget, registration and browser/native copies',()=>{
 assert.deepEqual(fightSpriteSheets().sort(),read('baseline-loaded-sheets.json'))
 const packing=read('packing.json')
 for(const [i,char] of ['curtain-rigger','counterweight-rigger','midnight-marionette'].entries()){
  const p=packing[char];assert.equal(p.originalPixelsUnchanged,true);assert.deepEqual(p.dimensions,[1024,1024]);assert.equal(p.audit.length,4)
  for(const record of p.audit){assert.equal(record.supportAnchor[1],168);assert.ok(Math.abs(record.supportAnchor[0]-record.targetAnchor[0])<=.5);assert.ok(record.bounds.every((n:number)=>n>=0&&n<=192))}
  const bytes=readFileSync('public/art/marionette-sprites/'+p.atlas);assert.equal(createHash('sha256').update(bytes).digest('hex'),p.sha256);assert.deepEqual(bytes,readFileSync('scene/assets/art/marionette-sprites/'+p.atlas))
  const name=['marionette-sprites','counterweight-fight','marionette-fight'][i],j=read(`baseline-${name}.json`),old=i===0?j.characters[char].animations:j.animations
  for(const c of ['Hit_Body','Hit_Head','Hit_Launch','Get_Up'])assert.equal(sets[i][c].duration,old[c].duration)
  for(const c of ['Hit_Body','Hit_Head'])for(const k of ['sheet','x','y','pose'] as const)assert.equal(sets[i][c].frames[0][k],old[c].frames[0][k])
 }
})
