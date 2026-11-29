// Archived incremental pack contracts. The installed replacement is tested in art.test.ts.
import test from 'node:test'
import assert from 'node:assert/strict'
import {LegacyFighterArt as FighterArt,legacyArt as art} from '../src/art'
import {createCombat,stepCombat,NO_INPUT,MOVES,moveFor,attackBox,type MoveId} from '../vendor/ruwa/src/combat/runtime'
import {walkMetadataIssue} from '../vendor/ruwa/src/pilot/sprite-timing'
import adultContacts from '../vendor/ruwa/data/tendai-adult-contacts-v1.json'
import identityBaseline from '../assets/animations/tendai-identity-v2/baseline-scene.json'
import normalBaseline from '../assets/animations/tendai-normal-inbetweens-v1/baseline-scene.json'
const smoothedNormals=new Set(['jab','cross','weak-kick','strong-kick','low-lp','low-lk','low-hk','air-lp','air-hp','air-lk','air-hk'])
const identityClips=new Set(['block-high','block-low','crouch-transition','defeat','downed','floor-impact','getup','grabbed-thrown','guard','hurt','hurt-air','hurt-heavy','knockdown','landing','landing-committed','low-guard','turn','walk-back'])

test('every active clip uses the adult design and freshly matched review data',()=>{
 for(const key of Object.keys(art.animations) as (keyof typeof art.animations)[]){
  assert.equal(art.sources[key].folder,smoothedNormals.has(key)?'tendai-normal-inbetweens-v1':key==='low-hp'?'tendai-crouch-punch-v2':key==='uppercut-descent'?'tendai-descent-v1':key==='grapple-strikes'?'grapple-strikes-v1':key==='phoenix-rise'?'tendai-phoenix-v1':key==='paired-throw'?'paired-throws-v1':identityClips.has(key)?'tendai-identity-v2':['uppercut-lp','uppercut-hp'].includes(key)?'tendai-uppercut-v3':'tendai-adult-v1')
  assert.equal(art.animations[key].contentHash,art.review.clips[key].contentHash)
  assert.equal(art.review.clips[key].ownerVisualApproval,'pending')
 }
})

test('identity replacement preserves every action clock and all attack contact art',()=>{
 for(const key of Object.keys(identityBaseline.animations) as (keyof typeof identityBaseline.animations)[]){
  if(key==='low-hp')continue // separately authorized crouching-punch replacement, checked below
  if(smoothedNormals.has(key)){
   const before=normalBaseline.animations[key],after=art.animations[key]
   assert.deepEqual(after.frames.slice(0,before.frames.length),before.frames,`${key}: original frames preserved`)
   assert.ok('phaseFrames' in after&&'phaseFrames' in before)
   assert.deepEqual(after.phaseFrames.active,before.phaseFrames.active,`${key}: same contacts`)
   assert.equal(after.frames.length,before.frames.length+2)
   continue
  }
  const before=identityBaseline.animations[key],after=art.animations[key]
  if(key==='walk-back')assert.deepEqual(after.frames.map(f=>[f.durationMs,f.w,f.h]),before.frames.map(f=>[f.durationMs,f.w,f.h]),key) // cells repacked without changing their pixels
  else assert.deepEqual(after.frames.map(f=>[f.durationMs,f.x,f.y,f.w,f.h,f.sheet]),before.frames.map(f=>[f.durationMs,f.x,f.y,f.w,f.h,f.sheet]),key)
  if(!identityClips.has(key))assert.equal(after.contentHash,before.contentHash,`${key}: approved attack/idle art must remain unchanged`)
  else assert.notEqual(after.contentHash,before.contentHash,`${key}: corrected pack installed`)
 }
})

