import {engine,Transform,MeshRenderer,Material,MaterialTransparencyMode,VisibilityComponent,TextureFilterMode,type Entity} from '@dcl/sdk/ecs'
import {Vector3,Quaternion,Color3,Color4} from '@dcl/sdk/math'
import type {ShowSprite} from '../../src/theater-show'
import {nativeSpriteSurfaces} from './native-sprite-surfaces'
import {spriteTextureReady} from './sprite-textures'
const round=(n:number)=>Math.round(n*1000)/1000
export function captureShowSprites(entities:(Entity|undefined)[]):ShowSprite[]{
 const out:ShowSprite[]=[]
 entities.forEach((e,id)=>{
  if(e===undefined)return
  if(VisibilityComponent.getOrNull(e)?.visible===false)return
  const t=Transform.getOrNull(e),mesh=MeshRenderer.getOrNull(e)?.mesh,material=Material.getOrNull(e)?.material
  if(!t||!mesh||!material||material.$case!=='pbr')return
  const m=material.pbr,tex=m.texture?.tex,path=tex?.$case==='texture'?tex.texture.src.replace(/^assets\//,''):''
  const uv=mesh.$case==='plane'?mesh.plane.uvs:[],tint=m.emissiveColor??m.albedoColor,color=[tint?.r??1,tint?.g??1,tint?.b??1,m.albedoColor?.a??1]
  // Native planes face -Z. Export logical left/bottom/right/top used by both viewers.
  out.push({id,path,uv:uv.length?[uv[0],uv[1],uv[4],uv[3]]:[0,0,1,1],p:[t.position.x,t.position.y,t.position.z].map(round),s:[t.scale.x,t.scale.y,t.scale.z].map(round),q:[t.rotation.x,t.rotation.y,t.rotation.z,t.rotation.w].map(round),color,box:mesh.$case==='box',blend:m.transparencyMode===MaterialTransparencyMode.MTM_ALPHA_BLEND,smooth:tex?.$case==='texture'&&tex.texture.filterMode===TextureFilterMode.TFM_BILINEAR})
 });return out
}
export class NativeShowSprites {
 private slots=nativeSpriteSurfaces(e=>{engine.removeEntity(e);this.keys.delete(e);this.materials.delete(e)})
 private keys=new Map<Entity,string>();private materials=new Map<Entity,string>();private origins=new Map<number,number[]>();private positions=new Map<number,number[]>();private serial=-1;private age=0
 update(sprites:ShowSprite[],serial:number,dt:number,interpolate=true){
  if(serial!==this.serial){this.serial=serial;this.age=0;this.origins=new Map(this.positions)}this.age+=dt
  this.slots.begin();this.positions.clear()
  for(const s of sprites){const ready=spriteTextureReady(s.path?'assets/'+s.path:''),e=this.slots.get(s.id,JSON.stringify([s.path,s.smooth,s.box,s.blend]),ready)
   if(!ready)continue
   const t=Transform.getMutable(e),a=interpolate?Math.min(1,this.age/.05):1,p=this.origins.get(s.id),blend=p&&Math.hypot(...s.p.map((n,i)=>n-p[i]))<50?a:1
   t.position=Vector3.create(...s.p.map((n,i)=>p?p[i]+(n-p[i])*blend:n) as [number,number,number]);t.scale=Vector3.create(...s.s as [number,number,number]);t.rotation=Quaternion.create(...s.q as [number,number,number,number])
   this.positions.set(s.id,[t.position.x,t.position.y,t.position.z])
   const key=JSON.stringify([s.uv,s.box]);if(this.keys.get(e)!==key){this.keys.set(e,key)
    if(s.box)MeshRenderer.setBox(e);else{const [l,b,r,top]=s.uv;MeshRenderer.setPlane(e,[l,b,l,top,r,top,r,b,l,top,l,b,r,b,r,top])}
   }
   const materialKey=JSON.stringify([s.path,s.color,s.blend,s.smooth]);if(this.materials.get(e)===materialKey)continue;this.materials.set(e,materialKey)
   const texture=s.path?Material.Texture.Common({src:'assets/'+s.path,filterMode:s.smooth?TextureFilterMode.TFM_BILINEAR:TextureFilterMode.TFM_POINT}):undefined
   Material.setPbrMaterial(e,{texture,emissiveTexture:texture,albedoColor:Color4.create(0,0,0,s.color[3]),emissiveColor:Color3.create(s.color[0],s.color[1],s.color[2]),emissiveIntensity:.8,directIntensity:0,specularIntensity:0,castShadows:false,transparencyMode:s.blend?MaterialTransparencyMode.MTM_ALPHA_BLEND:MaterialTransparencyMode.MTM_ALPHA_TEST,alphaTest:.25})
  }
  this.slots.end()
 }
}
