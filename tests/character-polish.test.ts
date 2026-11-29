import test from 'node:test'
import assert from 'node:assert/strict'
import {createThroneDuel,advanceThroneRunClock,stepThroneDuel} from '../src/throne-duel'
import {NO_INPUT} from '../vendor/ruwa/src/combat/runtime'
import {FighterArt,art} from '../src/art'
import {DuelFeedback,combatEventSounds,duelEffects} from '../src/duel-feedback'
import {enemyIntroInput,enemyTaunting} from '../src/enemy-intro'
import {updateFireReactions} from '../src/fire-reaction'

test('each run enemy retreats, taunts once, remains interruptible and never attacks during the opening',()=>{
 for(const encounter of [1,2,3] as const){
  const d=createThroneDuel(false,'run');d.encounter=encounter;advanceThroneRunClock(d,3)
  const e=d.combat.fighters[1],x=e.x,feedback=new DuelFeedback();let voice=0,taunt=false
  for(let n=0;n<230&&!d.intro?.done;n++){
   stepThroneDuel(d,NO_INPUT);assert.equal(e.attack,null)
   taunt ||= enemyTaunting(d)
   voice+=feedback.update(d).filter(s=>s.name.startsWith('taunt-')).length
  }
  assert.ok(e.x>x);assert.ok(taunt);assert.equal(voice,1);assert.equal(d.intro?.done,true)
  assert.equal(enemyIntroInput(d),null)
  const interrupted=createThroneDuel(false,'run');advanceThroneRunClock(interrupted,3);enemyIntroInput(interrupted)
  interrupted.combat.fighters[1].stun=5
  assert.equal(enemyIntroInput(interrupted),null);assert.equal(interrupted.intro?.done,true)
 }
})
test('a burn needs a real fire hit, freezes at impact, follows the target and extinguishes without damage',()=>{
 const d=createThroneDuel(),e=d.combat.fighters[1],hp=e.hp
 const hit={id:1,frame:0,kind:'hit' as const,actor:0,target:2,move:'fireball-lp' as const,x:e.x,y:50}
 d.combat.events=[{...hit,kind:'block'}];d.combat.eventSerial=1;updateFireReactions(d,false);assert.equal(d.burns!.length,0)
 d.combat.events=[{...hit,id:2}];d.combat.eventSerial=2;updateFireReactions(d,false)
 assert.equal(d.burns!.length,1);updateFireReactions(d,true);assert.equal(d.burns![0].age,0)
 e.y=60;e.knockdown=40
 for(let i=0;i<30;i++)updateFireReactions(d,false)
 assert.equal(d.burns![0].smoke,null);assert.ok(duelEffects(d).filter(f=>f.tile!==undefined&&f.tile>=8&&f.tile<12).every(f=>f.y>=e.y))
 e.y=0;e.knockdown=13;updateFireReactions(d,false);assert.equal(d.burns![0].smoke,0)
 for(let i=0;i<36;i++)updateFireReactions(d,false)
 assert.equal(d.burns!.length,0);assert.equal(e.hp,hp)
})
test('material contact follows receiver and blocks never ignite',()=>{
 const hit={id:1,frame:0,kind:'hit' as const,actor:0,target:2,move:'palm-hp' as const,x:200,y:50}
 for(const n of [1,2,3] as const)assert.ok(combatEventSounds([hit],360,n).some(s=>(s.file??s.name)===['wood-body','metal-body','porcelain-body'][n-1]))
 assert.ok(combatEventSounds([{...hit,actor:2,target:0}],360,1).some(s=>(s.file??s.name)==='flesh-body'))
 assert.ok(!combatEventSounds([{...hit,move:'fireball-lp',kind:'block'}],360,1).some(s=>s.name==='fire-contact'))
})
test('retreat cycle uses one atlas and never selects a floor pose while moving in either facing',()=>{
 assert.equal(new Set(art.animations['walk-back'].frames.map(f=>f.sheet)).size,1)
 for(const facing of [-1,1] as const){
  const d=createThroneDuel(),f=d.combat.fighters[0],a=new FighterArt();f.facing=facing
  for(let tick=0;tick<180;tick++){
   f.vx=-facing*120;f.x+=f.vx/60
   const p=a.sample(f,tick)!
   assert.equal(p.clip,'walk-back');assert.ok(p.frame>=0&&p.frame<10)
  }
 }
})
