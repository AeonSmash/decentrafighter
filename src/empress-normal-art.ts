import {empressNormal,empressNormalFrame} from '../vendor/ruwa/src/combat/empress-kit'
import type {PilotFighter,PilotState} from '../vendor/ruwa/src/combat/runtime'
import art from './art/empress-normals.json'
export {art as empressNormalArt}
export interface EmpressNormalPose {clip:keyof typeof art.clips;pose:number;facing:1|-1;active:boolean;crouching:boolean}
/** Tracks completed guard returns. Repeated render samples cannot advance artwork. */
export class EmpressNormalPresentation {
 private seen=-1
 private view?:EmpressNormalPose
 sample(s:PilotState,f:PilotFighter,frozen=false):EmpressNormalPose|undefined{
  if(s.frame===this.seen)return this.view
  this.seen=s.frame
  if(frozen)return this.view
  const a=f.attack,n=empressNormal(a?.move)
  if(a&&n){return this.view={clip:n.clip,pose:empressNormalFrame(n.ticks,a.frame),facing:a.facing,active:true,crouching:a.move.startsWith('low-')}}
  if(a?.move==='raccoon-royalty'){this.view=undefined;return undefined}
  const crouching=f.crouching
  if(this.view&&this.view.crouching===crouching){this.view={...this.view,pose:this.view.active?9:this.view.pose,active:false,facing:f.facing};return this.view}
  return this.view={clip:crouching?'crouch-jab':'jab',pose:0,facing:f.facing,active:false,crouching}
 }
}
