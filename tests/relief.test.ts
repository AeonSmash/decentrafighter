import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
function glb(path:string){
 const b=readFileSync(path),n=b.readUInt32LE(12),g=JSON.parse(b.subarray(20,20+n).toString()),bin=b.subarray(28+n)
 const bytes=(id:number)=>{const v=g.bufferViews[id];return bin.subarray(v.byteOffset??0,(v.byteOffset??0)+v.byteLength)}
 const floats=(id:number)=>{const a=g.accessors[id],data=bytes(a.bufferView);return Array.from({length:data.length/4},(_,i)=>data.readFloatLE(i*4))}
 return {g,bytes,floats}
}
test('relief preserves source colors, pose outlines, UV alignment and timing while adding real surface depth',()=>{
 const before=glb('assets/models/tendai-idle-extruded/tendai-idle-extruded.glb'),after=glb('assets/models/tendai-idle-relief/tendai-idle-relief.glb')
 assert.deepEqual(after.bytes(after.g.images[0].bufferView),before.bytes(before.g.images[0].bufferView))
 assert.equal(after.g.meshes.length,8)
 for(let frame=0;frame<8;frame++){
  const a=before.g.meshes[frame].primitives[0],b=after.g.meshes[frame].primitives[0]
  const pa=before.floats(a.attributes.POSITION),pb=after.floats(b.attributes.POSITION)
  assert.equal(pa.length,pb.length)
  let peak=0
  for(let i=0;i<pb.length;i+=3){assert.equal(pa[i],pb[i]);assert.equal(pa[i+1],pb[i+1]);assert.ok(pb[i+2]>=0&&pb[i+2]<=8);peak=Math.max(peak,pb[i+2])}
  assert.ok(peak>5,'must contain meaningful geometric relief')
  assert.deepEqual(after.floats(b.attributes.TEXCOORD_0),before.floats(a.attributes.TEXCOORD_0))
  const normals=after.floats(b.attributes.NORMAL),tangents=after.floats(b.attributes.TANGENT)
  for(let i=0,j=0;i<normals.length;i+=3,j+=4){
   assert.ok(Math.abs(Math.hypot(...normals.slice(i,i+3))-1)<1e-5)
   assert.ok(Math.abs(normals[i]*tangents[j]+normals[i+1]*tangents[j+1]+normals[i+2]*tangents[j+2])<1e-5)
   assert.equal(tangents[j+3],-1)
  }
 }
 assert.deepEqual(after.floats(after.g.animations[0].samplers[0].input),before.floats(before.g.animations[0].samplers[0].input))
 assert.equal(after.g.materials[0].normalTexture.index,1)
 assert.equal(after.g.materials[0].pbrMetallicRoughness.metallicRoughnessTexture.index,2)
})
