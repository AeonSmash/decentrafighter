import art from './art/ember-dwarf.json'
import {dwarfTargetPose,type Point} from './dwarf-target-pose'

export const DWARF_GRAPPLE_TIMING = {
  grab: [3,3,3,3,4,4,4,4,4,5],
  throw: [4,5,5,6,5,3,4,5,5,6]
}
export type DwarfGrappleClip = 'grab'|'throw'
export const isDwarfGrapple=(clip:string):clip is DwarfGrappleClip=>clip==='grab'||clip==='throw'
export const DWARF_GRAPPLE = {captureFrame:4,releaseFrame:5,holdTicks:72,breakTicks:14,landingPause:12}
type Pose=ReturnType<typeof dwarfTargetPose>
type Cue={id:number;kind:'grip'|'turn'|'release'|'land'|'break';pause:number}
const pointKeys=['hip','shoulder','head','footL','footR','kneeL','kneeR','handL','handR','elbowL','elbowR'] as const
const smooth=(t:number)=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)}
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
function shift(p:Pose,x:number):Pose{
 const next={...p};for(const k of pointKeys)next[k]={x:p[k].x+x,y:p[k].y};return next
}
function joint(a:Point,b:Point,l1:number,l2:number,bend:number){
 const dx=b.x-a.x,dy=b.y-a.y,d=Math.max(.001,Math.hypot(dx,dy))
 const q=(l1*l1-l2*l2+d*d)/(2*d),h=Math.sqrt(Math.max(0,l1*l1-q*q))
 return {x:a.x+dx/d*q-dy/d*h*bend,y:a.y+dy/d*q+dx/d*h*bend}
}
/** Fixed bone lengths: only hip/shoulder rotation and joint articulation change. */
function rig(hip:Point,angle:number,air:number):Pose{
 const u={x:Math.sin(angle),y:Math.cos(angle)},v={x:Math.cos(angle),y:-Math.sin(angle)}
 const shoulder={x:hip.x+u.x*30,y:hip.y+u.y*30},head={x:shoulder.x+u.x*15,y:shoulder.y+u.y*15+3}
 const foot=(side:number)=>({x:mix(hip.x+side*5,hip.x-u.x*25+v.x*side*5,air),y:Math.max(3,mix(3,hip.y-u.y*25+v.y*side*5,air))})
 const footL=foot(-1),footR=foot(1)
 const handL={x:shoulder.x-u.x*15-v.x*14,y:shoulder.y-u.y*15-v.y*14},handR={x:shoulder.x-u.x*12+v.x*14,y:shoulder.y-u.y*12+v.y*14}
 return {hip,shoulder,head,footL,footR,kneeL:joint(hip,footL,16,18,-1),kneeR:joint(hip,footR,16,18,-1),handL,handR,elbowL:joint(shoulder,handL,16,17,-1),elbowR:joint(shoulder,handR,16,17,1),angle,stage:'held',flame:0,smoke:0}
}

