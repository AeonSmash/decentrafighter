import test from 'node:test'
import assert from 'node:assert/strict'
import {spritePlane} from '../src/sprite-plane'
import {chronoArt,ChronoLive} from '../src/chrono-live'
import {createThroneDuel} from '../src/throne-duel'
import {CHRONO_STATURE} from '../vendor/ruwa/src/combat/chrono-kit'

test('trimmed two-density Chrono sprites retain the foot pivot in either facing and rotation',()=>{
 for(const facing of [1,-1] as const)for(const angle of [0,.5,-.8])for(const frames of Object.values(chronoArt.clips))for(const cell of frames){
  const p={cell,x:210,y:37,facing,angle,rootX:cell.rootX,rootY:cell.rootY,pixelScale:1/chronoArt.pixelDensity}
  const g=spritePlane(p),dx=facing*(cell.rootX-cell.w/2)*p.pixelScale,dy=(cell.h/2-cell.rootY)*p.pixelScale
  assert.ok(Math.abs(g.x+dx*Math.cos(angle)-dy*Math.sin(angle)-p.x)<1e-8)
  assert.ok(Math.abs(g.y+dx*Math.sin(angle)+dy*Math.cos(angle)-p.y)<1e-8)
 }
 assert.equal(chronoArt.worldScale,CHRONO_STATURE)
 const d=createThroneDuel(true,'run',0,'chrono-t'),h=new ChronoLive().sample(d)!.hero
 assert.equal(h.pixelScale,.5);assert.equal(h.rootX,chronoArt.clips.idle[0].rootX)
})

test('untrimmed OTR and enemy planes preserve their original geometry',()=>{
 for(const facing of [1,-1] as const){
  assert.deepEqual(spritePlane({cell:{w:192,h:192},x:100,y:20,facing,rootY:168,angle:0}),{x:100,y:92,w:192,h:192})
 }
})
