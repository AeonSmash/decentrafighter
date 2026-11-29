import test from 'node:test'
import assert from 'node:assert/strict'
import {createCombat,stepCombat,NO_INPUT,MOVES,attackBox,hurtBox,type PilotInput,type PilotEvent} from '../vendor/ruwa/src/combat/runtime'
import {DuelInput} from '../src/duel-input'
import {DuelFeedback,duelEffects} from '../src/duel-feedback'
import {createThroneDuel,stepThroneDuel,duelHero,duelRigger} from '../src/throne-duel'
import {CurtainSpriteSelector,sampleCastSprite} from '../src/cast-sprites'
import {curtainMotion} from '../src/cast-motion'

function fixture(facing:1|-1=1,gap=44,x=400){
 const s=createCombat([{id:0,character:'tendai',x},{id:1,character:'tendai',presentation:'training',team:1,x:x+facing*gap,hp:200}])
 const [hero,target]=s.fighters;hero.artProfile='adult-tendai-v1';hero.facing=facing;target.stationaryGuard=true
 return {s,hero,target}
}
function run(f:ReturnType<typeof fixture>,input:(tick:number)=>Partial<PilotInput>,defense:Partial<PilotInput>={}){
 const events:PilotEvent[]=[];let serial=0
 for(let i=0;i<180;i++){
  stepCombat(f.s,{0:{...NO_INPUT,...input(i)},1:{...NO_INPUT,...defense}})
  for(const e of f.s.events.filter(e=>e.id>serial)){
   events.push(e)
   if(e.kind==='hit'&&e.actor===0&&e.move?.startsWith('uppercut')){
    const b=attackBox(f.hero)!,h=hurtBox(f.target)
    assert.ok(b&&e.x>=b.x&&e.x<=b.x+b.width&&e.y>=b.y&&e.y<=b.y+b.height,'every impact intersects the actual fist')
    assert.ok(e.y>=h.y-.02&&e.y<=h.y+h.height+.02,'no invented remote contact')
   }
  }
  serial=f.s.eventSerial
 }
 return events
}
test('kneeling uppercut hits body, chin, then airborne in both facings; light has two hits',()=>{
 for(const facing of [1,-1] as const)for(const strength of ['lp','hp'] as const){
  const f=fixture(facing),move=`uppercut-${strength}` as const
  f.hero.specialBuffer={move,facing,remaining:6}
  const events=run(f,()=>({})),hits=events.filter(e=>e.kind==='hit'&&e.actor===0)
  assert.deepEqual(hits.map(e=>e.damage),strength==='hp'?[5,6,9]:[5,8])
  assert.deepEqual(hits.map(e=>e.strike),strength==='hp'?[1,2,3]:[1,2])
  assert.equal(f.target.hp,200-MOVES[move].damage)
  assert.ok(hits[0].y<60&&hits[1].y>85&&hits[1].y>hits[0].y)
  const launch=events.find(e=>e.kind==='launch')!
  assert.ok(launch.frame>hits[1].frame,'kneeling body and rising chin hits precede takeoff')
  if(strength==='hp')assert.ok(hits[2].y>hits[1].y+20&&hits[2].frame>launch.frame)
  assert.equal(events.filter(e=>e.kind==='knockdown').length,1)
  assert.equal(f.hero.attack,null);assert.equal(f.hero.y,0)
 }
})
test('edge spacing can lose follow-ups, whiffs stay empty, and guard prevents damage',()=>{
 const edge=fixture(1,54),edgeHits=run(edge,i=>({uppercut:i===0})).filter(e=>e.kind==='hit')
 assert.equal(edgeHits.length,1,'body contact does not guarantee a distant chin hit')
 const whiff=fixture(1,160),miss=run(whiff,i=>({uppercut:i===0}))
 assert.equal(miss.filter(e=>e.kind==='hit').length,0);assert.ok(miss.some(e=>e.kind==='miss'))
 for(const facing of [1,-1] as const){const guard=fixture(facing),e=run(guard,i=>({uppercut:i===0}),{x:facing});assert.equal(guard.target.hp,200);assert.ok(e.some(e=>e.kind==='block'));assert.equal(e.filter(e=>e.kind==='hit').length,0)}
})
test('corners and prior combo hits cannot duplicate or prematurely knock down rising contacts',()=>{
 for(const facing of [1,-1] as const){
  const f=fixture(facing,40,facing===1?900:60)
  f.target.hitsTaken=2;f.target.lastAttacker=0;f.target.stun=30
  const e=run(f,i=>({uppercut:i===0})),hits=e.filter(e=>e.kind==='hit')
  assert.deepEqual(hits.map(e=>e.strike),[1,2,3]);assert.equal(f.target.hp,180)
  assert.ok(f.s.fighters.every(f=>f.x>=20&&f.x<=940))
 }
})
test('one-press specials are accepted once while held, and share landing/recovery restrictions',()=>{
 for(const key of ['uppercut','fireball','palm'] as const){
  const f=fixture(),e=run(f,()=>({[key]:true}))
  assert.equal(e.filter(e=>e.kind==='action'&&e.actor===0).length,1,key)
  assert.equal(e.find(e=>e.kind==='action')?.move,key==='uppercut'?'uppercut-hp':key==='fireball'?'fireball-lp':'palm-hp')
 }
 const f=fixture();f.hero.landing=20
 stepCombat(f.s,{0:{...NO_INPUT,uppercut:true},1:NO_INPUT});assert.equal(f.hero.attack,null)
 for(let i=0;i<25;i++)stepCombat(f.s,{0:NO_INPUT,1:NO_INPUT})
 assert.equal(f.hero.attack,null,'an expired tap cannot bypass long recovery')
 f.hero.stun=5;stepCombat(f.s,{0:{...NO_INPUT,uppercut:true},1:NO_INPUT});assert.equal(f.hero.attack,null)
 const legacy=fixture();delete legacy.hero.artProfile;run(legacy,i=>({uppercut:i===0}));assert.equal(legacy.target.hp,200)
})
test('special taps survive fixed-tick scheduling but cannot leak through a focus change',()=>{
 const input=new DuelInput();input.setFocus(true);input.observe({})
 input.observe({uppercut:{held:false,down:true,up:true}});input.observe({});assert.equal(input.consume().uppercut,true);assert.deepEqual(input.consume(),NO_INPUT)
 input.observe({fireball:{held:true,down:true,up:false}});input.setFocus(false);input.setFocus(true)
 input.observe({fireball:{held:true,down:true,up:false}});input.observe({fireball:{held:true,down:false,up:false}});assert.deepEqual(input.consume(),NO_INPUT)
})
test('early counterhit interrupts the kneeling startup before any uppercut contacts',()=>{
 const f=fixture();let serial=0;const hits:PilotEvent[]=[]
 for(let i=0;i<90;i++){
  stepCombat(f.s,{0:{...NO_INPUT,uppercut:i===0},1:{...NO_INPUT,lp:i===0}})
  hits.push(...f.s.events.filter(e=>e.id>serial&&e.kind==='hit'));serial=f.s.eventSerial
 }
 assert.ok(hits.some(e=>e.actor===1));assert.equal(hits.filter(e=>e.actor===0).length,0);assert.equal(f.hero.y,0)
})
test('each confirmed rising strike has one impact sound, with a heavy finish; held updates do not replay',()=>{
 const f=fixture(),events=run(f,i=>({uppercut:i===0})),d=createThroneDuel(),feedback=new DuelFeedback()
 d.combat.events=events;d.combat.eventSerial=events.at(-1)!.id
 const cues=feedback.update(d);assert.deepEqual(cues.filter(c=>c.name.startsWith('hit-')).map(c=>c.name),['hit-uppercut-body','hit-uppercut-chin','hit-uppercut-finish'])
 assert.equal(feedback.update(d).filter(c=>c.name.startsWith('hit-')).length,0)
})

