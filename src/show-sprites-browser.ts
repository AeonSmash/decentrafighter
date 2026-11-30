import * as T from 'three'
import type {ShowSprite} from './theater-show'
import {textureReady} from './texture-ready'
import {AssetReadiness} from './asset-readiness'
const round=(n:number)=>Math.round(n*1000)/1000
export function captureShowSprites(group:T.Group):ShowSprite[]{
 const out:ShowSprite[]=[];let id=0
 group.traverse(o=>{if(!(o instanceof T.Mesh))return;const slot=id++;if(!o.visible||out.length>=40)return
  let parent=o.parent;while(parent&&parent!==group){if(!parent.visible)return;parent=parent.parent}
  const m=o.material as T.MeshBasicMaterial,map=m.map,g=o.geometry.getAttribute('uv');let path='',uv=[0,0,1,1]
  if(map){if(!textureReady(map))return;path=new URL(map.image?.src??'',location.href).pathname.slice(1).replace(/^art\/scene\//,'art/');if(!path.startsWith('art/'))return;map.updateMatrix();const a=new T.Vector2(g.getX(2),g.getY(2)).applyMatrix3(map.matrix),b=new T.Vector2(g.getX(1),g.getY(1)).applyMatrix3(map.matrix);uv=[a.x,a.y,b.x,b.y]}
  out.push({id:slot,path,uv,p:o.position.toArray().map(round),s:o.scale.toArray().map(round),q:o.quaternion.toArray().map(round),color:[...m.color.toArray(),m.opacity].map(round),box:o.geometry.type==='BoxGeometry',smooth:map?.magFilter===T.LinearFilter,blend:m.alphaTest===0})
 });return out
}
export class BrowserShowSprites {
 readonly group=new T.Group();private slots=new Map<number,T.Mesh>();private maps=new Map<string,T.Texture>();private age=0;private serial=-1;private previous=new Map<number,T.Vector3>()
 private failures=new Map<string,number>()
 private queue=new AssetReadiness<T.Texture>((path,finish)=>{
  const image=new Image(),texture=new T.Texture(image);let complete=false,cancelled=false
  texture.colorSpace=T.SRGBColorSpace;texture.generateMipmaps=false
  image.onload=async()=>{try{await image.decode();if(cancelled)return;complete=true;texture.needsUpdate=true;finish(true,texture)}catch{if(!cancelled)finish(false)}}
  image.onerror=()=>finish(false)
  image.src='/'+path.replace(/^art\/([^/]+\.png)$/,'art/scene/$1')
  return ()=>{cancelled=true;image.onload=image.onerror=null;if(!complete){image.src='';texture.dispose()}}
 })
 constructor(scene:T.Scene){scene.add(this.group)}
 update(sprites:ShowSprite[],serial:number,dt:number,interpolate=true){
  const now=Date.now();this.queue.update(now)
  if(serial!==this.serial){this.serial=serial;this.age=0;for(const [id,m] of this.slots)this.previous.set(id,m.position.clone())}this.age+=dt
  for(const m of this.slots.values())m.visible=false
  for(const s of sprites){let m=this.slots.get(s.id)
   if(!m){m=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({transparent:true,alphaTest:.25,side:T.DoubleSide,toneMapped:false}));this.slots.set(s.id,m);this.group.add(m)}
   const mat=m.material as T.MeshBasicMaterial
   if(s.path&&!this.maps.has(s.path)){
    this.queue.ensure(s.path)
    if(this.queue.status(s.path)==='failed'){
     const failedAt=this.failures.get(s.path)
     if(failedAt===undefined)this.failures.set(s.path,now)
     else if(now-failedAt>=30000){this.queue.retry([s.path]);this.failures.delete(s.path)}
    }
    const t=this.queue.value(s.path)
    if(t){t.minFilter=t.magFilter=s.smooth?T.LinearFilter:T.NearestFilter;this.maps.set(s.path,t);this.failures.delete(s.path)}
   }
   const map=this.maps.get(s.path)??null;if(map){this.maps.delete(s.path);this.maps.set(s.path,map)}
   // Keep the complete preceding pose (including its UVs and transform) while
   // the next atlas arrives. Never render a new frame against an old texture.
   if(s.path&&!textureReady(map)){m.visible=!!m.userData.drawable;continue}
   if(!!m.userData.box!==s.box){m.geometry.dispose();m.geometry=s.box?new T.BoxGeometry(1,1,1):new T.PlaneGeometry(1,1);m.userData.box=s.box}
   if(mat.map!==map){mat.map=map;mat.needsUpdate=true}
   m.userData.drawable=true
   m.visible=!s.path||textureReady(map)
   if(!s.box){const [l,b,r,t]=s.uv,g=m.geometry.attributes.uv;g.setXY(0,l,t);g.setXY(1,r,t);g.setXY(2,l,b);g.setXY(3,r,b);g.needsUpdate=true}
   mat.alphaTest=s.blend?0:.25;mat.depthWrite=!s.blend;mat.color.setRGB(s.color[0],s.color[1],s.color[2]);mat.opacity=s.color[3];m.scale.fromArray(s.s);m.quaternion.fromArray(s.q)
   m.position.fromArray(s.p);const p=this.previous.get(s.id);if(interpolate&&p&&p.distanceTo(m.position)<50)m.position.lerpVectors(p,m.position,Math.min(1,this.age/.05))
  }
  const displayed=new Set([...this.slots.values()].filter(m=>m.visible).map(m=>(m.material as T.MeshBasicMaterial).map))
  const visible=new Set(sprites.map(s=>s.path))
  for(const [path,map] of this.maps)if(this.maps.size>48&&!visible.has(path)&&!displayed.has(map)){map.dispose();this.maps.delete(path);this.queue.forget(path)}
  this.queue.update(now)
 }
}
