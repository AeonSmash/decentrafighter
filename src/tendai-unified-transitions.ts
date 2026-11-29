import {grounded,moveFor,type PilotFighter} from '../vendor/ruwa/src/combat/runtime'
import {walkSelection,type SpriteSelection,type WalkMetadata} from '../vendor/ruwa/src/pilot/sprite-timing'
import art from './art/tendai-unified.json'
import measured from './art/tendai-transition-anchors.json'

type Foot='lead'|'rear'
type Feet=Partial<Record<Foot,{x:number;y:number}>>
type Anchor={foot:Foot;worldX:number;worldY:number}
type Mode='walk'|'neutral'|'startup'|'active'|'recovery'|'other'
type State={tick:number;x:number;facing:number;pose:SpriteSelection;mode:Mode;frozen:boolean;age:number;distance:number;entry:number;shift:number;anchor?:Anchor;from?:SpriteSelection;move?:string;attackFrame:number}
const feet=measured.feet as Record<string,Feet[]>
const matches=measured.matches as Record<string,Record<string,number>>
const walking=(p:SpriteSelection)=>p.clip==='walk'||p.clip==='walk-back'
const neutral=(p:SpriteSelection)=>['idle','guard','crouch','low-guard'].includes(p.clip)
const limit=(x:number,max=12)=>Math.max(-max,Math.min(max,x))
// The new retreat reaches farther behind the hips than the advancing gait.
// Register the complete pose at a reversal; the per-cell sole correction still
// obeys the shared 12px locomotion limit. This never moves the combat root.
const walkEntryLimit=18
const restX=feet.guard[4].rear!.x
const smooth=(x:number)=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t)}

