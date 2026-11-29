import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import art from '../src/art/ember-dwarf.json'
import {DwarfRehearsal,MOLOTOV_RULES,dwarfSweep} from '../src/ember-dwarf-motion'
const settle=(s:DwarfRehearsal)=>{for(let i=0;i<180&&!s.impact;i++)s.tick();assert.ok(s.impact);return s.impact}
test('Molotov: ten distinct aligned poses, old clips preserved and no fifth atlas',()=>{
 const audit=JSON.parse(readFileSync('assets/animations/ember-dwarf-molotov-v1/packing.json','utf8'))
 const base=JSON.parse(readFileSync('assets/animations/ember-dwarf-molotov-v1/baseline/manifest.json','utf8'))
 const originalBuild=JSON.parse(readFileSync('review/ember-dwarf-molotov-v1/build.json','utf8'))
 assert.equal(art.animations.molotov.frames.length,10);assert.equal(new Set(audit.frames.map((f:any)=>f.pixelSha256)).size,10)
 assert.equal(new Set(audit.frames.map((f:any)=>f.uniformScale)).size,1)
 for(const f of audit.frames)assert.equal(f.soleY,168)
 for(const [name,clip] of Object.entries(base.animations))assert.deepEqual((art.animations as any)[name],clip)
 assert.deepEqual(art.smokeParticle,base.smokeParticle);assert.equal(originalBuild.counts.atlases,4);assert.equal(originalBuild.counts.characterFrames,90)
 for(const [name,hash] of Object.entries(audit.sourceHashes))assert.equal(createHash('sha256').update(readFileSync('assets/animations/ember-dwarf-molotov-v1/source/'+name)).digest('hex'),hash)
 assert.equal(audit.unchangedOldCells,81)
})
test('Molotov: light -> wind-up -> one empty-hand release; no damage before physical collision',()=>{
 for(const facing of [1,-1] as const){
  const s=new DwarfRehearsal();s.facing=facing;s.drill('molotov');const poses=new Set<number>();let ignites=0,releases=0,cue=0
  for(let t=0;t<MOLOTOV_RULES.releaseTick;t++){
   poses.add(s.frame);assert.equal(s.projectile,undefined);assert.equal(s.hits,0);s.tick()
   if(s.motionCue&&cue!==s.motionCue.id){cue=s.motionCue.id;s.motionCue.kind==='ignite'?ignites++:releases++}
  }
  assert.equal(ignites,1);assert.equal(releases,1);assert.equal(s.frame,6);assert.equal(s.projectile?.age,0)
  assert.equal(s.projectile!.x,facing*art.animations.molotov.release.x);assert.equal(s.projectile!.height,art.animations.molotov.release.height)
  while(!s.impact){if(s.clip==='molotov')poses.add(s.frame);s.tick()}
  assert.equal(poses.size,10);assert.equal(s.impact.result,'hit');assert.equal(s.hits,1);assert.equal(s.eventId,1)
  const frozen={...s.impact},frame=s.frame;for(let t=0;t<10;t++){s.tick();assert.deepEqual(s.impact,frozen);assert.equal(s.frame,frame)}
  for(let t=0;t<200;t++)s.tick();assert.equal(s.hits,1);assert.equal(s.projectile,undefined);assert.equal(s.impact,undefined)
 }
})
test('Molotov: swept collision, mirrored flight, block and real floor miss',()=>{
 assert.equal(dwarfSweep(0,30,100,30,40,50,0,80),.4);assert.equal(dwarfSweep(0,120,100,120,40,50,0,80),undefined)
 const impacts=[]
 for(const facing of [1,-1] as const){const s=new DwarfRehearsal();s.facing=facing;s.defense='miss';s.drill('molotov');const impact=settle(s);impacts.push(impact);assert.equal(impact.result,'miss');assert.equal(impact.height,0);assert.equal(s.hits,0);assert.equal(s.hitstop,0);assert.equal(s.reaction,0)}
 assert.equal(impacts[0].x,-impacts[1].x)
 const block=new DwarfRehearsal();block.defense='block';block.drill('molotov');assert.equal(settle(block).result,'block');assert.equal(block.hits,0);assert.equal(block.hitstop,4)
})
test('Molotov: interruption before release cancels; airborne bottle survives later interruption without homing',()=>{
 const early=new DwarfRehearsal();early.drill('molotov');for(let i=0;i<25;i++)early.tick();early.cancelAction();for(let i=0;i<100;i++)early.tick();assert.equal(early.projectile,undefined);assert.equal(early.impact,undefined);assert.equal(early.hits,0)
 const s=new DwarfRehearsal();s.drill('molotov');for(let i=0;i<37;i++)s.tick();const launch=s.projectile!.x;s.cancelAction();s.targetX=-200
 for(let i=0;i<10;i++)s.tick(1);assert.equal(s.projectile!.x,launch+30);assert.ok(s.x>0);assert.equal(settle(s).result,'miss')
})
test('Molotov: cooldown and restart clear stale flight without extra receipts',()=>{
 const s=new DwarfRehearsal();s.drill('molotov');for(let i=0;i<45;i++)s.tick();assert.ok(s.projectile);assert.equal(s.start('molotov'),false)
 s.drill('molotov');assert.equal(s.projectile,undefined);assert.equal(s.impact,undefined);assert.equal(s.hits,0)
 settle(s);for(let i=0;i<80;i++)s.tick();assert.equal(s.start('molotov'),false);for(let i=0;i<100;i++)s.tick();assert.equal(s.start('molotov'),true)
})
