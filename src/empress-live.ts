import type {ThroneDuel} from './throne-duel'
import type {RiseSprite,RiseCell} from './ontherise-live'
import {EmpressNormalPresentation,empressNormalArt as normals} from './empress-normal-art'
import {EmpressMovementPresentation,empressMovementArt as movement} from './empress-movement'
import {EmpressRoyaltyPresentation,empressArt as royalty} from './empress-royalty'
import {EmpressDisposalPresentation,empressDisposalArt as disposal} from './empress-disposal'
import chain from './art/empress-chain.json'
import specials from './art/empress-specials.json'
import {isEmpressSpecial,empressSpecialPose,glitchWindow} from '../vendor/ruwa/src/combat/empress-specials'
import {BLACK_HEART_BEATS,blackHeartCue} from '../vendor/ruwa/src/combat/black-heart'
import {empressNormalFrame} from '../vendor/ruwa/src/combat/empress-kit'
import {throwTransform} from './paired-throw-art'

export type EmpressSprite=RiseSprite&{opacity?:number}
export interface EmpressLiveView {hero:EmpressSprite;enemy?:EmpressSprite;enemyDepth:number;extras:EmpressSprite[]}
export const empressSheets:Record<string,{width:number;height:number}>=Object.fromEntries([
 ...normals.sheets.map(s=>'empress-normals-v1/'+s),...movement.sheets.map(s=>'empress-movement-v1/'+s),
 'empress-royalty-v1/'+royalty.sheet,'empress-disposal-v1/'+disposal.sheet,...chain.sheets.map(s=>'empress-chain-v1/'+s),...specials.sheets.map(s=>'empress-specials-v1/'+s)
].map(path=>[path,{width:1024,height:768}]))
const ease=(v:number)=>{const u=Math.max(0,Math.min(1,v));return u*u*(3-2*u)}
/** One shared presentation for rehearsal, browser throne, native and spectators. */
export class EmpressLive {
 private normal=new EmpressNormalPresentation();private movement=new EmpressMovementPresentation();private royalty=new EmpressRoyaltyPresentation();private disposal=new EmpressDisposalPresentation()
 private combat?:ThroneDuel['combat'];private tick=-1;private view?:EmpressLiveView
 private lastStop=0
 private raccoon?:{x:number;y:number;facing:1|-1;pose:number;retreat:number}
 sample(d:ThroneDuel):EmpressLiveView|undefined{
  const s=d.combat,h=s.fighters[0];if(!h.empressStyle)return
  if(this.combat!==s){this.combat=s;this.normal=new EmpressNormalPresentation();this.movement=new EmpressMovementPresentation();this.royalty=new EmpressRoyaltyPresentation();this.disposal=new EmpressDisposalPresentation();this.tick=-1;this.lastStop=0;this.raccoon=undefined;this.view=undefined}
  if(this.tick===s.frame&&this.view)return this.view
  this.tick=s.frame
  const frozen=this.lastStop>0;this.lastStop=s.hitStop
  const n=this.normal.sample(s,h,frozen),m=this.movement.sample(s,h,frozen),r=this.royalty.sample(s,h,frozen),g=this.disposal.sample(s,h,frozen),a=h.attack,p=s.blackHeartPair,b=h.blackHeartMotion
  const sprite=(path:string,cell:Omit<RiseCell,'sheet'> & {sheet?:string},x:number,y:number,facing:1|-1,rootY=168,depth=0,opacity=1):EmpressSprite=>({cell:{...cell,sheet:cell.sheet??path.split('/').at(-1)!},path,x,y,facing,rootY,depth,opacity,angle:0,...(empressSheets[path]??{width:1024,height:1024})})
  const extras:EmpressSprite[]=[];let enemy:EmpressSprite|undefined
  let cell:Omit<RiseCell,'sheet'>&{sheet?:string}=normals.clips.jab[0],path='empress-normals-v1/'+normals.clips.jab[0].sheet,dir=h.facing
  if(n){cell=normals.clips[n.clip][n.pose];path='empress-normals-v1/'+cell.sheet;dir=n.facing}
  if(a?.move==='raccoon-royalty'){cell=royalty.clips.empress[r.pose];path='empress-royalty-v1/'+royalty.sheet;dir=r.facing}
  if(m){cell=movement.clips[m.clip][m.pose];path='empress-movement-v1/'+cell.sheet;dir=m.facing}
  if(g){cell=disposal.clips.empress[g.pose];path='empress-disposal-v1/'+disposal.sheet;dir=g.facing
   if(g.dumpster){const bin=g.dumpster,c=disposal.clips.dumpster[bin.pose];extras.push(sprite('empress-disposal-v1/'+disposal.sheet,c,bin.x,bin.y,1,168,2,bin.opacity));if(g.receiver&&g.phase!=='lift')extras.push(sprite('empress-disposal-v1/'+disposal.sheet,{...c,y:c.y+132,h:60},bin.x,bin.y,1,36,-2,bin.opacity))}
   if(g.receiver){const v=g.receiver;enemy=sprite('marionette-sprites/'+v.frame.sheet,v.frame,v.x,v.y,v.facing,168,1)}
  }
  if(b||a?.move==='black-heart'){
   const spec=BLACK_HEART_BEATS[(b?.beat??1)-1],pose=b?.pose??empressNormalFrame(spec.ticks,a!.frame),clip=spec.clip
   if(p?.stage==='launch'){cell=movement.clips.jump[Math.min(5,2+Math.floor(p.t/6))];path='empress-movement-v1/'+cell.sheet}
   else if(p?.stage==='exit'&&h.y>(h.floorY??0)){cell=movement.clips.jump[5];path='empress-movement-v1/'+cell.sheet}
   else if(clip==='royalty'){cell=royalty.clips.empress[pose];path='empress-royalty-v1/'+royalty.sheet}
   else if(clip in normals.clips){cell=normals.clips[clip as keyof typeof normals.clips][pose];path='empress-normals-v1/'+cell.sheet}
   else if(clip in movement.clips){cell=movement.clips[clip as keyof typeof movement.clips][pose];path='empress-movement-v1/'+cell.sheet}
   else {cell=chain.clips[clip as keyof typeof chain.clips][pose];path='empress-chain-v1/'+cell.sheet}
   dir=b?.facing??a!.facing
   if(p?.stage==='strike'&&p.beat===12){const spec=BLACK_HEART_BEATS[11],u=ease(p.t/spec.contact),pose=p.t<spec.contact?Math.min(4,Math.floor(p.t*5/spec.contact)):Math.min(9,5+Math.floor((p.t-spec.contact)/5));extras.push(sprite('empress-disposal-v1/'+disposal.sheet,disposal.clips.dumpster[pose],h.x+dir*50,p.floor+160*(1-u),1,168,-2,Math.min(1,(p.t+1)/5,(spec.duration-p.t)/7)))}
  }
  if(a&&isEmpressSpecial(a.move)){
   cell=specials.clips[a.move][empressSpecialPose(a.move,a.frame)];path='empress-specials-v1/'+cell.sheet;dir=a.facing
   // Cosmetic afterimages follow the authored whole pose; no hitbox or target lock.
   if(a.move==='glitch-queen'&&a.frame>=3&&a.frame<10)extras.push(sprite(path,cell,h.x+dir*9,h.y,dir,168,2,.18))
  }
  // External grabs use Empress's own receiving artwork and shared thrown root.
  const incoming=h.grabbedBy!==null&&!b&&s.grab?.attacker!==h.id
  if(incoming||h.caughtMotion){cell=movement.clips[h.caughtMotion?'knockdown':'hurt-body'][h.caughtMotion?Math.min(9,Math.floor(h.caughtMotion.progress*9)):3];path='empress-movement-v1/'+cell.sheet}
  for(const v of r.raccoons)extras.push(sprite('empress-royalty-v1/'+royalty.sheet,royalty.clips.raccoon[v.pose],r.origin.x+r.facing*v.x,r.origin.y+v.y,(r.facing*v.facing) as 1|-1,96,-2,v.opacity))
  if(!frozen){
   if(p?.stage==='strike'&&p.beat===9){const t=p.t,spec=BLACK_HEART_BEATS[8],u=ease(t/spec.contact);this.raccoon={x:h.x+dir*(-24+54*u),y:h.y+13+56*u+24*Math.sin(Math.PI*u),facing:dir,pose:empressNormalFrame(spec.ticks,t),retreat:0}}
   else if(this.raccoon)this.raccoon.retreat++
  }
  if(this.raccoon){const v=this.raccoon,t=v.retreat,u=ease(t/24),x=v.x+(h.x-h.facing*24-v.x)*u,y=v.y+((h.floorY??0)+13-v.y)*u+12*Math.sin(Math.PI*u);if(t<24)extras.push(sprite('empress-royalty-v1/'+royalty.sheet,royalty.clips.raccoon[t?Math.min(9,6+Math.floor(t/6)):v.pose],x,y,t?-v.facing as 1|-1:v.facing,96,-2,t<18?1:(24-t)/6));else this.raccoon=undefined}
  const placement=throwTransform(s,h),hero=sprite(path,cell,incoming||h.caughtMotion?placement.x:h.x,incoming||h.caughtMotion?placement.y:h.y,dir)
  const receiver=s.fighters.find(f=>f.impact&&f.impact.age<16&&s.events.some(e=>e.id===f.impact!.id&&e.kind==='hit'&&e.move&&isEmpressSpecial(e.move)))
  const receipt=receiver?.impact&&s.events.find(e=>e.id===receiver.impact!.id&&e.kind==='hit'&&e.move&&isEmpressSpecial(e.move))
  if(receipt&&receiver?.impact){const pose=Math.min(7,2+Math.floor(receiver.impact.age/2));extras.push({...sprite('empress-specials-v1/specials.png',specials.impact[pose],receipt.x,receipt.y,1,32,-3),rootX:32})}
  if(h.caughtMotion&&'angle' in placement)hero.angle=placement.angle??0
  return this.view={hero,enemy,enemyDepth:1,extras}
 }
}
export function empressGuide(native=true){return [
 'A/D or arrows: move · W/up: jump · S/down: crouch. Hold away to guard; down + away guards low.',
 '1: jab · 2: cross · E: front kick · F: high kick.',
 'Hold down for crouching variants. Jump + punch/kick for aerial attacks.',
 'Standing Space: Black Heart Breakdown. Release and tap for each hit. Six easy links; six timed aerial and ground hits.',
 'Crouch + Space: Raccoon Royalty. Three raccoons strike, then retreat.',
 'Forward + Space: Rainbow Riot. Step in with a heavy rainbow strike.',
 'Back + Space: Glitch Queen. Dodge back, release Space, then tap on COUNTER to strike.',
 'Shift: Royal Disposal. Catch nearby, lift and throw into a glitching dumpster.',
 'Tap Shift at BREAK FREE to escape. After Marionette falls, tap Space to break the strings.',
 'Crown stays on.'
 ]}
