import {engine,AssetLoad,assetLoadLoadingStateSystem,LoadingState} from '@dcl/sdk/ecs'

/** Native textures are asynchronous. A missing/in-flight texture must not show
 * Unity's opaque white fallback over the stage. Never guess readiness by time. */
const states=new Map<string,boolean>()
const failed=new Set<string>()
export function spriteTextureStatus(path:string){return states.get(path)===true?'ready':failed.has(path)?'failed':'loading'}
export function retrySpriteTextures(){for(const path of failed)states.delete(path);failed.clear()}
export function spriteTextureReady(path:string){
 if(!path)return true
 if(!states.has(path)){
  states.set(path,false);const e=engine.addEntity()
  assetLoadLoadingStateSystem.registerAssetLoadLoadingStateEntity(e,state=>{
   if(state.asset!==path)return
   if(state.currentState===LoadingState.FINISHED)states.set(path,true)
   if(state.currentState===LoadingState.FINISHED||state.currentState===LoadingState.FINISHED_WITH_ERROR||state.currentState===LoadingState.NOT_FOUND){
    if(state.currentState!==LoadingState.FINISHED){failed.add(path);console.error('Sprite texture unavailable: '+path)}
    assetLoadLoadingStateSystem.removeAssetLoadLoadingStateEntity(e);engine.removeEntity(e)
   }
  })
  AssetLoad.create(e,{assets:[path]})
 }
 return states.get(path)===true
}
