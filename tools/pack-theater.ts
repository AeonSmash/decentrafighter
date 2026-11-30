import {SHOW_BUDGET} from '../src/theater-show-art'
/** Deterministic shared GLB kit: original surface art, spatially merged geometry.
 * glTF stays Y-up. Native negates glTF X, compensated by its container scale.
 * No auto colliders: both viewers retain the exact authoritative collision boxes.
 */
import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {blockoutGeometry,DEFAULT_BLOCKOUT,type Block,type Point} from '../src/blockout'
import {galleries,theaterWalkways} from '../src/theater'
import {theaterDynamic,theaterSurface,theaterModel,theaterVisible,type TheaterSurface,THEATER_TEXTURES,THEATER_TEXTURE_ALIASES,THEATER_IMAGE_URIS,THEATER_TINTS,THEATER_FILL} from '../src/theater-finish'
import {theaterProps} from './theater-props'
import {theaterEntrance} from './theater-entrance'
import {isSuspendedLantern,lanternSuspensions,lanternSwayQuaternion,LANTERN_SWAY_CLIP,LANTERN_SWAY_SECONDS,LANTERN_RIG_ORIGIN} from '../src/theater-lanterns'
import {THEATER_SPOTS} from '../src/theater-lighting'
import {gondolaGeometry} from '../src/theater-transit'
import {navigationMarkers,discoveryStops} from '../src/theater-discoveries'

for(const prefix of ['public/theater-v1','scene/assets/theater-v1'])for(const [alias,original] of Object.entries(THEATER_TEXTURE_ALIASES))fs.copyFileSync(path.join(prefix,original),path.join(prefix,alias))

const ROOT=process.cwd(),source=blockoutGeometry(DEFAULT_BLOCKOUT),groups=new Map<string,Map<TheaterSurface,T.BufferGeometry[]>>()
const records:{name:string;group:string;surface:TheaterSurface;bounds:number[][];triangles:number}[]=[]
const propGroups=new Map<string,{anchor:Block;bucket:Map<TheaterSurface,T.BufferGeometry[]>}>()
function chunk(x:number,z:number){return `bay-${Math.max(0,Math.min(2,Math.floor(z/171)))}-${Math.max(0,Math.min(2,Math.floor(x/171)))}`}
function add(name:string,g:T.BufferGeometry,surface:TheaterSurface,_tint='#ffffff',anchor?:Block){
 if(g.index){const plain=g.toNonIndexed();g.dispose();g=plain}
 // Palette factors live in the material: the native importer ignores COLOR_0.
 g.computeBoundingBox()
 const box=g.boundingBox!,center=box.getCenter(new T.Vector3()),id=anchor?theaterModel(anchor)!:chunk(center.x,center.z)
 records.push({name,group:id,surface,bounds:[box.min.toArray(),box.max.toArray()],triangles:g.attributes.position.count/3})
 if(anchor){
  if(!propGroups.has(id))propGroups.set(id,{anchor,bucket:new Map()})
  g.translate(-anchor.p[0],-anchor.p[1],-anchor.p[2]);g.scale(1/anchor.s[0],1/anchor.s[1],1/anchor.s[2])
 }else if(!groups.has(id))groups.set(id,new Map())
 const bucket=anchor?propGroups.get(id)!.bucket:groups.get(id)!
 if(!bucket.has(surface))bucket.set(surface,[]);bucket.get(surface)!.push(g)
}
function uvBox(g:T.BoxGeometry,size:Point,surface:TheaterSurface,row=0,cell=0){
 const uv=g.attributes.uv
 for(let i=0;i<uv.count;i++){
  const face=Math.floor(i/4),a=face<2?size[2]:size[0],b=face<2?size[1]:face<4?size[2]:size[1]
  let u=uv.getX(i),v=1-uv.getY(i)
  if(surface==='trim'){if(b>a)[u,v]=[v,u];u*=Math.max(1,Math.max(a,b)/6);v=(row+.16+v*.68)/8}
  else if(surface==='ornament'){u=(cell%2+.04+u*.92)/2;v=(Math.floor(cell/2)+.04+v*.92)/2}
  else if(surface!=='plain'&&surface!=='glow'){
   const repeat=surface==='stone'?8:surface==='timber'?4:3
   u*=a/repeat;v*=b/repeat
  }
  uv.setXY(i,u,v) // glTF texture origin is upper-left.
 }
}
function box(name:string,p:Point,s:Point,surface:TheaterSurface,tint='#ffffff',rotation:Point=[0,0,0],row=0,cell=0){
 const g=new T.BoxGeometry(...s);uvBox(g,s,surface,row,cell)
 g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(...rotation)));g.translate(...p);add(name,g,surface,tint)
}
const replaced=new Set(['Inner theatre pier','Pier collar','Vault haunch','Vault crown','Upper rib','Throne back','Throne arm'])
for(const b of source){
 if(isSuspendedLantern(b)||theaterDynamic(b)||replaced.has(b.name)||b.name.startsWith('1.8 m visitor'))continue
 const surface=theaterSurface(b),tint=surface==='plain'?b.color:surface==='glow'?'#fff0d4':b.name==='Hall ceiling'?'#554654':b.name==='Hall floor'?'#6b6070':surface==='stone'?'#aca1af':'#ddd0bf'
 // Split the huge shell into spatial bays before merging, preserving its surface.
 if(b.name==='Hall floor'||b.name==='Hall ceiling'){
  for(let x=0;x<3;x++)for(let z=0;z<3;z++)box(b.name,[86+x*170,b.p[1],86+z*170],[170,b.s[1],170],surface,tint)
 }else if(b.name==='Hall side'||b.name==='Hall end'){
  for(let i=0;i<3;i++)box(b.name,b.name==='Hall side'?[b.p[0],b.p[1],86+i*170]:[86+i*170,b.p[1],b.p[2]],b.name==='Hall side'?[b.s[0],b.s[1],170]:[170,b.s[1],b.s[2]],surface,'#99909e')
 }else box(b.name,b.p,b.s,surface,tint,b.rotation,(/belt|lip|Gallery layer/.test(b.name)?3:/rail|post/.test(b.name)?1:0))
}

