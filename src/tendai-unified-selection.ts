import {grounded,isThrow,moveFor,type PilotFighter} from '../vendor/ruwa/src/combat/runtime'
import {specialMotionsFor,tendaiSpecialPose} from '../vendor/ruwa/src/pilot/special-motion'
import {CLINCH_HITS} from '../vendor/ruwa/src/combat/clinch'
import {walkSelection,type SpriteSelection,type WalkMetadata} from '../vendor/ruwa/src/pilot/sprite-timing'
import manifest from './art/tendai-unified.json'

export function unifiedPairedPose(f:PilotFighter):SpriteSelection|null{
 const at=(age:number,duration:number)=>Math.max(0,Math.min(9,Math.floor(age/Math.max(1,duration)*10)))
 let clip='',frame=0
 if(f.descentMotion){clip=f.descentMotion.role==='attacker'?'descent-attack':'descent-target';const t=f.descentMotion.frame;frame=t<12?0:t<16?1:t<28?2:t<32?3:t<44?4:t<50?5:t<68?6:t<74?7:t<106?8:9}
 else if(f.clinchMotion){
  clip=f.clinchMotion.role==='holder'?'grapple-holder':'grapple-target';const t=f.clinchMotion.frame,hit=CLINCH_HITS.filter(h=>t>=h).length-1
  const age=hit>=0?t-CLINCH_HITS[hit]:Infinity,target=f.clinchMotion.role==='target'
  if(t>=144)frame=Math.min(9,7+Math.floor((t-144)/16*3))
  else if(age<(target?8:4))frame=2+hit*2
  else if(age<(target?14:10))frame=target?3+hit*2:1+hit*2
  else {const next=CLINCH_HITS.findIndex(h=>h>t);frame=!target&&next>=0&&CLINCH_HITS[next]-t<=12?next*2+1:0}
 }else if(f.grabbedBy!==null&&f.caughtMotion){const c=f.caughtMotion;clip=c.style==='curtain-rigger'?'receive-reap':c.style==='counterweight-rigger'?'receive-hoist':c.style==='midnight-marionette'?'receive-strings':'grabbed-thrown';frame=at(c.progress,1)}
 else if(f.attack&&isThrow(f.attack.move)){const a=f.attack,m=moveFor(f,a.move);if(!f.throwMotion){clip='grab-attempt';frame=at(a.frame,m.startup+m.active+m.recovery)}else if(a.confirmed){clip='kip-up';frame=at(a.frame-m.startup-m.active,m.recovery)}else{clip='sacrifice-throw';frame=at(f.throwMotion.frame,f.throwMotion.duration)}}
 return clip?{clip,frame,offsetX:0,offsetY:0}:null
}

