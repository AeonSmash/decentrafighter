import * as THREE from 'three'
import type {BlockoutSettings,Point,Viewpoint} from './blockout'
import {TheaterDiscoveries,discoveryStops,discoveryReach,theaterSigns,miniatureRigPose,MINI_RIG,type DiscoveryId} from './theater-discoveries'
import {loadTheater,theaterPiece} from './theater-browser'
export function installBrowserDiscoveries(scene:THREE.Scene,camera:THREE.PerspectiveCamera,c:BlockoutSettings,available:()=>boolean,visit:(v:Viewpoint)=>void,chime:()=>void){
 const state=new TheaterDiscoveries(discoveryStops(c)),panel=document.createElement('section');panel.id='discoveries';panel.innerHTML='<h3>Behind the curtain</h3><p>Three discoveries around the theater. Follow the brass floor arrows from the throne.</p>'+state.stops.map(d=>`<button data-discovery-visit="${d.id}">${d.title}</button>`).join('')+'<button id="inspect-discovery" disabled>Explore a stop to inspect it</button><p id="discovery-status" role="status">Discovered 0 / 3</p>'
 document.querySelector('aside')!.prepend(panel)
 let mini:THREE.Object3D|undefined,current:DiscoveryId|undefined
 loadTheater().then(()=>{mini=theaterPiece(MINI_RIG);mini.position.set(...MINI_RIG.p);mini.scale.set(...MINI_RIG.s);scene.add(mini)})
 const labels=theaterSigns(c).map(s=>{const el=document.createElement('div');el.className='theater-wayfinding';el.textContent=s.text;el.style.color=s.kind==='fight'?'#f9d174':'#a4e3df';document.querySelector('#viewport')!.append(el);return {s,el}})
 for(const b of panel.querySelectorAll<HTMLButtonElement>('[data-discovery-visit]'))b.onclick=()=>{
  if(!available())return;const d=state.stops.find(d=>d.id===b.dataset.discoveryVisit)!;visit(d.view);current=d.id
  camera.position.set(d.floor[0],d.floor[1]+1.7,-d.floor[2]+4);camera.lookAt(d.id==='overlook'?256:d.floor[0],d.id==='overlook'?116:d.floor[1]+1.5,d.id==='overlook'?-(102+c.distance):-d.floor[2])
 }
 const button=panel.querySelector<HTMLButtonElement>('#inspect-discovery')!
 button.onclick=()=>{if(current&&state.activate(current,[camera.position.x,camera.position.y-1.7,-camera.position.z],available()))chime()}
 const project=new THREE.Vector3(),viewport=document.querySelector<HTMLElement>('#viewport')!
 return {state,snapshot:()=>({visited:[...state.visited],active:state.active,miniVisible:mini?.visible??false,rig:miniatureRigPose(state.rigProgress)}),update(dt:number){
  state.update(dt,available());if(mini){const p=miniatureRigPose(state.rigProgress);mini.position.y=MINI_RIG.p[1]+p.lift;mini.rotation.set(p.bow,p.turn,0);mini.visible=Math.hypot(mini.position.x-camera.position.x,mini.position.y-camera.position.y,mini.position.z+camera.position.z)<60}
  for(const b of panel.querySelectorAll<HTMLButtonElement>('[data-discovery-visit]'))b.disabled=!available()
  const d=state.stops.find(s=>s.id===current);button.disabled=!available()||!d||!discoveryReach([camera.position.x,camera.position.y-1.7,-camera.position.z],d);button.textContent=d?d.action:'Explore a stop to inspect it'
  panel.querySelector('#discovery-status')!.textContent=`Discovered ${state.visited.size} / 3`+(state.detail?' · '+state.detail.detail:'')
  camera.updateMatrixWorld()
  for(const {s,el} of labels){project.set(s.p[0],s.p[1],-s.p[2]);const distance=project.distanceTo(camera.position);project.project(camera);const halfWidth=Math.min(310,viewport.clientWidth-24)/2+8,x=(project.x*.5+.5)*viewport.clientWidth;const show=available()&&distance<32&&project.z>-1&&project.z<1&&x>=halfWidth&&x<=viewport.clientWidth-halfWidth&&Math.abs(project.y)<.95;el.hidden=!show;if(show){el.style.left=(project.x*.5+.5)*viewport.clientWidth+'px';el.style.top=(-project.y*.5+.5)*viewport.clientHeight+'px'}}
 }}
}
