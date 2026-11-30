import {test} from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {Vector3,Box3} from 'three'
import manifest from '../src/art/theater-finish.json'
import {blockoutGeometry,DEFAULT_BLOCKOUT} from '../src/blockout'
import {theaterWalkways} from '../src/theater'
import {authoredTheaterSettings,gatheredCurtain,THEATER_TEXTURE_ALIASES,theaterDynamic,theaterVisible,theaterModel} from '../src/theater-finish'
import {createThroneDuel} from '../src/throne-duel'
import {maskShift,hiddenStagePiece,stationSetback} from '../src/duel-presentation'
const sha=(b:Buffer|string)=>createHash('sha256').update(b).digest('hex')

test('baked architecture matches current settings and the authoritative collision set',()=>{
 const source=blockoutGeometry(DEFAULT_BLOCKOUT)
 assert.ok(authoredTheaterSettings(manifest.settings));assert.ok(!authoredTheaterSettings({...DEFAULT_BLOCKOUT,distance:200}))
 assert.equal(sha(JSON.stringify(source)),manifest.sourceSha256)
 assert.equal(sha(JSON.stringify(source.filter(b=>b.solid||b.interaction==='hatch'))),manifest.collisionSha256)
 assert.equal(source.filter(theaterDynamic).length,manifest.dynamicBlocks)
 for(const open of [false,true]){
  const blocks=blockoutGeometry(DEFAULT_BLOCKOUT,open)
  assert.equal(blocks.filter(b=>b.interaction==='hatch').length,1)
  assert.ok(blocks.filter(b=>b.interaction||b.motion||/service gate|Opaque rear curtain|Closed mask/.test(b.name)).every(theaterDynamic))
 }
 assert.equal(source.filter(b=>theaterDynamic(b)&&theaterVisible(b)).length,manifest.visibleDynamicBlocks)
 assert.ok(manifest.staticSurfaces+manifest.dynamicSurfaces<=100)
 assert.ok(manifest.staticTriangles+manifest.curtainTriangles+manifest.propTriangles+manifest.instancedTriangles+manifest.primitiveTriangles+manifest.lanternTriangles<60000)
})

test('all GLBs are identical for both clients, finite, bounded and reference shared published textures',()=>{
 let bytes=0
 for(const file of [...manifest.chunks.map(c=>c.file),...manifest.movingFiles]){
  const data=fs.readFileSync('public/theater-v1/'+file);bytes+=data.length
  assert.deepEqual(data,fs.readFileSync('scene/assets/theater-v1/'+file))
  const chunk=manifest.chunks.find(c=>c.file===file)
  if(chunk)assert.equal(sha(data),chunk.sha256)
  const prop=manifest.props.find(p=>p.file===file)
  if(prop)assert.equal(sha(data),prop.sha256)
  const n=data.readUInt32LE(12),g=JSON.parse(data.subarray(20,20+n).toString()),bin=data.subarray(28+n)
  const used=new Set(g.meshes.flatMap((m:any)=>m.primitives.map((p:any)=>p.material)))
  // Low-quality clients may disable scene lights. The fallback must retain
  // the surface pattern, rather than adding the old flat purple veil.
  for(const m of g.materials.filter((m:any)=>m.pbrMetallicRoughness.baseColorTexture)){
   assert.equal(m.emissiveTexture.index,m.pbrMetallicRoughness.baseColorTexture.index)
   assert.ok(m.emissiveFactor.every((v:number)=>v>=0&&v<=(m.name.startsWith('gallery-')?1:.12)))
   if(m.name.startsWith('gallery-'))assert.deepEqual(m.pbrMetallicRoughness.baseColorFactor,[0,0,0,1])
  }
  for(const primitive of g.meshes.flatMap((m:any)=>m.primitives))assert.equal(primitive.attributes.COLOR_0,undefined,'native colors must use supported material factors')
  if(prop){
   const ivory=g.materials.find((m:any)=>m.name==='ivory'),dark=g.materials.find((m:any)=>m.name==='dark')
   if(ivory&&dark)assert.ok(ivory.pbrMetallicRoughness.baseColorFactor[0]>dark.pbrMetallicRoughness.baseColorFactor[0]+.5,'native eye sockets must contrast with the mask')
  }
  if(chunk)assert.equal(used.size,chunk.surfaces)
  for(const accessor of g.accessors){
   const view=g.bufferViews[accessor.bufferView],start=view.byteOffset??0
   for(let i=start;i<start+view.byteLength;i+=4)assert.ok(Number.isFinite(bin.readFloatLE(i)),file+' nonfinite data')
  }
  for(const im of g.images){assert.ok(!im.uri.includes(".."),"mobile texture paths must not traverse parents");assert.ok(manifest.imageUris.includes(im.uri));assert.ok(fs.existsSync('scene/assets/theater-v1/'+im.uri))}
  if(chunk)for(const p of g.meshes[0].primitives){
   const a=g.accessors[p.attributes.POSITION]
   for(let i=0;i<3;i++){
    assert.ok(a.min[i]+chunk.position[i]>=-.001)
    assert.ok(a.max[i]+chunk.position[i]<=[512,330,512][i]+.001)
   }
  }
  if(prop)for(const primitive of g.meshes[0].primitives){
   const a=g.accessors[primitive.attributes.POSITION]
   for(let i=0;i<3;i++){
    assert.ok(a.min[i]*prop.scale[i]+prop.position[i]>=0)
    assert.ok(a.max[i]*prop.scale[i]+prop.position[i]<=[512,280,512][i])
   }
  }
 }
 assert.ok(bytes<6e6)
 assert.deepEqual(manifest.nativeScale,[-1,1,1])
 // DCL converts local GLB X -> -X; the container's -X restores world alignment.
 for(const x of [-100,0,100])assert.equal((-x)*manifest.nativeScale[0],x)
 let pixels=0
 for(const file of manifest.textureFiles){const data=fs.readFileSync('public/theater-v1/'+file);assert.deepEqual(data,fs.readFileSync('scene/assets/theater-v1/'+file));const w=data.readUInt32BE(16),h=data.readUInt32BE(20);assert.ok(w<=1024&&h<=1024&&(w&(w-1))===0&&(h&(h-1))===0);pixels+=w*h*4}
 assert.equal(pixels,26*2**20)
 for(const [alias,original] of Object.entries(THEATER_TEXTURE_ALIASES))assert.deepEqual(fs.readFileSync("scene/assets/theater-v1/"+alias),fs.readFileSync("scene/assets/theater-v1/"+original))
})

