import {castReaction} from './cast-reaction'
import {enemyTaunting} from './enemy-intro'
import {duelRigger,riggerWindupTicks,type ThroneDuel} from './throne-duel'
export const CAST_METRES_TO_COMBAT=112/3
export const CURTAIN_CLIPS=['Idle','Guard','Guard_Low','Walk','Walk_Back','Tell_Jab','Tell_Sweep','Tell_Lunge','Jab','Sweep','Lunge','Hit','Block','Defeat','Get_Up','Taunt'] as const
export type CurtainClip=typeof CURTAIN_CLIPS[number]|'Hit_Body'|'Hit_Head'|'Hit_Launch'|'Block_Low'|'Block_Release'|'Block_Low_Release'
export interface CastPose {clip:CurtainClip;frame:number;loop:boolean;facing:1|-1;frozen:boolean;impactId?:number}
/** Visual state only: never changes contacts, timing, input, HP, or AI. */
export function curtainMotion(d:ThroneDuel):CastPose{
 const f=duelRigger(d),ai=d.director,facing=f.attack?.facing??f.reaction?.facing??f.facing
 const result=(clip:CurtainClip,frame:number,loop=false):CastPose=>({clip,frame:Math.max(0,frame),loop,facing,impactId:f.impact?.id,frozen:d.paused||d.combat.hitStop>0})
 // A fresh impact is already a recoil pose at age zero; training presentation
 // does not create the hero's gameplay reaction object, so use the hit receipt.
 const recovery=castReaction(d,60)
 if(recovery){const hit=result(recovery.clip as CurtainClip,recovery.tick);hit.facing=recovery.facing;return hit}
 const impactAge=(f.impact?.age??0)+d.finishTicks
 if(f.impact?.blocked&&f.blockStun){const block=result('Block',impactAge);block.facing=f.impact.facing;return block}
 if(f.impact&&(f.stun||f.knockdown||f.hp<=0)&&impactAge<20){
  const hit=result(f.impact.zone==='body'?'Hit_Body':f.impact.zone==='head'?'Hit_Head':'Hit_Launch',impactAge)
  hit.facing=f.impact.facing;return hit
 }
 if(f.hp<=0)return result('Defeat',Math.min(72,d.finishTicks))
 if(d.phase==='defeat')return result('Taunt',Math.min(120,d.finishTicks))
 if(f.knockdown)return f.knockdown<14?result('Get_Up',(14-f.knockdown)*60/14):result('Defeat',Math.min(72,(f.reaction?.age??f.impact?.age??0)*3))
 if(f.stun&&f.reaction)return result('Hit',Math.min(24,f.reaction.age*24/Math.max(1,f.reaction.duration)))
 if(f.blockStun)return result('Block',Math.max(0,18-f.blockStun))
 // Reuse whole registered lunge poses for a stationary string release.
 // The extended release key starts on the projectile's actual spawn frame.
 if(f.attack?.move==='fireball-lp'){const t=f.attack.frame;return result('Lunge',t<10?t*11/10:t===10?11:19+(t-11)*29/20)}
 if(enemyTaunting(d))return result('Taunt',d.intro!.tauntTick)
 if(f.attack)return result(f.attack.move==='low-hk'?'Sweep':f.attack.move==='palm-hp'?'Lunge':'Jab',f.attack.frame)
 if(ai.stage==='tell'&&ai.move==='thread-shot'&&f.guarding)return result('Block',0)
 if(ai.stage==='tell'&&ai.move==='jab'&&Math.abs(f.vx)>.01)return result('Walk',d.combat.frame,true)
 if(ai.stage==='tell'){const duration=riggerWindupTicks(d),clip=ai.move==='sweep'?'Tell_Sweep':ai.move==='jab'?'Tell_Jab':'Tell_Lunge';return result(clip,(duration-ai.ticks)*(clip==='Tell_Lunge'?48:duration)/duration)}
 if((f.guarding||ai.stage==='reset'||ai.stage==='riposte')&&Math.abs(f.vx)<.01)return result(f.crouching?'Guard_Low':'Guard',d.combat.frame,true)
 if(Math.abs(f.vx)>.01)return result(f.vx*f.facing<0?'Walk_Back':'Walk',d.combat.frame,true)
 return result('Idle',d.combat.frame,true)
}