// Curved structural ribbons: complete solids, with actual depth and both faces.
function arch(z:number,halfWidth:number,spring:number,rise:number,thickness:number,depth:number,surface:TheaterSurface,tint:string){
 const points:number[]=[],uvs:number[]=[],segments=32
 const quad=(a:number[],b:number[],c:number[],d:number[],u:number,v:number)=>{
  for(const [p,tex] of [[a,[u,0]],[b,[v,0]],[c,[v,1]],[a,[u,0]],[c,[v,1]],[d,[u,1]]] as [number[],number[]][]){points.push(...p);uvs.push(tex[0],surface==='trim'?1-(.02+tex[1]*.085):1-tex[1])}
 }
 for(let i=0;i<segments;i++){
  const t=i/segments,q=(i+1)/segments,x=256-halfWidth+2*halfWidth*t,xx=256-halfWidth+2*halfWidth*q,y=spring+rise*Math.sin(t*Math.PI),yy=spring+rise*Math.sin(q*Math.PI),a=z-depth/2,b=z+depth/2
  const p0=[x,y,a],p1=[xx,yy,a],p2=[xx,yy+thickness,a],p3=[x,y+thickness,a],p4=[x,y,b],p5=[xx,yy,b],p6=[xx,yy+thickness,b],p7=[x,y+thickness,b]
  const u=t*18,v=q*18
  quad(p0,p3,p2,p1,u,v);quad(p4,p5,p6,p7,u,v);quad(p3,p7,p6,p2,u,v);quad(p0,p1,p5,p4,u,v)
  if(i===0)quad(p0,p4,p7,p3,u,v);if(i===segments-1)quad(p1,p2,p6,p5,u,v)
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));g.computeVertexNormals();add('Swept vault rib',g,surface,tint)
}
for(const z of [52,122,202,312,414,472]){
 arch(z,170,190,65,8,7,'timber','#c1a99b')
 for(const side of [-1,1]){
  arch(z+side*3.6,170,190,65,1.1,.3,'trim','#e9d7ba')
  arch(z+side*3.6,170,197,65,1.1,.3,'trim','#e9d7ba')
  const x=256+side*170
  box('Tapered pier shaft',[x,96,z],[5.4,188,6],'stone','#b7a7bb')
  for(const y of [9,42,86,150,188]){
   box('Gilded pier capital',[x,y,z],[8,1.8,9],'trim','#dac4a5',[0,0,0],1)
   box('Pier fluted neck',[x,y+2.3,z],[6.8,2.8,7.6],'trim','#bda78e',[0,0,0],1)
  }
  for(const face of [-1,1])box('Pier carved rosette',[x,182,z+face*3.9],[5.2,5.2,.22],'ornament','#ddceb6',[0,0,0],0,0)
 }
}
// Long ceiling ribs and broad coffers make the height readable without filling it.
for(const x of [42,86,156,256,356,426,470]){
 box('Walnut ceiling spine',[x,269,256],[2.4,3,476],'timber','#a98c7b')
 box('Gilt ceiling spine edge',[x,267.35,256],[.45,.28,476],'trim','#d3b27e')
}
for(const z of [52,122,202,312,414,472])for(const side of [-1,1]){
 box('Coffered ceiling cross',[256+side*100,273,z],[198,2.4,1.8],'timber','#ac9382')
 box('Coffered ceiling fine line',[256+side*100,271.65,z],[198,.25,.35],'trim','#cbb38b')
}
// Recessed box fronts along side galleries. No new collision in walking routes.
for(const side of [-1,1])for(const z of [48,128,208,288,368,448])for(const y of [42,86,150,206]){
 const x=side<0?104:408
 box('Opera recess',[x-side*5,y+8,z],[.5,15,46],'velvet','#ad88a0')
 box('Opera fascia',[x,y-1,z],[.7,2.5,50],'trim','#ddc9a4',[0,0,0],3)
 box('Opera canopy',[x-side*4,y+17,z],[9,1.4,51],'timber','#c0a898')
 box('Opera canopy gold edge',[x,y+16.5,z],[.6,1,52],'trim','#e1c99c',[0,0,0],2)
 for(const zz of [z-24,z,z+24]){
  box('Opera box mullion',[x,y+8,zz],[1.3,16,1.3],'trim','#d0b48d',[0,0,0],1)
 }
 for(const zz of [z-12,z+12])box('Opera fan medallion',[x+side*.45,y+8,zz],[.18,8,8],'ornament','#ddd0b8',[0,0,0],0,2)
}
// Close, reachable viewing boxes: thin decorative fascia, a roof above the viewer,
// columns outside the deck corners, and no new barriers across connected paths.
for(const g of galleries(DEFAULT_BLOCKOUT).filter(g=>['west','east','upper','lower','loft'].includes(g.id))){
 const [x,y,z]=g.floor
 for(const sx of [-1,1])for(const sz of [-1,1]){
  box('Viewing pavilion pilaster',[x+sx*(g.width/2+.7),y+3.2,z+sz*(g.depth/2+.7)],[.5,6.4,.5],'trim','#e4c59b',[0,0,0],1)
  box('Viewing pavilion capital',[x+sx*(g.width/2+.7),y+6.3,z+sz*(g.depth/2+.7)],[1,.6,1],'trim','#e4c59b')
 }
 box('Viewing pavilion crown',[x,y+7.2,z],[g.width+2,1.2,g.depth+2],'timber','#d0b6a5')
 for(const sz of [-1,1]){
  box('Viewing pavilion frieze',[x,y+6.8,z+sz*(g.depth/2+1.05)],[g.width+2.4,.8,.15],'trim','#f1dab5',[0,0,0],3)
  for(const dx of [-g.width*.3,0,g.width*.3])box('Viewing box fan',[x+dx,y-2,z+sz*(g.depth/2+.45)],[3,1.2,.15],'ornament','#d6c4a7',[0,0,0],0,2)
 }
}
// Proscenium flanks stay outside the stage width and do not cross its silhouette.
for(const side of [-1,1]){
 const x=256+side*127
 box('Proscenium walnut pilaster',[x,145,314],[6,128,9],'timber','#c5a28d')
 for(const dx of [-2.5,2.5])box('Proscenium gilt flute',[x+dx,145,308.8],[.65,128,.45],'trim','#f0d6a6',[0,0,0],1)
 box('Proscenium rosette',[x,202,309],[7,7,.6],'ornament','#e7d6bb',[0,0,0],0,0)
}
box('Proscenium frieze',[256,215,314],[262,5,8],'trim','#ddc49b',[0,0,0],3)
box('Proscenium sunburst',[256,226,309],[18,18,.5],'ornament','#ead8ba',[0,0,0],0,1)
// Inlaid paths and perimeter lines, using the existing trim atlas.
for(const x of [66,130,382,446])box('Floor inlay line',[x,2.035,256],[.7,.04,472],'trim','#a38c76',[0,0,0],4)
for(const z of [32,112,192,272,352,432,492])box('Floor inlay cross',[256,2.035,z],[460,.04,.7],'trim','#a38c76',[0,0,0],4)

