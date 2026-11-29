import test from 'node:test'
import assert from 'node:assert/strict'
import {createThroneDuel} from '../src/throne-duel'
import {DuelInput} from '../src/duel-input'
import {FighterArt,art} from '../src/art'
import {NO_INPUT,stepCombat,moveFor,attackRecovery,type PilotInput} from '../vendor/ruwa/src/combat/runtime'
import {unifiedContact} from '../vendor/ruwa/src/combat/unified-tendai-contact'
import {readFileSync} from 'node:fs'
import {tendaiReactionFlow} from '../src/tendai-flow-review'

function fixture(facing:1|-1=1){
 const d=createThroneDuel(false,'run'),s=d.combat,[h,e]=s.fighters
 h.x=facing===1?60:290;e.x=facing===1?290:60;h.facing=facing;e.facing=-facing as 1|-1
 const tick=(input:Partial<PilotInput>={})=>stepCombat(s,{[h.id]:{...NO_INPUT,...input},[e.id]:NO_INPUT})
 return {s,h,e,tick}
}
const down={held:true,down:true,up:false},up={held:false,down:false,up:true}
const input=()=>{const i=new DuelInput();i.setFocus(true);i.observe({});return i}

test('Tendai retains a quick crouch/Space chord after physical release, without retaining movement',()=>{
 for(const facing of [-1,1] as const){
  const f=fixture(facing),i=input()
  i.observe({down,uppercut:down});i.observe({down:up,uppercut:up})
  const tap=i.consume();assert.equal(tap.down,false);assert.equal(tap.x,0);assert.equal(tap.intents?.uppercut?.down,true)
  f.tick(tap);assert.equal(f.h.attack?.move,'uppercut-hp')
  assert.deepEqual(i.consume(),NO_INPUT)
  i.observe({down,lp:down});i.reset();i.observe({});assert.deepEqual(i.consume(),NO_INPUT)
 }
})

test('quick forward/back Space chords retain their selected direction in both facings',()=>{
 for(const facing of [-1,1] as const)for(const relative of [-1,1]){
  const f=fixture(facing),i=input(),key=facing*relative===1?'right':'left'
  i.observe({[key]:down,uppercut:down});i.observe({[key]:up,uppercut:up});const tap=i.consume()
  assert.equal(tap.x,0);f.tick(tap);assert.equal(f.h.attack?.move,relative===1?'palm-hp':'fireball-lp')
 }
})

test('eight-tick Tendai buffer improves late follow-ups but expires early taps and never repeats held actions',()=>{
 for(const remaining of [1,6,7,8,9,14]){
  const f=fixture();f.tick({hk:true});const attack=f.h.attack!,m=moveFor(f.h,attack.move),end=m.startup+m.active+attackRecovery(attack)
  while(f.h.attack!.frame<end-remaining)f.tick()
  f.tick({lp:true});assert.equal(f.h.attack===attack,remaining>1)
  for(let n=1;n<remaining;n++)f.tick({lp:true})
  assert.equal(f.h.attack?.move,remaining<=8?'lp':undefined,String(remaining))
  for(let n=0;n<80;n++)f.tick({lp:true})
  assert.equal(f.s.events.filter(e=>e.kind==='action'&&e.actor===f.h.id&&e.move==='lp').length,remaining<=8?1:0)
 }
})

test('a buffered crouching punch keeps its stance, then live direction resumes after committed recovery',()=>{
 for(const facing of [-1,1] as const){
  const f=fixture(facing);f.tick({hk:true});const first=f.h.attack!,m=moveFor(f.h,first.move),end=m.startup+m.active+attackRecovery(first)
  while(f.h.attack!.frame<end-4)f.tick()
  f.tick({lp:true,down:true});assert.equal(f.h.crouching,false,'committed standing strike cannot duck early')
  for(let n=0;n<4&&f.h.attack===first;n++)f.tick()
  assert.equal(f.h.attack?.move,'low-lp');assert.equal(f.h.crouching,true)
  for(let n=0;n<90&&f.h.attack;n++)f.tick({x:-facing})
  f.tick({x:-facing});assert.equal(f.h.crouching,false);assert.equal(Math.sign(f.h.vx),-facing)
 }
})

