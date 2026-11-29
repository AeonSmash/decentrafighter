import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {art,FighterArt} from '../src/art'
import {createThroneDuel} from '../src/throne-duel'
import {createCombat,stepCombat,NO_INPUT,moveFor,attackBox,tendaiPunchContact} from '../vendor/ruwa/src/combat/runtime'
import {walkMetadataIssue,type WalkMetadata} from '../vendor/ruwa/src/pilot/sprite-timing'
import {unifiedContact} from '../vendor/ruwa/src/combat/unified-tendai-contact'
import {tendaiSpecialPose} from '../vendor/ruwa/src/pilot/special-motion'
import {TENDAI_MOVES,rehearseImpact} from '../src/impact-rehearsal'
import {rehearseThrow} from '../src/throw-rehearsal'
import {rehearseDescent} from '../src/descent-rehearsal'
const fresh=()=>{const s=createCombat([{id:0,character:'tendai',x:400},{id:1,character:'tendai',presentation:'training',team:1,x:700}]);s.fighters[0].artProfile='adult-tendai-v1';s.fighters[0].artRevision='unified-v1';return s}
test('all 51 installed clips have ten registered frames from the same new art library',()=>{
 assert.equal(Object.keys(art.animations).length,51)
 for(const [name,c] of Object.entries(art.animations)){
  const r=art.review.clips[name as keyof typeof art.review.clips]
  assert.equal(c.frames.length,10,name);assert.equal(c.contentHash,r.contentHash)
  assert.equal(art.sources[name as keyof typeof art.sources].folder,'tendai-unified-v1')
  for(const f of c.frames){assert.match(f.sheet,/^tendai-unified-/);assert.equal(f.w,192);assert.equal(f.h,192);assert.ok(f.x+192<=1024&&f.y+192<=1024);assert.ok(f.durationMs>0)}
 }
 // Low guard shares the crouch loop, and the stance transition ends on three
 // of those drawings. Every named clip still has ten distinct exposures.
 assert.equal(art.counts.uniqueDrawings,447);assert.equal(art.counts.atlases,19)
 assert.equal(createThroneDuel().combat.fighters[0].artRevision,'unified-v1')
})
test('native and browser load identical new pixels for every referenced atlas',()=>{
 const hash=(p:string)=>createHash('sha256').update(readFileSync(p)).digest('hex')
 for(const sheet of new Set(Object.values(art.animations).flatMap(c=>c.frames.map(f=>f.sheet)))){
  const expected=hash('public/art/tendai-unified-v1/'+sheet)
  assert.equal(hash('public/art/scene/'+sheet),expected);assert.equal(hash('scene/assets/art/'+sheet),expected)
 }
})
test('walking plants are bounded and stable between support changes, with no floor poses',()=>{
 for(const facing of [1,-1] as const)for(const direction of [1,-1] as const){
  const name=direction===1?'walk':'walk-back',meta=art.review.clips[name].locomotion as WalkMetadata
  assert.equal(walkMetadataIssue(art.animations[name],meta),null);assert.equal(meta.contacts.length,10)
  const f=fresh().fighters[0],a=new FighterArt();f.facing=facing;f.vx=190*direction*facing
  let old:ReturnType<FighterArt['sample']>=null
  for(let t=0;t<90;t++){
   f.x+=f.vx/60;const p=a.sample(f,t)!
   assert.equal(p.clip,name);assert.ok(p.frame>=0&&p.frame<10);assert.ok(p.contact);assert.deepEqual(a.sample(f,t),p)
   if(old?.contact?.foot===p.contact.foot&&p.frame>=old.frame)assert.ok(Math.abs(old.contact.worldX-p.contact.worldX)<.0001)
   old=p
  }
 }
})
test('active hand and shoe geometry matches contacts in both facings; recovery cannot hit',()=>{
 for(const facing of [1,-1] as const)for(const move of TENDAI_MOVES.filter(m=>!m.startsWith('fireball'))){
  const f=fresh().fighters[0],a=new FighterArt(),m=moveFor(f,move);f.facing=facing;if(move.startsWith('air'))f.y=50
  for(let t=0;t<m.startup+m.active+m.recovery;t++){
   f.attack={move,frame:t,facing,connected:false,confirmed:false,missed:false};const p=a.sample(f,t)!,box=attackBox(f)
   assert.ok(art.animations[p.clip as keyof typeof art.animations].frames[p.frame])
   if(t<m.startup||t>=m.startup+m.active){assert.equal(box,null);if(move==='lp'||move==='hp')assert.equal(tendaiPunchContact(f),null);continue}
   const special=tendaiSpecialPose(f),strike=special?.profile.frames[special.frame].strike,c=unifiedContact(f,strike)
   if(!c){assert.equal(box,null);continue}
   assert.ok(box);const x=f.x+facing*c.x,y=f.y+c.y
   assert.ok(x>=box.x&&x<=box.x+box.width&&y>=box.y&&y<=box.y+box.height,`${move}/${t}`)
   assert.equal(p.frame,move.startsWith('uppercut')?[2,4,6][strike!]:4)
  }
 }
})
test('all 18 attacks retain contacts, hitstop, recoil and sound',()=>{
 for(const facing of [1,-1] as const)for(const move of TENDAI_MOVES){
  const r=rehearseImpact(move,facing),hits=r.events.filter(e=>e.kind==='hit')
  assert.equal(hits.length,move==='uppercut-hp'?3:move==='uppercut-lp'?2:1,move)
  for(const hit of hits){const i=r.frames.findIndex(f=>f.events.some(e=>e.id===hit.id)),at=r.frames[i];assert.ok(at.hitStop);assert.ok(at.sounds.length)
   for(const f of r.frames.slice(i,i+at.hitStop)){assert.deepEqual(f.pose,at.pose);assert.deepEqual(f.hero,at.hero);assert.equal(f.enemy.hp,at.enemy.hp)}
  }
 }
})
test('throws, grabs, escapes and descent use new Tendai cells in either role and facing',()=>{
 for(const enemy of ['curtain-rigger','counterweight-rigger','midnight-marionette'] as const)for(const facing of [1,-1] as const){
  for(const role of ['hero','enemy'])for(const mode of ['throw','grapple'])for(const scenario of ['hit','wall','escape-first']){
   const r=rehearseThrow(enemy,role,facing,scenario,mode)
   for(const f of r.frames){assert.match(f.cells[0].sheet,/tendai-unified/);assert.ok(Number.isFinite(f.cells[0].x)&&Number.isFinite(f.cells[0].y))}
   if(mode==='grapple'&&scenario==='escape-first')assert.ok(r.events.some(e=>e.kind==='grapple-break'))
   const last=r.frames.at(-1)!;assert.equal(last.cells[0].facing,Math.sign(last.cells[1].x-last.cells[0].x))
  }
  const d=rehearseDescent(enemy,facing);assert.equal(d.events.filter(e=>e.kind==='hit'&&e.descent).length,4)
  assert.ok(d.frames.every(f=>f.cells[0].sheet.includes('tendai-unified')))
 }
})
test('sampling never mutates combat, and new matches inherit no animation state',()=>{
 const a=fresh(),b=fresh(),selector=new FighterArt()
 for(let t=0;t<300;t++){const input={...NO_INPUT,x:t<35?1:0,lk:t===40,hk:t===95,lp:t===180};stepCombat(a,{0:input,1:NO_INPUT});stepCombat(b,{0:input,1:NO_INPUT});selector.sample(a.fighters[0],a.frame,a.hitStop>0)}
 assert.deepEqual(a,b);assert.equal(selector.sample(fresh().fighters[0],0)?.clip,'idle')
})
