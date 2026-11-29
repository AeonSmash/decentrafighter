import art from './art/ontherise-grapple.json'
import {grappleArt} from './grapple-art'
import {throwArt} from './paired-throw-art'
import {RISE_GRAPPLE,riseThrowPose,riseClinchStrikePose,riseAssistPose} from '../vendor/ruwa/src/combat/ontherise-grapple'
import {isThrow,moveFor,type CombatState} from '../vendor/ruwa/src/combat/runtime'
import type {PartnerPose} from './ontherise-partner'
export const riseGrappleArt=art
type HeroClip='clinch'|'throw'
type Cell=(typeof art.clips.clinch)[number]
type Receiver=(typeof throwArt.characters['curtain-rigger']['frames'])[number]
export interface RiseGrappleView {
 clip:HeroClip;frame:Cell;facing:1|-1;partner?:PartnerPose
 enemy?:{x:number;y:number;facing:1|-1;frame:Receiver;front:boolean}
 contact?:{x:number;y:number};hypnosis?:{x:number;y:number;age:number}
}
const ease=(n:number)=>{const t=Math.max(0,Math.min(1,n));return t*t*(3-2*t)}
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
function arc(from:{x:number;y:number},to:{x:number;y:number},t:number,h=18){const u=ease(t);return {x:mix(from.x,to.x,u),y:mix(from.y,to.y,u)+Math.sin(Math.PI*Math.max(0,Math.min(1,t)))*h}}
export function riseGrappleView(s:CombatState):RiseGrappleView|undefined{
 const a=s.fighters[0],g=s.grab?.attacker===a.id?s.grab:null,b=s.fighters.find(f=>f.id===(g?.target??s.fighters[1]?.id))
 if(a.grappleStyle!=='ontherise'||!b)return
 const attack=a.attack,dir=attack?.facing??a.facing,style=b.grappleStyle as keyof typeof throwArt.characters
 if(!throwArt.characters[style])return
 // Fatal contacts release the simulation pair immediately. Keep their visible
 // receipt pose for the shared freeze, then let ordinary release/KO recover.
 if(!g&&a.clinchMotion&&b.hp<=0&&(s.hitStop>0||b.impact?.age===0)){
  const hit=s.events.find(ev=>ev.id===b.impact?.id)
  if(hit?.clinch){
   const assist=hit.strike===2,frame=art.clips.clinch[assist?7:4],bodyX=style==='counterweight-rigger'?-4:style==='midnight-marionette'?11:6
   const rx=a.x+dir*(art.clips.clinch[4].grip[0]+bodyX),y=a.y+(style==='midnight-marionette'?114:109)
   const mount={x:a.x+dir*frame.back[0],y:a.y+frame.back[1]}
   return {clip:'clinch',frame,facing:dir,enemy:{x:rx,y:b.y,facing:-dir as 1|-1,frame:grappleArt[style].frames[assist?6:5] as Receiver,front:false},
    partner:assist?{x:rx+dir*30,y:y+3,frame:0,grappleClip:'assist',grapplePose:4,front:true,mounted:false,facing:-dir as 1|-1}:{...mount,frame:0,front:false,mounted:true,facing:-dir as 1|-1},
    contact:assist?{x:rx+dir*12,y}:{x:a.x+dir*37,y:a.y+75}}
  }
 }
 const m=a.clinchMotion,turn=g?.interactive?.turn,strike=g?.interactive?.strike
 const age=strike?.age??0,assist=!!strike&&((g?.hits??0)-(age>=12?1:0)===1)
 let clip:HeroClip='clinch',pose=0
 if(turn){clip='throw';pose=turn.frame<6?2:3}
 else if(m){pose=m.frame>=144?m.frame<152?8:9:strike?assist?7:riseClinchStrikePose(strike.age):g?.interactive&&g.interactive.age>4?7:1}
 else if(attack&&isThrow(attack.move)){
  if(a.throwMotion){clip='throw';pose=attack.confirmed?Math.min(9,7+Math.floor((attack.frame-15)/8)):riseThrowPose(a.throwMotion.frame)}
  else pose=attack.frame<6?0:attack.frame<15?1:attack.frame<23?8:9
 }else return
 const frame=art.clips[clip][pose],out:RiseGrappleView={clip,frame,facing:dir}
 const mount={x:a.x+dir*frame.back[0],y:a.y+frame.back[1]}
 const mounted:PartnerPose={...mount,frame:0,front:frame.backToAudience,mounted:true,facing:-(dir*frame.bodyFacing) as 1|-1}
 out.partner=m&&m.frame>=144?undefined:mounted
 if(g?.clinch){
  if(turn){
   out.enemy={x:b.x,y:b.y,facing:-g.facing as 1|-1,frame:throwArt.characters[style].frames[8],front:false};return out
  }
  const impact=!!strike&&age>=12&&age<20
  const receive=(impact?grappleArt[style].frames[assist?6:5]:grappleArt[style].frames[strike&&age>=20?7:0]) as Receiver
  const bodyX=style==='counterweight-rigger'?-4:style==='midnight-marionette'?11:6
  const gap=art.clips.clinch[4].grip[0]+bodyX
  const blend=ease((g.interactive?.age??g.frame)/12)
  const rx=mix(g.startX,a.x+dir*gap,blend)
  out.enemy={x:rx,y:b.y,facing:-dir as 1|-1,frame:receive,front:false}
  const headY=style==='midnight-marionette'?114:109
  const target={x:rx+dir*12,y:b.y+headY}
  if(assist){
   // Join from the far side of the captive, keeping OTR's punching silhouette clear.
   const contact={x:target.x+dir*18,y:target.y+3}
   const p=age<=12?arc(mount,contact,age/12,20):age<=15?contact:arc(contact,mount,(age-15)/11,24)
   out.partner={...p,frame:0,grappleClip:'assist',grapplePose:riseAssistPose(age),front:true,mounted:age===26,facing:-dir as 1|-1}
   if(age>=12&&age<=15)out.contact=target
  }else if(impact)out.contact={x:a.x+dir*frame.grip[0],y:a.y+frame.grip[1]}
  if((g.interactive?.age??0)<12)out.hypnosis={x:target.x,y:target.y,age:g.interactive?.age??0}
 }
 if(a.throwMotion&&attack){
  const recovery=attack.confirmed?attack.frame-moveFor(a,attack.move).startup-moveFor(a,attack.move).active:0
  const t=attack.confirmed?RISE_GRAPPLE.throwTicks:a.throwMotion.frame
  const end=g?.endX??b.x
  if(g&&!g.clinch){
   const ri=t<6?8:t<12?9:t<28?10:t<36?11:t<54?12:13
   const rf=throwArt.characters[style].frames[ri],rd=-dir as 1|-1
   let x:number,y:number
   if(t<RISE_GRAPPLE.releaseTick){
    const hand=frame.grip,u=ease(t/6);x=mix(g.startX,a.x+dir*hand[0]-rd*rf.grip.x,u);y=Math.max(0,a.y+hand[1]-rf.grip.y)*u
   }else{
    const release=art.clips.throw[4].grip,r=throwArt.characters[style].frames[11],u=(t-36)/24
    const x0=a.x+dir*release[0]-rd*r.grip.x,y0=Math.max(0,a.y+release[1]-r.grip.y)
    x=mix(x0,end,ease(u));y=a.y+y0*(1-u)+Math.sin(Math.PI*u)*30
   }
   out.enemy={x,y,facing:rd,frame:rf,front:t>=36}
  }
  const slam={x:end+dir*28,y:a.y+43}
  let p:{x:number;y:number}
  if(attack.confirmed)p=arc(slam,mount,recovery/24,38)
  else if(t<10)p=mount
  else if(t<30)p=arc(mount,{x:a.x+dir*18,y:a.y+154},(t-10)/20,16)
  else p=arc({x:a.x+dir*18,y:a.y+154},slam,(t-30)/30,12)
  const pp=attack.confirmed?recovery<5?5:recovery<10?6:recovery<16?7:recovery<24?8:9:t<6?0:t<10?1:t<20?2:t<30?3:t<48?4:5
  out.partner={...p,frame:0,grappleClip:'throw-assist',grapplePose:pp,front:true,mounted:t<10||attack.confirmed&&recovery>=24,facing:attack.confirmed&&recovery>8?dir:-dir as 1|-1}
  if(attack.confirmed&&recovery===0)out.contact={x:end,y:a.y+12}
 }
 return out
}
