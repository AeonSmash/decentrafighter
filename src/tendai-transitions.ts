import {grounded,type PilotFighter} from '../vendor/ruwa/src/combat/runtime'
import type {SpriteSelection} from '../vendor/ruwa/src/pilot/sprite-timing'
import manifest from './art/tendai.json'

const walking=(s:SpriteSelection|null)=>s?.clip==='walk'||s?.clip==='walk-back'
const pose=(clip:string,frame:number,offsetX=0):SpriteSelection=>({clip,frame,offsetX,offsetY:0})
type State={tick:number;facing:number;raw:SpriteSelection|null;shown:SpriteSelection|null;frozen:boolean;age:number;bridge:SpriteSelection[];attack:PilotFighter['attack']}

/** Drawn pose connections only. Simulation, contact exposures and body scale stay authoritative. */
export class TendaiTransitions {
 private states=new WeakMap<PilotFighter,State>()
 private walks=new WeakMap<PilotFighter,{tick:number;facing:number;name:string;origin:number;phase:number}>()

 walkDistance(f:PilotFighter,tick:number,distance:number){
  const name=f.vx*f.facing<0?'walk-back':'walk'
  const eligible=grounded(f)&&!f.attack&&!f.crouching&&!f.reaction&&!f.stun&&!f.blockStun&&!f.knockdown&&!f.landing&&!f.climbing&&!f.inactive&&f.hp>0&&f.grabbedBy===null&&Math.abs(f.vx)>5
  if(!eligible){this.walks.delete(f);return distance}
  const old=this.walks.get(f)
  if(!old||tick<old.tick||old.facing!==f.facing||old.name!==name){
   // Start from a plant, but keep the support leg when reversing a live stride.
   // The reviewed contacts belong to the installed whole-body poses.
   const clip=manifest.animations[name],meta=manifest.review.clips[name].locomotion
   let frame=name==='walk'?3:5
   const previous=this.states.get(f)
   if(old&&old.name!==name&&old.facing===f.facing&&previous&&tick-previous.tick<=1&&walking(previous.shown)){
    const shown=previous.shown!,from=manifest.review.clips[shown.clip as 'walk'|'walk-back'].locomotion.contacts[shown.frame]
    const candidates=meta.contacts.map((c,i)=>({c,i})).filter(({c})=>c.foot===from.foot)
    frame=candidates.sort((a,b)=>Math.abs(a.c.x-from.x-shown.offsetX)-Math.abs(b.c.x-from.x-shown.offsetX))[0].i
   }
   const direction=name==='walk'?1:-1,total=clip.frames.reduce((n,f)=>n+f.durationMs,0)
   const phase=clip.frames.slice(0,frame).reduce((n,f)=>n+f.durationMs,0)/total*meta.strideDistance*direction
   this.walks.set(f,{tick,facing:f.facing,name,origin:distance,phase});return phase
  }
  old.tick=tick;return distance-old.origin+old.phase
 }

 private plant(s:SpriteSelection):SpriteSelection{
  const clip=s.clip==='walk-back'?'walk-back':'walk'
  const meta=manifest.review.clips[clip].locomotion
  const candidates=clip==='walk'?[0,3,5,7]:[0,2,3,5]
  const support=meta.contacts[s.frame]
  const frame=candidates.filter(i=>meta.contacts[i].foot===support.foot).sort((a,b)=>Math.abs(meta.contacts[a].x-support.x-s.offsetX)-Math.abs(meta.contacts[b].x-support.x-s.offsetX))[0]
  const from=meta.contacts[s.frame],to=meta.contacts[frame]
  // Preserve the same support foot when available; never translate more than
  // the existing 6px authored-pose allowance or stretch the sprite to meet it.
  const shift=from.foot===to.foot?from.x+s.offsetX-to.x:s.offsetX
  return pose(clip,frame,Math.max(-6,Math.min(6,shift)))
 }

 sample(f:PilotFighter,tick:number,selected:SpriteSelection|null,frozen=false):SpriteSelection|null{
  let old=this.states.get(f)
  if(old&&(tick<old.tick||old.facing!==f.facing))old=undefined
  if(old?.tick===tick)return old.shown
  const safe=grounded(f)&&!f.reaction&&!f.stun&&!f.blockStun&&!f.knockdown&&!f.landing&&!f.climbing&&!f.inactive&&!f.crouching&&f.hp>0&&f.grabbedBy===null
  let bridge=old?.bridge??[],age=(old?.age??0)+(old&&!frozen&&!old.frozen?tick-old.tick:0),shown=selected
  const attack=f.attack
  if(!safe||!selected){bridge=[];age=0}
  else if(attack){
   // Accepted attacks own their first visible exposure immediately. Never use a
   // neutral walking bridge to cover startup, contact, recoil or a combo link.
   bridge=[];age=0
  }else if(walking(selected)){
   bridge=[];age=0
  }else if(selected.clip==='idle'||selected.clip==='guard'){
   if(old&&walking(old.raw)){
    const outgoing=walking(old.shown)?old.shown!:old.raw!,planted=this.plant(outgoing)
    bridge=[outgoing,planted,pose('guard',selected.clip==='guard'?1:2)];age=0
   }else if(old&&(old.attack||old.raw?.clip==='guard'&&selected.clip==='idle'||old.raw?.clip==='idle'&&selected.clip==='guard')){
    bridge=[pose('guard',selected.clip==='idle'?2:0)];age=0
   }
   const index=Math.floor(age/2)
   if(index<bridge.length)shown=bridge[index]
   else bridge=[]
  }else {bridge=[];age=0}
  this.states.set(f,{tick,facing:f.facing,raw:selected,shown,frozen,bridge,age,attack})
  return shown
 }
}
