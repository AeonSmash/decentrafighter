import test from 'node:test'
import assert from 'node:assert/strict'
import {rehearseImpact,TENDAI_MOVES} from '../src/impact-rehearsal'
import {contactFeel} from '../vendor/ruwa/src/combat/impact-feel'
import {MOVES,NO_INPUT,stepCombat} from '../vendor/ruwa/src/combat/runtime'
import {createThroneDuel,duelHero,duelRigger,stepThroneDuel} from '../src/throne-duel'
import {DuelFeedback,duelEffects} from '../src/duel-feedback'
import {FighterArt} from '../src/art'

test('all 18 Tendai attacks pair real damage with immediate recoil, one sound and a fully held contact',()=>{
 for(const facing of [1,-1] as const)for(const move of TENDAI_MOVES){
  const {frames,events}=rehearseImpact(move,facing)
  const hits=events.filter(e=>e.kind==='hit')
  assert.equal(hits.length,move==='uppercut-hp'?3:move==='uppercut-lp'?2:1,`${move}/${facing}`)
  assert.equal(hits.reduce((n,e)=>n+(e.damage??0),0),MOVES[move].damage)
  assert.equal(frames.flatMap(f=>f.sounds).filter(c=>c.name.startsWith('hit-')).length,hits.length)
  for(const e of hits){
   const i=frames.findIndex(f=>f.events.includes(e)),f=frames[i],feel=contactFeel(move,e.strike,e.strikes)
   assert.equal(f.impact?.id,e.id);assert.equal(f.impact?.age,0);assert.equal(f.hitStop,feel.pause)
   assert.match(f.rigger.clip,/^Hit_/);assert.ok(f.effects.length)
   for(let j=1;j<=feel.pause;j++){
    const held=frames[i+j]
    assert.deepEqual(held.hero,f.hero,`${move}: attacking body holds at contact`)
    assert.deepEqual(held.enemy,f.enemy,`${move}: recoil translation waits for the pause`)
    assert.deepEqual(held.pose,f.pose);assert.equal(held.rigger.frame.pose,f.rigger.frame.pose)
    assert.deepEqual(held.effects,f.effects);assert.equal(held.sounds.filter(c=>c.name.startsWith('hit-')).length,0)
   }
  }
 }
})

test('blocks use short distinct pauses and guarded poses; distant whiffs cannot manufacture damage feedback',()=>{
 for(const facing of [1,-1] as const)for(const move of TENDAI_MOVES){
  const miss=rehearseImpact(move,facing,'whiff')
  assert.equal(miss.events.filter(e=>e.kind==='hit'||e.kind==='block').length,0,move)
  assert.ok(miss.frames.every(f=>f.hitStop===0&&f.sounds.every(c=>!c.name.startsWith('hit-')&&c.name!=='block')))
  const guard=rehearseImpact(move,facing,'guard'),blocks=guard.events.filter(e=>e.kind==='block')
  assert.ok(blocks.length,`${move}: guard contact`);assert.equal(guard.events.filter(e=>e.kind==='hit').length,0)
  for(const e of blocks){
   const i=guard.frames.findIndex(f=>f.events.includes(e)),f=guard.frames[i]
   assert.equal(f.hitStop,contactFeel(move).blockPause);assert.equal(f.enemy.hp,180)
   assert.match(f.rigger.clip,/^Block(?:_Low)?$/);assert.equal(f.impact?.blocked,true)
   assert.equal(f.sounds.filter(c=>c.name.startsWith('block')).length,1)
   for(let j=1;j<=f.hitStop;j++){assert.deepEqual(guard.frames[i+j].enemy,f.enemy);assert.deepEqual(guard.frames[i+j].effects,f.effects)}
  }
 }
})

test('Tendai receiving each rigger attack changes pose immediately and holds with the contact sound',()=>{
 for(const facing of [1,-1] as const)for(const move of ['lp','low-hk','palm-hp'] as const){
  const d=createThroneDuel(true),hero=duelHero(d),enemy=duelRigger(d),art=new FighterArt(),feedback=new DuelFeedback()
  d.phase='fighting';hero.x=180;enemy.x=hero.x+44*facing;enemy.facing=facing===1?-1:1
  let found=false
  for(let i=0;i<100;i++){
   if(i===0&&move==='palm-hp')enemy.specialBuffer={move,facing:enemy.facing,remaining:6}
   const input={...NO_INPUT,lp:i===0&&move==='lp',down:move==='low-hk',hk:i===0&&move==='low-hk'}
   stepCombat(d.combat,{0:NO_INPUT,2:input});const pose=art.sample(hero,d.combat.frame,d.combat.hitStop>0),sounds=feedback.update(d)
   if(hero.impact?.age===0&&d.combat.hitStop&&!found){
    found=true;assert.ok(pose&&/hurt|floor|knockdown/.test(pose.clip));assert.equal(sounds.filter(c=>c.name.startsWith('hit-')).length,1)
    const pos=[hero.x,hero.y],spark=duelEffects(d),pause=d.combat.hitStop
    for(let j=0;j<pause;j++){stepCombat(d.combat,{0:NO_INPUT,2:NO_INPUT});assert.deepEqual(art.sample(hero,d.combat.frame,d.combat.hitStop>0),pose);assert.deepEqual([hero.x,hero.y],pos);assert.deepEqual(duelEffects(d),spark);assert.ok(feedback.update(d).every(c=>!c.name.startsWith('hit-')))}
   }
  }
  assert.ok(found,move)
 }
})

test('victory audio waits until the finishing hit pause releases and plays once',()=>{
 const d=createThroneDuel(true),h=duelHero(d),e=duelRigger(d),feedback=new DuelFeedback()
 d.phase='fighting';h.x=80;e.x=124;e.hp=20;d.director.stage='recover';d.director.ticks=90
 for(let i=0;i<180&&d.phase==='fighting';i++){stepThroneDuel(d,{...NO_INPUT,uppercut:i===0});assert.ok(feedback.update(d).every(c=>c.name!=='victory'))}
 assert.equal(d.phase,'victory')
 while(d.combat.hitStop){stepThroneDuel(d,NO_INPUT);assert.ok(feedback.update(d).every(c=>c.name!=='victory'))}
 stepThroneDuel(d,NO_INPUT);assert.equal(feedback.update(d).filter(c=>c.name==='victory').length,1);assert.deepEqual(feedback.update(d),[])
})
