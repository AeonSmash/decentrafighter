import test from 'node:test'
import assert from 'node:assert/strict'
import {createEncounter,stepEncounter,actor,HERO,BOSS,PUPPET} from '../src/encounter'
import {NO_INPUT,type PilotInput} from '../vendor/ruwa/src/combat/runtime'

test('Tendai accepts both strengths of all three special motions in both facings',()=>{
 for(const facing of [1,-1])for(const punch of ['lp','hp'])for(const kind of ['fireball','uppercut','palm']){
  const e=createEncounter(true),hero=actor(e,HERO);hero.x=480;actor(e,BOSS).x=480+facing*180;actor(e,PUPPET).x=480+facing*400
  const step=(input:Partial<PilotInput>={})=>stepEncounter(e,{...NO_INPUT,...input})
  step();const dir=kind==='palm'?-facing:facing
  if(kind==='uppercut')step({x:dir})
  step({down:true});step({down:true,x:dir,...(kind==='uppercut'?{[punch]:true}:{})})
  if(kind!=='uppercut')step({x:dir,[punch]:true})
  assert.equal(hero.attack?.move,`${kind}-${punch}`,`${kind}/${punch}/${facing}`)
  if(kind==='fireball'){
   for(let i=0;i<60&&!e.combat.projectiles.length;i++)step()
   assert.equal(e.combat.projectiles.length,1);assert.equal(Math.sign(e.combat.projectiles[0].vx),facing)
   for(let i=0;i<100;i++)step()
   assert.ok(actor(e,BOSS).hp<240);assert.equal(e.combat.projectiles.length,0)
  }
 }
})