// Close-up detail reuses the trim rows, walnut, velvet and ornament atlas.
for(const r of theaterWalkways(DEFAULT_BLOCKOUT)){
 const dx=r.to[0]-r.from[0],dy=r.to[1]-r.from[1],dz=r.to[2]-r.from[2],alongX=Math.abs(dx)>.01,length=Math.hypot(dx,dy,dz)
 const mid=r.from.map((n,i)=>(n+r.to[i])/2) as Point,rotation:Point=alongX?[0,0,0]:[-Math.atan2(dy,dz),0,0]
 for(const side of [-1,1]){
  const p:Point=[mid[0]+(alongX?0:side*(r.width/2-.45)),mid[1]+.018,mid[2]+(alongX?side*(r.width/2-.45):0)]
  box('Walkway marquetry border',p,alongX?[length,.022,.16]:[.16,.022,length],'trim','#ffffff',rotation,4)
 }
}
for(const g of galleries(DEFAULT_BLOCKOUT)){
 const [x,y,z]=g.floor,size=Math.min(4,g.depth*.35)
 box('Landing compass inlay',[x,y+.018,z],[size,.022,size],'ornament','#ffffff',[0,0,0],0,g.id==='loft'?1:2)
 for(const side of [-1,1]){
  box('Landing walnut fascia',[x,y-1.9,z+side*(g.depth/2+.35)],[g.width,1.4,.12],'timber')
  box('Landing braided trim',[x,y-1.28,z+side*(g.depth/2+.43)],[g.width,.15,.08],'trim','#ffffff',[0,0,0],6)
  for(let dx=-g.width/2+2;dx<g.width/2;dx+=8)box('Landing inset velvet panel',[x+dx,y-1.95,z+side*(g.depth/2+.43)],[3.2,.8,.08],'velvet')
 }
}
// Human-scale stage-mask exhibit: original sculpted forms, shared materials.
const shelf=discoveryStops(DEFAULT_BLOCKOUT).find(d=>d.id==='masks')!.floor
for(const [i,dx] of [-1,0,1].entries()){
 const x=shelf[0]+dx,y=shelf[1]+1.6,z=shelf[2]
 const head=new T.SphereGeometry(.42,12,10).scale(.78,1,.4);head.translate(x,y,z);add('Maskmaker display face',head,'ivory')
 for(const side of [-1,1]){const eye=new T.SphereGeometry(.075,8,4).scale(1.2,.5,.4);eye.translate(x+side*.13,y+.08,z-.16);add('Maskmaker display eye',eye,'dark')}
 const mouth=new T.TorusGeometry(.13,.022,4,12,Math.PI);mouth.rotateZ(i===1?0:Math.PI);mouth.translate(x,y-.12,z-.17);add('Maskmaker display smile',mouth,'dark')
 box('Maskmaker brass stand',[x,shelf[1]+1.15,z],[.08,.4,.08],'trim')
}
for(const b of navigationMarkers(DEFAULT_BLOCKOUT))box(b.name,b.p,b.s,theaterSurface(b),b.color,b.rotation,4)
theaterEntrance(add)
theaterProps(source,add)
const carAnchor:Block={name:'Gondola carriage',p:[282,96,80],s:[1,1,1],color:'#ffffff'}
for(const b of gondolaGeometry()){
 const surface=theaterSurface(b),g=new T.BoxGeometry(...b.s);uvBox(g,b.s,surface,1);g.translate(b.p[0]+282,b.p[1]+96,b.p[2]+80);add(b.name,g,surface,'#ffffff',carAnchor)
}

