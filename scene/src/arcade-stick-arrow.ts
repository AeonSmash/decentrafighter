import {engine,Transform,MeshRenderer,Material,MaterialTransparencyMode,VisibilityComponent,Billboard,Name} from '@dcl/sdk/ecs'
import {Vector3,Color3,Color4} from '@dcl/sdk/math'
import {spriteTextureReady} from './sprite-textures'

/** One small, loading-gated wayfinding marker; no input/collision or combat cost. */
export function installArcadeStickArrow(available:()=>boolean){
 const e=engine.addEntity(),path='assets/art/arcade-brand-v1/down-arrow.png'
 Name.create(e,{value:'Arcade stick — blinking downward arrow'})
 Transform.create(e,{position:Vector3.create(256,98.35,102.6),scale:Vector3.Zero()})
 MeshRenderer.setPlane(e);Billboard.create(e,{billboardMode:2})
 VisibilityComponent.create(e,{visible:false})
 const texture=Material.Texture.Common({src:path})
 Material.setPbrMaterial(e,{texture,emissiveTexture:texture,albedoColor:Color4.create(0,0,0,1),emissiveColor:Color3.White(),emissiveIntensity:.85,directIntensity:0,specularIntensity:0,castShadows:false,transparencyMode:MaterialTransparencyMode.MTM_ALPHA_TEST,alphaTest:.25})
 let age=0,visible=false
 engine.addSystem(dt=>{
  age=(age+Math.min(dt,.1))%1.4
  const p=Transform.getOrNull(engine.PlayerEntity)?.position
  const ready=spriteTextureReady(path)
  const show=ready&&available()&&!!p&&Math.hypot(p.x-256,p.y-97,p.z-102.6)<32&&age<1.05
  if(show===visible)return;visible=show
  VisibilityComponent.getMutable(e).visible=show
  Transform.getMutable(e).scale=show?Vector3.create(.85,1.1,1):Vector3.Zero()
 })
}
