import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import manifest from '../src/art/roster-detail.json'
import {detailRegion,detailSprite,detailTexturePaths,detailEffect} from '../src/roster-detail'
import {spritePlane} from '../src/sprite-plane'
import {fightTexturePaths} from '../src/fight-textures'
import type {RiseSprite} from '../src/ontherise-live'

const entries=Object.entries(manifest.frames)
test('all promoted frames retain source coordinates, dimensions and ground pivot in both facings and rotations',()=>{
 for(const [key,f] of entries){
  const [path,...rect]=key.split('|'),[x,y,w,h]=rect.map(Number)
  assert.ok(f.x>=0&&f.y>=0&&f.x+f.w<=1024&&f.y+f.h<=1024)
  for(const facing of [1,-1] as const)for(const angle of [0,.6,-1.1]){
   const p: RiseSprite={path,cell:{sheet:path,x,y,w,h},x:150,y:32,facing,angle,depth:0,rootY:168,width:1024,height:1024}
   const hd=detailSprite(p),g=spritePlane(hd)
   const dx=facing*(hd.rootX!-hd.cell.w/2)*hd.pixelScale!,dy=(hd.cell.h/2-hd.rootY)*hd.pixelScale!
   assert.ok(Math.abs(g.x+dx*Math.cos(angle)-dy*Math.sin(angle)-p.x)<1e-8,key)
   assert.ok(Math.abs(g.y+dx*Math.sin(angle)+dy*Math.cos(angle)-p.y)<1e-8,key)
  }
 }
})
test('every detail page has identical browser/native bytes and every load path exists',()=>{
 for(const path of Object.keys(manifest.sheets)){
  const a=fs.readFileSync('public/art/'+path),b=fs.readFileSync('scene/assets/art/'+path)
  assert.deepEqual(a,b,path);assert.equal(a.readUInt32BE(16),1024);assert.equal(a.readUInt32BE(20),1024)
 }
 for(const fighter of ['tendai','ember-dwarf','ontherise','chrono-t','empress-trash'] as const)for(const p of fightTexturePaths(fighter))assert.ok(fs.existsSync('scene/'+p),p)
 assert.ok(manifest.completePaths.length>60)
 for(const p of manifest.completePaths)assert.ok(!detailTexturePaths([p]).includes(p))
 assert.deepEqual(detailTexturePaths(['chrono-t-v1/chrono-unified-0.png']),['chrono-t-v1/chrono-unified-0.png'])
})
test('partial grapple layers preserve the source registration and do not sample neighbouring cells',()=>{
 for(const [key] of entries.slice(0,200)){
  const [path,...rect]=key.split('|'),[x,y,w,h]=rect.map(Number)
  for(const cut of [0,48,96,144]){
   const r=detailRegion(path,{x:x+cut,y,w:48,h})
   assert.ok(r);if(!r||r.empty)continue
   assert.ok(r.dx>=0&&r.dx+r.cell.w/2<=48)
   assert.ok(r.dy>=0&&r.dy+r.cell.h/2<=h)
  }
 }
})
test('effect cropping preserves the original source-to-world transform',()=>{
 const [key]=entries[0], [path,...rect]=key.split('|'),[x,y,w,h]=rect.map(Number)
 const r=detailRegion(path,{x,y,w,h})!;assert.ok(!r.empty);if(r.empty)return
 for(const flip of [false,true])for(const angle of [0,.7,-1]){
  const e={path,cell:{sheet:path,x,y,w,h},x:31,y:76,w:100,h:90,angle,color:'#ffffff',flip}
  const a=detailEffect(e),dx=(r.dx+r.cell.w/4-w/2)*100/w*(flip?-1:1),dy=(h/2-r.dy-r.cell.h/4)*90/h
  assert.ok(Math.abs(a.x-(31+dx*Math.cos(angle)-dy*Math.sin(angle)))<1e-8)
  assert.ok(Math.abs(a.y-(76+dx*Math.sin(angle)+dy*Math.cos(angle)))<1e-8)
 }
})
