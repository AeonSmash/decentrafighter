import type {PilotEvent,MoveId} from '../vendor/ruwa/src/combat/runtime'

export interface HypeState {
 meter:number;pips:number;readySerial:number;lastEvent:number
 awarded:string[];recent:{tick:number;amount:number}[]
}
export const createHype=():HypeState=>({meter:0,pips:0,readySerial:0,lastEvent:0,awarded:[],recent:[]})
export const hypeSpecial=(move?:MoveId)=>!!move&&/^(uppercut|fireball|palm)-/.test(move)
export function hypeMoveName(move?:MoveId){return move?.startsWith('uppercut')?'PHOENIX RISE':move?.startsWith('fireball')?'SOLAR BURST':'FURNACE PALM'}
export function hypeLabel(h:HypeState){return h.pips?`HYPE READY · ${h.pips}/3 powered specials`:`HYPE ${h.meter}/100 · Hit, guard and punish to charge`}
/** One grant per accepted action/target. Never reward each beat of a multi-hit. */
export function updateHype(h:HypeState,events:readonly PilotEvent[],tick:number,hero:number,punishTargets:ReadonlySet<number>=new Set()){
 h.recent=h.recent.filter(r=>tick-r.tick<60)
 for(const e of events){
  if(e.id<=h.lastEvent)continue
  h.lastEvent=e.id
  if(e.actor===hero&&e.kind==='action'&&e.empowered&&hypeSpecial(e.move)){
   h.pips=Math.max(0,h.pips-1);continue
  }
  if(h.pips||e.empowered||e.actionId===undefined)continue
  const hit=e.kind==='hit'&&e.actor===hero&&(e.damage??0)>0
  const guard=e.kind==='block'&&e.target===hero
  if(!hit&&!guard)continue
  const key=`${e.actor}:${e.actionId}:${e.target}:${hit?'hit':'block'}`
  if(h.awarded.includes(key))continue
  h.awarded.push(key);if(h.awarded.length>128)h.awarded.shift()
  const gain=hit?6+(e.target!==undefined&&punishTargets.has(e.target)?4:0):3
  const amount=Math.max(0,Math.min(gain,10-h.recent.reduce((n,r)=>n+r.amount,0),100-h.meter))
  if(!amount)continue
  h.recent.push({tick,amount});h.meter+=amount
  if(h.meter===100){h.meter=0;h.pips=3;h.readySerial++}
 }
}