test('crouching heavy punch adds exposures within unchanged action windows',()=>{
 const c=art.animations['low-hp'];assert.equal(c.frames.length,10)
 assert.deepEqual([MOVES['low-hp'].startup,MOVES['low-hp'].active,MOVES['low-hp'].recovery],[8,5,23])
 for(const [phase,ticks] of [['startup',8],['active',5],['recovery',23]] as const){
  const ms=c.phaseFrames[phase].reduce((n,i)=>n+c.frames[i].durationMs,0)
  assert.ok(Math.abs(ms-ticks*1000/60)<.001)
 }
 assert.equal(MOVES['low-hp'].damage,13)
})
test('adult foot contacts fit bounded locomotion correction',()=>{
 for(const name of ['walk','walk-back'] as const)assert.equal(walkMetadataIssue(art.animations[name],art.review.clips[name].locomotion as any),null)
})
test('adult contacts identify precisely the installed images',()=>{
 for(const [name,profile] of Object.entries(adultContacts))assert.equal(profile.contentHash,art.animations[name as keyof typeof art.animations].contentHash)
})
test('adult active contact boxes follow the selected hand or shoe in either facing',()=>{
 for(const facing of [1,-1] as const)for(const move of ['lp','hp','lk','hk','low-lp','low-hp','low-lk','low-hk','air-lp','air-hp','air-lk','air-hk','uppercut-lp','uppercut-hp','palm-lp','palm-hp'] as MoveId[]){
  const s=createCombat([{id:0,character:'tendai',x:400}]),f=s.fighters[0],selector=new FighterArt()
  f.artProfile='adult-tendai-v1';f.facing=facing;if(move.startsWith('air-'))f.y=50
  const m=moveFor(f,move)
  for(let tick=m.startup;tick<m.startup+m.active;tick++){
   f.attack={move,frame:tick,connected:false,confirmed:false,facing,missed:false}
   const pose=selector.sample(f,tick)!,profile=adultContacts[pose.clip as keyof typeof adultContacts],contact=profile.frames.find(c=>c.frame===pose.frame),box=attackBox(f)
   if(!contact&&move.startsWith('uppercut')){assert.equal(box,null,'travel poses must not damage');continue}
   assert.ok(contact&&box,`${move}/${tick}/${pose.clip}/${pose.frame}`)
   const x=f.x+facing*contact.x,y=f.y+contact.y
   assert.ok(x>=box.x&&x<=box.x+box.width&&y>=box.y&&y<=box.y+box.height,`${move}/${tick}/${facing}`)
  }
 }
})
test('all four normals, crouching/air variants and Tendai specials have matching phase data',()=>{
 const clips={lp:'jab',hp:'cross',lk:'weak-kick',hk:'strong-kick'}
 for(const move of ['lp','hp','lk','hk','low-lp','low-hp','low-lk','low-hk','air-lp','air-hp','air-lk','air-hk','fireball-lp','fireball-hp','uppercut-lp','uppercut-hp','palm-lp','palm-hp']){
  const name=(clips[move as keyof typeof clips]??move) as keyof typeof art.animations
  const c=art.animations[name],r=art.review.clips[name] as {contentHash:string,phaseFrames?:Record<string,number[]>}
  assert.ok(c,move);assert.equal(c.contentHash,r.contentHash);assert.ok(r.phaseFrames?.active?.length,move)
 }
})
test('every active Tendai attack has a frame in both facings through its complete action clock',()=>{
 for(const facing of [1,-1] as const)for(const move of ['lp','hp','lk','hk','low-lp','low-hp','low-lk','low-hk','air-lp','air-hp','air-lk','air-hk','fireball-lp','fireball-hp','uppercut-lp','uppercut-hp','palm-lp','palm-hp'] as MoveId[]){
  const s=createCombat([{id:0,character:'tendai',x:400}]),f=s.fighters[0],selector=new FighterArt()
  f.artProfile='adult-tendai-v1';f.facing=facing;if(move.startsWith('air-'))f.y=50
  const m=moveFor(f,move)
  for(let i=0;i<m.startup+m.active+m.recovery;i++){f.attack={move,frame:i,connected:false,confirmed:false,facing,missed:false};const chosen=selector.sample(f,i);assert.ok(chosen,`${move}/${i}/${facing}`);const c=art.animations[chosen.clip as keyof typeof art.animations];assert.ok(c.frames[chosen.frame])}
 }
})
test('walking, guard, crouch, jump and recovery always retain a selected frame',()=>{
 const s=createCombat([{id:0,character:'tendai',x:300},{id:1,character:'tendai',presentation:'training',team:1,x:700}]);const selector=new FighterArt()
 for(let i=0;i<450;i++){stepCombat(s,{0:{...NO_INPUT,x:i<100?1:i<200?-1:0,down:i>=200&&i<270,jump:i===300},1:NO_INPUT});assert.ok(selector.sample(s.fighters[0],s.frame,s.hitStop>0),String(i))}
})
