import type {ThroneDuel} from './throne-duel'
import type {PilotEvent} from '../vendor/ruwa/src/combat/runtime'
import type {DuelEffect} from './duel-feedback'
export interface Burn {actor:number;age:number;smoke:number|null;event:number}
export function isFireContact(e:PilotEvent){return e.kind==='hit'&&e.target!==undefined&&(e.move==='dwarf-breath'||e.move==='dwarf-furnace'||e.move==='dwarf-molotov'||(e.actor===0&&e.move?.startsWith('fireball'))||(e.empowered&&/^(uppercut|palm|fireball)-/.test(e.move??'')))}
/** Cosmetic only: never extends stun, adds damage or delays getting up. */
export function updateFireReactions(d:ThroneDuel,frozen:boolean){
 const burns=d.burns??(d.burns=[])
 if(!frozen)for(const b of burns){
  b.age++
  const f=d.combat.fighters.find(f=>f.id===b.actor)
  if(!f)continue
  if(b.smoke!==null)b.smoke++
  else if(b.age>=180||f.y<=(f.floorY??0)&&b.age>=18&&(!f.knockdown||f.knockdown<14))b.smoke=0
 }
 for(const e of d.combat.events)if(e.id>d.fireSerial&&isFireContact(e)){
  const old=burns.find(b=>b.actor===e.target)
  if(old){old.age=0;old.smoke=null;old.event=e.id}
  else burns.push({actor:e.target!,age:0,smoke:null,event:e.id})
 }
 d.fireSerial=d.combat.eventSerial
 d.burns=burns.filter(b=>b.smoke===null||b.smoke<36)
}
export function fireReactionEffects(d:ThroneDuel):DuelEffect[]{
 const out:DuelEffect[]=[]
 const self=d.combat.fighters.filter(f=>f.attack?.empowered&&f.attack.move.startsWith('uppercut')&&f.y>0||f.specialLanding?.empowered&&f.specialLanding.move.startsWith('uppercut')&&f.landing>0).map(f=>({actor:f.id,age:f.attack?.frame??0,smoke:f.landing>0?Math.max(0,12-f.landing):null,event:-1}))
 for(const b of [...(d.burns??[]),...self.filter(f=>!d.burns?.some(b=>b.actor===f.actor))]){
  const f=d.combat.fighters.find(f=>f.id===b.actor);if(!f)continue
  const prone=f.y<=(f.floorY??0)&&(f.knockdown>14||f.hp<=0)&&(f.impact?.age??4)>=4&&(f.reaction?.groundAge??0)>=0
  if(b.smoke!==null){
   const t=b.smoke
   for(let j=0;j<3;j++)out.push({x:f.x+(j-1)*15,y:f.y+(prone?14:48)+t*.8+j*7,w:38+t*.45,h:48+t*.6,color:'#ffffff',angle:0,tile:12+Math.min(3,Math.floor(t/9)),opacity:(1-t/36)*.8})
  }else for(let j=0;j<6;j++){
   const frame=(Math.floor(b.age/4)+j*2)%4
   out.push({x:f.x+(prone?(j-2)*13:(j%2?1:-1)*(5+j/2)),y:f.y+(prone?10:16+j*16),w:prone?38:54,h:prone?38:58,color:'#ffffff',angle:prone?-.18*f.facing:(j%2?1:-1)*.10,tile:8+frame,opacity:.72})
  }
 }
 return out
}