// Shuttered theater fixtures, shared dark/brass/glow materials. No beam meshes,
// added images, colliders or per-lamp model/draw-call overhead.
for(const s of THEATER_SPOTS){
 const at=new T.Vector3(...s.position),aim=new T.Vector3(...s.target).sub(at).normalize(),q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),aim)
 const part=(name:string,g:T.BufferGeometry,surface:TheaterSurface,offset:Point=[0,0,0])=>{
  g.translate(...offset);g.applyQuaternion(q);g.translate(...s.position);add('Spotlight '+s.id+' '+name,g,surface)
 }
 part('housing',new T.CylinderGeometry(1.3,1.5,3.6,12).rotateX(Math.PI/2),'dark',[0,0,-1.9])
 part('brass rim',new T.TorusGeometry(1.3,.15,4,12),'trim',[0,0,-.1])
 part('lens',new T.CircleGeometry(1.14,12),'glow')
 for(const side of [-1,1]){
  part('shutter',new T.BoxGeometry(.12,3.3,2.2),'dark',[side*1.5,0,.6])
  part('shutter',new T.BoxGeometry(3.3,.12,2.2),'dark',[0,side*1.5,.6])
 }
 // Suspension up to the ceiling girder, kept off all walkable routes.
 const top=267,length=top-s.position[1]
 box('Spotlight suspension '+s.id,[s.position[0],s.position[1]+length/2,s.position[2]],[.3,length,.3],'trim')
}