test('every uppercut contact immediately recoils the training rigger, then holds pose and spark for its full pause',()=>{
 for(const facing of [1,-1] as const)for(const strength of ['lp','hp'] as const){
  const d=createThroneDuel(true),hero=duelHero(d),target=duelRigger(d),selector=new CurtainSpriteSelector(),feedback=new DuelFeedback()
  d.phase='fighting';hero.x=180;target.x=hero.x+44*facing;hero.facing=facing;target.stationaryGuard=true
  hero.specialBuffer={move:`uppercut-${strength}`,facing,remaining:6}
  let serial=0;const clips:string[]=[],pauses:number[]=[],cues:string[]=[]
  let frozen:{pose:number;hp:number;spark:ReturnType<typeof duelEffects>}|null=null
  for(let i=0;i<180;i++){
   const wasFrozen=d.combat.hitStop>0
   stepCombat(d.combat,{0:NO_INPUT,2:NO_INPUT})
   const fresh=d.combat.events.filter(e=>e.id>serial&&e.kind==='hit');serial=d.combat.eventSerial
   const render=selector.sample(d);cues.push(...feedback.update(d).filter(c=>c.name.startsWith('hit-')).map(c=>c.name))
   if(fresh.length){
    const e=fresh[0];assert.equal(target.impact?.id,e.id);assert.equal(target.impact?.age,0)
    assert.equal(render.frame.pose,sampleCastSprite('curtain-rigger',render.clip,0).pose,'new recoil must be visible before hitstop')
    clips.push(render.clip);pauses.push(d.combat.hitStop)
    frozen={pose:render.frame.pose,hp:target.hp,spark:duelEffects(d)};assert.ok(frozen.spark.length)
   }else if(wasFrozen&&frozen){
    assert.equal(render.frame.pose,frozen.pose);assert.equal(target.hp,frozen.hp);assert.equal(target.impact?.age,0)
    assert.deepEqual(duelEffects(d),frozen.spark,'spark must hold with the impact artwork')
   }
  }
  assert.deepEqual(clips,strength==='hp'?['Hit_Body','Hit_Head','Hit_Launch']:['Hit_Body','Hit_Launch'])
  assert.deepEqual(pauses,strength==='hp'?[8,10,12]:[7,10])
  assert.deepEqual(cues,strength==='hp'?['hit-uppercut-body','hit-uppercut-chin','hit-uppercut-finish']:['hit-light','hit-heavy'])
 }
})

