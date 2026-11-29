import type {PilotFighter} from '../vendor/ruwa/src/combat/runtime'
import {doubleTroubleFrame,gananaFrame,gananaPath,GANANA_MOUNT} from '../vendor/ruwa/src/combat/double-trouble'

export interface PartnerPose {x:number;y:number;frame:number;front:boolean;mounted:boolean;facing:1|-1;rushPose?:number;hypnosisPose?:number;chainPose?:number;grapplePose?:number;grappleClip?:'assist'|'throw-assist';perched?:boolean;rotation?:number;mountedView?:'front'|'rear'}
export interface BackSocket {x:number;y:number;rotation:number;backToAudience?:boolean;bodyFacing?:1|-1}
/** Presentation only: one Ganana, including a bounded return after interruption. */
export class GananaPresentation {
  private previous?:PartnerPose
  private returnFrom?:PartnerPose
  private returnAge=0
  private lastTick=-1
  sample(f:PilotFighter,tick:number,frozen=false,paired?:PartnerPose,socket?:BackSocket):PartnerPose {
    if(tick===this.lastTick&&this.previous)return this.previous
    const dt=this.lastTick<0||frozen?0:Math.min(1,Math.max(0,tick-this.lastTick));this.lastTick=tick
    const a=f.attack?.move==='double-trouble'?f.attack:null
    const facing=f.attack?.facing??f.facing
    const mount={x:f.x+facing*(socket?.x??GANANA_MOUNT.x),y:f.y+(socket?.y??GANANA_MOUNT.y),rotation:socket?.rotation??0}
    let result:PartnerPose
    if(paired){
      result={...paired};this.returnFrom=undefined;this.returnAge=0
      // The mounted back socket follows the authored torso through the flip.
      // Ease large pose-to-pose socket shifts only; never soften strike contacts.
      if(paired.mounted&&this.previous?.mounted){const dx=paired.x-this.previous.x,dy=paired.y-this.previous.y,dist=Math.hypot(dx,dy),limit=12*dt;if(dist>limit&&dist>0){result.x=this.previous.x+dx*limit/dist;result.y=this.previous.y+dy*limit/dist}}
    }
    else if(a){
      const confirmed=(a.partnerHits??0)>=2
      const p=gananaPath(a.frame,confirmed)
      result={x:f.x+a.facing*p.x,y:f.y+p.y,frame:gananaFrame(a.frame,confirmed),front:p.front,mounted:p.mounted,facing:(a.facing*p.facing) as 1|-1}
      this.returnFrom=undefined;this.returnAge=0
    }else{
      if(this.previous&&(!this.previous.mounted||!socket&&Math.hypot(this.previous.x-mount.x,this.previous.y-mount.y)>1)&&!this.returnFrom){this.returnFrom={...this.previous};this.returnAge=0}
      if(this.returnFrom){
        this.returnAge+=dt;const t=Math.min(1,this.returnAge/12),u=t*t*(3-2*t),p=this.returnFrom
        result={x:p.x+(mount.x-p.x)*u,y:p.y+(mount.y-p.y)*u+8*Math.sin(Math.PI*t),frame:Math.min(9,7+Math.floor(t*3)),front:t<.65,mounted:t>=1,facing:p.facing,rotation:(p.rotation??0)+(mount.rotation-(p.rotation??0))*u}
        if(t>=1){this.returnFrom=undefined;result.facing=-facing as 1|-1}
      }else result={...mount,frame:0,front:false,mounted:true,facing:-facing as 1|-1}
    }
    if(result.mounted){
      // A mounted companion faces away from the torso, not toward the fighter's
      // target. The unconfirmed spin still turns OTR even without an assist hop.
      const turn=a?doubleTroubleFrame(a.frame):-1
      const backToAudience=socket?.backToAudience??(turn>=5&&turn<=7)
      const bodyFacing=socket?.bodyFacing?facing*socket.bodyFacing:turn===6||turn===7?-facing:facing
      result.facing=-bodyFacing as 1|-1
      result.front=backToAudience
      result.mountedView=backToAudience?'front':'rear'
    }else delete result.mountedView
    this.previous=result;return result
  }
}