function glb(merged:{surface:TheaterSurface;geometry:T.BufferGeometry}[],origin:Point,lanterns?:ReturnType<typeof lanternSuspensions>){
 const materialNames=merged.map(m=>m.surface)
 const imageNames=materialNames.filter(n=>n in THEATER_IMAGE_URIS) as (keyof typeof THEATER_IMAGE_URIS)[]
 const json:any={asset:{version:'2.0',generator:'Decentra Fighter theater-v1'},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0}],meshes:[{primitives:[]}],buffers:[],bufferViews:[],accessors:[],
  images:imageNames.map(name=>({uri:THEATER_IMAGE_URIS[name]})),
  samplers:[{magFilter:9729,minFilter:9987,wrapS:10497,wrapT:10497},{magFilter:9729,minFilter:9987,wrapS:33071,wrapT:33071}],
  textures:imageNames.map((name,source)=>({source,sampler:name.startsWith('gallery-')?1:0})),
  materials:materialNames.map(name=>{
   const index=imageNames.indexOf(name as keyof typeof THEATER_IMAGE_URIS),textured=index>=0,display=name.startsWith('gallery-')
   const lanternGlow=!!lanterns&&name==='glow'
   return {name,pbrMetallicRoughness:{...(textured?{baseColorTexture:{index}}:{}),baseColorFactor:[...new T.Color(display?'#000000':lanternGlow?'#bd8744':THEATER_TINTS[name]).toArray(),1],metallicFactor:name==='trim'?.3:0,roughnessFactor:name==='trim'?.64:display?1:.92},
    ...(textured?{emissiveTexture:{index}}:{}),emissiveFactor:display?[1,1,1]:name==='glow'?(lanternGlow?[.45,.23,.065]:[1,.66,.28]):new T.Color(THEATER_TINTS[name]).multiplyScalar(textured?THEATER_FILL.textured:THEATER_FILL.plain).toArray(),alphaMode:'OPAQUE',doubleSided:false}
  })}

 const chunks:Buffer[]=[],pad=(n:number)=>(4-n%4)%4;let byteLength=0
 const attribute=(array:Float32Array|Uint16Array,type:string,min?:number[],max?:number[],vertex=true)=>{
  const b=Buffer.from(array.buffer,array.byteOffset,array.byteLength),view=json.bufferViews.length
  json.bufferViews.push({buffer:0,byteOffset:byteLength,byteLength:b.length,...(vertex?{target:34962}:{})});chunks.push(b,Buffer.alloc(pad(b.length)));byteLength+=b.length+pad(b.length)
  const id=json.accessors.length;json.accessors.push({bufferView:view,componentType:array instanceof Uint16Array?5123:5126,count:array.length/({SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16}[type]!),type,...(min?{min,max}:{})});return id
 }
 for(const {surface,geometry:g} of merged){
  g.translate(-origin[0],-origin[1],-origin[2]);g.computeBoundingBox()
  const box=g.boundingBox!,attributes:Record<string,number>={POSITION:attribute(g.attributes.position.array as Float32Array,'VEC3',box.min.toArray(),box.max.toArray()),NORMAL:attribute(g.attributes.normal.array as Float32Array,'VEC3'),TEXCOORD_0:attribute(g.attributes.uv.array as Float32Array,'VEC2')}
  if(lanterns){attributes.JOINTS_0=attribute(g.attributes.skinIndex.array as Uint16Array,'VEC4');attributes.WEIGHTS_0=attribute(g.attributes.skinWeight.array as Float32Array,'VEC4')}
  json.meshes[0].primitives.push({attributes,material:materialNames.indexOf(surface),mode:4})
 }
 if(lanterns){
  json.nodes[0]={mesh:0,skin:0,name:'Suspended lanterns'}
  json.nodes.push({name:'Fixed lantern anchors',children:lanterns.map((_,i)=>i+2)})
  json.scenes[0].nodes.push(1)
  const inverse=lanterns.flatMap(l=>{
   const p=l.anchor.map((n,i)=>n-origin[i]) as Point
   json.nodes.push({name:'Lantern '+l.index,translation:p,rotation:lanternSwayQuaternion(0,l.index)})
   return new T.Matrix4().makeTranslation(-p[0],-p[1],-p[2]).toArray()
  })
  const inverseBindMatrices=attribute(new Float32Array(inverse),'MAT4',undefined,undefined,false)
  json.skins=[{joints:lanterns.map((_,i)=>i+2),skeleton:1,inverseBindMatrices}]
  const times=Array.from({length:LANTERN_SWAY_SECONDS*4+1},(_,i)=>i/4)
  const input=attribute(new Float32Array(times),'SCALAR',[0],[LANTERN_SWAY_SECONDS],false)
  const samplers=lanterns.map(l=>({input,output:attribute(new Float32Array(times.flatMap(t=>lanternSwayQuaternion(t,l.index))),'VEC4',undefined,undefined,false),interpolation:'LINEAR'}))
  json.animations=[{name:LANTERN_SWAY_CLIP,samplers,channels:lanterns.map((_,i)=>({sampler:i,target:{node:i+2,path:'rotation'}}))}]
 }
 json.buffers=[{byteLength}];let j=Buffer.from(JSON.stringify(json));j=Buffer.concat([j,Buffer.alloc(pad(j.length),32)])
 const bin=Buffer.concat(chunks),header=Buffer.alloc(12),jh=Buffer.alloc(8),bh=Buffer.alloc(8)
 header.writeUInt32LE(0x46546c67);header.writeUInt32LE(2,4);header.writeUInt32LE(12+8+j.length+8+bin.length,8);jh.writeUInt32LE(j.length);jh.writeUInt32LE(0x4e4f534a,4);bh.writeUInt32LE(bin.length);bh.writeUInt32LE(0x004e4942,4)
 return Buffer.concat([header,jh,j,bh,bin])
}
// Consolidate four small repeated-material batches without changing any vertices,
// UVs or material factors. Wider bounds trade tiny culling savings for four fewer
// surfaces. Extracting the hanging lamps also removes now-empty static glow batches.
const consolidations=[['bay-1-0','dark','bay-1-1'],['bay-1-2','dark','bay-1-1'],['bay-0-1','ornament','bay-0-2'],['bay-0-0','glow','bay-0-1']] as const
for(const [from,surface,to] of consolidations){
 const source=groups.get(from)!,target=groups.get(to)!,geometries=source.get(surface)
 if(!geometries||!target.has(surface))throw new Error('Missing consolidation batch '+from+' '+surface)
 target.get(surface)!.push(...geometries);source.delete(surface)
 for(const record of records)if(record.group===from&&record.surface===surface)record.group=to
}
// Reserve the live marquees and eight box signs inside the same 100-surface ceiling.
// Move sixteen smallest repeated-material batches to nearby same-material chunks.
// Vertex data, UVs, lighting factors and collision sources are unchanged.
const showConsolidations:{from:string;to:string;surface:TheaterSurface}[]=[]
// The five-material arcade deck replaces one plain interaction box. Reserve
// its four extra surfaces through the same lossless batch consolidation.
for(let i=0;i<SHOW_BUDGET.surfaces+4;i++){
 const choices=[...groups].flatMap(([from,bucket])=>bucket.size<2?[]:[...bucket].flatMap(([surface,geometries])=>{
  const a=new T.Box3();for(const g of geometries){g.computeBoundingBox();a.union(g.boundingBox!)}
  const center=a.getCenter(new T.Vector3())
  return [...groups].filter(([to,target])=>to!==from&&target.has(surface)).map(([to,target])=>{
   const b=new T.Box3();for(const g of target.get(surface)!){g.computeBoundingBox();b.union(g.boundingBox!)}
   return {from,to,surface,cost:geometries.reduce((n,g)=>n+g.attributes.position.count,0)+center.distanceTo(b.getCenter(new T.Vector3()))*10}
  })
 })).sort((a,b)=>a.cost-b.cost||a.from.localeCompare(b.from)||a.to.localeCompare(b.to))
 const pick=choices[0];if(!pick)throw new Error('Cannot reserve show surfaces')
 const source=groups.get(pick.from)!,target=groups.get(pick.to)!;target.get(pick.surface)!.push(...source.get(pick.surface)!);source.delete(pick.surface)
 showConsolidations.push({from:pick.from,to:pick.to,surface:pick.surface})
 for(const record of records)if(record.group===pick.from&&record.surface===pick.surface)record.group=pick.to
}
const chunks=[]
for(const [id,bucket] of [...groups].sort()){
 const merged=[...bucket].map(([surface,geometries])=>({surface,geometry:mergeGeometries(geometries)!}))
 const bounds=new T.Box3();for(const g of merged){g.geometry.computeBoundingBox();bounds.union(g.geometry.boundingBox!)}
 const origin=bounds.getCenter(new T.Vector3()).toArray() as Point,file=id+'.glb',bytes=glb(merged,origin)
 for(const prefix of ['public/theater-v1','scene/assets/theater-v1']){fs.mkdirSync(path.join(ROOT,prefix),{recursive:true});fs.writeFileSync(path.join(ROOT,prefix,file),bytes)}
 chunks.push({id,file,position:origin,bounds:[bounds.min.toArray(),bounds.max.toArray()],surfaces:merged.length,triangles:merged.reduce((n,g)=>n+g.geometry.attributes.position.count/3,0),bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')})
}
const suspensions=lanternSuspensions(source),lanternBuckets=new Map<TheaterSurface,T.BufferGeometry[]>()
for(const l of suspensions)for(const b of l.parts){
 const surface=theaterSurface(b),boxGeometry=new T.BoxGeometry(...b.s);uvBox(boxGeometry,b.s,surface)
 // A tapered amber glass housing keeps the existing silhouette/triangle budget
 // while avoiding the flat white block appearance of the original lamp cube.
 if(b.name==='Suspended lantern'){
  const p=boxGeometry.attributes.position
  for(let i=0;i<p.count;i++){const taper=p.getY(i)>0?.7:.9;p.setX(i,p.getX(i)*taper);p.setZ(i,p.getZ(i)*taper)}
  boxGeometry.computeVertexNormals()
 }
 const g=boxGeometry.toNonIndexed();boxGeometry.dispose();g.translate(...b.p)
 const joints=new Uint16Array(g.attributes.position.count*4),weights=new Float32Array(joints.length)
 for(let i=0;i<joints.length;i+=4){joints[i]=l.index;weights[i]=1}
 g.setAttribute('skinIndex',new T.Uint16BufferAttribute(joints,4));g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4))
 if(!lanternBuckets.has(surface))lanternBuckets.set(surface,[]);lanternBuckets.get(surface)!.push(g)
 g.computeBoundingBox();records.push({name:b.name,group:'lanterns.glb',surface,bounds:[g.boundingBox!.min.toArray(),g.boundingBox!.max.toArray()],triangles:g.attributes.position.count/3})
}
const lanternMerged=[...lanternBuckets].map(([surface,geometries])=>({surface,geometry:mergeGeometries(geometries)!}))
const lanternBytes=glb(lanternMerged,LANTERN_RIG_ORIGIN,suspensions)
for(const prefix of ['public/theater-v1','scene/assets/theater-v1'])fs.writeFileSync(path.join(ROOT,prefix,'lanterns.glb'),lanternBytes)
const lanternRig={file:'lanterns.glb',position:LANTERN_RIG_ORIGIN,surfaces:lanternMerged.length,triangles:lanternMerged.reduce((n,p)=>n+p.geometry.attributes.position.count/3,0),count:suspensions.length,bytes:lanternBytes.length,sha256:createHash('sha256').update(lanternBytes).digest('hex')}
const props:{file:string;name:string;position:Point;scale:Point;surfaces:number;triangles:number;bytes:number;sha256:string}[]=[]
for(const [file,{anchor,bucket}] of propGroups){
 const merged=[...bucket].map(([surface,geometries])=>({surface,geometry:mergeGeometries(geometries)!})),bytes=glb(merged,[0,0,0])
 for(const prefix of ['public/theater-v1','scene/assets/theater-v1'])fs.writeFileSync(path.join(ROOT,prefix,file),bytes)
 props.push({file,name:anchor.name,position:anchor.p,scale:anchor.s,surfaces:merged.length,triangles:merged.reduce((n,g)=>n+g.geometry.attributes.position.count/3,0),bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')})
}
const drape=new T.PlaneGeometry(1,1,96,1)
for(let i=0;i<drape.attributes.position.count;i++){const x=drape.attributes.position.getX(i);drape.attributes.position.setZ(i,1.8*Math.cos((x+.5)*Math.PI*32));drape.attributes.uv.setXY(i,(x+.5)*48,drape.attributes.uv.getY(i)*28)}
drape.computeVertexNormals()
const reverse=drape.clone(),ix=reverse.index!;for(let i=0;i<ix.count;i+=3){const a=ix.getX(i);ix.setX(i,ix.getX(i+2));ix.setX(i+2,a)}reverse.computeVertexNormals()
const curtainGeometry=mergeGeometries([drape.toNonIndexed(),reverse.toNonIndexed()])!
const curtain=glb([{surface:'velvet',geometry:curtainGeometry}],[0,0,0])
for(const prefix of ['public/theater-v1','scene/assets/theater-v1'])fs.writeFileSync(path.join(ROOT,prefix,'curtain.glb'),curtain)
const collisions=source.filter(b=>b.solid||b.interaction==='hatch'),dynamic=source.filter(theaterDynamic)
const visibleDynamic=dynamic.filter(theaterVisible),dynamicSurfaces=lanternRig.surfaces+4+(props.find(p=>p.file==='gondola.glb')?.surfaces??0)+visibleDynamic.reduce((n,b)=>n+(props.find(p=>p.file===theaterModel(b))?.surfaces??1),0)
const manifest={version:'theater-show-v1',show:SHOW_BUDGET,showConsolidations,settings:DEFAULT_BLOCKOUT,textureFiles:[...THEATER_TEXTURES.map(n=>n+'.png'),'entrance-lettering.png','gallery-partners.png',...Object.keys(THEATER_TEXTURE_ALIASES)],imageUris:Object.values(THEATER_IMAGE_URIS),consolidations,lanternRig,movingFiles:['lanterns.glb','curtain.glb',...props.map(p=>p.file)],nativeScale:[-1,1,1],chunks,props,staticSurfaces:chunks.reduce((n,c)=>n+c.surfaces,0),staticTriangles:chunks.reduce((n,c)=>n+c.triangles,0),curtainTriangles:curtainGeometry.attributes.position.count/3,primitiveTriangles:visibleDynamic.filter(b=>!theaterModel(b)).length*12,lanternTriangles:lanternRig.triangles,propTriangles:props.reduce((n,p)=>n+p.triangles,0),instancedTriangles:props.find(p=>p.file==='rigger-left.glb')!.triangles,dynamicBlocks:dynamic.length,visibleDynamicBlocks:visibleDynamic.length,dynamicSurfaces:dynamicSurfaces+SHOW_BUDGET.surfaces,sourceBoxes:source.length,colliders:collisions.length,collisionSha256:createHash('sha256').update(JSON.stringify(collisions)).digest('hex'),sourceSha256:createHash('sha256').update(JSON.stringify(source)).digest('hex')}
fs.writeFileSync(path.join(ROOT,'src/art/theater-finish.json'),JSON.stringify(manifest,null,2)+'\n')
const review=path.join(ROOT,'review/theater-show-v1');fs.mkdirSync(review,{recursive:true});fs.writeFileSync(path.join(review,'geometry.json'),JSON.stringify({manifest,records},null,2)+'\n')
if(manifest.staticSurfaces+manifest.dynamicSurfaces>100||manifest.staticTriangles+manifest.curtainTriangles+manifest.propTriangles+manifest.instancedTriangles+manifest.primitiveTriangles+manifest.lanternTriangles+SHOW_BUDGET.triangles>60000||chunks.some(c=>c.bounds[0].some(n=>n<0)||c.bounds[1][0]>512||c.bounds[1][2]>512||c.bounds[1][1]>330))throw new Error('Theater geometry budget/bounds exceeded')
console.log(JSON.stringify({chunks:chunks.length,surfaces:manifest.staticSurfaces,triangles:manifest.staticTriangles,dynamic:dynamic.length,colliders:collisions.length,geometryMB:chunks.reduce((n,c)=>n+c.bytes,0)/1e6},null,2))