/** Ten-frame choreography. Combat owns contacts, hitstop and displacement. */
export class TendaiUnifiedSelection {
 private states=new WeakMap<PilotFighter,{tick:number;clip:string;age:number;distance:number;x:number;pose:SpriteSelection;impact:number}>()
 sample(f:PilotFighter,tick:number,legacy:SpriteSelection,frozen=false):SpriteSelection{
  const old=this.states.get(f),impact=f.impact?.id??-1
  if(old?.tick===tick)return old.pose
  const paired=unifiedPairedPose(f)
  if(paired){this.states.set(f,{tick,clip:paired.clip,age:0,distance:0,x:f.x,pose:paired,impact});return paired}
  // A new active/contact key must be selected on the first frozen tick.
  // Authoritative attack/reaction clocks already stop during hitstop.
  const dt=old&&!frozen?Math.max(0,tick-old.tick):0
  let clip=legacy.clip,frame:number|undefined
  const at=(age:number,duration:number,first=0,last=9)=>Math.max(first,Math.min(last,first+Math.floor(Math.max(0,age)/Math.max(1,duration)*(last-first+1))))
  if(f.reaction||f.stun||f.knockdown){
   const r=f.reaction
   if(!grounded(f)){clip='hurt-air';frame=at(r?.age??f.impact?.age??0,30,0,6)}
   else if(f.knockdown||r?.kind==='knockdown'){
    if(f.knockdown>0&&f.knockdown<14&&f.hp>0){clip='getup';frame=at(14-f.knockdown,14)}
    else if((r?.groundAge??0)<10){clip='floor-impact';frame=at(r?.groundAge??0,10)}
    else {clip=f.hp>0?'downed':'defeat';frame=f.hp>0?at((r?.groundAge??10)-10,10):9}
   }else {clip=f.impact?.zone==='body'?'hurt-heavy':'hurt';const age=r?.age??f.impact?.age??0;frame=age<4?0:at(age-4,Math.max(1,age+f.stun-5),1,9)}
  }else if(f.blockStun){clip=f.crouching?'block-low':'block-high';const duration=f.blockReaction?.duration??18;frame=at(duration-f.blockStun,duration,f.crouching?0:3,9)}
  else if(f.attack||f.specialLanding&&f.landing){
   const special=tendaiSpecialPose(f),a=f.attack
   if(special){
    const id=a?.move??f.specialLanding!.move,profile=specialMotionsFor(f)[id],p=profile.frames[special.frame]
    clip=profile.artClip??id
    if(id.startsWith('uppercut')){
     if(p.strike!==undefined)frame=clip==='phoenix-rise'?[2,4,6,6][Math.min(3,p.strike)]:[2,4,6][Math.min(2,p.strike)]
     else if(profile.phaseFrames.startup.includes(special.frame))frame=at(profile.phaseFrames.startup.indexOf(special.frame),profile.phaseFrames.startup.length,0,1)
     else if(profile.phaseFrames.active.includes(special.frame)){
      const prior=profile.frames.slice(0,special.frame).filter(x=>x.strike!==undefined).at(-1)?.strike??0
      frame=clip==='phoenix-rise'?(prior===0?3:5):Math.min(7,3+prior*2)
     }else frame=!grounded(f)?7:f.landing?8:9
    }else{
     const contact=id.startsWith('fireball')?5:4,phase=profile.phaseFrames
     frame=phase.active.includes(special.frame)?contact:phase.startup.includes(special.frame)?at(phase.startup.indexOf(special.frame),phase.startup.length,0,contact-1):at(phase.recovery.indexOf(special.frame),phase.recovery.length,contact+1,9)
    }
   }else if(a){const m=moveFor(f,a.move);frame=a.frame<m.startup?at(a.frame,m.startup,0,3):a.frame<m.startup+m.active?4:at(a.frame-m.startup-m.active,m.recovery,5,9)}
  }
  // The current ten-frame transition selectors already own reversible progress.
  // Re-timing them here used to restart crouch/turn poses at every interruption.
  if(frame===undefined&&['turn','crouch-transition'].includes(clip))frame=legacy.frame
  if(frame===undefined&&!f.attack&&f.landing&&grounded(f)){
   clip=f.specialLanding?'landing-committed':'landing'
   const duration=f.specialLanding?.duration??f.landingDuration??3
   frame=at(duration-f.landing,duration,2,9)
  }
  // Finish the drawn landing settle only while neutral. Combat recovery has
  // already ended: a new step, crouch, jump or strike replaces it immediately.
  if(frame===undefined&&old&&['landing','landing-committed'].includes(old.clip)&&old.pose.frame<9&&
    ['idle','guard'].includes(clip)&&grounded(f)&&!f.attack&&!f.crouching){
   clip=old.clip;frame=Math.min(9,old.pose.frame+(dt>0?1:0))
  }
  const age=old?.clip===clip?old.age+dt:0
  let distance=old?.clip===clip?old.distance+Math.abs(f.x-old.x):0
  if(old?.clip!==clip&&old?.pose.contact&&(clip==='walk'||clip==='walk-back')){
   const meta=manifest.review.clips[clip].locomotion
   const same=meta.contacts.map((c,i)=>({c,i})).filter(({c})=>c.foot===old.pose.contact!.foot)
   const support=(old.pose.contact.worldX-f.x)*f.facing
   const start=same.sort((a,b)=>Math.abs(a.c.x-support)-Math.abs(b.c.x-support))[0]
   distance=start.i/10*meta.strideDistance+1e-6
  }
  let walking:SpriteSelection|null=null
  if(frame===undefined){
   if(clip==='walk'||clip==='walk-back'){
    const meta=manifest.review.clips[clip].locomotion as WalkMetadata
    walking=walkSelection(f,manifest.animations[clip],meta,distance*meta.direction!,clip);frame=walking?.frame??0
   }
   else if(clip==='jump')frame=f.vy>180?4:f.vy< -180?6:5
   else if(clip==='turn'||clip==='crouch-transition'){
    frame=at(age,10);if(clip==='crouch-transition'&&!f.crouching)frame=9-frame
   }else if(clip==='landing'||clip==='landing-committed')frame=at(age,Math.max(1,age+f.landing),2,9)
   else if(clip==='defeat')frame=9
   else {const c=manifest.animations[clip as keyof typeof manifest.animations];const duration=c?.durationMs??1000;frame=c?.loop?Math.floor((age*1000/60%duration)/duration*10):at(age,duration*60/1000)}
  }
  const pose=walking??{clip,frame:Math.max(0,Math.min(9,frame)),offsetX:0,offsetY:0}
  this.states.set(f,{tick,clip,age,distance,x:f.x,pose,impact});return pose
 }
}
