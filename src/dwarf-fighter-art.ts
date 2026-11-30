import manifest from './art/ember-dwarf.json'
import kicks from './art/shared-kicks.json'
import {DWARF_NORMALS,dwarfFrame,type DwarfClip} from '../vendor/ruwa/src/combat/dwarf-kit'
import type {PilotFighter} from '../vendor/ruwa/src/combat/runtime'
export const dwarfArt={...manifest,animations:{...manifest.animations,'flying-kick':{frames:kicks.clips['dwarf-air']},roundhouse:{frames:kicks.clips['dwarf-roundhouse']}}}
export function dwarfPose(f:PilotFighter,tick=0):{clip:DwarfClip;frame:number;offsetX:number;offsetY:number}{
 let clip:DwarfClip='idle',frame=0
 const a=f.attack,m=f.clinchMotion,r=f.reaction
 if(f.dwarfAerialMotion?.role==='attacker'){clip=f.dwarfAerialMotion.clip;frame=f.dwarfAerialMotion.pose}
 else if(f.furnaceMotion?.role==='attacker'){clip='pocket-furnace';frame=dwarfFrame(clip,f.furnaceMotion.frame)}
 else if(m?.role==='holder'){
  clip='grab';frame=f.universalSpace&&m.frame===0?9:m.frame>=144?Math.max(0,3-Math.floor((m.frame-144)/6)):dwarfFrame('grab',12+m.frame)
 }else if(m?.role==='target'){
  clip=f.impact?.zone==='head'?'hit-head':'hit-body';frame=f.impact?Math.min(7,1+Math.floor(f.impact.age/3)):1
 }else if(f.caughtMotion){clip='knockdown';frame=Math.min(8,Math.floor(f.caughtMotion.progress*9))}
 else if(r?.kind==='knockdown'||f.hp<=0){
  const age=r?.groundAge??42
  if(f.y>(f.floorY??0)+.5){clip='knockdown';frame=f.vy>0?3:6}
  else if(age<18||f.hp<=0){clip='knockdown';frame=f.hp<=0&&age>=18?9:Math.min(9,Math.floor(Math.max(0,age)/2))}
  else {clip='get-up';frame=Math.min(9,Math.floor((age-18)/24*10))}
 }else if(f.stun){clip=f.impact?.zone==='head'?'hit-head':'hit-body';frame=Math.min(9,Math.floor((r?.age??f.impact?.age??0)/Math.max(1,r?.duration??20)*10))}
 else if(a){
  if(a.move.startsWith('throw-')){
   if(f.throwMotion){clip='throw';frame=a.confirmed?9:dwarfFrame('throw',f.throwMotion.frame)}
   else {clip='grab';frame=a.frame<12?dwarfFrame('grab',a.frame):a.frame<15?4:Math.max(0,3-Math.floor((a.frame-15)/3))}
  }else{
   const n=DWARF_NORMALS[(a.move==='air-hk'?'hk':a.move) as keyof typeof DWARF_NORMALS]
   clip=n?.clip??(a.move==='dwarf-launch'?'skybreaker':a.move==='dwarf-call'?'brawlers-call':a.move==='dwarf-ram'?'cinder-ram':a.move==='dwarf-breath'?'backdraft':a.move==='dwarf-furnace'?'pocket-furnace':a.move==='dwarf-smoke'?'smoke':a.move==='dwarf-molotov'?'molotov':'idle')
   if(f.universalSpace&&a.move==='air-hk')clip='flying-kick'
   if(f.universalSpace&&a.move==='hk')clip='roundhouse'
   frame=dwarfFrame(clip,a.frame)
   if(a.move==='dwarf-furnace'&&a.frame>=27&&!f.furnaceMotion){clip='crouch';frame=Math.max(0,9-Math.floor((a.frame-27)/6))}
  }
 }else if(f.blockStun||f.guarding){clip=f.crouching?'block-low':'block-high';frame=f.blockStun?Math.min(9,2+Math.floor(((f.blockReaction?.duration??f.blockStun)-f.blockStun)/3)):2}
 else if(f.y>(f.floorY??0)){clip='jump';frame=f.vy>150?2:f.vy>0?3:f.vy> -200?4:5}
 else if(f.landing){clip='jump';frame=Math.min(9,6+Math.floor(((f.landingDuration??3)-f.landing)/Math.max(1,f.landingDuration??3)*4))}
 else if(f.crouching){clip='crouch';frame=dwarfFrame(clip,tick)}
 else if(Math.abs(f.vx)>1){clip=f.vx*f.facing>0?'walk':'walk-back';frame=dwarfFrame(clip,tick,true)}
 else frame=dwarfFrame('idle',tick,true)
 return {clip,frame,offsetX:0,offsetY:0}
}
export function dwarfCell(f:PilotFighter,tick=0){
 const p=dwarfPose(f,tick),cell=dwarfArt.animations[p.clip].frames[p.frame]
 const grip=p.clip==='grab'||p.clip==='throw'?manifest.animations[p.clip].grips[p.frame]:{x:8,height:64}
 return {...cell,grip:{x:grip.x,y:grip.height},mirror:'mirror' in cell?cell.mirror:1}
}
/** Local idle/stride/stance clocks freeze with shared hitstop and restart on state change. */
export class DwarfFighterArt {
 private cached?:{fighter:PilotFighter;tick:number;pose:ReturnType<typeof dwarfPose>}
 private state='';private age=0;private last=-1
 sample(f:PilotFighter,tick:number,frozen=false){
  if(this.cached?.fighter===f&&this.cached.tick===tick)return this.cached.pose
  const base=dwarfPose(f),key=base.clip
  if(key!==this.state||this.cached?.fighter!==f){this.state=key;this.age=0}
  else if(!frozen&&tick!==this.last)this.age++
  this.last=tick
  const pose=dwarfPose(f,this.age);this.cached={fighter:f,tick,pose};return pose
 }
}
