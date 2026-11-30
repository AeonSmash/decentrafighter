import {engine,AssetLoad,assetLoadLoadingStateSystem,LoadingState} from '@dcl/sdk/ecs'
import {AssetReadiness} from '../../src/asset-readiness'

/** Native textures are asynchronous. A missing/in-flight texture must not show
 * Unity's opaque white fallback over the stage. Never guess readiness by time. */
const queue=new AssetReadiness((path,finish)=>{
  const e=engine.addEntity()
  assetLoadLoadingStateSystem.registerAssetLoadLoadingStateEntity(e,state=>{
   if(state.asset!==path)return
   if(state.currentState===LoadingState.FINISHED||state.currentState===LoadingState.FINISHED_WITH_ERROR||state.currentState===LoadingState.NOT_FOUND){
    finish(state.currentState===LoadingState.FINISHED)
   }
  })
  AssetLoad.create(e,{assets:[path]})
  return ()=>{assetLoadLoadingStateSystem.removeAssetLoadLoadingStateEntity(e);engine.removeEntity(e)}
})
engine.addSystem(()=>queue.update(Date.now()))
export function spriteTextureStatus(path:string){return queue.status(path)??'queued'}
export function retrySpriteTextures(paths:string[]){queue.retry(paths)}
export function spriteTextureReady(path:string,priority=0){return !path||queue.ensure(path,priority)}
export function spriteTextureDiagnostics(){return queue.snapshot()}
