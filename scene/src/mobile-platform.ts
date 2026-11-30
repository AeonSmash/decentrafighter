import {isMobile} from '@dcl/sdk/platform'
import {engine,TouchScreenControls,type PBTouchScreenControls} from '@dcl/sdk/ecs'

/** Only own the native gamepad while seated. Restore exploration on leave. */
export function installMobileControls(seated:()=>boolean){
 let owned=false,previous:PBTouchScreenControls|null=null
 engine.addSystem(()=>{
  const active=isMobile()&&seated()
  if(active===owned)return
  owned=active
  if(active){
   const current=TouchScreenControls.getOrNull(engine.RootEntity)
   previous=current?JSON.parse(JSON.stringify(current)):null
   TouchScreenControls.hideAll();TouchScreenControls.hideJoystick();TouchScreenControls.hideCrosshair()
  }else if(previous){TouchScreenControls.createOrReplace(engine.RootEntity,previous);previous=null}
  else TouchScreenControls.deleteFrom(engine.RootEntity)
 })
}