test('a new hit in the same region restarts recoil immediately; fatal recoil proceeds to defeat',()=>{
 const d=createThroneDuel(true),target=duelRigger(d),selector=new CurtainSpriteSelector();d.phase='fighting'
 target.stun=30;target.impact={id:1,age:8,zone:'head',facing:-1}
 const older=selector.sample(d);assert.notEqual(older.frame.pose,sampleCastSprite('curtain-rigger','Hit_Head',0).pose)
 target.impact={id:2,age:0,zone:'head',facing:-1};d.combat.hitStop=10;d.combat.frame++
 const fresh=selector.sample(d);assert.equal(fresh.frame.pose,sampleCastSprite('curtain-rigger','Hit_Head',0).pose)
 assert.equal(fresh.facing,-1);assert.equal(fresh.impactId,2)
 target.hp=0;d.phase='victory';d.finishTicks=21
 assert.equal(curtainMotion(d).clip,'Defeat','terminal combat must not leave the victim frozen in recoil')
})

test('the winning uppercut holds its final impact before the victory animation advances',()=>{
 const d=createThroneDuel(true),hero=duelHero(d),target=duelRigger(d),selector=new CurtainSpriteSelector()
 d.phase='fighting';hero.x=80;target.x=124;target.hp=20;d.director.stage='recover';d.director.ticks=90
 for(let i=0;i<180&&d.phase==='fighting';i++){stepThroneDuel(d,{...NO_INPUT,uppercut:i===0});selector.sample(d)}
 assert.equal(d.phase,'victory');assert.equal(d.combat.hitStop,12);assert.equal(d.finishTicks,0)
 const impact=selector.sample(d),spark=duelEffects(d);assert.equal(impact.clip,'Hit_Launch')
 for(let i=0;i<12;i++){stepThroneDuel(d,NO_INPUT);assert.equal(d.finishTicks,0);assert.equal(selector.sample(d).frame.pose,impact.frame.pose);assert.deepEqual(duelEffects(d),spark)}
 for(let i=0;i<21;i++)stepThroneDuel(d,NO_INPUT)
 assert.equal(selector.sample(d).clip,'Hit_Launch','final blow now completes its physical arc')
 for(let i=0;i<100;i++)stepThroneDuel(d,NO_INPUT)
 assert.equal(selector.sample(d).clip,'Defeat')
})
