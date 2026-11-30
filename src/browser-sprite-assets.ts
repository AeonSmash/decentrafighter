import * as T from 'three'
import {AssetReadiness} from './asset-readiness'
/** One decoded, immutable base texture per URL. UVs belong to each mesh. */
export class BrowserSpriteAssets {
 readonly textures=new Map<string,T.Texture>()
 private waits=new Map<string,{resolve:()=>void;reject:(e:Error)=>void;promise:Promise<void>}>();private timer:ReturnType<typeof setTimeout>|undefined
 private queue=new AssetReadiness<T.Texture>((path,finish)=>{
  const image=new Image(),texture=new T.Texture(image);let complete=false,cancelled=false
  texture.colorSpace=T.SRGBColorSpace;texture.minFilter=texture.magFilter=T.LinearFilter;texture.generateMipmaps=false
  image.onload=async()=>{try{await image.decode();if(cancelled)return;complete=true;texture.needsUpdate=true;finish(true,texture)}catch{if(!cancelled)finish(false)}}
  image.onerror=()=>finish(false)
  image.src='/art/'+(path.includes('/')?path:'scene/'+path)
  return ()=>{cancelled=true;image.onload=image.onerror=null;if(!complete){image.src='';texture.dispose()}}
 })
 load(paths:string[]){
  this.queue.retry(paths)
  const pending=paths.map(path=>{
   if(this.textures.has(path))return Promise.resolve()
   let wait=this.waits.get(path)
   if(!wait){let resolve!:()=>void,reject!:(e:Error)=>void;const promise=new Promise<void>((a,b)=>{resolve=a;reject=b});wait={resolve,reject,promise};this.waits.set(path,wait)}
   this.queue.ensure(path,10);return wait.promise
  })
  this.pump();return Promise.all(pending).then(()=>{})
 }
 private pump(){
  if(this.timer!==undefined){clearTimeout(this.timer);this.timer=undefined}
  this.queue.update(Date.now())
  for(const [path,w] of this.waits){const state=this.queue.status(path);if(state==='ready'){this.textures.set(path,this.queue.value(path)!);this.waits.delete(path);w.resolve()}else if(state==='failed'){this.waits.delete(path);w.reject(new Error('Artwork unavailable: '+path))}}
  if(this.waits.size)this.timer=setTimeout(()=>this.pump(),50)
 }
 snapshot(){return this.queue.snapshot()}
}
