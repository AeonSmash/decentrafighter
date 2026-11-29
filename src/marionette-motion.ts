import {castReaction} from './cast-reaction'
import {enemyTaunting} from './enemy-intro'
import manifest from './art/marionette-fight.json'
import type {ThroneDuel} from './throne-duel'
import type {CastSpriteClip,CastSpriteFrame} from './cast-sprites'
export const marionetteClips:Record<string,CastSpriteClip>=manifest.animations
export function marionetteFrame(clip:string,tick:number):CastSpriteFrame{
 const c=marionetteClips[clip];let t=c.loop?Math.max(0,tick)%c.duration:Math.min(c.duration-1,Math.max(0,tick))
 for(const f of c.frames){if(t<f.ticks)return f;t-=f.ticks}return c.frames.at(-1)!
}
export function marionetteMotion(d:ThroneDuel,walkTick:number){
 const f=d.combat.fighters[1],ai=d.director,age=(f.impact?.age??0)+d.finishTicks
 const recovery=castReaction(d,42)
 let clip='Idle',tick=walkTick
 if(recovery){clip=recovery.clip;tick=recovery.tick}
 else if(f.impact?.blocked&&f.blockStun){clip=f.crouching?'Block_Low':'Block';tick=age}
 else if(f.impact&&(f.stun||f.knockdown||f.hp<=0)&&age<20){clip=f.impact.zone==='body'?'Hit_Body':f.impact.zone==='head'?'Hit_Head':'Hit_Launch';tick=age}
 else if(f.hp<=0){clip='Defeat';tick=d.finishTicks}
 else if(d.phase==='defeat'||d.phase==='reveal'){clip='Idle';tick=d.revealTicks}
 else if(f.knockdown){clip=f.knockdown<14?'Get_Up':'Defeat';tick=f.knockdown<14?(14-f.knockdown)*3:30}
 else if(f.stun){clip='Hit_Body';tick=age}
 else if(enemyTaunting(d)){clip='Tell_Cut';tick=Math.min(30,d.intro!.tauntTick/3)}
 else if(f.attack){clip=f.attack.move==='conductor-hp'?'Cut':f.attack.move==='stage-slam-hp'?'Slam':'Scythe';tick=f.attack.frame}
 else if(ai.stage==='tell'){clip=ai.move==='conductor-cut'?'Tell_Cut':ai.move==='stage-slam'?'Tell_Slam':'Tell_Scythe';tick=(ai.move==='stage-slam'?72:ai.move==='conductor-cut'?42:48)-ai.ticks}
 else if(f.guarding&&Math.abs(f.vx)<.01){clip=f.crouching?'Guard_Low':'Guard'}
 else if(Math.abs(f.vx)>.01)clip=f.vx*f.facing<0?'Walk_Back':'Walk'
 return {clip,tick,frame:marionetteFrame(clip,tick),facing:f.attack?.facing??((f.stun||f.blockStun||f.knockdown||f.hp<=0)?f.impact?.facing:undefined)??f.facing,frozen:d.paused||d.combat.hitStop>0,impactId:f.impact?.id,transitioning:false}
}
