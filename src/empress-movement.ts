import {grounded,REACTION_DOWN_TICKS,REACTION_KNOCKDOWN_TICKS,type PilotFighter,type PilotState} from '../vendor/ruwa/src/combat/runtime'
import {empressAirNormal,empressNormalFrame} from '../vendor/ruwa/src/combat/empress-kit'
import art from './art/empress-movement.json'
export {art as empressMovementArt}
export interface EmpressMovementPose {clip:keyof typeof art.clips;pose:number;facing:1|-1}
const clamp=(v:number)=>Math.max(0,Math.min(9,Math.floor(v)))
/** State-driven poses: no render clock, fake impacts or pose-driven displacement. */
export class EmpressMovementPresentation {
 private seen=-1
 private view?:EmpressMovementPose
 private x?:number
 private stride=0
 private flight=0
 private guardAge=0
 sample(s:PilotState,f:PilotFighter,frozen=false):EmpressMovementPose|undefined{
  if(this.seen===s.frame)return this.view
  this.seen=s.frame
  if(frozen)return this.view
  const dx=this.x===undefined?0:f.x-this.x;this.x=f.x
  this.flight=grounded(f)?0:this.flight+1
  this.guardAge=f.guarding?this.guardAge+1:0
  const set=(clip:EmpressMovementPose['clip'],pose:number,facing=f.facing)=>this.view={clip,pose:clamp(pose),facing}
  const r=f.reaction
  if(r?.kind==='knockdown'){
   if(!grounded(f))return set('knockdown',Math.min(5,r.age/2),r.facing)
   if(r.groundAge<REACTION_DOWN_TICKS||f.hp<=0)return set('knockdown',Math.min(9,6+r.groundAge/4),r.facing)
   return set('getup',(r.groundAge-REACTION_DOWN_TICKS)*10/(REACTION_KNOCKDOWN_TICKS-REACTION_DOWN_TICKS),r.facing)
  }
  if(f.hp<=0)return set('knockdown',9)
  if(r?.kind==='hurt')return set(f.impact?.zone==='head'?'hurt-head':'hurt-body',r.age*10/Math.max(1,r.duration),r.facing)
  if(f.blockStun){const duration=f.blockReaction?.duration??f.blockStun;return set(f.crouching?'crouch-guard':'guard',4+(duration-f.blockStun)*6/Math.max(1,duration),f.blockReaction?.facing??f.facing)}
  const a=f.attack,n=empressAirNormal(a?.move)
  if(a&&n)return set(n.clip,empressNormalFrame(n.ticks,a.frame),a.facing)
  if(a){this.view=undefined;return undefined}
  if(!grounded(f))return set('jump',this.flight<=2?this.flight-1:this.flight<=4?2:f.vy>80?3:f.vy>-80?4:f.y-(f.floorY??0)>18?5:6)
  if(f.landing)return set('jump',7+(9-f.landing)/3)
  if(Math.abs(dx)>.05&&Math.abs(f.vx)>1&&!f.crouching){this.stride=(this.stride+Math.abs(dx)/6)%10;return set('walk',f.vx*f.facing>0?this.stride:9-this.stride)}
  // Holding back near a committed attack is a visible guard; otherwise retreat.
  if(f.guarding)return set(f.crouching?'crouch-guard':'guard',Math.min(3,this.guardAge/2))
  this.view=undefined;return undefined
 }
}