test('each finished mask and station retains its original moving root without leftover block features',()=>{
 const source=blockoutGeometry(DEFAULT_BLOCKOUT)
 for(const b of source.filter(b=>theaterModel(b)&&b.name!=='Opaque rear curtain')){
  const model=manifest.props.find(p=>p.file===theaterModel(b))!
  assert.ok(model);assert.deepEqual(model.position,b.p);assert.deepEqual(model.scale,b.s)
  assert.ok(theaterDynamic(b)&&theaterVisible(b));assert.equal(!!b.solid,b.name==='Enter throne','arcade deck preserves the original clickable solid proxy')
 }
 assert.equal(source.filter(b=>theaterDynamic(b)&&!theaterVisible(b)).length,17)
 assert.equal(manifest.props.filter(p=>/^(mask|rigger)-/.test(p.file)).length,4)
})

test('modeled mask clears the reveal lane and both rigger effigies depart with their encounters',()=>{
 const d=createThroneDuel(false,'run');d.encounter=3;d.phase='reveal'
 for(let tick=0;tick<=120;tick++){
  d.revealTicks=tick
  for(const p of manifest.props.filter(p=>/^(mask|rigger)-/.test(p.file))){
   const data=fs.readFileSync('public/theater-v1/'+p.file),n=data.readUInt32LE(12),g=JSON.parse(data.subarray(20,20+n).toString())
   const shift=maskShift(p.name,p.position[0],DEFAULT_BLOCKOUT,d)
   for(const primitive of g.meshes[0].primitives){
    const a=g.accessors[primitive.attributes.POSITION]
    assert.ok(a.min[0]*p.scale[0]+p.position[0]+shift>=136)
    assert.ok(a.max[0]*p.scale[0]+p.position[0]+shift<=376)
    // All the ornamental props remain behind the fighter plane (z=281.3).
    assert.ok(a.min[2]*p.scale[2]+p.position[2]+stationSetback(p.name,DEFAULT_BLOCKOUT)>281.3)
   }
   if(p.name.startsWith('Rigger'))assert.ok(hiddenStagePiece(p.name,d))
   else if(tick===120)assert.equal(Math.abs(shift),63)
  }
 }
})

test('the gathered curtain clears the fight and never crosses the room ceiling',()=>{
 const b=blockoutGeometry(DEFAULT_BLOCKOUT).find(b=>b.name==='Opaque rear curtain')!,top=b.p[1]+b.s[1]/2
 for(let i=0;i<=100;i++){
  const c=gatheredCurtain(b.s[1],DEFAULT_BLOCKOUT.fighterHeight*2.5*i/100,DEFAULT_BLOCKOUT.fighterHeight)
  assert.ok(Math.abs(b.p[1]+c.lift+b.s[1]*c.scaleY/2-top)<1e-9)
  assert.ok(top<280);assert.ok(c.scaleY>=.06-1e-9)
 }
 const end=gatheredCurtain(b.s[1],150,60)
 assert.ok(b.p[1]+end.lift-b.s[1]*end.scaleY/2>210)
})

test('new visible decorations leave all connected walking routes clear',()=>{
 const review=JSON.parse(fs.readFileSync('review/theater-lantern-sway-v1/geometry.json','utf8'))
 const originalNames=new Set(blockoutGeometry(DEFAULT_BLOCKOUT).map(b=>b.name))
 // Surface inlays are under the feet; their sloping world AABBs include empty space.
 const decor=review.records.filter((r:any)=>!originalNames.has(r.name)&&!['Walkway marquetry border','Landing compass inlay'].includes(r.name)&&r.group!=='gondola.glb')
 for(const route of theaterWalkways(DEFAULT_BLOCKOUT))for(let i=0;i<=100;i++){
  const point=new Vector3(...route.from).lerp(new Vector3(...route.to),i/100);point.y+=.9
  const avatar=new Box3(point.clone().add(new Vector3(-.25,-.85,-.25)),point.clone().add(new Vector3(.25,.85,.25)))
  for(const r of decor){const bounds=new Box3(new Vector3(...r.bounds[0]),new Vector3(...r.bounds[1]));assert.ok(!bounds.intersectsBox(avatar),`${route.name} crosses ${r.name} at ${i}%`)}
 }
})
