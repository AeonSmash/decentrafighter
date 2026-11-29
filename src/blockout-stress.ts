/** Opt-in browser renderer load proxy. Not a native avatar/network benchmark. */
import * as THREE from 'three'
export function installBlockoutStress(renderer:THREE.WebGLRenderer,scene:THREE.Scene,camera:THREE.Camera){
 const group=new THREE.Group();scene.add(group)
 const geometries:THREE.BufferGeometry[]=[],materials:THREE.Material[]=[],maps:THREE.Texture[]=[]
 let frameTimes:number[]=[],last=0,mode={},running=false
 const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info')
 const gpu=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)
 function reset(){group.clear();geometries.splice(0).forEach(g=>g.dispose());materials.splice(0).forEach(m=>m.dispose());maps.splice(0).forEach(t=>t.dispose());frameTimes=[];last=0;running=false}
 function configure({proxies=0,extraAtlases=0,atlasSize=1024,frameRate=12}:{proxies:number;extraAtlases:number;atlasSize:number;frameRate:number}){
  reset();mode={proxies,extraAtlases,atlasSize,frameRate};const geometry=new THREE.PlaneGeometry(1,1);geometries.push(geometry)
  // Synthetic patterned RGBA textures force real allocation/upload. No production art is upscaled.
  for(let i=0;i<extraAtlases;i++){
   const pixels=new Uint8Array(atlasSize*atlasSize*4)
   for(let j=0;j<pixels.length;j+=4){pixels[j]=(j/4+i*29)%255;pixels[j+1]=110;pixels[j+2]=150;pixels[j+3]=255}
   const t=new THREE.DataTexture(pixels,atlasSize,atlasSize);t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.needsUpdate=true;maps.push(t);renderer.initTexture(t)
  }
  for(let i=0;i<proxies;i++){
   const m=new THREE.MeshBasicMaterial({map:maps.length?maps[i%maps.length]:null,color:maps.length?'white':'#867b91',side:THREE.DoubleSide});materials.push(m)
   const mesh=new THREE.Mesh(geometry,m);mesh.position.copy(camera.position);mesh.position.z=-mesh.position.z+22+(i%4);mesh.position.x+=(i%8-3.5)*1.8;mesh.position.y+=(Math.floor(i/8)-1)*2.5;mesh.scale.set(1.4,2,1);mesh.frustumCulled=false;group.add(mesh)
  }
  running=true
 }
 function tick(now:number){
  if(!running)return
  if(last)frameTimes.push(now-last);last=now
  const rate=(mode as {frameRate:number}).frameRate
  for(let i=0;i<group.children.length;i++){const mesh=group.children[i];mesh.rotation.y=Math.sin(now*.001+i)*.15}
  for(const t of maps){t.repeat.set(.2,.2);t.offset.x=(Math.floor(now*rate/1000)%5)*.2}
 }
 function snapshot(){const sorted=[...frameTimes].sort((a,b)=>a-b);const p=(f:number)=>sorted[Math.min(sorted.length-1,Math.floor(sorted.length*f))]??0;return {mode,gpu,samples:sorted.length,medianMs:p(.5),p95Ms:p(.95),p99Ms:p(.99),over33ms:sorted.filter(x=>x>33.34).length,renderCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,textures:renderer.info.memory.textures,geometries:renderer.info.memory.geometries,syntheticTextureBytes:maps.reduce((n,t)=>n+t.image.width*t.image.height*4*4/3,0),scope:'Actual browser theater plus synthetic render proxies; no native avatars, networking, physics or wearable load.'}}
 Object.assign(window,{blockoutStress:{configure,snapshot,reset}})
 return tick
}
