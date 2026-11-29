import test from 'node:test'
import assert from 'node:assert/strict'
import {createThroneDuel,stepThroneDuel,duelHero,duelRigger,riggerWindupTicks,type RiggerAttack,type ThroneDuel} from '../src/throne-duel'
import {NO_INPUT,type PilotInput,type PilotEvent} from '../vendor/ruwa/src/combat/runtime'
import {DuelFeedback,duelEffects,type SoundCue} from '../src/duel-feedback'
import {curtainMotion} from '../src/cast-motion'

function fixture(move:RiggerAttack,facing:1|-1,gap=100){
 const d=createThroneDuel(true);d.phase='fighting'
 const h=duelHero(d),e=duelRigger(d)
 h.x=facing===1?35:325;e.x=h.x+facing*gap;h.facing=facing;e.facing=-facing as 1|-1
 d.pullBeat=move==='double-pull'?1:0
 d.director={stage:'tell',move,ticks:0,turn:6,aim:e.facing};d.director.ticks=riggerWindupTicks(d)
 return d
}
function run(d:ThroneDuel,input:(d:ThroneDuel,t:number)=>Partial<PilotInput>=()=>({}),ticks=230){
 const feedback=new DuelFeedback(),events:PilotEvent[]=[],contacts:{event:PilotEvent;pause:number;sounds:SoundCue[]}[]=[],tells:SoundCue[]=[]
 let serial=d.combat.eventSerial
 for(let t=0;t<ticks;t++){
  stepThroneDuel(d,{...NO_INPUT,...input(d,t)})
  const sounds=feedback.update(d),fresh=d.combat.events.filter(e=>e.id>serial);serial=d.combat.eventSerial
  events.push(...fresh);tells.push(...sounds.filter(s=>s.name==='tell-lunge'))
  for(const event of fresh.filter(e=>e.kind==='hit'||e.kind==='block'))contacts.push({event,pause:d.combat.hitStop,sounds})
  // Isolate this special, while allowing its released projectile to finish.
  if(d.director.stage==='recover')d.director.ticks=999
 }
 return {events,contacts,tells}
}

test('Thread Shot has a real guarded/jumpable projectile with distinct FX in both facings',()=>{
 for(const facing of [1,-1] as const){
  for(const answer of ['hit','block','jump'] as const){
   const d=fixture('thread-shot',facing,120);let jumped=false,sawSpool=false
   const r=run(d,()=>{
    sawSpool ||= duelEffects(d).some(e=>e.color==='#cba4ff')
    if(answer==='block')return {x:-facing}
    if(answer==='jump'&&!jumped&&duelRigger(d).attack?.frame===5){jumped=true;return {jump:true}}
    return {}
   })
   assert.ok(sawSpool);assert.equal(r.events.filter(e=>e.kind==='projectile'&&e.actor===2).length,1)
   const contacts=r.contacts.filter(c=>c.event.actor===2)
   if(answer==='jump'){assert.ok(jumped);assert.equal(contacts.length,0);assert.equal(duelHero(d).hp,140)}
   else {assert.equal(contacts.length,1);assert.equal(contacts[0].event.kind,answer);assert.ok(contacts[0].pause>0);assert.equal(contacts[0].sounds.filter(s=>s.name===(answer==='hit'?'hit-heavy':'block')).length,1)}
   if(answer==='hit')assert.equal(duelHero(d).hp,130)
  }
 }
})

test('Thread Shot high charge is visibly braced and a close low kick interrupts before release',()=>{
 for(const facing of [1,-1] as const){
  const d=fixture('thread-shot',facing,44)
  stepThroneDuel(d,{...NO_INPUT})
  assert.equal(duelRigger(d).guarding,true);assert.equal(duelRigger(d).crouching,false)
  assert.equal(curtainMotion(d).clip,'Block')
  const r=run(d,(_,t)=>({down:true,lk:t===0}),45)
  assert.equal(duelRigger(d).hp,173);assert.equal(d.pullBeat,0)
  assert.equal(r.events.filter(e=>e.kind==='projectile'&&e.actor===2).length,0)
 }
})

test('Thread Shot release art reaches its extended key exactly when the projectile spawns',()=>{
 const d=fixture('thread-shot',1,200)
 while(!d.combat.events.some(e=>e.kind==='projectile'))stepThroneDuel(d,{...NO_INPUT})
 assert.equal(duelRigger(d).attack?.frame,10)
 assert.equal(curtainMotion(d).clip,'Lunge');assert.equal(curtainMotion(d).frame,11)
})

test('Double Pull delivers two separately warned contacts and two impact pauses, or two blocks',()=>{
 for(const facing of [1,-1] as const)for(const guard of [false,true]){
  const d=fixture('double-pull',facing)
  const r=run(d,()=>guard?{x:-facing}:{})
  const actions=r.events.filter(e=>e.kind==='action'&&e.actor===2)
  assert.equal(actions.length,2);assert.ok(actions.every(e=>e.move==='palm-hp'))
  assert.equal(r.tells.length,2)
  const contacts=r.contacts.filter(c=>c.event.actor===2)
  assert.equal(contacts.length,2)
  for(const c of contacts){assert.equal(c.event.kind,guard?'block':'hit');assert.ok(c.pause>0);assert.equal(c.sounds.filter(s=>s.name===(guard?'block':'hit-heavy')).length,1)}
  assert.ok(actions[1].frame-actions[0].frame>=48+24,'first action fully recovers before the warned second pull')
  assert.equal(d.director.stage,'recover');assert.equal(duelHero(d).hp,guard?140:104)
 }
})

test('interrupting or crossing behind the second pull cancels it without homing',()=>{
 for(const facing of [1,-1] as const)for(const cancel of ['interrupt','cross'] as const){
  const d=fixture('double-pull',facing)
  while(!(d.director.stage==='tell'&&d.pullBeat===2))stepThroneDuel(d,{...NO_INPUT,x:-facing})
  if(cancel==='cross'){duelHero(d).x=duelRigger(d).x+facing*70;d.director.ticks=0}
  else {duelHero(d).x=duelRigger(d).x+facing*-44;duelHero(d).blockStun=0}
  const r=run(d,(_,t)=>cancel==='interrupt'?{down:true,lk:t===0}:{},50)
  assert.equal(r.events.filter(e=>e.kind==='action'&&e.actor===2).length,0)
  assert.equal(d.pullBeat,0)
  if(cancel==='interrupt')assert.equal(duelRigger(d).hp,173)
 }
})