export function empressChainCue(d:ThroneDuel){
 if(d.fighter!=='empress-trash'||d.phase!=='fighting'||d.paused)return null
 const s=d.combat,p=s.blackHeartPair,last=[...s.events].reverse().find(e=>e.kind==='hit'&&e.actor===0&&e.move==='black-heart')
 const a=s.fighters[0].attack
 if(a&&isEmpressSpecial(a.move)){const open=a.move==='glitch-queen'&&!a.countered&&glitchWindow(a.frame)&&!s.hitStop;return {count:0,scale:s.hitStop?1.2:1,open,remaining:open?(24-a.frame)/14:0,title:s.hitStop?'IMPACT!':open?'TAP SPACE — COUNTER!':a.move==='rainbow-riot'?'RAINBOW RIOT!':a.countered?'COUNTER COMMITTED!':'GLITCH QUEEN',detail:open?'Release and tap Space now':'Crown stays on.'}}
 if(!p&&(!last||s.frame-last.frame>66))return null
 const cue=p?blackHeartCue(p):null,open=!!cue?.open&&!s.hitStop&&!p?.pending
 return {count:p?.hits??last?.strike??0,scale:s.hitStop?1.2:1,open,remaining:open?Math.max(0,cue!.remaining/cue!.total):0,title:open?`TAP SPACE — HIT ${cue!.next}!`:p?.pending?'QUEUED!':p?.hits===12?'BLACK HEART BREAKDOWN!':p?.stage==='exit'?'LAND & RESET!':s.hitStop?'IMPACT!':'WATCH FOR SPACE',detail:open?(cue!.next<=6?'Release between taps · easy rhythm':'Timed finish · tap on the cue'):'Crown stays on. · twelve hits'}
}
