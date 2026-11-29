import type {PlayableFighter} from './playable-fighter'

export type SelectionCheer={file:string;line:string}
export type SelectionCheerRoster=Readonly<Partial<Record<PlayableFighter,readonly SelectionCheer[]>>>
/** Wait for selection to settle, use every line before repeating, and keep
 * presentation randomness outside the deterministic fight simulation. */
export class SelectionCheerQueue {
 private pending:{fighter:PlayableFighter;due:number}|null=null
 private bags:Partial<Record<PlayableFighter,SelectionCheer[]>>={}
 private last:Partial<Record<PlayableFighter,SelectionCheer>>={}
 constructor(private roster:SelectionCheerRoster,private random:()=>number=Math.random){}
 queue(fighter:PlayableFighter,now:number){this.pending={fighter,due:now+140}}
 cancel(){this.pending=null}
 take(now:number):SelectionCheer|null{
  if(!this.pending||now<this.pending.due)return null
  const fighter=this.pending.fighter;this.pending=null
  const clips=this.roster[fighter];if(!clips?.length)return null
  let bag=this.bags[fighter]
  if(!bag?.length){
   bag=[...clips]
   for(let i=bag.length-1;i>0;i--){const j=Math.floor(Math.max(0,Math.min(.999999,this.random()))*(i+1));[bag[i],bag[j]]=[bag[j],bag[i]]}
   if(bag.length>1&&bag[bag.length-1]===this.last[fighter])[bag[0],bag[bag.length-1]]=[bag[bag.length-1],bag[0]]
   this.bags[fighter]=bag
  }
  const clip=bag.pop()!;this.last[fighter]=clip;return clip
 }
}
