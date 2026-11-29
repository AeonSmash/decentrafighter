import test from 'node:test'
import assert from 'node:assert/strict'
import {createThroneDuel} from '../src/throne-duel'
import {grappleLayers} from '../src/grapple-layers'
test('far-arm cuts partition the original cell exactly and surround the captive depth',()=>{
 const f=createThroneDuel().combat.fighters[0]
 for(const frame of [0,15,24,76,128]){
  f.clinchMotion={role:'holder',style:'tendai',frame}
  const parts=grappleLayers(f),coverage=new Uint8Array(192*192)
  for(const p of parts)for(let y=p.y;y<p.y+p.h;y++)for(let x=p.x;x<p.x+p.w;x++)coverage[y*192+x]++
  assert.ok(coverage.every(n=>n===1),'No missing or double-painted pixels')
  assert.ok(parts.some(p=>p.depth>1));assert.ok(parts.some(p=>p.depth<1))
  // New far forearm passes behind; body and the near contact stay in front.
  for(const [x,y,depth] of [[96,125,0],[150,70,2],[120,84,frame===76||frame===128?0:2]])assert.equal(parts.find(p=>x>=p.x&&x<p.x+p.w&&y>=p.y&&y<p.y+p.h)?.depth,depth)

 }
 f.clinchMotion={role:'target',style:'curtain-rigger',frame:40};assert.equal(grappleLayers(f).length,1)
 f.clinchMotion={role:'holder',style:'tendai',frame:144};assert.equal(grappleLayers(f).length,1)
 delete f.clinchMotion;assert.equal(grappleLayers(f).length,1)
})
