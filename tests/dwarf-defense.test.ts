import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import art from '../src/art/ember-dwarf.json'
import {DwarfRehearsal,isDwarfAttack} from '../src/ember-dwarf-motion'
import {DWARF_DEFENSIVE_CLIPS} from '../src/dwarf-defense-motion'
const hash=(p:string)=>createHash('sha256').update(readFileSync(p)).digest('hex')
const tick=(s:DwarfRehearsal,n:number)=>{for(let i=0;i<n;i++)s.tick()}

test('dwarf defense: ten unique bounded frames per clip; existing ninety drawings and atlas bytes preserved',()=>{
 const base=JSON.parse(readFileSync('assets/animations/ember-dwarf-defense-v1/baseline/manifest.json','utf8'))
 const audit=JSON.parse(readFileSync('assets/animations/ember-dwarf-defense-v1/packing.json','utf8'))
 const build=JSON.parse(readFileSync('review/ember-dwarf-defense-v1/build.json','utf8'))
 const sources=JSON.parse(readFileSync('assets/animations/ember-dwarf-defense-v1/source-hashes.json','utf8'))
 for(const [name,expected] of Object.entries(sources))assert.equal(hash('assets/animations/ember-dwarf-defense-v1/'+name),expected)
 assert.equal(build.counts.clips,17);assert.equal(build.counts.characterFrames,170);assert.equal(art.counts.atlases,12);assert.equal(art.counts.rgbaBytesNoMips,48*1024*1024) // Pocket Furnace and the new specials append atlases 8 and 9.
 assert.equal(art.counts.loadedInBossRun,true)
 for(const [name,clip] of Object.entries(base.animations))assert.deepEqual((art.animations as any)[name],clip)
 for(const [name,expected] of Object.entries(build.preservedAtlasHashes))assert.equal(hash('public/art/ember-dwarf-v1/'+name),expected)
 for(const name of DWARF_DEFENSIVE_CLIPS){
  assert.equal(isDwarfAttack(name),false);assert.equal(art.animations[name].frames.length,10)
  assert.equal(audit[name].uniqueDrawings,10);assert.equal(hash(audit[name].source),audit[name].sha256)
  const scales=new Map<string,Set<number>>()
  for(const f of audit[name].frames){
   const [x,y,r,b]=f.alphaBounds;assert.ok(x>0&&y>0&&r<192&&b<192,name+' clipped')
   assert.equal(f.groundY,168);if(!scales.has(f.source))scales.set(f.source,new Set());scales.get(f.source)!.add(f.uniformScale)
  }
  for(const scale of scales.values())assert.equal(scale.size,1,'Never individually resize poses')
 }
 assert.equal(audit['get-up'].frames[0].pixelSha256,audit.knockdown.frames[9].pixelSha256)
 assert.equal(audit['block-low'].frames[9].pixelSha256,audit.crouch.frames[9].pixelSha256)
})

test('dwarf defense: all ten exposures run in both facings; every demonstration returns to standing',()=>{
 for(const facing of [1,-1] as const)for(const clip of DWARF_DEFENSIVE_CLIPS){
  const s=new DwarfRehearsal();s.facing=facing;s.previewDefense(clip);const seen=new Set<number>(),cues=new Set<number>();let getup=false
  for(let i=0;i<250;i++){
   if(s.clip===clip)seen.add(s.frame);if(s.clip==='get-up')getup=true
   if(s.body.cue)cues.add(s.body.cue.id);s.tick()
  }
  assert.equal(seen.size,10,clip);assert.equal(s.clip,'idle',clip);assert.equal(s.facing,facing);assert.equal(s.hits,0);assert.equal(s.eventId,0)
  if(clip==='knockdown'){assert.ok(getup);assert.equal(s.x,-18*facing);assert.equal(cues.size,2)}
 }
})

test('dwarf defense: crouch and both guards hold without drifting; release unwinds the actual stance',()=>{
 for(const guard of ['crouch','block-high','block-low'] as const){
  const s=new DwarfRehearsal();s.tick(1);const x=s.x;s.setGuard(guard);tick(s,80)
  assert.equal(s.clip,guard);assert.equal(s.body.phase,'hold');const f=s.frame;tick(s,30);assert.equal(s.frame,f);assert.equal(s.x,x)
  if(guard!=='crouch'){
   assert.ok(s.blockImpact());const frame=s.frame;for(let i=0;i<5;i++){s.tick();assert.equal(s.frame,frame)}
   tick(s,80);assert.equal(s.clip,guard);assert.equal(s.body.phase,'hold')
  }
  s.setGuard(undefined);s.tick();assert.ok(s.body.clip,'Release uses exit poses');tick(s,80);assert.equal(s.clip,'idle');assert.equal(s.x,x)
 }
 const early=new DwarfRehearsal();early.setGuard('crouch');tick(early,6);assert.equal(early.frame,3);early.setGuard(undefined);tick(early,2);assert.equal(early.frame,2);tick(early,12);assert.equal(early.clip,'idle')
})

test('dwarf defense: jump leaves ground after preparation and lands once; landing freezes at ground',()=>{
 for(const facing of [1,-1] as const){
  const s=new DwarfRehearsal();s.facing=facing;assert.ok(s.jump());assert.equal(s.jump(),false)
  let max=0,landings=0,last=0;const heights=[]
  for(let t=0;t<80;t++){
   heights.push(s.height);max=Math.max(max,s.height)
   if(s.body.cue&&s.body.cue.id!==last){last=s.body.cue.id;if(s.body.cue.kind==='land'){landings++;assert.equal(s.height,0);assert.equal(s.frame,7)}}
   s.tick()
  }
  assert.ok(max>33&&max<=34);assert.ok(heights.slice(0,9).every(h=>h===0));assert.ok(heights.every(h=>h>=0));assert.equal(landings,1);assert.equal(s.clip,'idle');assert.equal(s.x,0)
 }
 // A later jump must not reapply the displacement of a completed knockdown.
 const s=new DwarfRehearsal();s.receiveHit('knockdown');tick(s,200);const x=s.x;s.jump();tick(s,80);assert.equal(s.x,x)
})

test('dwarf defense: fresh hit interrupts windup, holds the contact pose and cannot emit a ghost attack',()=>{
 const s=new DwarfRehearsal();s.start('hook');tick(s,5);s.receiveHit('body');assert.equal(s.clip,'hit-body');assert.equal(s.frame,0)
 for(let i=0;i<6;i++){s.tick(1);assert.equal(s.frame,0);assert.equal(s.x,0)}
 assert.equal(s.start('jab'),false);tick(s,100);assert.equal(s.hits,0);assert.equal(s.lastEvent,undefined);assert.equal(s.clip,'idle');assert.ok(s.start('jab'))
 const p=new DwarfRehearsal();p.drill('molotov');tick(p,37);assert.ok(p.projectile);p.receiveHit('head');tick(p,8);const x=p.projectile!.x;p.tick();assert.ok(p.projectile!.x>x,'Released bottle survives reaction')
})
