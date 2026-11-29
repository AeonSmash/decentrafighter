/** Animation-only rehearsal controller. The live Ruwa simulation will own combat stun. */
export const DWARF_DEFENSIVE_CLIPS = ['crouch','block-high','block-low','jump','hit-body','hit-head','knockdown','get-up'] as const
export type DwarfDefensiveClip = typeof DWARF_DEFENSIVE_CLIPS[number]
export type DwarfGuard = 'crouch' | 'block-high' | 'block-low'
export const isDwarfDefensive = (clip:string):clip is DwarfDefensiveClip => (DWARF_DEFENSIVE_CLIPS as readonly string[]).includes(clip)
export const DWARF_DEFENSE_TIMING: Record<DwarfDefensiveClip,number[]> = {
 crouch:[2,2,2,2,2,2,2,2,2,2],
 'block-high':[2,2,3,3,3,3,3,3,3,3],
 'block-low':[2,2,3,3,3,3,3,3,3,3],
 jump:[3,5,3,5,7,5,5,3,4,4],
 'hit-body':[1,2,4,3,3,3,3,3,3,3],
 'hit-head':[1,3,3,3,3,3,3,3,3,3],
 knockdown:[2,2,3,3,3,3,4,4,6,16],
 'get-up':[5,5,6,6,6,5,5,4,4,4]
}
export type DwarfBodyCue = {id:number;kind:'body'|'head'|'block'|'fall'|'land';pause:number}
export class DwarfDefenseMotion {
 clip?:DwarfDefensiveClip
 frame=0
 age=0
 clock=0
 direction:1|-1=1
 guard?:DwarfGuard
 phase:'enter'|'hold'|'exit'|'play'='play'
 demo=false
 cue?:DwarfBodyCue
 private cueId=0
 private hold=0
 private next?:DwarfDefensiveClip
 private demoTarget?:DwarfDefensiveClip
 displacement=0
 get height(){
  if(this.clip!=='jump')return 0
  const t=this.clock-8,flight=25
  return t>0&&t<flight?34*4*(t/flight)*(1-t/flight):0
 }
 clear(){this.clip=undefined;this.guard=undefined;this.next=undefined;this.frame=this.age=this.clock=this.hold=0;this.displacement=0;this.cue=undefined;this.demo=false;this.demoTarget=undefined;this.direction=1;this.phase='play'}
 private emit(kind:DwarfBodyCue['kind'],pause:number){this.cue={id:++this.cueId,kind,pause}}
 private enter(clip:DwarfDefensiveClip,phase:DwarfDefenseMotion['phase']='play'){
  this.clip=clip;this.frame=this.age=this.clock=this.hold=0;this.direction=1;this.phase=phase
 }
 /** Start a complete demonstration, including lowering into low guard and returning upright. */
 preview(clip:DwarfDefensiveClip){
  this.clear();this.demo=true;this.demoTarget=clip
  if(clip==='block-low'){this.guard='block-low';this.enter('crouch','enter');this.next='block-low'}
  else if(clip==='crouch'||clip==='block-high'){this.guard=clip;this.enter(clip,'enter')}
  else this.play(clip)
 }
 play(clip:Exclude<DwarfDefensiveClip,DwarfGuard>){
  this.guard=undefined;this.next=undefined;this.enter(clip)
  if(clip==='hit-body')this.emit('body',6)
  if(clip==='hit-head')this.emit('head',8)
  if(clip==='knockdown')this.emit('fall',8)
 }
 requestGuard(guard?:DwarfGuard){
  if(this.demo)return
  this.guard=guard
  if(!this.clip&&guard){
   this.enter(guard==='block-low'?'crouch':guard,'enter')
   if(guard==='block-low')this.next='block-low'
  }
 }
 /** Contact is distinct from holding a block. No attack/damage receipt is fabricated. */
 blockImpact(){
  if(this.clip!=='block-high'&&this.clip!=='block-low')return false
  if(this.phase!=='hold')return false
  this.frame=3;this.age=0;this.phase='play';this.emit('block',5);return true
 }
 tick(){
  const clip=this.clip;if(!clip)return
  if(this.phase==='hold'){
   if(this.demo){
    if(++this.hold<(clip==='crouch'&&!this.next?28:15))return
    if(clip==='block-high'||clip==='block-low'){this.guard=undefined;this.blockImpact();return}
    if(this.next){const next=this.next;this.next=undefined;this.enter(next,'enter');return}
    this.guard=undefined
   }
   if(this.guard===clip)return
   if(clip==='crouch'&&this.guard==='block-low'){this.next=undefined;this.enter('block-low','enter');return}
   this.phase='exit';this.direction=-1;this.age=0
  }
  // Reverse an interrupted stance entry from its actual exposure, never snap to frame 9.
  if(!this.demo&&this.phase==='enter'&&this.guard!==clip&&!(clip==='crouch'&&this.guard==='block-low')){
   this.phase='exit';this.direction=-1;this.next=undefined
  }
  this.clock++;this.age++
  if(clip==='knockdown')this.displacement=-18*Math.min(1,this.clock/16)
  if(this.age<DWARF_DEFENSE_TIMING[clip][this.frame])return
  this.age=0;this.frame+=this.direction
  if(this.frame<0){
   if(clip==='block-low'){this.enter('crouch','exit');this.frame=9;this.direction=-1}
   else {this.clip=undefined;this.next=undefined}
   return
  }
  if(this.phase==='enter'&&this.frame===(clip==='crouch'?9:2)){this.phase='hold';this.hold=0;return}
  if(clip==='jump'&&this.frame===7)this.emit('land',3)
  if(clip==='knockdown'&&this.frame===6)this.emit('land',6)
  if(this.frame<10)return
  if(clip==='knockdown'){this.enter('get-up');return}
  if(clip==='block-low'){
   if(this.guard==='block-low')this.enter('block-low','enter')
   else {this.enter('crouch','exit');this.frame=9;this.direction=-1}
   return
  }
  if(clip==='block-high'&&this.guard==='block-high'){this.enter('block-high','enter');return}
  this.clip=undefined;this.frame=0;this.next=undefined
 }
}
