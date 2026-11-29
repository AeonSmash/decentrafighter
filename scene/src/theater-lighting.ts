import {engine,Transform,Name,LightSource,Skybox,Sun,EnvironmentFog,SkyboxTime} from '@dcl/sdk/ecs'
import {Vector3,Quaternion,Color3,Color4} from '@dcl/sdk/math'
import {THEATER_ENVIRONMENT as env,THEATER_SPOTS} from '../../src/theater-lighting'

// Native LightSource scales spot intensity by 0.0005. Shared values are the
// effective intensity used by Three.js; convert once for the native client.
const NATIVE_SPOT_INTENSITY_SCALE=1/.0005

export function installTheaterLighting(){
 const constant=(color:Color4)=>({keys:[{time:0,color}]})
 SkyboxTime.createOrReplace(engine.RootEntity,{fixedTime:env.time})
 Skybox.createOrReplace(engine.RootEntity,{
  skyColors:{zenith:constant(Color4.create(...env.sky,1)),horizon:constant(Color4.create(...env.horizon,1)),nadir:constant(Color4.create(...env.ground,1))},
  clouds:{opacity:0},stars:{brightness:0},
 })
 Sun.createOrReplace(engine.RootEntity,{visible:false,intensity:env.sunIntensity,direction:Vector3.create(.3,-1,.7),color:constant(Color4.create(1,.94,.85,1))})
 EnvironmentFog.createOrReplace(engine.RootEntity,{color:constant(Color4.fromHexString(env.fog)),density:env.fogDensity})
 const lights=THEATER_SPOTS.map(s=>{
  const e=engine.addEntity(),position=Vector3.create(...s.position)
  Name.create(e,{value:'Theater spotlight '+s.id})
  Transform.create(e,{position,rotation:Quaternion.fromLookAt(position,Vector3.create(...s.target))})
  LightSource.create(e,{type:LightSource.Type.Spot({innerAngle:s.innerAngle,outerAngle:s.outerAngle}),color:Color3.fromHexString(s.color),intensity:s.intensity*NATIVE_SPOT_INTENSITY_SCALE,range:s.range,shadow:false})
  return e
 })
 let active=true
 return {pulse(amount:number){lights.forEach((e,i)=>LightSource.getMutable(e).intensity=THEATER_SPOTS[i].intensity*NATIVE_SPOT_INTENSITY_SCALE*(1+Math.max(0,Math.min(.08,amount))))},toggle(){active=!active;for(const e of lights)LightSource.getMutable(e).active=active},get active(){return active}}
}
