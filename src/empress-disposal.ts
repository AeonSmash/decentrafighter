import {ROYAL_DISPOSAL as MOVE,disposalHeldPose,disposalRecoveryPose} from '../vendor/ruwa/src/combat/royal-disposal'
import type {PilotState,PilotFighter,PilotAttack} from '../vendor/ruwa/src/combat/runtime'
import {throwArt,throwFrame} from './paired-throw-art'
import art from './art/empress-disposal.json'
export {art as empressDisposalArt}
const smooth=(v:number)=>{const u=Math.max(0,Math.min(1,v));return u*u*(3-2*u)}
type ReceiverFrame=Pick<typeof throwArt.characters['curtain-rigger']['frames'][number],'sheet'|'x'|'y'|'w'|'h'|'pose'|'grip'>
export interface DisposalView {
 pose:number;facing:1|-1;phase:'reach'|'lift'|'release'|'impact'|'recover';
 dumpster?:{x:number;y:number;pose:number;opacity:number};
 receiver?:{x:number;y:number;facing:1|-1;frame:ReceiverFrame};
}
/** Rendering follows confirmed shared grab state. No visual can award damage. */
export class EmpressDisposalPresentation {
 private action?:PilotAttack
 private landing?:{x:number;y:number}
 private target?:number
 private seen=-1
 private view?:DisposalView
 sample(s:PilotState,h:PilotFighter,frozen=false):DisposalView|undefined{
  if(this.seen===s.frame)return this.view
  this.seen=s.frame
  if(frozen)return this.view
  const a=h.empressStyle&&(h.attack?.move==='throw-hp'||h.attack?.move==='throw-lp')?h.attack:undefined
  if(!a){this.action=undefined;this.landing=undefined;this.target=undefined;return this.view=undefined}
  if(a!==this.action){this.action=a;this.landing=undefined;this.target=undefined}
  const g=s.grab?.attacker===h.id?s.grab:undefined
  if(g?.clinch)return this.view={pose:1,facing:g.facing,phase:'reach'}
  if(g){this.landing={x:g.endX,y:h.floorY??0};this.target=g.target}
  const age=a.frame-MOVE.startup-MOVE.active
  const pose=g?disposalHeldPose(g.frame):a.confirmed?disposalRecoveryPose(age):a.frame<6||a.frame>=MOVE.startup+MOVE.active?0:1
  const v:DisposalView={pose,facing:a.facing,phase:g?g.frame<33?'lift':'release':a.confirmed?age<8?'impact':'recover':'reach'}
  if(g&&this.landing){
   const target=s.fighters.find(f=>f.id===g.target)!,style=target.grappleStyle as keyof typeof throwArt.characters
   const frames=throwArt.characters[style].frames,receiverFacing=-g.facing as 1|-1
   const index=g.frame<11?8:g.frame<22?9:g.frame<33?10:g.frame<41?11:g.frame<51?12:13
   const frame=frames[index],hand=art.clips.empress[pose].grip
   if(g.frame<33){
    const blend=smooth(g.frame/8)
    const x=h.x+g.facing*hand.x-receiverFacing*frame.grip.x,y=Math.max(0,h.y+hand.y-frame.grip.y)
    v.receiver={x:g.startX+(x-g.startX)*blend,y:(h.floorY??0)+(y-(h.floorY??0))*blend,facing:receiverFacing,frame}
   }else{
    // Release once from the last held hand; never tether flight to returning arms.
    const hand=art.clips.empress[4].grip,held=frames[10].grip,u=(g.frame-33)/(MOVE.holdTicks-33),ease=smooth(u)
    const x=h.x+g.facing*hand.x-receiverFacing*held.x,y=Math.max(0,h.y+hand.y-held.y)
    v.receiver={x:x+(g.endX-x)*ease,y:y*(1-u)+((h.floorY??0)+24)*u+Math.sin(Math.PI*u)*40,facing:receiverFacing,frame}
   }
   const p=g.frame<5?0:g.frame<10?1:g.frame<16?2:g.frame<22?3:4
   v.dumpster={...this.landing,pose:p,opacity:smooth((g.frame+1)/8)}
  }else if(a.confirmed&&this.landing&&age<28){
   v.dumpster={...this.landing,pose:age<4?5:age<8?6:age<12?7:age<20?8:9,opacity:age<16?1:Math.max(0,(28-age)/12)}
   const target=s.fighters.find(f=>f.id===this.target),frame=target&&throwFrame(target)
   // Rest on the raised rim during impact, then settle onto the simulation
   // floor as the cosmetic bin dissolves. The captive is invulnerable here.
   if(target&&frame)v.receiver={x:target.x,y:target.y+24*(1-smooth((age-8)/12)),facing:target.reaction?.facing??target.facing,frame}
  }
  return this.view=v
 }
}
