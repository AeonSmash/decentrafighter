/** A renderer must never show the new atlas UVs on the preceding atlas texture.
 * Each cached surface owns one texture identity for its entire lifetime. */
export class SpriteBindings<T> {
 private entries=new Map<string,{value:T;used:number;readyAt?:number}>();private current=new Map<number,T>();private next=new Map<number,T>();private tick=0
 constructor(private create:()=>T,private hide:(value:T)=>void,private remove:(value:T)=>void,private idleLimit=96,private show:(value:T)=>void=()=>{},private preparationFrames=0){}
 begin(){this.tick++;this.next.clear()}
 private entry(slot:number,identity:string){
  const key=JSON.stringify([slot,identity]);let entry=this.entries.get(key)
  if(!entry){entry={value:this.create(),used:this.tick};this.entries.set(key,entry);this.hide(entry.value)}
  entry.used=this.tick;return entry
 }
 /** Allocate a hidden material surface ahead of its first animation contact. */
 prepare(slot:number,identity:string){const entry=this.entry(slot,identity);entry.readyAt??=this.tick;return entry.value}
 /** Prepare a candidate without tearing down the last drawable pose. Omitted
  * slots still disappear; pending textures alone must never erase an actor. */
 get(slot:number,identity:string,ready=true,visible=true){
  const entry=this.entry(slot,identity)
  if(ready)entry.readyAt??=this.tick;else entry.readyAt=undefined
  const drawable=ready&&this.tick-entry.readyAt!>=this.preparationFrames
  const displayed=visible?(drawable?entry.value:this.current.get(slot)):undefined
  if(displayed!==undefined)this.next.set(slot,displayed)
  return entry.value
 }
 active(slot:number){return this.current.get(slot)}
 end(){
  const displayed=new Set(this.next.values())
  // A caller may have updated a pending surface's transform. Hide it again at
  // the submission boundary, even if it has never been the displayed surface.
  for(const {value,used} of this.entries.values())if(used===this.tick&&!displayed.has(value))this.hide(value)
  for(const value of this.current.values())if(!displayed.has(value))this.hide(value)
  for(const [slot,value] of this.next)if(this.current.get(slot)!==value)this.show(value)
  this.current=new Map(this.next)
  const idle=[...this.entries].filter(([,e])=>e.used!==this.tick&&!displayed.has(e.value)).sort((a,b)=>a[1].used-b[1].used)
  for(const [key,e] of idle.slice(0,Math.max(0,idle.length-this.idleLimit))){this.remove(e.value);this.entries.delete(key)}
 }
 clear(){for(const e of this.entries.values())this.remove(e.value);this.entries.clear();this.current.clear();this.next.clear()}
}
