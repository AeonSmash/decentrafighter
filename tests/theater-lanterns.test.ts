import {test} from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {Vector3,Quaternion} from 'three'
import {blockoutGeometry,DEFAULT_BLOCKOUT} from '../src/blockout'
import {lanternSuspensions,lanternSwayQuaternion,LANTERN_SWAY_SECONDS,LANTERN_SWAY_CLIP} from '../src/theater-lanterns'
import manifest from '../src/art/theater-finish.json'

test('lanterns swing as rigid pendulums with fixed anchors, bounded arcs and seamless loops',()=>{
 const rigs=lanternSuspensions(blockoutGeometry(DEFAULT_BLOCKOUT));assert.equal(rigs.length,12)
 const amplitudes=new Set<string>()
 for(const rig of rigs){
  const q0=new Quaternion(...lanternSwayQuaternion(0,rig.index)),q1=new Quaternion(...lanternSwayQuaternion(LANTERN_SWAY_SECONDS,rig.index))
  assert.ok(Math.abs(q0.dot(q1)-1)<1e-12)
  amplitudes.add(q0.toArray().map(n=>n.toFixed(6)).join(','))
  const pivot=new Vector3(...rig.anchor),cable=rig.parts[0],lamp=rig.parts[1],drop=pivot.y-lamp.p[1]
  for(let t=0;t<=60;t+=.25){
   const q=new Quaternion(...lanternSwayQuaternion(t,rig.index));assert.ok(Math.abs(q.length()-1)<1e-12)
   const center=new Vector3(...cable.p).sub(pivot).applyQuaternion(q).add(pivot)
   const top=new Vector3(0,cable.s[1]/2,0).applyQuaternion(q).add(center)
   assert.ok(top.distanceTo(pivot)<1e-9,'cable upper end must never drift')
   const bulb=new Vector3(...lamp.p).sub(pivot).applyQuaternion(q).add(pivot)
   assert.ok(Math.abs(bulb.distanceTo(pivot)-drop)<1e-9,'no cable stretching')
   assert.ok(Math.hypot(bulb.x-lamp.p[0],bulb.z-lamp.p[2])<1.1)
   assert.ok(bulb.y>141&&bulb.y<147,'keep lamps above visitor routes')
  }
 }
 assert.equal(amplitudes.size,12,'avoid synchronized rows')
})

test('exported shared lantern rig has one skin, two surfaces and one complete looping clip',()=>{
 const data=fs.readFileSync('public/theater-v1/'+manifest.lanternRig.file),n=data.readUInt32LE(12),g=JSON.parse(data.subarray(20,20+n).toString()),bin=data.subarray(28+n)
 assert.deepEqual(data,fs.readFileSync('scene/assets/theater-v1/'+manifest.lanternRig.file))
 assert.equal(g.skins.length,1);assert.equal(g.skins[0].joints.length,12);assert.equal(g.meshes[0].primitives.length,2)
 assert.equal(g.animations[0].name,LANTERN_SWAY_CLIP);assert.equal(g.animations[0].channels.length,12)
 for(const sampler of g.animations[0].samplers){
  const a=g.accessors[sampler.output],v=g.bufferViews[a.bufferView],start=v.byteOffset
  for(let k=0;k<4;k++)assert.ok(Math.abs(bin.readFloatLE(start+k*4)-bin.readFloatLE(start+(a.count-1)*16+k*4))<1e-7)
 }
 for(const p of g.meshes[0].primitives){assert.equal(g.accessors[p.attributes.JOINTS_0].componentType,5123);assert.ok(p.attributes.WEIGHTS_0!==undefined)}
 assert.equal(manifest.lanternRig.triangles,288)
 assert.equal(manifest.staticSurfaces+manifest.dynamicSurfaces,100)
})
