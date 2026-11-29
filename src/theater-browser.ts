import * as THREE from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {clone as cloneSkeleton} from 'three/addons/utils/SkeletonUtils.js'
import {LANTERN_SWAY_CLIP} from './theater-lanterns'
import manifest from './art/theater-finish.json'
import {THEATER_IMAGE_URIS,THEATER_TINTS,THEATER_FILL,theaterSurface,theaterModel,type TheaterSurface} from './theater-finish'
import type {Block} from './blockout'

/** Cache one shared image per surface, including the external GLB image URIs. */
THREE.Cache.enabled=true
const loader=new GLTFLoader(),textures=new THREE.TextureLoader()
const models=new Map<string,THREE.Group>(),materials=new Map<string,THREE.MeshStandardMaterial>()
let lanternClip:THREE.AnimationClip
const maps=new Map<TheaterSurface,THREE.Texture>(),cube=new THREE.BoxGeometry(1,1,1),trimCube=cube.clone()
for(let i=0;i<trimCube.attributes.uv.count;i++)trimCube.attributes.uv.setY(i,.02+(1-trimCube.attributes.uv.getY(i))*.085)
let loading:Promise<void>|undefined
export function loadTheater(){
 return loading??=Promise.all(Object.entries(THEATER_IMAGE_URIS).map(async ([surface,uri])=>{const t=await textures.loadAsync('/theater-v1/'+uri);t.colorSpace=THREE.SRGBColorSpace;t.flipY=false;t.wrapS=t.wrapT=surface.startsWith('gallery-')?THREE.ClampToEdgeWrapping:THREE.RepeatWrapping;maps.set(surface as TheaterSurface,t)})).then(async()=>{
  // GLTFLoader's cache is per parser. Share the actual textures and materials
  // between files as well, rather than relying only on its image request cache.
  await Promise.all([...manifest.chunks.map(c=>c.file),...manifest.movingFiles].map(async file=>{
   const g=await loader.loadAsync('/theater-v1/'+file)
   if(file===manifest.lanternRig.file)lanternClip=g.animations.find(c=>c.name===LANTERN_SWAY_CLIP)!
   g.scene.traverse(o=>{if(!(o instanceof THREE.Mesh))return;const original=o.material as THREE.MeshStandardMaterial,key='gltf:'+original.name+':'+original.color.getHexString()+':'+original.emissive.getHexString()+':'+original.emissiveIntensity;let shared=materials.get(key)
    if(!shared){shared=original.clone();shared.map=maps.get(original.name as TheaterSurface)??null;shared.emissiveMap=original.emissiveMap?shared.map:null;materials.set(key,shared)}
    original.map?.dispose();if(original.emissiveMap!==original.map)original.emissiveMap?.dispose();original.dispose();o.material=shared
   });models.set(file,g.scene)
  }))
 })
}
export function theaterChunks(){return manifest.chunks.map(c=>{const g=models.get(c.file)!.clone();g.name=c.id;g.position.set(...c.position as [number,number,number]);return g})}
export function theaterLanternRig(){
 const object=cloneSkeleton(models.get(manifest.lanternRig.file)!),mixer=new THREE.AnimationMixer(object)
 object.name='Suspended lantern animation';object.position.set(...manifest.lanternRig.position as [number,number,number])
 if(!lanternClip)throw new Error('Missing hanging lantern animation')
 mixer.clipAction(lanternClip).play();mixer.update(0)
 // The entire rig has generous bounds; allow the tiny arc at its outer lamps.
 object.traverse(o=>{if(o instanceof THREE.SkinnedMesh){o.computeBoundingSphere();o.boundingSphere!.radius+=2}})
 return {object,update(dt:number,moving:boolean){mixer.timeScale=moving?1:0;mixer.update(dt)},snapshot:()=>{
  object.updateWorldMatrix(true,true)
  const anchors:number[][]=[],lampCorners:number[][]=[]
  object.traverse(o=>{if(o instanceof THREE.SkinnedMesh&&(o.material as THREE.Material).name==='glow'){
   o.skeleton.update();for(const bone of o.skeleton.bones)anchors.push(bone.getWorldPosition(new THREE.Vector3()).toArray())
   for(let i=0;i<o.geometry.attributes.position.count;i+=36){const p=new THREE.Vector3().fromBufferAttribute(o.geometry.attributes.position,i);o.applyBoneTransform(i,p);lampCorners.push(p.applyMatrix4(o.matrixWorld).toArray())}
  }})
  return {time:mixer.time,playing:mixer.timeScale!==0,anchors,lampCorners}
 }}
}
export function theaterPiece(b:Block):THREE.Object3D{
 const file=theaterModel(b);if(file)return models.get(file)!.clone()
 const surface=theaterSurface(b),textured=surface!=='plain'&&surface!=='glow',key=textured?surface:b.color+':'+(b.emissive??.15)
 let m=materials.get(key)
 if(!m){m=new THREE.MeshStandardMaterial({color:textured?THEATER_TINTS[surface]:b.color,map:maps.get(surface),roughness:.9,emissive:textured?THEATER_TINTS[surface]:b.color,emissiveMap:textured?maps.get(surface):undefined,emissiveIntensity:surface==='glow'?(b.emissive??1):textured?THEATER_FILL.textured:THEATER_FILL.plain});materials.set(key,m)}
 return new THREE.Mesh(surface==='trim'?trimCube:cube,m)
}
