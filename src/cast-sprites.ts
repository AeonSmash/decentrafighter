import {descentFrame,descentArt} from './descent-art'
import {NeutralLoop} from './neutral-loop'
import {grappleArt,grappleFrame} from './grapple-art'
import {throwArt,throwFrame} from './paired-throw-art'
import {marionetteMotion,marionetteClips} from './marionette-motion'
import {counterweightMotion,counterweightClips} from './counterweight-motion'
import manifest from './art/marionette-sprites.json'
import {curtainMotion,type CurtainClip} from './cast-motion'
import type {ThroneDuel} from './throne-duel'
export type SpriteCharacter=keyof typeof manifest.characters
export interface CastSpriteFrame {sheet:string;x:number;y:number;w:number;h:number;pose:number;ticks:number}
export interface CastSpriteClip {loop:boolean;duration:number;frames:CastSpriteFrame[]}
export const castSprites=manifest
export const fightSpriteSheets=()=>[...new Set([
 ...['curtain-rigger','counterweight-rigger','midnight-marionette'].flatMap(id=>descentArt[id as keyof typeof descentArt].frames.map(f=>f.sheet)),
 ...['curtain-rigger','counterweight-rigger','midnight-marionette'].flatMap(id=>grappleArt[id as keyof typeof grappleArt].frames.map(f=>f.sheet)),
 ...[...Object.values(spriteClips('curtain-rigger')),...Object.values(counterweightClips),...Object.values(marionetteClips)].flatMap(c=>c.frames.map(f=>f.sheet)),
 ...['curtain-rigger','counterweight-rigger','midnight-marionette'].flatMap(id=>throwArt.characters[id as keyof typeof throwArt.characters].frames.map(f=>f.sheet))
])]
export function spriteClips(id:SpriteCharacter):Record<string,CastSpriteClip>{return manifest.characters[id].animations}
export function sampleCastSprite(id:SpriteCharacter,clip:string,tick:number):CastSpriteFrame{
 const animation=spriteClips(id)[clip]
 if(!animation)throw new Error(`Missing sprite clip ${id}/${clip}`)
 let remaining=animation.loop?Math.max(0,tick)%animation.duration:Math.min(Math.max(0,tick),animation.duration-1)
 for(const f of animation.frames){if(remaining<f.ticks)return f;remaining-=f.ticks}
 return animation.frames[animation.frames.length-1]
}
export class CurtainSpriteSelector {
 private timePose:ReturnType<CurtainSpriteSelector['sampleMoving']>|undefined
 private timeCombat?:ThroneDuel['combat'];private timeEncounter=0
 private neutralLoop=new NeutralLoop()
 private wasPaired=false
 private heavyEncounter=0
 private heavyTick=0;private heavyFrame=-1;private heavyDuel:ThroneDuel|null=null;private heavyPrevious:ReturnType<typeof counterweightMotion>|null=null
 private previous:{clip:string;frame:CastSpriteFrame;impactId?:number}|null=null
 private duel:ThroneDuel|null=null
 private lastTick=0
 private age=0
 private bridge:{frame:CastSpriteFrame;ticks:number}[]=[]
 private walkingPhase=27
 private frame(clip:string,tick:number){return sampleCastSprite('curtain-rigger',clip,tick)}
 private ready(){return this.frame('Jab',17)}
 private plan(from:string,to:CurtainClip,previous:CastSpriteFrame){
  const pose=(clip:string,tick:number,ticks=2)=>({frame:this.frame(clip,tick),ticks})
  const ready={frame:this.ready(),ticks:2}
  const walking=(clip:string)=>clip==='Walk'||clip==='Walk_Back'
  const high=pose('Jab',11),low=pose('Tell_Sweep',10)
  // Only uncommitted presentation is bridged. Attacks and reactions always win.
  if(!['Idle','Guard','Guard_Low','Walk','Walk_Back','Tell_Jab','Tell_Sweep','Tell_Lunge'].includes(to))return []
  if(walking(from)&&walking(to))return []
  const release=previous.pose===ready.frame.pose?[ready]:from==='Guard_Low'?[low,ready]:from==='Guard'||from==='Block'?[high,ready]:[ready]
  if(walking(to))return [...release,pose('Walk',27)]
  if(walking(from)){
   const phases=spriteClips('curtain-rigger').Walk.frames
   const index=phases.findIndex(f=>f.pose===previous.pose)
   const planted=pose('Walk',index>=0&&index<4?0:27)
   return [planted,ready,...(to==='Guard'?[high]:to==='Guard_Low'?[low]:[])]
  }
  if(to.startsWith('Tell_'))return release
  if(from==='Tell_Sweep')return [pose('Tell_Sweep',18),low,ready,...(to==='Guard'?[high]:[])]
  if(from==='Tell_Lunge')return [pose('Lunge',31),ready,...(to==='Guard'?[high]:[])]
  if(to==='Guard')return from==='Guard_Low'?[low,ready,high]:[ready,high]
  if(to==='Guard_Low')return [...release,low]
  if(to==='Idle')return release
  return []
 }
 sample(duel:ThroneDuel):ReturnType<CurtainSpriteSelector['sampleMoving']>{
  if(this.timeCombat!==duel.combat||this.timeEncounter!==duel.encounter){this.timeCombat=duel.combat;this.timeEncounter=duel.encounter;this.timePose=undefined}
  if(duel.combat.fighters[1].timeFrozen&&this.timePose)return {...this.timePose,frozen:true}
  const result=this.sampleMoving(duel);this.timePose=result;return result
 }
 private sampleMoving(duel:ThroneDuel){
  const actor=duel.combat.fighters[1],paired=descentFrame(actor)??grappleFrame(actor)??(duel.enemyThrow?.stage==='tell'&&actor.grappleStyle?throwArt.characters[actor.grappleStyle as keyof typeof throwArt.characters].frames[16]:throwFrame(actor))
  if(paired){this.wasPaired=true;return {clip:'Paired_Throw',frame:paired,facing:actor.attack?.facing??actor.reaction?.facing??actor.facing,frozen:duel.paused||duel.combat.hitStop>0,transitioning:false,impactId:actor.impact?.id}}
  if(this.wasPaired){this.neutralLoop=new NeutralLoop();this.wasPaired=false;this.previous=null;this.bridge=[];this.age=0;this.lastTick=duel.combat.frame;this.heavyPrevious=null;this.heavyFrame=-1;this.heavyTick=0}

  if(duel.encounter>=2){
   if(this.heavyDuel!==duel||this.heavyEncounter!==duel.encounter){this.heavyEncounter=duel.encounter;this.neutralLoop=new NeutralLoop();this.heavyDuel=duel;this.heavyTick=0;this.heavyFrame=-1;this.heavyPrevious=null}
   if(this.heavyFrame!==duel.combat.frame&&!duel.paused&&duel.combat.hitStop===0)this.heavyTick++
   this.heavyFrame=duel.combat.frame
   const result=(duel.encounter===3?marionetteMotion:counterweightMotion)(duel,this.heavyTick),old=this.heavyPrevious
   result.frame=this.neutralLoop.sample(result.clip,this.heavyTick,result.facing,result.frozen,duel.encounter===3?marionetteClips:counterweightClips,result.frame)
   if(result.frozen&&old&&old.clip===result.clip&&old.impactId===result.impactId)result.frame=old.frame
   this.heavyPrevious=result;return result
  }

  // Render calls may repeat between fixed ticks. Retry/new rounds never inherit a bridge.
  if(this.duel!==duel){this.duel=duel;this.previous=null;this.age=0;this.bridge=[];this.lastTick=duel.combat.frame}
  const motion=curtainMotion(duel)
  const elapsed=Math.max(0,duel.combat.frame-this.lastTick);this.lastTick=duel.combat.frame
  const changed=this.previous?.clip!==motion.clip||this.previous?.impactId!==motion.impactId
  if(changed){
   this.bridge=this.previous?this.plan(this.previous.clip,motion.clip,this.previous.frame):[]
   this.age=0;this.walkingPhase=motion.clip==='Walk_Back'?4:27
   if(this.previous&&['Walk','Walk_Back'].includes(this.previous.clip)&&['Walk','Walk_Back'].includes(motion.clip)){
    let phase=0
    for(const frame of spriteClips('curtain-rigger')[motion.clip].frames){if(frame.pose===this.previous.frame.pose){this.walkingPhase=phase;break}phase+=frame.ticks}
   }
  }else if(!motion.frozen)this.age+=elapsed
  let frame=this.frame(motion.clip,motion.frame)
  const bridgeDuration=this.bridge.reduce((sum,p)=>sum+p.ticks,0)
  if(motion.clip==='Walk'||motion.clip==='Walk_Back')frame=this.frame(motion.clip,this.walkingPhase+Math.max(0,this.age-bridgeDuration))
  // Attack tails already finish in this stance; recover stays readable and punishable.
  if(motion.clip==='Idle'&&duel.phase==='fighting')frame=this.ready()
  // Matching ready-guard artwork connects to the attack tails. The raised mask-covering
  // Guard drawing remains the immediate Block reaction, not a neutral posture switch.
  if(motion.clip==='Guard')frame=this.frame('Jab',Math.max(0,this.age-bridgeDuration)%60<30?11:17)
  if(motion.clip==='Guard_Low')frame=this.frame(motion.clip,Math.max(0,this.age-bridgeDuration))
  let t=this.age
  for(const p of this.bridge){if(t<p.ticks){frame=p.frame;break}t-=p.ticks}
  if(motion.frozen&&!changed&&this.previous)frame=this.previous.frame
  this.previous={clip:motion.clip,frame,impactId:motion.impactId}
  return {...motion,frame,transitioning:this.age<bridgeDuration}
 }
}
