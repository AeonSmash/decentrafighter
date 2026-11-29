import type {PilotFighter,PilotState,MoveId} from './runtime'

/** A confirmed opener buys one short choice, not a scripted combo or time stop. */
export interface DwarfChain {target:number;remaining:number;budget:number;hits:number;used:MoveId[]}
export const CHAIN_COOLDOWN=420
export const CHAIN_LIMIT=12
export const CHAIN_GROUND_LIMIT=6
const normals:readonly MoveId[]=['lp','hp','lk','hk']
export function chainCanCancel(f:PilotFighter,next:MoveId){
 const c=f.dwarfChain,a=f.attack
 return !!c&&!!a&&a.confirmed&&c.remaining>0&&c.budget>0&&c.hits<CHAIN_GROUND_LIMIT&&
  c.used[c.used.length-1]!==next&&c.used.filter(m=>m===next).length<2&&next!=='dwarf-call'&&
  (normals.includes(next)||next==='dwarf-launch'||next==='dwarf-ram'||next==='dwarf-breath'||next==='dwarf-furnace')
}
export function tickDwarfChain(s:PilotState,f:PilotFighter){
 const c=f.dwarfChain;if(!c)return
 const target=s.fighters.find(x=>x.id===c.target)
 if(--c.remaining<=0||--c.budget<=0||f.stun||f.blockStun||f.knockdown||f.hp<=0||f.grabbedBy!==null||
  !target||target.hp<=0||target.inactive||target.plane!==f.plane||target.knockdown||!target.stun||target.lastAttacker!==f.id)delete f.dwarfChain
}
/** Called once per real, unguarded damage contact. No clock/physics hacks. */
export function confirmDwarfChain(f:PilotFighter,target:PilotFighter,move:MoveId){
 if(f.character!=='ember-dwarf')return undefined
 if(move==='dwarf-call'){
  if(target.chainImmunity||target.y>(target.floorY??0)||target.knockdown)return undefined
  f.dwarfChain={target:target.id,remaining:52,budget:210,hits:1,used:[move]}
  target.chainImmunity=CHAIN_COOLDOWN+90
  return f.dwarfChain
 }
 const c=f.dwarfChain
 if(!c||c.target!==target.id||c.used[c.used.length-1]===move||c.used.filter(m=>m===move).length>=2||c.hits>=CHAIN_LIMIT){delete f.dwarfChain;return undefined}
 c.hits++;c.used.push(move);c.remaining=42
 return c
}