test('crouch/low guard and low attack recovery keep the same planted shoe; active poses remain exact during hitstop',()=>{
 for(const facing of [-1,1] as const)for(const move of ['low-lp','low-hp','low-lk','low-hk'] as const){
  const {h}=fixture(facing),selector=new FighterArt();let tick=0;selector.sample(h,tick++);h.crouching=true
  for(let n=0;n<12;n++)selector.sample(h,tick++)
  const m=moveFor(h,move)
  for(let frame=0;frame<m.startup+m.active+m.recovery;frame++){
   h.attack={move,frame,facing,connected:false,confirmed:false,missed:false}
   const p=selector.sample(h,tick++)!
   if(frame>=m.startup&&frame<m.startup+m.active){assert.equal(p.frame,4);assert.equal(p.offsetX,0);assert.equal(p.offsetY,0);assert.deepEqual(selector.sample(h,tick++,true),p)}
  }
  h.attack=null;let plant:number|undefined
  for(let n=0;n<100;n++){
   h.guarding=n>50;const p=selector.sample(h,tick++)!
   if(n<2)continue
   assert.ok(['crouch','low-guard'].includes(p.clip));assert.ok(p.contact);plant??=p.contact.worldX;assert.ok(Math.abs(plant-p.contact.worldX)<.001)
  }
 }
})

test('standing block begins braced, and landing settles without delaying a fresh attack',()=>{
 const {h}=fixture(),selector=new FighterArt();selector.sample(h,0)
 h.blockStun=12;h.blockReaction={duration:12} as typeof h.blockReaction
 assert.equal(selector.sample(h,1,true)?.frame,3)
 h.blockStun=0;h.landing=1;h.landingDuration=3;assert.equal(selector.sample(h,2)?.clip,'landing')
 h.landing=0;const settle=selector.sample(h,3)!;assert.equal(settle.clip,'landing')
 h.attack={move:'lp',frame:0,facing:1,connected:false,confirmed:false,missed:false}
 assert.equal(selector.sample(h,4)?.clip,'jab')
})

test('actual low-block, knockdown/get-up and jump/landing states select continuous reaction clips in both facings',()=>{
 for(const facing of [-1,1] as const){
  for(const [mode,expected] of [['low-block',['low-guard','block-low']],['knockdown-cycle',['floor-impact','downed','getup']],['landing-cycle',['jump','landing']]] as const){
   const frames=tendaiReactionFlow(mode,facing),clips=frames.map(f=>f.selection.clip)
   for(const clip of expected)assert.ok(clips.includes(clip),mode+'/'+clip)
   if(mode==='knockdown-cycle')assert.ok(!clips.slice(clips.indexOf('floor-impact'),clips.lastIndexOf('getup')).includes('idle'))
  }
 }
 const inventory=JSON.parse(readFileSync('review/tendai-response-v1/inventory.json','utf8'))
 const crouch=inventory.clips.find((c:any)=>c.clip==='crouch'),transition=inventory.clips.find((c:any)=>c.clip==='crouch-transition')
 assert.ok(Math.abs(crouch.bounds[0][1]-transition.bounds[9][1])<=2,'no crouch depth overshoot')
})

test('corrected artwork has ten unique drawings per source, matching contact metadata and native/browser sheets',()=>{
 const packing=JSON.parse(readFileSync('assets/animations/tendai-response-v1/packing.json','utf8'))
 const inventory=JSON.parse(readFileSync('review/tendai-response-v1/inventory.json','utf8'))
 for(const [name,record] of Object.entries(packing) as [keyof typeof art.animations,any][]){
  assert.equal(record.frames.length,10);assert.equal(art.animations[name].frames.length,10)
  assert.equal(inventory.clips.find((clip:any)=>clip.clip===name).unique,10)
  for(const f of art.animations[name].frames){assert.deepEqual(readFileSync('scene/assets/art/'+f.sheet),readFileSync('public/art/scene/'+f.sheet))}
 }
 const {h}=fixture();h.attack={move:'low-hk',frame:4,facing:1,connected:false,confirmed:false,missed:false}
 assert.equal(unifiedContact(h)?.x,54);assert.equal(art.counts.atlases,19)
})
