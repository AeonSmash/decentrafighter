import {NO_INPUT,type PilotInput} from '../vendor/ruwa/src/combat/runtime'

export const DUEL_KEYS=['left','right','down','jump','lp','hp','lk','hk','retry','uppercut','fireball','palm','grab'] as const
export type DuelKey=typeof DUEL_KEYS[number]
export type DuelKeyState={held:boolean;down:boolean;up:boolean}
export type DuelInputFrame=Partial<Record<DuelKey,DuelKeyState>>
const buttons=['jump','lp','hp','lk','hk','uppercut','fireball','palm','grab'] as const

/** SDK held-state can outlive a release swallowed by an Explorer menu.
 * Only a fresh down edge in the current focus session may arm a control.
 * Keep short action taps until the next fixed tick, not the next render frame.
 */
export class DuelInput {
 private focused=false
 private discardSample=true
 private held=new Set<DuelKey>()
 private pending=new Set<DuelKey>()
 private intents:NonNullable<PilotInput['intents']>={}
 private previous:PilotInput={...NO_INPUT}
 get suspended(){return !this.focused}
 setFocus(focused:boolean){
  if(focused===this.focused)return false
  this.focused=focused;this.reset();return true
 }
 reset(){this.held.clear();this.pending.clear();this.intents={};this.previous={...NO_INPUT};this.discardSample=true}
 observe(frame:DuelInputFrame){
  if(!this.focused)return false
  // Do not reinterpret the click/key that returns focus as a combat command.
  if(this.discardSample){this.discardSample=false;return false}
  for(const key of DUEL_KEYS){
   const state=frame[key]
   if(!state)continue
   if(state.down){
    if(state.held)this.held.add(key);else this.held.delete(key)
    if(key==='retry'||buttons.some(button=>button===key))this.pending.add(key)
   }else if(state.up||!state.held)this.held.delete(key)
  }
  // Capture after all directions have been observed, including a complete tap
  // within one SDK sample. Releasing crouch later must not change this command.
  const active=(key:DuelKey)=>this.held.has(key)||!!frame[key]?.down
  for(const key of buttons)if(frame[key]?.down)this.intents[key]={x:Number(active('right'))-Number(active('left')),down:active('down')}
  return true
 }
 takeRetry(){const retry=this.pending.has('retry');this.pending.delete('retry');return retry}
 consume():PilotInput {
  if(!this.focused)return {...NO_INPUT}
  const input:PilotInput={...NO_INPUT,x:Number(this.held.has('right'))-Number(this.held.has('left')),down:this.held.has('down')}
  const presses=buttons.filter(key=>this.pending.has(key)&&this.previous[key])
  for(const key of buttons){if(key in NO_INPUT||this.held.has(key)||this.pending.has(key))input[key]=this.held.has(key)||this.pending.has(key);this.pending.delete(key)}
  if(presses.length)input.presses=presses
  const intents=Object.fromEntries(Object.entries(this.intents).filter(([,v])=>v.x!==input.x||v.down!==input.down))
  if(Object.keys(intents).length)input.intents=intents
  this.intents={}
  this.previous=input
  return input
 }
}
