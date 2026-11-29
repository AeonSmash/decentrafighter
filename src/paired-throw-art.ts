import {dwarfCell} from './dwarf-fighter-art'
import {grappleFrame} from './grapple-art'
import manifest from './art/paired-throws.json'
import sacrifice from './art/tendai-sacrifice-throw.json'
import cast from './art/cast-throws.json'
import unified from './art/tendai-unified.json'
import {unifiedPairedPose} from './tendai-unified-selection'
import {grappleRecoil,grappleSpacing} from './grapple-presentation'
import {isThrow,moveFor,type PilotFighter,type CombatState} from '../vendor/ruwa/src/combat/runtime'
export const throwArt={...manifest,characters:{
 tendai:{...manifest.characters.tendai,frames:[...manifest.characters.tendai.frames,...sacrifice.frames,...cast.characters.tendai.frames]},
 'curtain-rigger':{...manifest.characters['curtain-rigger'],frames:[...manifest.characters['curtain-rigger'].frames,...cast.characters['curtain-rigger'].frames]},
 'counterweight-rigger':{...manifest.characters['counterweight-rigger'],frames:[...manifest.characters['counterweight-rigger'].frames,...cast.characters['counterweight-rigger'].frames]},
 'midnight-marionette':{...manifest.characters['midnight-marionette'],frames:[...manifest.characters['midnight-marionette'].frames,...cast.characters['midnight-marionette'].frames]}
}}
export const tendaiThrowContentHash=sacrifice.contentHash+cast.contentHash
type EnemyStyle=Exclude<NonNullable<PilotFighter['grappleStyle']>,'tendai'|'ember-dwarf'|'ontherise'|'chrono-t'>
// Source exposures differ deliberately: quick leg reap, shoulder hoist, suspended pull.
const castBeats:Record<EnemyStyle,{ends:number[];receive:number[];release:number;arc:number}>={
 'curtain-rigger':{ends:[.10,.20,.30,.40,.49,.60,.72,1],receive:[0,0,1,1,2,3,12,12],release:.60,arc:12},
 'counterweight-rigger':{ends:[.10,.20,.33,.44,.55,.67,.77,1],receive:[4,4,4,5,6,6,7,12],release:.67,arc:18},
 'midnight-marionette':{ends:[.10,.20,.30,.41,.53,.67,.78,1],receive:[8,8,8,9,9,9,10,11],release:.67,arc:14}
}
function castBeat(style:EnemyStyle,t:number){const i=castBeats[style].ends.findIndex(end=>t<end);return i<0?7:i}
export function throwPose(f:PilotFighter):number|null{
 if(f.chronoStyle||f.character==='ember-dwarf'||f.grappleStyle==='ontherise'||!f.grappleStyle||f.clinchMotion)return null
 const caught=f.grabbedBy!==null?f.caughtMotion:undefined
 if(caught){const t=caught.progress
  if(caught.style==='ember-dwarf')return t<.22?9:t<.46?10:t<.65?11:t<.84?12:13
  if(f.grappleStyle==='tendai'&&caught.style&&caught.style!=='tendai'&&caught.style!=='chrono-t'&&caught.style!=='ontherise')return 32+castBeats[caught.style].receive[castBeat(caught.style,t)]
  return caught.sacrifice?(t<.12?8:t<.36?9:t<.55?10:t<.72?11:t<.90?12:13):(t<.10?8:t<.22?9:t<.46?10:t<.65?11:t<.84?12:13)}
 if(f.reaction?.source==='throw'){
  if(f.grappleStyle==='tendai'&&f.reaction.throwStyle&&f.reaction.throwStyle!=='tendai'&&f.reaction.throwStyle!=='chrono-t'&&f.reaction.throwStyle!=='ontherise'&&f.reaction.throwStyle!=='ember-dwarf')return f.hp<=0?45:f.reaction.groundAge<12?44:f.reaction.groundAge<22?45:f.reaction.groundAge<34?46:47
  if(f.hp<=0)return 14
  const age=f.reaction.groundAge
  return age<12?13:age<22?14:age<34?15:7
 }
 if(f.attack&&isThrow(f.attack.move)){
  if(f.grappleStyle==='tendai'){
   const m=moveFor(f,f.attack.move)
   if(f.throwMotion){
    if(f.attack.confirmed){const age=f.attack.frame-m.startup-m.active;return 24+Math.min(7,Math.floor(age/4))}
    const t=f.throwMotion.frame/f.throwMotion.duration
    return 16+(t<.10?0:t<.20?1:t<.27?2:t<.36?3:t<.45?4:t<.55?5:t<.72?6:7)
   }
   // A missed grab never falls or performs a kip-up.
   return f.attack.frame<m.startup/2?16:f.attack.frame<m.startup+m.active?17:16
  }
  if(f.throwMotion){
   if(f.attack.confirmed){const age=f.attack.frame-moveFor(f,f.attack.move).startup-moveFor(f,f.attack.move).active;return 24+Math.min(7,Math.floor(age/4))}
   const t=f.throwMotion.frame/f.throwMotion.duration
   const beat=castBeat(f.grappleStyle as EnemyStyle,t)
   return 16+(f.grappleStyle==='curtain-rigger'&&beat===2?1:beat)
  }
  const m=moveFor(f,f.attack.move);return f.attack.frame<m.startup/2?16:f.attack.frame<m.startup+m.active?17:f.attack.frame<m.startup+m.active+12?27:31
 }
 return null
}
export function throwFrame(f:PilotFighter){
 if(f.character==='ember-dwarf')return dwarfCell(f)
 if(f.artRevision==='unified-v1'){
  const p=unifiedPairedPose(f)
  if(p)return unified.animations[p.clip as keyof typeof unified.animations].frames[p.frame]
 }
 const pose=throwPose(f);return pose===null?null:throwArt.characters[f.grappleStyle as keyof typeof throwArt.characters].frames[pose]
}
/** Whole-pose registration. The receiver's wrist/waist follows the thrower's
 * authored grip until release, then blends onto the simulation landing arc. */
