import {engine,Transform,GltfContainer,GltfContainerLoadingState,LoadingState,type Entity,type PBGltfContainer} from '@dcl/sdk/ecs'
import {TheaterLoadMonitor} from '../../src/theater-loading'

/** Observe the actual renderer, separately from sprite AssetLoad preparation. */
export function installTheaterLoading(){
 const monitor=new TheaterLoadMonitor(),retries=new Map<Entity,{source:PBGltfContainer;ticks:number}>()
 let rows:{id:number;path:string;state:'pending'|'ready'|'failed'}[]=[]
 engine.addSystem(()=>{
  for(const [entity,retry] of retries){
   if(!Transform.has(entity)){retries.delete(entity);continue}
   if(--retry.ticks===0)GltfContainer.createOrReplace(entity,retry.source)
   // Allow the renderer to process removal + recreation before reading its state.
   if(retry.ticks<=-2)retries.delete(entity)
  }
  rows=[]
  for(const [entity,gltf] of engine.getEntitiesWith(GltfContainer)){
   if(!gltf.src.startsWith('assets/theater-v1/'))continue
   const state=retries.has(entity)?LoadingState.LOADING:GltfContainerLoadingState.getOrNull(entity)?.currentState
   rows.push({id:entity,path:gltf.src,state:state===LoadingState.FINISHED?'ready':state===LoadingState.FINISHED_WITH_ERROR||state===LoadingState.NOT_FOUND?'failed':'pending'})
  }
  for(const [entity,r] of retries)if(r.ticks>0)rows.push({id:entity,path:r.source.src,state:'pending'})
  monitor.update(rows,Date.now())
 })
 return {status:()=>monitor.summary(Date.now()),retry:()=>{
  if(retries.size)return
  const ids:number[]=[]
  for(const row of rows){
   if(row.state==='ready')continue
   const entity=row.id as Entity,source=GltfContainer.getOrNull(entity)
   if(!source)continue
   retries.set(entity,{source:{...source},ticks:2});ids.push(entity);GltfContainer.deleteFrom(entity)
  }
  monitor.reset(ids,Date.now())
 }}
}