/** Whole-pose registration only. Contacts and combat clocks are never blended. */
export class TendaiUnifiedTransitions {
 private states=new WeakMap<PilotFighter,State>()
 private anchor(f:PilotFighter,p:SpriteSelection,preferred:Foot='rear'):Anchor|undefined{
  if(p.contact)return {...p.contact}
  const soles=feet[p.clip]?.[p.frame],foot=soles?.[preferred]?preferred:soles?.rear?'rear':soles?.lead?'lead':undefined
  if(!foot)return
  const a=soles![foot]!
  return {foot,worldX:f.x+f.facing*(a.x+p.offsetX),worldY:f.y+a.y+p.offsetY}
 }
 private match(from:SpriteSelection,to:string){return matches[`${from.clip}:${from.frame}`]?.[to]??0}
 private walkEntry(f:PilotFighter,clip:'walk'|'walk-back',anchor?:Anchor){
  if(!anchor)return 0
  const meta=art.review.clips[clip].locomotion,stride=meta.strideDistance,step=stride/10,direction=meta.direction
  let best=0,error=Infinity
  for(let i=0;i<10;i++){
   if(meta.contacts[i].foot!==anchor.foot)continue
   const start=i<5?0:5,desired=(anchor.worldX-f.x)*f.facing
   const phase=Math.max(i*step,Math.min((i+1)*step-.000001,start*step+(meta.contacts[start].x-desired)/direction))
   const p=walkSelection(f,art.animations[clip],meta as WalkMetadata,phase*direction,clip)!
   const difference=Math.abs(p.contact!.worldX-anchor.worldX)
   if(difference<error){error=difference;best=phase}
  }
  return best
 }
 sample(f:PilotFighter,tick:number,raw:SpriteSelection,frozen=false):SpriteSelection{
  let old=this.states.get(f)
  if(old&&(tick<old.tick||old.facing!==f.facing||Math.abs(f.x-old.x)>16))old=undefined
  if(old?.tick===tick)return old.pose
  const dt=old&&!frozen&&!old.frozen?Math.max(0,tick-old.tick):0
  const safe=grounded(f)&&f.hp>0&&!f.reaction&&!f.stun&&!f.blockStun&&!f.knockdown&&!f.landing&&!f.specialLanding&&!f.climbing&&!f.inactive&&f.grabbedBy===null&&!f.clinchMotion&&!f.throwMotion&&!f.descentMotion
  const rest=f.crouching?feet.crouch[0].rear!.x:restX
  let mode:Mode='other',pose=raw,entry=0,shift=0,distance=0,age=0,anchor:Anchor|undefined,from:SpriteSelection|undefined
  const a=f.attack,m=a?moveFor(f,a.move):null
  const supportedAttack=!!a&&!!feet[raw.clip]&&!neutral(raw)&&!walking(raw)
  if(safe&&supportedAttack){
   mode=a!.frame<m!.startup?'startup':a!.frame<m!.startup+m!.active?'active':'recovery'
   const continuing=old?.move===a!.move&&a!.frame>=old.attackFrame&&['startup','active','recovery'].includes(old.mode)
   if(mode==='startup'){
    entry=continuing?old!.entry:old?this.match(old.pose,raw.clip):0
    // First two cells are the guarded load, never the contact or a neutral delay.
    entry=Math.min(1,entry)
    const last=raw.clip.startsWith('fireball')?4:3
    const frame=entry+Math.min(last-entry,Math.floor(a!.frame/m!.startup*(last-entry+1)))
    const source=feet[raw.clip][entry],prior=old?this.anchor({...f,x:old.x},old.pose):undefined
    const sole=prior?source[prior.foot]:undefined
    shift=continuing?old!.shift:sole&&prior?limit((prior.worldX-f.x)*f.facing-sole.x):0
    pose={...raw,frame,offsetX:shift*(1-smooth(a!.frame/Math.max(1,m!.startup-1))),offsetY:0}
   }else if(mode==='recovery'&&raw.frame>=8){
    // The final guard drawings share a rest origin; planted strike frames remain exact.
    const sole=feet[raw.clip][raw.frame].rear
    if(sole)pose={...raw,offsetX:limit(rest-sole.x)*((raw.frame-7)/2),offsetY:0}
   }
   // Active cells, including their first hitstop sample, are returned untouched.
  }else if(safe&&!a&&walking(raw)){
   mode='walk'
   const same=old?.mode==='walk'&&old.pose.clip===raw.clip
   anchor=old?this.anchor({...f,x:old.x},old.pose):undefined
   distance=same?old!.distance+Math.abs(f.x-old!.x):this.walkEntry(f,raw.clip as 'walk'|'walk-back',anchor)
   const meta=art.review.clips[raw.clip as 'walk'|'walk-back'].locomotion
   pose=walkSelection(f,art.animations[raw.clip as 'walk'|'walk-back'],meta as WalkMetadata,distance*meta.direction,raw.clip)!
   // Some forward/retreat plants have different stance widths. Retain a bounded
   // whole-pose origin for this walking run instead of snapping the planted shoe.
   shift=same?old!.shift:anchor?limit((anchor.worldX-pose.contact!.worldX)*f.facing,walkEntryLimit):0
   pose={...pose,offsetX:pose.offsetX+shift,contact:{...pose.contact!,worldX:pose.contact!.worldX+f.facing*shift}}
  }else if(safe&&!a&&raw.clip==='crouch-transition'){
   // Register the stance change to the outgoing planted foot. This is drawn
   // motion only: attacks, movement and guard remain immediate in the core.
   anchor=old?this.anchor({...f,x:old.x},old.pose):undefined
   const foot=anchor?.foot??'rear',sole=feet[raw.clip][raw.frame][foot]
   if(sole){
    pose={...raw,offsetX:anchor?limit((anchor.worldX-f.x)*f.facing-sole.x):0,offsetY:-sole.y}
    pose.contact=this.anchor(f,pose,foot)
   }
  }else if(safe&&!a&&neutral(raw)){
   mode='neutral'
   const same=old?.mode==='neutral'&&(old.from||neutral(old.pose))
   const targetChanged=same&&old!.pose.clip!==raw.clip&&!old!.from
   entry=same&&!targetChanged?old!.entry:old?this.match(old.pose,raw.clip):4
   age=same&&!targetChanged?old!.age+dt:0
   anchor=same&&!targetChanged?old!.anchor:old?this.anchor({...f,x:old.x},old.pose):undefined
   from=same&&!targetChanged?old!.from:old&&['walk','recovery'].includes(old.mode)?old.pose:undefined
   if(from&&age<2){pose=from}
   else{
    from=undefined
    const frame=(entry+Math.floor(Math.max(0,age-2)/7.2))%10,soles=feet[raw.clip][frame]
    const origin=rest-soles.rear!.x,foot=anchor?.foot??'rear',sole=soles[foot]??soles.rear!
    // Origin calibration removes the 10–12px lateral shift within the breathing sheets.
    // Continuity adds at most the same 12px allowance already used by locomotion.
    const desired=anchor?(anchor.worldX-f.x)*f.facing:rest
    const extra=limit(desired-(sole.x+origin))
    pose={clip:raw.clip,frame,offsetX:origin+extra,offsetY:-sole.y}
    anchor=this.anchor(f,pose,foot);pose.contact=anchor
   }
  }
  this.states.set(f,{tick,x:f.x,facing:f.facing,pose,mode,frozen,age,distance,entry,shift,anchor,from,move:a?.move,attackFrame:a?.frame??-1})
  return pose
 }
}