/** Paired animation rehearsal only. Production throws continue to use Ruwa's shared core. */
export class DwarfGrappleMotion {
 phase:'idle'|'reach'|'whiff'|'hold'|'throw'|'down'|'recover'|'escape'='idle'
 clip?:DwarfGrappleClip
 frame=0;age=0;clock=0;origin=0;facing:1|-1=1;targetStart=0;targetEnd=0
 caught=false;released=false;autoThrow=false;escapeEnabled=false;queuedThrow=false
 cue?:Cue
 private cueId=0
 private canCatch=false
 private holdAge=0
 private downAge=0
 private flight?:{x:number;y:number;vx:number;vy:number;angle:number;age:number}
 private escapePose?:Pose
 private escapeX=0
 private resultPose?:Pose
 get active(){return this.phase!=='idle'}
 get attached(){return this.caught&&!this.released&&this.phase!=='escape'}
 get turned(){return this.released}
 get receiver(){return this.resultPose}
 get grip(){return this.clip?art.animations[this.clip].grips[this.frame]:undefined}
 get label(){
  if(!this.active)return ''
  if(this.phase==='whiff')return 'OUT OF REACH — GRIP MISSED'
  return this.phase==='escape'?'GRIP BROKEN':this.phase==='hold'?'HELD — PRESS SPACE TO THROW':this.phase==='reach'?this.caught?'COLLAR CAUGHT':'REACHING FOR THE COLLAR':this.phase==='recover'?'OPPONENT GETTING UP':this.phase==='down'?'HEAVY LANDING':this.released?'CASKBREAKER!':this.phase==='throw'?'LOAD · TURN · TOSS':''
 }
 start(x:number,facing:1|-1,targetX:number,defense:string,autoThrow=false,escape=false){
  if(this.active)return false
  this.clear();this.phase='reach';this.clip='grab';this.origin=x;this.facing=facing;this.targetStart=(targetX-x)*facing;this.targetEnd=targetX
  const contact=art.animations.grab.grips[DWARF_GRAPPLE.captureFrame]
  this.canCatch=defense!=='duck'&&defense!=='miss'&&this.targetStart>0&&Math.abs(this.targetStart-contact.x-7)<=9+1e-6
  this.autoThrow=autoThrow;this.escapeEnabled=escape
  return true
 }
 clear(){this.phase='idle';this.clip=undefined;this.frame=this.age=this.clock=this.holdAge=this.downAge=0;this.caught=this.released=this.queuedThrow=false;this.flight=this.escapePose=this.resultPose=undefined;this.cue=undefined}
 cancel(){const target=this.resultPose?this.origin+this.resultPose.hip.x*this.facing:this.targetEnd;this.clear();return target}
 throw(){
  if(!this.caught||this.released||this.phase==='escape')return false
  if(this.phase==='reach'){this.queuedThrow=true;return true}
  if(this.phase!=='hold')return false
  this.phase='throw';this.clip='throw';this.frame=this.age=0;this.emit('turn',3);this.poseAttached();return true
 }
 breakFree(){
  if(!this.attached||this.phase==='throw')return false
  this.escapePose=this.resultPose;this.escapeX=(this.resultPose?.hip.x??this.targetStart)+14
  this.phase='escape';this.clock=0;this.queuedThrow=false;this.emit('break',3);return true
 }
 private emit(kind:Cue['kind'],pause=0){this.cue={id:++this.cueId,kind,pause}}
 private poseAttached(){
  if(!this.clip||!this.caught||this.released)return
  const hand=this.grip!,angle=this.clip==='grab'?[0,0,0,0,0,-.06,-.12,-.18,-.22,-.25][this.frame]:[-.25,-.35,-1.2,-2.4,-3.5,-4.4,0,0,0,0][this.frame]
  const shoulder={x:hand.x+7,y:hand.height-4},hip={x:shoulder.x-Math.sin(angle)*30,y:shoulder.y-Math.cos(angle)*30}
  this.resultPose=rig(hip,angle,this.clip==='throw'&&this.frame>=2?1:0)
 }
 private release(){
  this.poseAttached();const p=this.resultPose!
  this.released=true;this.flight={x:p.hip.x,y:p.hip.y,vx:-2.5,vy:1,angle:p.angle,age:0};this.emit('release')
 }
 private advanceReceiver(){
  if(this.flight){
   const f=this.flight;f.age++;f.x+=f.vx;f.y+=f.vy;f.vy-=.65
   f.angle=mix(-4.4,-Math.PI*1.5,smooth(f.age/10));this.resultPose=rig({x:f.x,y:Math.max(11,f.y)},f.angle,1)
   if(f.y<=11){
    this.targetEnd=this.origin+f.x*this.facing;this.flight=undefined;this.phase='down';this.downAge=0
    this.resultPose=shift(dwarfTargetPose({age:32,originX:0,facing:1,crouched:false}),f.x-18)
    this.resultPose.flame=this.resultPose.smoke=0;this.emit('land',DWARF_GRAPPLE.landingPause)
   }
  }else if(this.phase==='down'||this.phase==='recover'){
   this.downAge++
   if(this.downAge>18){
    this.phase='recover';const age=Math.min(120,76+this.downAge-18)
    this.resultPose=shift(dwarfTargetPose({age,originX:0,facing:1,crouched:false}),(this.targetEnd-this.origin)*this.facing-18)
    this.resultPose.flame=this.resultPose.smoke=0
    if(age===120){this.phase='idle';this.clip=undefined;this.resultPose=undefined}
   }
  }
 }
 tick(){
  if(!this.active)return
  this.clock++
  if(this.phase==='whiff'){
   this.frame=Math.max(0,3-Math.floor(this.clock/3));this.age=0
   if(this.clock>=12){this.phase='idle';this.clip=undefined}
   return
  }
  if(this.phase==='escape'){
   const t=smooth(this.clock/DWARF_GRAPPLE.breakTicks),from=this.escapePose!,to=shift(dwarfTargetPose(),this.escapeX)
   // Interpolate hip/torso, then re-solve limbs so break-free cannot stretch bones.
   this.resultPose=rig({x:mix(from.hip.x,to.hip.x,t),y:mix(from.hip.y,to.hip.y,t)},mix(from.angle,0,t),0)
   this.clip='grab';this.frame=Math.max(0,9-Math.floor(this.clock/2));this.age=0
   if(this.clock>=20){this.targetEnd=this.origin+this.escapeX*this.facing;this.clear()}
   return
  }
  this.advanceReceiver()
  if(this.cue?.kind==='land'&&this.downAge===0&&!this.flight)return
  if(this.phase==='hold'){
   this.holdAge++
   if((this.escapeEnabled&&this.holdAge>=10)||this.holdAge>=DWARF_GRAPPLE.holdTicks)this.breakFree()
   else if((this.autoThrow&&this.holdAge>=12)||this.queuedThrow)this.throw()
   return
  }
  if(!this.clip)return
  if(++this.age>=DWARF_GRAPPLE_TIMING[this.clip][this.frame]){
   this.age=0
   if(this.frame===9){
    if(this.clip==='grab'&&this.caught){this.phase='hold';this.holdAge=0;return}
    this.clip=undefined
    if(!this.released){this.phase='idle';this.resultPose=undefined}
    return
   }
   this.frame++
   if(this.clip==='grab'&&this.frame===DWARF_GRAPPLE.captureFrame){
    if(this.canCatch){this.caught=true;this.emit('grip',3)}
    else{this.phase='whiff';this.clock=0;this.frame=3;return}
   }
   this.poseAttached()
   if(this.clip==='throw'&&this.frame===DWARF_GRAPPLE.releaseFrame)this.release()
  }
 }
}
