import test from 'node:test'
import assert from 'node:assert/strict'
import {DEFAULT_BLOCKOUT,LIMITS,blockoutGeometry,cameraPose,stagePosition,projectedHeight,sanitizeSettings,type BlockoutSettings} from '../src/blockout'
import scene from '../scene/scene.json'
import {galleries,theaterWalkways,theaterGuardSpans} from '../src/theater'
import {Euler,Matrix4,Vector3} from 'three'
test('World covers 32 by 32 unique parcels and spawns on the separate balcony',()=>{
 assert.equal(scene.scene.parcels.length,1024);assert.equal(new Set(scene.scene.parcels).size,1024)
 assert.ok(scene.scene.parcels.includes('31,31'))
 // Creator Hub round-trips spawn coordinates through single-precision floats.
 assert.ok(Math.abs(scene.spawnPoints[0].position.y-96.1)<1e-5)
 const boxes=blockoutGeometry(DEFAULT_BLOCKOUT),balcony=boxes.find(b=>b.name==='Audience platform')!,stage=boxes.find(b=>b.name==='Distant fighting deck')!
 assert.ok(balcony.solid);assert.ok(stage.p[2]-stage.s[2]/2>balcony.p[2]+balcony.s[2]/2+100)
 assert.ok(!boxes.some(b=>/puppeteer|marionette/i.test(b.name)))
})
test('all adjustable geometry remains within World bounds, including rotated panels',()=>{
 for(let bits=0;bits<16;bits++){
  const raw:Partial<BlockoutSettings>={};Object.keys(LIMITS).forEach((key,i)=>{const k=key as keyof BlockoutSettings;raw[k]=LIMITS[k][bits>>i&1]})
  for(const b of blockoutGeometry(sanitizeSettings(raw))){
   for(const delta of b.motion?[-.08,.08]:[0]){
    const r=b.rotation??[0,0,0],m=new Matrix4().makeRotationFromEuler(new Euler(r[0],r[1],r[2]+delta)).elements
    const extent=[0,1,2].map(i=>(Math.abs(m[i])*b.s[0]+Math.abs(m[4+i])*b.s[1]+Math.abs(m[8+i])*b.s[2])/2)
    for(let i=0;i<3;i++)assert.ok(b.p[i]-extent[i]>=0&&b.p[i]+extent[i]<(i===1?330:512.001),b.name+' axis '+i)
   }
  }
 }
})
test('gallery destinations have floors; routes connect to throne and stay walkable at every setting extreme',()=>{
 for(let bits=0;bits<16;bits++){
  const raw:Partial<BlockoutSettings>={};Object.keys(LIMITS).forEach((key,i)=>{const k=key as keyof BlockoutSettings;raw[k]=LIMITS[k][bits>>i&1]})
  const c=sanitizeSettings(raw),routes=theaterWalkways(c),geometry=blockoutGeometry(c)
  for(const g of galleries(c)){
   const deck=geometry.find(b=>b.name===g.label+' deck')!
   assert.ok(deck.solid);assert.equal(deck.p[1]+deck.s[1]/2,g.floor[1])
   assert.equal(cameraPose(c,g.id).position[1],g.floor[1]+1.7)
   assert.ok(routes.some(r=>r.to.every((n,i)=>n===g.floor[i])))
  }
  const visited=new Set([routes[0].from.join(',')]);let added=true
  while(added){added=false;for(const r of routes){const a=r.from.join(','),b=r.to.join(',');if(visited.has(a)&&!visited.has(b)){visited.add(b);added=true}if(visited.has(b)&&!visited.has(a)){visited.add(a);added=true}}}
  for(const r of routes){
   assert.ok(visited.has(r.to.join(',')),r.name+' disconnected')
   const rise=Math.abs(r.to[1]-r.from[1]),run=Math.hypot(r.to[0]-r.from[0],r.to[2]-r.from[2])
   assert.ok(rise/run<Math.tan(Math.PI/6),r.name+' too steep')
   assert.ok(geometry.find(b=>b.name===r.name+' floor')?.solid)
  }
 }
})
test('service latch opens the physical gate without revealing a boss or moving the throne',()=>{
 const closed=blockoutGeometry(DEFAULT_BLOCKOUT),open=blockoutGeometry(DEFAULT_BLOCKOUT,true)
 assert.ok(closed.find(b=>b.name==='Closed service gate')?.solid)
 assert.ok(!open.some(b=>b.name==='Closed service gate'))
 assert.ok(open.find(b=>b.name==='Open service gate')?.solid)
 assert.equal(closed.filter(b=>b.interaction==='hatch').length,1)
 assert.equal(closed.filter(b=>b.interaction==='rig').length,1)
 assert.deepEqual(cameraPose(DEFAULT_BLOCKOUT,'throne').position,[256,97.35,102])
 assert.ok(!open.some(b=>/puppeteer|marionette/i.test(b.name)))
})
test('open walking routes have avatar clearance through rails and gallery entrances',()=>{
 const c=DEFAULT_BLOCKOUT,obstacles=blockoutGeometry(c,true).filter(b=>b.solid&&!/floor|deck|platform/i.test(b.name))
 for(const r of theaterWalkways(c))for(let i=0;i<=100;i++){
  const p=r.from.map((n,k)=>n+(r.to[k]-n)*i/100)
  for(const b of obstacles){
   const rotation=b.rotation??[0,0,0],inverse=new Matrix4().makeRotationFromEuler(new Euler(...rotation)).invert()
   const local=new Vector3(p[0]-b.p[0],p[1]+.8-b.p[1],p[2]-b.p[2]).applyMatrix4(inverse)
   const hit=Math.abs(local.x)<b.s[0]/2+.25&&Math.abs(local.y)<b.s[1]/2+.55&&Math.abs(local.z)<b.s[2]/2+.25
   assert.ok(!hit,`${r.name} blocked at ${i}% by ${b.name}`)
  }
 }
})
test('distance reduces apparent size; proportional height restores it without moving throne',()=>{
 const a=DEFAULT_BLOCKOUT,b={...a,distance:a.distance*1.25,fighterHeight:a.fighterHeight*1.25}
 assert.ok(Math.abs(projectedHeight(a)-projectedHeight(b))<1e-12);assert.ok(projectedHeight({...a,distance:240})<projectedHeight(a))
 assert.deepEqual(cameraPose(a,'throne').position,cameraPose(b,'throne').position)
 assert.equal(stagePosition(b)[2]-stagePosition(a)[2],45)
 assert.equal(sanitizeSettings({distance:Infinity,fighterHeight:1000}).fighterHeight,64)
})
test('front promenade retains edge rails, with a precise opening into the new east connector',()=>{
 for(const stageWidth of [160,240,300]){
  const c={...DEFAULT_BLOCKOUT,stageWidth},g=galleries(c).find(g=>g.id==='backstage')!,spans=theaterGuardSpans(c)
  assert.equal(g.width,stageWidth)
  assert.equal(stagePosition(c)[2]-15-(g.floor[2]+g.depth/2),26)
  for(const side of [-1,1])for(let x=256-stageWidth/2+.1;x<256+stageWidth/2;x+=.5){
   const z=g.floor[2]+side*g.depth/2
   assert.ok(spans.some(s=>s.from[2]===z&&s.to[2]===z&&x>=s.from[0]&&x<=s.to[0]),`unprotected edge at ${x}, ${z}`)
  }
  const end=256+stageWidth/2
  for(let z=g.floor[2]-g.depth/2+.1;z<g.floor[2]+g.depth/2;z+=.5){
   const rail=spans.some(s=>s.from[0]===end&&s.to[0]===end&&z>=s.from[2]&&z<=s.to[2])
   assert.equal(rail,Math.abs(z-g.floor[2])>2.5)
  }
 }
})
