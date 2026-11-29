import {Material,MaterialTransparencyMode,type Entity} from '@dcl/sdk/ecs'
import {Color3,Color4} from '@dcl/sdk/math'

/** Painted sprite lighting is baked into the art. Never add sun/spotlight to it. */
export function setFighterMaterial(entity:Entity,texture:ReturnType<typeof Material.Texture.Common>,opacity=1){
 // Emission-only PBR retains the native client's reliable alpha-test path.
 // A black diffuse lobe and zero specular cannot receive outdoor/spot lighting.
 Material.setPbrMaterial(entity,{texture,transparencyMode:opacity<1?MaterialTransparencyMode.MTM_ALPHA_BLEND:MaterialTransparencyMode.MTM_ALPHA_TEST,alphaTest:.25,castShadows:false,
  albedoColor:Color4.create(0,0,0,opacity),metallic:0,roughness:1,directIntensity:0,specularIntensity:0,
  emissiveTexture:texture,emissiveColor:Color3.White(),emissiveIntensity:.8})
}

/** Effects use the same light-independent colors as the browser. Lit diffuse
 * plus emission made small warning diamonds and impact strips bleach white. */
export function setEffectMaterial(entity:Entity,texture:ReturnType<typeof Material.Texture.Common>|undefined,color:string,opacity=1){
 Material.setPbrMaterial(entity,{texture,emissiveTexture:texture,
  albedoColor:Color4.create(0,0,0,opacity),emissiveColor:Color3.fromHexString(color),emissiveIntensity:.8,
  metallic:0,roughness:1,directIntensity:0,specularIntensity:0,castShadows:false,
  transparencyMode:MaterialTransparencyMode.MTM_ALPHA_BLEND})
}