export function throwTransform(s:CombatState,f:PilotFighter){
 if(f.dwarfAerialMotion)return {x:f.x,y:f.y,facing:f.dwarfAerialMotion.facing,depth:f.dwarfAerialMotion.role==='target'?1:0,angle:f.dwarfAerialMotion.angle??0}
 if(f.descentMotion)return {x:f.x,y:f.y,facing:f.descentMotion.facing,depth:f.descentMotion.role==='target'?1:0}
 const baseFacing=f.attack?.facing??f.reaction?.facing??f.facing
 const pose=throwPose(f)
 // At a rear wall, pivot back toward the open floor for the release. The
 // receiver keeps its inward-facing tumble; only the thrower's turn reverses.
 let facing=f.throwMotion&&!f.throwMotion.behind&&pose!==null&&pose>=4&&pose<=6?(-baseFacing as 1|-1):baseFacing
 // Old throwers also finish their guard looking at the receiver's landing.
 if(f.throwMotion&&f.attack?.confirmed&&pose===7){const other=s.fighters.find(a=>a.id!==f.id);if(other)facing=other.x>=f.x?1:-1}
 if(f.character==='ember-dwarf'&&f.throwMotion)facing=baseFacing*dwarfCell(f).mirror as 1|-1
 let result={x:f.x,y:f.y,facing,depth:0}
 if(f.clinchMotion){
  const g=s.grab,holder=g?.clinch?s.fighters.find(a=>a.id===g.attacker):s.fighters.find(a=>a.clinchMotion?.role==='holder'&&a.clinchMotion.frame<144)
  const target=g?.clinch?s.fighters.find(a=>a.id===g.target):s.fighters.find(a=>a.hp<=0&&a.clinchMotion?.role==='target')
  if(holder&&target){
   if(holder.character==='ember-dwarf'){
    if(f.id===target.id){const hand=dwarfCell(holder).grip,frame=grappleFrame(target),grip=frame&&'grip' in frame?frame.grip:{x:8,y:64},u=Math.min(1,(holder.clinchMotion!.frame+1)/6),blend=u*u*(3-2*u)
      const rx=holder.x+(g?.facing??holder.facing)*(hand.x+7+grip.x)
      result.x=(g?.startX??target.x)+(rx-(g?.startX??target.x))*blend
      result.y=Math.max(0,holder.y+hand.y-4-grip.y)*blend
      result.facing=-(g?.facing??holder.facing) as 1|-1;result.depth=1
    }
    return result
   }
   if(g?.interactive?.turn)return {...result,facing:g.facing*(f.id===target.id?-1:1) as 1|-1,depth:f.id===target.id?1:0}
   const tick=holder.clinchMotion!.frame,direction=g?.facing??holder.facing,start=g?.startX??target.x
   const u=Math.min(1,tick/12),blend=u*u*(3-2*u)
   const receiver=start+(holder.x+direction*grappleSpacing(holder,target,tick)-start)*blend+direction*grappleRecoil(target)
   // Keep the registered pair together at a wall rather than clipping only its receiver.
   const shift=Math.max(20,Math.min((s.width??360)-20,receiver))-receiver
   result.x+=shift
   if(f.id===target.id){result.x=receiver+shift;result.facing=-direction as 1|-1;result.depth=1}
  }
  return result
 }
 const caught=f.caughtMotion,frame=throwFrame(f)
 if(!caught||f.grabbedBy===null||!frame)return result
 const holder=s.fighters.find(a=>a.id===f.grabbedBy),hand=holder&&throwFrame(holder)
 if(!holder||!hand)return result
 if(holder.character==='ember-dwarf'){
  const t=caught.progress,dir=holder.attack?.facing??holder.facing,released=t>=25/48
  result.facing=-dir as 1|-1;result.depth=released?0:1
  if(!released){result.x=holder.x+dir*(hand.grip.x+7)-result.facing*frame.grip.x;result.y=Math.max(0,holder.y+hand.grip.y-4-frame.grip.y)}
  else {
   const releaseHand=dwarfCell({...holder,throwMotion:{...holder.throwMotion!,frame:24}}).grip
   const receive=throwFrame({...f,caughtMotion:{...caught,progress:24/48}})!.grip
   const x=holder.x+dir*(releaseHand.x+7)-result.facing*receive.x,y=Math.max(0,holder.y+releaseHand.y-4-receive.y)
   const u=Math.min(1,(t-25/48)/(1-25/48)),v=u*u*(3-2*u)
   result.x=x+((s.grab?.endX??f.x)-x)*v;result.y=y*(1-u)+Math.sin(Math.PI*u)*24
  }
  return result
 }
 const t=caught.progress,release=caught.sacrifice ? .72 : .65,u=Math.max(0,Math.min(1,(t-release)/(1-release))),weight=1-u*u*(3-2*u)
 const holderFacing=throwTransform(s,holder).facing
 // Gripped receiver faces inward; keep that facing through the complete fall.
 result.facing=(-(holder.attack?.facing??holder.facing)) as 1|-1
 if(caught.style&&caught.style!=='tendai'&&caught.style!=='chrono-t'&&caught.style!=='ontherise'&&caught.style!=='ember-dwarf'&&f.grappleStyle==='tendai'){
  const style=caught.style,beats=castBeats[style],released=t>=beats.release
  const poseAtRelease=castBeat(style,beats.release-.001),heldHand=cast.characters[style].frames[poseAtRelease].grip
  const heldWaist=f.artRevision==='unified-v1'?throwFrame({...f,caughtMotion:{...caught,progress:beats.release-.001}})!.grip:cast.characters.tendai.frames[beats.receive[poseAtRelease]].grip
  // Marionette's hands lead its suspended captive via visible strings. Riggers
  // keep direct hand contact. A released captive never follows retracting arms.
  const gap=style==='midnight-marionette'?{x:18,y:-22}:{x:0,y:0}
  if(released){
   const v=Math.min(1,(t-beats.release)/(1-beats.release)),ease=v*v*(3-2*v)
   const x=holder.x+holderFacing*(heldHand.x+gap.x)-result.facing*heldWaist.x
   const y=style==='midnight-marionette'?35:Math.max(0,holder.y+heldHand.y+gap.y-heldWaist.y)
   result.x=x+((s.grab?.endX??f.x)-x)*ease
   result.y=y*(1-v)+Math.sin(Math.PI*v)*beats.arc
  }else{
   result.x=holder.x+holderFacing*(hand.grip.x+gap.x)-result.facing*frame.grip.x
   const lift=Math.min(1,t/.53)
   result.y=style==='midnight-marionette'?35*lift*lift*(3-2*lift):holder.y+hand.grip.y-frame.grip.y
   // Open hands gather the captive over the first five ticks. Do not teleport
   // the receiver from the collision catch distance to a drawn wrist anchor.
   const entry=Math.min(1,t/.10),blend=entry*entry*(3-2*entry)
   result.x=(s.grab?.startX??f.x)+(result.x-(s.grab?.startX??f.x))*blend
   result.y*=blend
  }
  result.depth=released?0:1
  result.y=Math.max(f.floorY??0,result.y)
  return result
 }
 if(caught.sacrifice&&t>=release){
  // After the shoe releases, the receiver must not follow the thrower's
  // retracting knees/hands back to the floor. Continue from the release pose.
  const shoe=holder.artRevision==='unified-v1'?unified.animations['sacrifice-throw'].frames[7].grip:sacrifice.frames[6].grip,waist=f.character==='ember-dwarf'?dwarfCell(f).grip:manifest.characters[f.grappleStyle as keyof typeof manifest.characters].frames[11].grip
  const startX=holder.x+holderFacing*shoe.x-result.facing*waist.x
  const startY=Math.max(f.floorY??0,holder.y+shoe.y-waist.y),endX=s.grab?.endX??f.x
  result.x=startX+(endX-startX)*(1-weight)
  result.y=startY*(1-u)+Math.sin(Math.PI*u)*22
  return result
 }
 result.x+=(holder.x+holderFacing*hand.grip.x-(f.x+result.facing*frame.grip.x))*weight
 result.y+=(holder.y+hand.grip.y-(f.y+frame.grip.y))*weight
 result.depth=t<release?1:0
 result.y=Math.max(f.floorY??0,result.y)
 return result
}

/** Two presentation tethers; the core still owns capture, interruption and damage. */
export function throwTethers(s:CombatState){
 const grab=s.grab,holder=grab&&s.fighters.find(f=>f.id===grab.attacker),target=grab&&s.fighters.find(f=>f.id===grab.target)
 if(grab?.clinch&&holder&&target&&holder.grappleStyle==='midnight-marionette'){
  const a=throwTransform(s,holder),b=throwTransform(s,target)
  return [0,1].map(i=>({from:{x:a.x+a.facing*30,y:a.y+85+i*8},to:{x:b.x,y:b.y+65+i*18}}))
 }
 if(!grab||!holder||!target||holder.grappleStyle!=='midnight-marionette'||grab.frame/grab.duration>=castBeats['midnight-marionette'].release)return []
 const a=throwTransform(s,holder),b=throwTransform(s,target),af=throwFrame(holder),bf=throwFrame(target)
 if(!af||!bf)return []
 return [-1,1].map(side=>({from:{x:a.x+a.facing*(af.grip.x+side*3),y:a.y+af.grip.y+side*2},to:{x:b.x+b.facing*(bf.grip.x+side*3),y:b.y+bf.grip.y+side*2}}))
}
