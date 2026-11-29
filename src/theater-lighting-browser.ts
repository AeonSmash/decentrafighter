import * as THREE from 'three'
import {THEATER_ENVIRONMENT as env,THEATER_SPOTS} from './theater-lighting'

/** Browser counterpart. Native renderer exposure is verified separately. */
export function installTheaterLighting(scene:THREE.Scene){
 scene.fog=new THREE.FogExp2(env.fog,env.fogDensity)
 scene.add(new THREE.HemisphereLight(new THREE.Color(...env.sky),new THREE.Color(...env.ground),1.4))
 const sun=new THREE.DirectionalLight('#fff0d9',env.sunIntensity)
 sun.position.set(100,300,0);sun.target.position.set(160,100,140);scene.add(sun,sun.target)
 const lights=THEATER_SPOTS.map(s=>{
  const light=new THREE.SpotLight(s.color,s.intensity,s.range,s.outerAngle*Math.PI/360,1-s.innerAngle/s.outerAngle,2)
  light.name=s.id;light.position.set(...s.position);light.target.position.set(...s.target);light.castShadow=false
  scene.add(light,light.target);return light
 })
 return {lights,pulse(amount:number){lights.forEach((light,i)=>light.intensity=THEATER_SPOTS[i].intensity*(1+Math.max(0,Math.min(.08,amount))))},toggle(){for(const light of lights)light.visible=!light.visible}}
}
