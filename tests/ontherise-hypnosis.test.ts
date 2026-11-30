import test from 'node:test'
import assert from 'node:assert/strict'
import {createThroneDuel,advanceThroneDeadline,duelCue} from '../src/throne-duel'
import {stepCombat,NO_INPUT,type PilotInput} from '../vendor/ruwa/src/combat/runtime'
import {RiseLive} from '../src/ontherise-live'
import {hypnosisEffects} from '../src/hypnosis-effects'
import {castReaction} from '../src/cast-reaction'
import {combatEventSounds} from '../src/duel-feedback'
import {hypnosisArt} from '../src/ontherise-hypnosis'

function setup(dir:1|-1=1,gap=70,encounter:1|2|3=1){
 const d=createThroneDuel(true,'run',0,'ontherise');d.phase='fighting';d.encounter=encounter
 const s=d.combat,[h,e]=s.fighters;h.x=dir===1?120:240;e.x=h.x+dir*gap;h.facing=dir;e.facing=-dir as 1|-1
 const art=new RiseLive();art.sample(d)
 const tick=(input:Partial<PilotInput>={},other:Partial<PilotInput>={})=>{stepCombat(s,{0:{...NO_INPUT,...input},2:{...NO_INPUT,...other}});return art.sample(d)!}
 return {d,s,h,e,art,tick}
}
test('Space crouch/neutral and directional 3 routes in both facings; direct Double Trouble remains',()=>{
 for(const dir of [1,-1] as const)for(const [input,move] of [
  [{uppercut:true,down:true,x:-dir},'double-trouble'],[{fireball:true,x:-dir},'hypnosis'],[{uppercut:true},'twin-tempest'],[{fireball:true},'double-trouble']
 ] as const){const t=setup(dir);t.tick(input);assert.equal(t.h.attack?.move,move)}
 const t=setup();t.h.twinCooldown=100;t.tick({down:true,uppercut:true});assert.equal(t.h.attack?.move,'double-trouble')
 const forward=setup();forward.tick({x:1,fireball:true});assert.equal(forward.h.attack?.move,'prism-rush')
})
test('Hypnosis gives one zero-damage head reaction, frozen contact and a bounded daze for every enemy',()=>{
 for(const encounter of [1,2,3] as const)for(const dir of [1,-1] as const){
  const t=setup(dir,70,encounter),hp=t.e.hp,poses=new Set<number>()
  t.tick({x:-dir,fireball:true})
  for(let i=0;i<35&&!t.e.hypnosisTicks;i++){const v=t.tick();poses.add(v.hero.cell.pose!)}
  assert.equal(t.e.hypnosisTicks,90);assert.equal(t.e.hp,hp);assert.equal(t.e.stun,90)
  const event=t.s.events.find(e=>e.kind==='hit'&&e.move==='hypnosis')!;assert.equal(event.damage,0)
  assert.equal(castReaction(t.d,20)?.clip,'Hit_Head');assert.match(duelCue(t.d),/HYPNOTIZED/)
  const v=t.art.sample(t.d),fx=hypnosisEffects(t.s)
  for(let i=0;i<8;i++){assert.deepEqual(t.tick(),v);assert.deepEqual(hypnosisEffects(t.s),fx)}
  for(let i=0;i<120;i++)t.tick()
  assert.equal(t.e.stun,0);assert.equal(t.e.hypnosisTicks,0);assert.equal(t.h.attack,null)
  assert.equal(t.s.events.filter(e=>e.kind==='hit'&&e.move==='hypnosis').length,1)
  assert.equal(t.art.sample(t.d)!.partner.path,'ontherise-v2/double-trouble.png')
  assert.equal(t.art.sample(t.d)!.partner.facing,-dir)
  assert.deepEqual(combatEventSounds([event],360,encounter,false,true).map(x=>x.name),['hype-ignite'])
 }
})
test('Guard, crouch, range and airborne targets avoid the daze; cooldown applies to misses',()=>{
 for(const mode of ['guard','crouch','range','air','immune'] as const){
  const t=setup(1,mode==='range'?160:70)
  if(mode==='guard')t.e.stationaryGuard=true
  if(mode==='immune')t.e.hypnosisImmunity=360
  if(mode==='air'){t.e.y=200;t.e.vy=500}
  for(let i=0;i<80;i++)t.tick(i===0?{x:-1,fireball:true}:{},mode==='guard'?{x:1}:mode==='crouch'?{down:true}:{})
  assert.equal(t.e.hp,t.e.maxHp,mode);assert.ok(!t.e.hypnosisTicks,mode);assert.ok(t.h.hypnosisCooldown!>0)
  if(mode==='guard')assert.ok(t.s.events.some(e=>e.kind==='block'&&e.move==='hypnosis'))
  t.tick({x:-1,fireball:true});assert.equal(t.h.attack,null)
 }
})
test('The next damaging hit breaks hypnosis and cannot refresh it; holding 3 does not repeat',()=>{
 const t=setup(1,56);t.tick({x:-1,fireball:true});for(let i=0;i<80&&t.h.attack;i++)t.tick()
 assert.ok(t.e.hypnosisTicks);t.tick({lp:true});for(let i=0;i<30&&!t.s.events.some(e=>e.kind==='hit'&&e.move==='lp');i++)t.tick()
 assert.ok(t.e.hp<t.e.maxHp);assert.equal(t.e.hypnosisTicks,undefined);assert.equal(t.e.dazedTicks,undefined);assert.ok(t.e.hypnosisImmunity!>0)
 const held=setup();for(let i=0;i<400;i++)held.tick({x:-1,fireball:true})
 assert.equal(held.s.events.filter(e=>e.kind==='action'&&e.move==='hypnosis').length,1)
})
test('Startup can be interrupted and timeout clears the spell; each atlas has ten aligned poses',()=>{
 const t=setup(1,42);t.tick({x:-1,fireball:true});for(let i=0;i<8;i++)t.tick();t.tick({}, {lp:true});for(let i=0;i<30;i++)t.tick()
 assert.ok(t.h.hp<t.h.maxHp);assert.ok(!t.e.hypnosisTicks);assert.equal(t.h.attack,null)
 for(let i=0;i<20;i++)t.tick();assert.equal(t.art.sample(t.d)!.partner.facing,-t.h.facing)
 const timed=setup();timed.tick({x:-1,fireball:true});for(let i=0;i<30&&!timed.e.hypnosisTicks;i++)timed.tick();advanceThroneDeadline(timed.d,292)
 assert.equal(timed.d.phase,'defeat');assert.equal(timed.h.attack,null);assert.ok(!timed.e.hypnosisTicks);assert.equal(timed.e.stun,0)
 for(const clip of Object.values(hypnosisArt.clips)){assert.equal(clip.length,10);for(const c of clip){assert.equal(c.w,192);assert.equal(c.h,192);assert.ok(c.x+c.w<=1024&&c.y+c.h<=768)}}
})
