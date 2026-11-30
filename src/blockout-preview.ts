import {detailSprite,detailTexturePaths} from './roster-detail'
import {tendaiIdleOffset} from './tendai-idle-registration'
import {spritePlane} from './sprite-plane'
import {installBrowserShow} from './theater-show-browser'
import * as THREE from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {DEFAULT_BLOCKOUT,LIMITS,sanitizeSettings,blockoutGeometry,cameraPose,stagePosition,projectedHeight,type BlockoutSettings,type Viewpoint} from './blockout'
import {art} from './art'
import {BrowserThroneFight} from './throne-fight-browser'
import {hiddenStagePiece,curtainLift,theaterRigAngle,maskShift,stationSetback} from './duel-presentation'
import {bossRevealProgress,duelEnemyVisible} from './throne-duel'
import {GALLERY_VIEWS} from './theater'
import {theaterDynamic,theaterVisible,gatheredCurtain} from './theater-finish'
import {loadTheater,theaterChunks,theaterPiece,theaterLanternRig} from './theater-browser'
import {installTheaterLighting} from './theater-lighting-browser'
import {installBrowserDiscoveries} from './theater-discoveries-browser'
import {theaterBrowserCues} from './theater-cues-browser'
import {installBrowserTransit} from './theater-transit-browser'
import theater from './art/theater-finish.json'
import {isSuspendedLantern} from './theater-lanterns'
import './blockout.css'
import {installBlockoutStress} from './blockout-stress'
const scaleStudy=new URLSearchParams(location.search).has('blockout')
let theaterReady=scaleStudy,buildSerial=0
const root=document.querySelector<HTMLDivElement>('#blockout')!
root.innerHTML=`<header><div><small>DECENTRA FIGHTER · MIDNIGHT THEATRE</small><h1>The view from the throne</h1></div><a href="/">Combat lab ↗</a></header><main><div id="viewport"></div><div class="viewbar"><button data-view="throne">Throne</button><button data-view="spectator">Spectator</button><button data-view="overview">Overview</button><button data-view="hall">Hall</button><button data-view="entrance">Entrance</button><button data-view="fighters">Fighters</button>${GALLERY_VIEWS.map(v=>`<button data-view="${v}">${v}</button>`).join('')}<span id="readout"></span></div></main><aside><p>A vaulted opera house. Explore the viewing boxes, then take the throne.</p>${(Object.keys(LIMITS) as (keyof BlockoutSettings)[]).map(k=>`<label>${({distance:'Stage distance',fighterHeight:'Fighter height',stageWidth:'Stage width',stageElevation:'Stage elevation'})[k]} <output id="${k}-value"></output><input id="${k}" aria-label="${k}" type="range" min="${LIMITS[k][0]}" max="${LIMITS[k][1]}" step="1"></label>`).join('')}<label>Browser vertical FOV <output id="fov-value">50°</output><input aria-label="Field of view" id="fov" type="range" min="40" max="75" value="50"></label><label>Tendai motion <select id="motion"><option value="idle">Idle</option><option value="walk">Walk cycle (in place)</option><option value="jab">Jab</option><option value="strong-kick">Heavy kick</option></select></label><label class="check"><input type="checkbox" id="animate" checked> Move surrounding rig</label><button id="reset">Reset dimensions</button><button id="export">Export settings</button><p class="note">Local viewing test. Visitors are 1.8 m reference figures. Start the first fight from the throne. Defeat both riggers to reveal the Midnight Marionette. One five-minute run. Shared theater show.</p><p class="note">Browser FOV is a calibration assumption. Verify the final framing and draw distance in the native DCL client. The finished theater uses the approved dimensions. <a href="/blockout.html?blockout=1">Open the original scale study</a> to experiment.</p><div id="error" role="alert"></div></aside>`
const $=<T extends HTMLElement>(id:string)=>document.getElementById(id) as T
$('motion').parentElement!.insertAdjacentHTML('afterend','<label class="check"><input type="checkbox" id="extruded"> Archived relief study (previous art)</label><label>Inspect idle angle <select id="idle-angle"><option value="0">Front</option><option value="30">30°</option><option value="60">60°</option><option value="90">Side / thickness</option></select></label>')
let config={...DEFAULT_BLOCKOUT};try{if(scaleStudy)config=sanitizeSettings(JSON.parse(localStorage.getItem('midnight-blockout-v1')??'{}'))}catch{}
let passageOpen=false
let view:Viewpoint='throne',elapsed=0,clip='idle',frameKey='',ready=false
const renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setClearColor('#161625');$('viewport').appendChild(renderer.domElement)
const scene=new THREE.Scene();scene.scale.z=-1;scene.fog=new THREE.Fog('#161625',280,650)
const lighting=scaleStudy?null:installTheaterLighting(scene)
if(scaleStudy){scene.add(new THREE.HemisphereLight('#e6ddcf','#303047',2));const light=new THREE.DirectionalLight('#f8dfb7',2);light.position.set(160,260,70);scene.add(light)}
if(lighting){$('reset').insertAdjacentHTML('beforebegin','<button id="lights">Spotlights: on</button>');$('lights').onclick=()=>{lighting.toggle();$('lights').textContent=lighting.lights[0].visible?'Spotlights: on':'Spotlights: off'}}
const camera=new THREE.PerspectiveCamera(50,1,.1,1000),world=new THREE.Group();scene.add(world)
const unit=new THREE.BoxGeometry(1,1,1),materials=new Map<string,THREE.MeshStandardMaterial>()
let lanternRig:ReturnType<typeof theaterLanternRig>|undefined
let animated:{mesh:THREE.Object3D;base:number;motion:number}[]=[]
function material(color:string,emission=0){const key=color+emission;let m=materials.get(key);if(!m){m=new THREE.MeshStandardMaterial({color,roughness:.9,emissive:color,emissiveIntensity:emission});materials.set(key,m)}return m}
const heroMaterial=new THREE.MeshBasicMaterial({transparent:true,alphaTest:.25,side:THREE.DoubleSide,toneMapped:false})
const hero=new THREE.Mesh(new THREE.PlaneGeometry(1,1),heroMaterial);hero.visible=false;scene.add(hero)
let relief:THREE.Group|undefined,mixer:THREE.AnimationMixer|undefined
let reliefLoading=false
function loadRelief(){if(reliefLoading||relief)return;reliefLoading=true;new GLTFLoader().load('/models/tendai-idle-relief.glb',g=>{
 relief=g.scene;relief.visible=false;scene.add(relief);mixer=new THREE.AnimationMixer(relief);mixer.clipAction(g.animations[0]).play()
},undefined,error=>{$('error').textContent='Extruded idle failed to load; showing the flat sprite.';console.error(error);reliefLoading=false})}
$('extruded').parentElement!.hidden=!scaleStudy;$('idle-angle').parentElement!.hidden=!scaleStudy
$('extruded').onchange=()=>{if(scaleStudy&&$<HTMLInputElement>('extruded').checked)loadRelief()}
const textures=new Map<string,THREE.Texture>()
let cancelTransit=()=>{}
const fight=new BrowserThroneFight(scene,$('viewport'),textures,()=>config,()=>{cancelTransit();view='throne';poseCamera()})
const show=scaleStudy?null:installBrowserShow(scene,camera,fight,n=>lighting?.pulse(n))
const theaterCues=theaterBrowserCues(()=>!fight.muted&&!fight.duel&&!fight.selecting)
const transit=scaleStudy?null:installBrowserTransit(scene,camera,config,()=>!fight.duel&&!fight.selecting,v=>{view=v;poseCamera()},kind=>theaterCues.play(kind))
const discoveries=scaleStudy?null:installBrowserDiscoveries(scene,camera,config,()=>!fight.duel&&!fight.selecting&&!transit?.ride.busy,v=>{cancelTransit();view=v;poseCamera()},()=>theaterCues.play('discover'))
cancelTransit=()=>transit?.cancel()
if(!scaleStudy){const sound=document.createElement('button');sound.id='theater-sound';sound.textContent='Theater sound: on';sound.onclick=()=>{fight.toggleSound();sound.textContent=fight.muted?'Theater sound: off':'Theater sound: on'};document.querySelector('#transit-controls')!.append(sound)}
function poseCamera(){const p=cameraPose(config,view);camera.position.set(p.position[0],p.position[1],-p.position[2]);camera.lookAt(p.target[0],p.target[1],-p.target[2]);document.querySelectorAll<HTMLButtonElement>('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===view)))}
async function rebuild(){
 const serial=++buildSerial;theaterReady=scaleStudy
 if(!scaleStudy){try{await loadTheater()}catch(error){$('error').textContent='Theater materials failed to load. Reload to retry.';console.error(error);return}}
 if(serial!==buildSerial)return
 world.clear();animated=[]
 if(!scaleStudy){lanternRig??=theaterLanternRig();const g=lanternRig.object;Object.assign(g.userData,{baseX:g.position.x,baseY:g.position.y,baseZ:g.position.z});world.add(g)}
 if(!scaleStudy)for(const g of theaterChunks()){g.userData.baseX=g.position.x;g.userData.baseY=g.position.y;g.userData.baseZ=g.position.z;world.add(g)}
 for(const b of blockoutGeometry(config,passageOpen)){
  if(!scaleStudy&&(isSuspendedLantern(b)||!theaterDynamic(b)||!theaterVisible(b)))continue
  const m=scaleStudy?new THREE.Mesh(unit,material(b.color,b.emissive)):theaterPiece(b)
  m.position.set(...b.p);m.scale.set(...b.s);if(b.rotation)m.rotation.set(...b.rotation);m.name=b.name
  Object.assign(m.userData,{baseX:b.p[0],baseY:b.p[1],baseZ:b.p[2],baseHeight:b.s[1]});world.add(m)
  if(b.motion)animated.push({mesh:m,base:m.rotation.z,motion:b.motion})
 }
 theaterReady=true;poseCamera()
 for(const k of Object.keys(LIMITS) as (keyof BlockoutSettings)[]){$<HTMLInputElement>(k).value=String(config[k]);$(k+'-value').textContent=config[k]+' m'}
 if(scaleStudy)localStorage.setItem('midnight-blockout-v1',JSON.stringify(config));frameKey=''
}
for(const k of Object.keys(LIMITS) as (keyof BlockoutSettings)[]){$<HTMLInputElement>(k).disabled=!scaleStudy;$(k).dataset.fixedTheater=String(!scaleStudy);$(k).oninput=()=>{if(!scaleStudy)return;config=sanitizeSettings({...config,[k]:Number($<HTMLInputElement>(k).value)});void rebuild()}}
document.querySelectorAll<HTMLButtonElement>('[data-view]').forEach(b=>b.onclick=()=>{cancelTransit();view=b.dataset.view as Viewpoint;poseCamera()})
$('reset').insertAdjacentHTML('beforebegin','<button id="service">Open service passage</button>')
$('service').onclick=()=>{passageOpen=!passageOpen;$('service').textContent=passageOpen?'Close service passage':'Open service passage';rebuild()}
$('fov').oninput=()=>{camera.fov=Number($<HTMLInputElement>('fov').value);camera.updateProjectionMatrix();$('fov-value').textContent=camera.fov+'°'}
$('motion').onchange=()=>{clip=$<HTMLSelectElement>('motion').value;elapsed=0;frameKey=''}
$('reset').onclick=()=>{config={...DEFAULT_BLOCKOUT};rebuild()}
$('export').onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(config,null,2)+'\n'],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='blockout-settings.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
const loader=new THREE.TextureLoader()
const clips=Object.keys(art.animations) as (keyof typeof art.animations)[]
Promise.all((scaleStudy?detailTexturePaths([...new Set(clips.flatMap(k=>art.animations[k].frames.map(f=>f.sheet)))]):[]).map(async name=>{const t=await loader.loadAsync('/art/'+(name.startsWith('roster-detail-v1/')?'':'scene/')+name);t.colorSpace=THREE.SRGBColorSpace;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearFilter;t.generateMipmaps=false;textures.set(name,t)})).then(async()=>{if(!scaleStudy)await loadTheater();await fight.ready();ready=true}).catch(error=>{$('error').textContent='Fight or theater assets failed to load. Reload to retry.';console.error(error)})
rebuild()
const resize=new ResizeObserver(()=>{const el=$('viewport');renderer.setSize(el.clientWidth,el.clientHeight);camera.aspect=el.clientWidth/el.clientHeight;camera.updateProjectionMatrix()});resize.observe($('viewport'))
let previous=performance.now()
const stressTick=new URLSearchParams(location.search).has('stress')?installBlockoutStress(renderer,scene,camera):undefined
function render(now:number){const dt=Math.min((now-previous)/1000,.1);elapsed+=dt;previous=now
 stressTick?.(now)
 transit?.update(dt)
 discoveries?.update(dt);theaterCues.update()
 fight.update(dt)
 show?.update(dt)
 const stageDuel=show?.stage??fight.duel
 lanternRig?.update(dt,$<HTMLInputElement>('animate').checked)
 for(const m of world.children){
  m.visible=!hiddenStagePiece(m.name,stageDuel)
  const lift=m.name==='Opaque rear curtain'?curtainLift(config,stageDuel):0,curtain=!scaleStudy&&m.name==='Opaque rear curtain'?gatheredCurtain(m.userData.baseHeight,lift,config.fighterHeight):null
  m.position.y=m.userData.baseY+(curtain?.lift??lift);if(curtain)m.scale.y=m.userData.baseHeight*curtain.scaleY
  m.position.x=m.userData.baseX+maskShift(m.name,m.userData.baseX,config,stageDuel);m.position.z=m.userData.baseZ+(stageDuel?stationSetback(m.name,config):0)
 }
 for(const a of animated)a.mesh.rotation.z=a.base+($<HTMLInputElement>('animate').checked?theaterRigAngle(elapsed,a.motion,stageDuel):0)
 if(stageDuel||show){frameKey='';hero.visible=false;if(relief)relief.visible=false}
 if(ready&&!stageDuel&&!show){const anim=art.animations[clip as typeof clips[number]],total=anim.frames.reduce((sum,f)=>sum+f.durationMs,0),cycle=anim.loop?total:total+600;let ms=elapsed*1000%cycle,i=0;while(i<anim.frames.length-1&&ms>=anim.frames[i].durationMs){ms-=anim.frames[i].durationMs;i++}
  const old=anim.frames[i],key=clip+':'+i,p=detailSprite({path:old.sheet,cell:old,x:0,y:0,facing:1,rootY:168,angle:0,depth:0,width:1024,height:1024}),f=p.cell
  if(frameKey!==key){const t=textures.get(p.path)!;t.repeat.set(f.w/1024,f.h/1024);t.offset.set(f.x/1024,1-(f.y+f.h)/1024);heroMaterial.map=t;heroMaterial.needsUpdate=true;frameKey=key}
  const [x,y,z]=stagePosition(config),scale=config.fighterHeight/112,offset=clip==='idle'?tendaiIdleOffset(i):art.review.clips[clip as keyof typeof art.review.clips]?.frameOffsets?.[i]??{x:0,y:0},plane=spritePlane(p)
  hero.position.set(x-config.stageWidth*.13+(offset.x+plane.x)*scale,y+(plane.y-offset.y)*scale,z-.5);hero.scale.set(plane.w*scale,plane.h*scale,1)
  const showRelief=!!relief&&clip==='idle'&&$<HTMLInputElement>('extruded').checked
  hero.visible=!showRelief
  if(relief){relief.visible=showRelief;relief.position.set(x-config.stageWidth*.13,y,z-.5);relief.scale.set(scale,scale,-scale);relief.rotation.y=Number($<HTMLSelectElement>('idle-angle').value)*Math.PI/180;mixer!.update(dt)}
 }
 $('readout').textContent=`${config.distance} m away · ${config.fighterHeight} m fighter · ≈${Math.round(projectedHeight(config,camera.fov)*100)}% frame height (throne estimate)`
 renderer.render(scene,camera);requestAnimationFrame(render)
}
requestAnimationFrame(render)
Object.assign(window,{blockoutSnapshot:()=>({show:show?.snapshot(),lanterns:lanternRig?.snapshot(),discoveries:discoveries?.snapshot(),theaterCues:[...theaterCues.events],transit:transit?.snapshot(),ready,theaterReady,loading:fight.loadingSnapshot(),finishedTheater:!scaleStudy,architectureSurfaces:scaleStudy?world.children.length:theater.staticSurfaces+theater.dynamicSurfaces,textureImages:renderer.info.memory.textures,view,passageOpen,music:fight.music.snapshot(),duel:fight.snapshot(),config:{...config},camera:camera.position.toArray(),stage:stagePosition(config),reveal:bossRevealProgress(fight.duel),enemyVisible:fight.duel?duelEnemyVisible(fight.duel):false,curtainY:world.children.find(n=>n.name==='Opaque rear curtain')?.position.y,objects:world.children.length,renderCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,clip,fov:camera.fov,heroVisible:hero.visible,extrudedReady:!!relief,extrudedVisible:relief?.visible??false,extrudedAngle:relief?.rotation.y??0,activeReliefFrames:relief?.children.filter(n=>n.scale.x>.5).map(n=>n.name)??[]})})
