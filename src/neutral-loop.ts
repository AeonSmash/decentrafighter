import type {CastSpriteClip,CastSpriteFrame} from './cast-sprites'
const neutral=(clip:string)=>['Idle','Walk','Walk_Back','Guard','Guard_Low'].includes(clip)
/** Existing cells only: phase belongs to the current neutral loop, not scene time.
 * Reversed/shared loops enter on the same drawn pose when one exists. */
export class NeutralLoop {
 private clip='';private tick=0;private age=0;private frame:CastSpriteFrame|null=null
 private facing=0;private frozen=false
 sample(clip:string,tick:number,facing:number,frozen:boolean,clips:Record<string,CastSpriteClip>,raw:CastSpriteFrame){
  if(!neutral(clip)){this.clip='';this.frame=null;return raw}
  const animation=clips[clip],changed=clip!==this.clip||facing!==this.facing||tick<this.tick
  if(changed){
   let offset=0;this.age=0
   if(this.frame&&facing===this.facing&&tick>=this.tick)for(const f of animation.frames){
    if(f.pose===this.frame.pose){this.age=offset;break}offset+=f.ticks
   }
  }else if(!frozen&&!this.frozen)this.age+=Math.max(0,tick-this.tick)
  let t=this.age%animation.duration,frame=animation.frames[0]
  for(const f of animation.frames){frame=f;if(t<f.ticks)break;t-=f.ticks}
  if(frozen&&!changed&&this.frame)frame=this.frame
  this.clip=clip;this.tick=tick;this.facing=facing;this.frozen=frozen;this.frame=frame
  return frame
 }
}
