import type {ThroneDuel} from './throne-duel'
import type {RiseSprite,RiseCell} from './ontherise-live'
import {ChronoMotion} from './chrono-motion'
import {chronoNormal,chronoFrame,CHRONO_EXPOSURES,CHRONO_STATURE} from '../vendor/ruwa/src/combat/chrono-kit'
import {twinCue} from '../vendor/ruwa/src/combat/twin-tempest'
import {isThrow} from '../vendor/ruwa/src/combat/runtime'
import {throwTransform,throwArt} from './paired-throw-art'
import {grappleArt} from './grapple-art'
import art from './art/chrono-t.json'

export const chronoSheets={...art.sheets,'chrono-t-v1/fx.png':{width:1024,height:1024}}
export const chronoArt=art
export type ChronoClip=keyof typeof art.clips
export interface ChronoView {hero:RiseSprite;enemy?:RiseSprite;enemyDepth:number}
const lerp=(a:number,b:number,t:number)=>a+(b-a)*Math.max(0,Math.min(1,t))
/** Shared original artwork, fixed action clocks and paired contact registration. */
export class ChronoLive {
 private motion=new ChronoMotion();private combat?:ThroneDuel['combat'];private tick=-1;private view?:ChronoView
 sample(d:ThroneDuel):ChronoView|undefined{
  if(d.fighter!=='chrono-t')return
  const s=d.combat,h=s.fighters[0],e=s.fighters[1]
  if(this.combat!==s){this.combat=s;this.motion=new ChronoMotion();this.tick=-1;this.view=undefined}
  if(this.tick===s.frame&&this.view)return this.view
  this.tick=s.frame
  const neutral=this.motion.sample(h,s.frame,s.hitStop>0||!!h.timeFrozen),a=h.attack,n=chronoNormal(a?.move),m=h.twinMotion
  let clip:ChronoClip=neutral.clip,pose=neutral.pose,dir=h.reaction?.facing??a?.facing??h.facing
  const g=s.grab?.attacker===h.id?s.grab:undefined
  if(h.caughtMotion){clip='knockdown';pose=Math.min(9,Math.floor(h.caughtMotion.progress*9))}
  else if(h.clinchMotion?.role==='target'||h.grabbedBy!==null){clip=h.impact?.zone==='head'?'hit-head':'hit-body';pose=h.impact&&h.impact.age<8?3:1}
  else if(m){clip=('chain-'+m.clip) as ChronoClip;pose=m.pose}
  else if(h.clinchMotion?.role==='holder'||g?.clinch){
   clip='grab';const strike=g?.interactive?.strike,age=strike?.age??0
   pose=strike?age<6?3:age<12?4:age<18?5:age<23?6:7:2
   if(h.clinchMotion&&h.clinchMotion.frame>=144)pose=8
  }else if(a&&isThrow(a.move)){
   clip=h.throwMotion?'throw':'grab';pose=h.throwMotion?chronoFrame(CHRONO_EXPOSURES.throw,h.throwMotion.frame):chronoFrame(CHRONO_EXPOSURES.grab,a.frame)
  }else if(n&&a){clip=n.clip;pose=chronoFrame(n.ticks,a.frame)}
  else if(a?.move.startsWith('chrono-')){
   const specialClips={'chrono-warp':'warp','chrono-stop':'time-stop','chrono-meteor':'meteor','chrono-swarm':'swarm','chrono-chain':'chain-ground'} as const
   clip=specialClips[a.move as keyof typeof specialClips]
   pose=clip==='chain-ground'?Math.min(2,Math.floor(a.frame/9)):chronoFrame(CHRONO_EXPOSURES[clip as keyof typeof CHRONO_EXPOSURES],a.frame)
  }else if(d.phase==='victory'&&h.hp>0){clip='victory';pose=Math.min(9,Math.floor(d.finishTicks/8))}
  const cell=art.clips[clip][pose],path='chrono-t-v1/'+cell.sheet,size=art.sheets[path as keyof typeof art.sheets],placement=throwTransform(s,h)
  const hero:RiseSprite={cell,path,x:placement.x,y:placement.y,facing:dir,rootX:cell.rootX,rootY:cell.rootY,pixelScale:1/art.pixelDensity,depth:0,angle:0,...size}
  const style=e.grappleStyle as keyof typeof throwArt.characters
  let enemy:RiseSprite|undefined
  const recipient=(c:RiseCell,x:number,y:number,facing:1|-1,depth=1):RiseSprite=>({cell:c,path:'marionette-sprites/'+c.sheet,x,y,facing,rootY:168,depth,angle:0,width:1024,height:1024})
  if(g&&throwArt.characters[style]){
   if(g.clinch){
    const strike=g.interactive?.strike,impact=!!strike&&strike.age>=12&&strike.age<20
    const c=grappleArt[style].frames[impact?5:0],gap=(style==='counterweight-rigger'?39:style==='midnight-marionette'?54:49)-35*(1-CHRONO_STATURE)
    enemy=recipient(c,lerp(g.startX,h.x+dir*gap,(g.interactive?.age??g.frame)/12),e.y,-dir as 1|-1)
   }else if(h.throwMotion){
    const t=g.frame,rf=throwArt.characters[style].frames[t<10?8:t<20?9:t<28?10:t<36?11:t<44?12:13]
    const hands=[[18,95],[51,98],[49,95],[25,83],[11,77],[15,101],[57,93],[58,80],[30,94],[24,94]][pose]
    const rd=-dir as 1|-1,grip=rf.grip
    const heldX=h.x+dir*hands[0]*CHRONO_STATURE-rd*grip.x,heldY=Math.max(0,h.y+hands[1]*CHRONO_STATURE-grip.y)
    const release=Math.max(0,(t-28)/20)
    enemy=recipient(rf,t<28?lerp(g.startX,heldX,t/8):lerp(h.x+dir*72,g.endX,release),t<28?heldY:Math.sin(Math.PI*release)*42,e.facing,t<28?1:-1)
   }
  }
  this.view={hero,enemy,enemyDepth:enemy?.depth??1};return this.view
 }
}
export function chronoGuide(native=true){return [
 'A/D or arrows: move · S/down: crouch · W/up: jump. Hold away to guard; down + away guards low.',
 '1: jab · 2: rear cross · E: front kick · F: turning head kick.',
 'Hold down for body punches and low kicks. Jump + punch/kick for aerial attacks.',
 'Standing Space: Chrono Cascade. Release and tap for every hit — six easy links, then six timed aerial/ground hits.',
 'Forward + Space: Warp Strike. Blink behind your opponent, turn and side-kick. 3.5s recharge.',
 'Back + Space: Time Stop. Close range, brief freeze; your next hit releases them. Guard, crouch or jump counters it. 7s recharge.',
 'Crouch + Space: Meteor Bomb. Pull the comet from the shirt, throw it and watch it grow. 4s recharge.',
 '3: Wonder Wall — three miniature friends leap out, strike, then return. 4 also throws the meteor.',
 'Walk close or Shift: grab. Tap 1 / 2 for knee strikes; release direction, then A/D to shoulder-throw.',
 'Tap Shift at BREAK FREE to escape. After Marionette falls, tap Space to break the strings.'
 ]}
export function chronoChainCue(d:ThroneDuel){
 if(d.fighter!=='chrono-t'||d.phase!=='fighting')return null
 const s=d.combat,p=s.twinPair,last=[...s.events].reverse().find(e=>e.kind==='hit'&&e.actor===0&&e.move==='chrono-chain')
 if(!p&&(!last||s.frame-last.frame>66))return null
 const cue=p?twinCue(p):null,open=!!cue?.open&&!s.hitStop&&!p?.pending
 return {count:p?.hits??last?.strike??0,scale:s.hitStop?1.2:1,open,remaining:open?cue!.remaining/cue!.total:0,title:open?`TAP SPACE — HIT ${cue!.next}!`:p?.pending?'QUEUED!':p?.stage==='exit'?'LAND & RESET!':s.hitStop?'IMPACT!':'WATCH FOR SPACE',detail:open?(cue!.next<=6?'Release between taps · easy rhythm':'Timed finish · tap on the cue'):'Chrono Cascade · up to twelve hits'}
}
