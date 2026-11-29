import * as THREE from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'

const $=<T extends HTMLElement>(id:string)=>document.getElementById(id) as T
const view=$('viewport'),renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;view.prepend(renderer.domElement)
const scene=new THREE.Scene();scene.background=new THREE.Color('#211d27');const camera=new THREE.PerspectiveCamera(38,1,.01,100);camera.position.set(3,2.6,6)
const controls=new OrbitControls(camera,renderer.domElement);controls.target.set(0,1.6,0);controls.enableDamping=true
scene.add(new THREE.HemisphereLight('#e8e4ff','#4a3030',2))
for(const [x,y,z,power] of [[3,5,4,4],[-3,3,2,2],[0,4,-4,5]]){const l=new THREE.DirectionalLight('#fff0d8',power);l.position.set(x,y,z);scene.add(l)}
const floor=new THREE.Mesh(new THREE.CircleGeometry(8,64),new THREE.MeshStandardMaterial({color:'#392e3c',roughness:.9}));floor.rotation.x=-Math.PI/2;floor.position.y=-.015;scene.add(floor)
const ring=new THREE.GridHelper(8,16,'#7e654b','#463a4b');ring.position.y=-.01;scene.add(ring)
let model:THREE.Group|null=null,mixer:THREE.AnimationMixer|null=null,action:THREE.AnimationAction|null=null,clips:THREE.AnimationClip[]=[],playing=true,wire=false,token=0,loaded='',triangles=0,bones=0,loops=0
function disposeModel(group:THREE.Group){const textures=new Set<THREE.Texture>(),materials=new Set<THREE.Material>(),geometries=new Set<THREE.BufferGeometry>();group.traverse(o=>{if(o instanceof THREE.Mesh){geometries.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material]){materials.add(m);for(const value of Object.values(m))if(value instanceof THREE.Texture)textures.add(value)}}});geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose())}
function selectClip(name:string){const clip=clips.find(c=>c.name===name);if(!clip||!mixer)return;mixer.stopAllAction();action=mixer.clipAction(clip);action.reset().setLoop(THREE.LoopRepeat,Infinity).play();mixer.update(0);$('badge').textContent=`${loaded.replaceAll('-',' ')} · ${name}`;loops=0}
async function load(id:string){const serial=++token;$('error').textContent='';try{const gltf=await new GLTFLoader().loadAsync(`/models/cast/${id}.glb`);if(serial!==token){disposeModel(gltf.scene);return}
 if(model){scene.remove(model);disposeModel(model)}
 model=gltf.scene;scene.add(model);loaded=id;clips=gltf.animations;mixer=new THREE.AnimationMixer(model);mixer.addEventListener('loop',()=>loops++);triangles=0;bones=0
 model.traverse(o=>{if(o instanceof THREE.Mesh){triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;o.frustumCulled=false;for(const m of Array.isArray(o.material)?o.material:[o.material])if(m instanceof THREE.MeshStandardMaterial)m.wireframe=wire}if(o instanceof THREE.Bone)bones++})
 const select=$<HTMLSelectElement>('clip');select.replaceChildren(...clips.map(c=>new Option(c.name,c.name)));select.value=id==='midnight-marionette'?'Idle_Hover':'Idle';selectClip(select.value)
 $('stats').textContent=`${triangles.toLocaleString()} triangles · ${bones} bones · ${clips.length} clips`;playing=true;$('play').textContent='Pause'
 }catch(e){$('error').textContent=`Model could not load: ${String(e)}`}}
$<HTMLSelectElement>('character').onchange=e=>void load((e.target as HTMLSelectElement).value)
$<HTMLSelectElement>('clip').onchange=e=>selectClip((e.target as HTMLSelectElement).value)
$('play').onclick=()=>{playing=!playing;$('play').textContent=playing?'Pause':'Play'}
$<HTMLInputElement>('scrub').oninput=e=>{playing=false;$('play').textContent='Play';if(action&&mixer){action.time=Number((e.target as HTMLInputElement).value)*action.getClip().duration;mixer.update(0)}}
function angle(x:number,y:number,z:number){camera.position.set(x,y,z);controls.target.set(0,1.6,0);controls.update()}
$('front').onclick=()=>angle(0,1.8,6);$('side').onclick=()=>angle(6,1.8,0);$('rear').onclick=()=>angle(0,1.8,-6);$('distance').onclick=()=>angle(0,2.2,12)
$('wire').onclick=()=>{wire=!wire;$('wire').textContent=`Wireframe: ${wire?'on':'off'}`;model?.traverse(o=>{if(o instanceof THREE.Mesh)for(const m of Array.isArray(o.material)?o.material:[o.material])if(m instanceof THREE.MeshStandardMaterial)m.wireframe=wire})}
new ResizeObserver(()=>{renderer.setSize(view.clientWidth,view.clientHeight);camera.aspect=view.clientWidth/view.clientHeight;camera.updateProjectionMatrix()}).observe(view)
let last=performance.now();renderer.setAnimationLoop(time=>{const dt=Math.min(.05,(time-last)/1000);last=time;if(playing)mixer?.update(dt*Number($<HTMLSelectElement>('speed').value));if(action)$<HTMLInputElement>('scrub').value=String(action.time/action.getClip().duration);controls.update();renderer.render(scene,camera)})
Object.assign(window,{castSnapshot:()=>({loaded,clips:clips.map(c=>c.name),clip:action?.getClip().name,time:action?.time,playing,triangles,bones,loops,error:$('error').textContent})})
void load('curtain-rigger')
