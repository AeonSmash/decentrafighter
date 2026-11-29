import {ROYALTY,ROYALTY_CONTACTS,royaltyFrame,royalRaccoons,smooth,type RoyalRaccoon} from '../vendor/ruwa/src/combat/raccoon-royalty'
import type {PilotAttack,PilotFighter,PilotState} from '../vendor/ruwa/src/combat/runtime'
import art from './art/empress-royalty.json'
export {art as empressArt}
export interface EmpressView {pose:number;facing:1|-1;raccoons:RoyalRaccoon[];phase:'ready'|'summoning'|'attacking'|'retreating';clock:number;origin:{x:number;y:number};aborted:boolean}
/** Pure rendering cannot inflict hits. This clock follows combat and freezes with it. */
export class EmpressRoyaltyPresentation {
 private action?:PilotAttack
 private origin={x:0,y:0}
 private facing:1|-1=1
 private clock:number=ROYALTY.duration
 private seen=-1
 private retreat?:{age:number;pose:number;from:RoyalRaccoon[]}
 private view?:EmpressView
 sample(s:PilotState,hero:PilotFighter,frozen=false):EmpressView{
  if(s.frame===this.seen&&this.view)return this.view
  this.seen=s.frame
  const a=hero.attack?.move==='raccoon-royalty'?hero.attack:undefined
  if(a&&a!==this.action){this.action=a;this.origin={x:hero.x,y:hero.y};this.facing=a.facing;this.clock=a.frame;this.retreat=undefined}
  else if(frozen&&this.view)return this.view
  else if(a)this.clock=a.frame
  else this.clock++
  const target=s.fighters.find(f=>f.id===this.action?.partnerTarget)
  const failed=a&&ROYALTY_CONTACTS.some((c,i)=>a.frame>=c.end&&(a.partnerHits??0)<=i)
  const interrupted=!!this.action&&!a&&this.clock<ROYALTY.duration
  const invalid=!s.hitStop&&!!target&&(target.hp<=0||target.inactive||target.plane!==hero.plane)
  if(!this.retreat&&(failed||interrupted||invalid))this.retreat={age:0,pose:this.view?.pose??0,from:(a?royalRaccoons(this.clock):this.view?.raccoons??[]).map(r=>({...r}))}
  let raccoons:RoyalRaccoon[]
  if(this.retreat){
   const r=this.retreat,t=r.age++
   raccoons=t>=ROYALTY.retreat?[]:r.from.map(p=>{
    const u=Math.max(0,(t-10)/(ROYALTY.retreat-10))
    return {...p,x:p.x+(-24-p.x)*smooth(u),y:p.y+(13-p.y)*smooth(Math.min(1,t/10)),
     pose:t<3?5:t<7?6:t<10?7:t<13?8:t<17?9:Math.floor(t/3)%2,
     facing:t<17?1:-1,opacity:Math.min(p.opacity,(ROYALTY.retreat-t)/6),phase:'retreat'}
   })
  }else raccoons=royalRaccoons(this.clock)
  const active=!!a
  const recall=this.retreat?Math.min(9,this.retreat.pose+Math.floor(this.retreat.age/6)):undefined
  const pose=active?(recall??royaltyFrame(this.clock)):interrupted&&this.retreat?recall!:0
  return this.view={pose,facing:active||raccoons.length?this.facing:hero.facing,raccoons,
   phase:this.retreat&&raccoons.length||this.clock>=88&&raccoons.length?'retreating':active?this.clock<40?'summoning':'attacking':'ready',
   clock:this.clock,origin:this.origin,aborted:!!this.retreat}
 }
}
