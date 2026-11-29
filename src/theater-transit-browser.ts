import * as THREE from 'three'
import type {TheaterCue} from './theater-cues'
import type {BlockoutSettings,Point,Viewpoint} from './blockout'
import {loadTheater,theaterPiece} from './theater-browser'
import {TheaterRide} from './theater-ride'
import {transitStops,otherStop,transitCamera,type TransitStop} from './theater-transit'

export function installBrowserTransit(scene:THREE.Scene,camera:THREE.PerspectiveCamera,config:BlockoutSettings,available:()=>boolean,arrive:(view:Viewpoint)=>void,cue:(kind:TheaterCue)=>void){
 let position:Point=[...transitStops(config).throne.floor],car:THREE.Object3D|undefined,dock:TransitStop='throne',ownsCamera=false
 let movement:{from:Point;to:Point;seconds:number;time:number;done:(ok:boolean)=>void}|undefined
 const panel=document.createElement('section');panel.id='transit-controls';panel.innerHTML='<h3>Explore the theater</h3><p>Ride the brass observation gondola, then walk onto the stage. The fly gallery is reached by the upper ramp.</p><button id="ride-stage">Ride to stage · 15 sec</button><button id="ride-throne">Ride to throne · 15 sec</button><button id="stop-ride" hidden>Stop ride · return</button><p id="ride-status" role="status"></p>'
 document.querySelector('aside')!.prepend(panel)
 const ride=new TheaterRide(config,{
  position:()=>position,cue,
  move:(to,seconds)=>{movement?.done(false);movement=undefined;if(!seconds){position=[...to];return Promise.resolve(true)}return new Promise(done=>{movement={from:[...position],to,seconds,time:0,done}})},
  lock:active=>{panel.querySelector<HTMLButtonElement>('#stop-ride')!.hidden=!active}
 })
 loadTheater().then(()=>{car=theaterPiece({name:'Gondola carriage',p:[0,0,0],s:[1,1,1],color:'#ffffff'});car.name='Observation gondola';car.position.set(...position);scene.add(car)})
 async function board(from:TransitStop){if(!available()||ride.busy||!car)return;ownsCamera=true;dock=from;position=[...transitStops(config)[from].floor];if(await ride.board(from)){ownsCamera=false;dock=otherStop(from);arrive(dock==='stage'?'stage':'transit')}}
 panel.querySelector<HTMLButtonElement>('#ride-stage')!.onclick=()=>{void board('throne')}
 panel.querySelector<HTMLButtonElement>('#ride-throne')!.onclick=()=>{void board('stage')}
 const cancel=()=>{ownsCamera=false;ride.cancel()}
 panel.querySelector<HTMLButtonElement>('#stop-ride')!.onclick=()=>{cancel();arrive(ride.origin==='throne'?'transit':'stage')}
 return {ride,cancel,snapshot:()=>({busy:ride.busy,message:ride.message,position:[...position],dock}),update(dt:number){
  if(movement){const m=movement;m.time+=dt;const t=Math.min(1,m.time/m.seconds);position=m.from.map((n,i)=>n+(m.to[i]-n)*t) as Point;if(t===1){movement=undefined;m.done(true)}}
  ride.update(dt)
  if(car)car.position.set(...(ride.busy?[position[0],position[1]-.12,position[2]] as Point:transitStops(config)[dock].floor))
  if(ownsCamera&&available()){
   if(ride.busy){const p=transitCamera(config,position);camera.position.set(p.position[0],p.position[1],-p.position[2]);camera.lookAt(p.target[0],p.target[1],-p.target[2])}
   else {ownsCamera=false;arrive(dock==='stage'?'stage':'transit')}
  }
  panel.querySelector('#ride-status')!.textContent=ride.message
  for(const id of ['ride-stage','ride-throne'])panel.querySelector<HTMLButtonElement>('#'+id)!.disabled=ride.busy||!available()||!car
 }}
}
