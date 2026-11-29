import test from 'node:test'
import assert from 'node:assert/strict'
import {art,FighterArt} from '../src/art'
import baseline from '../assets/animations/tendai-locomotion-v2/baseline/manifest.json'
import packing from '../assets/animations/tendai-locomotion-v2/packing.json'
import {createCombat} from '../vendor/ruwa/src/combat/runtime'

test('locomotion and the named response corrections preserve other clips and atlas allocation',()=>{
 const responses=new Set(['crouch','low-guard','crouch-transition','block-low','low-lp','low-hp','low-lk','low-hk','downed'])
 for(const [clip,original] of Object.entries(baseline.animations)){
  if(clip==='walk'||clip==='walk-back'){
   const packed=packing[clip]
   assert.equal(packed.frames.length,10)
   assert.equal(new Set(packed.frames.map(f=>f.pixelSha256)).size,10)
   assert.equal(new Set(packed.frames.map(f=>f.uniformScale)).size,1)
   assert.ok(art.review.clips[clip].locomotion.strideDistance>baseline.review.clips[clip].locomotion.strideDistance)
   assert.deepEqual(art.animations[clip].frames.map(f=>[f.sheet,f.x,f.y]),original.frames.map(f=>[f.sheet,f.x,f.y]))
  }else if(responses.has(clip)){
   const current=art.animations[clip as keyof typeof art.animations]
   assert.deepEqual(current.frames,original.frames,clip+' allocation and timing')
   assert.equal(current.durationMs,original.durationMs)
  }else assert.deepEqual(art.animations[clip as keyof typeof art.animations],original,clip)
 }
 assert.equal(art.counts.builtClips,baseline.counts.builtClips)
 assert.equal(art.counts.atlases,baseline.counts.atlases)
})

test('full-speed forward/retreat reversals preserve the support through multiple complete cycles in either facing',()=>{
 for(const facing of [1,-1] as const)for(const direction of [1,-1])for(let duration=1;duration<=150;duration++){
  const f=createCombat([{id:0,character:'tendai',x:400}]).fighters[0]
  f.artProfile='adult-tendai-v1';f.artRevision='unified-v1';f.facing=facing
  const selector=new FighterArt();let p=selector.sample(f,0)!
  for(let n=1;n<=duration;n++){f.vx=facing*direction*190;f.x+=f.vx/60;p=selector.sample(f,n)!}
  f.vx=-facing*direction*190;f.x+=f.vx/60
  const reversed=selector.sample(f,duration+1)!
  assert.equal(reversed.contact!.foot,p.contact!.foot)
  assert.ok(Math.abs(reversed.contact!.worldX-p.contact!.worldX)<.001,`${facing}/${direction}/${duration}`)
  assert.equal(reversed.contact!.worldY,0)
 }
})
