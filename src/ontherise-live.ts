import type {ThroneDuel} from './throne-duel'
import {prismRushFrame} from '../vendor/ruwa/src/combat/prism-rush'
import {rushArt,rushPartner} from './ontherise-rush'
import {hypnosisFrame} from '../vendor/ruwa/src/combat/hypnosis'
import {hypnosisArt,hypnosisPartner} from './ontherise-hypnosis'
import {CurtainSpriteSelector} from './cast-sprites'
import {RiseMotion} from './ontherise-motion'
import {GananaPresentation} from './ontherise-partner'
import {riseGrappleView,riseGrappleArt} from './ontherise-grapple-art'
import {perchAnchor} from './ontherise-anchors'
import {riseNormal,riseNormalFrame,type RiseNormal} from '../vendor/ruwa/src/combat/ontherise-kit'
import {doubleTroubleFrame} from '../vendor/ruwa/src/combat/double-trouble'
import {twinCompanion,twinCue} from '../vendor/ruwa/src/combat/twin-tempest'
import {throwTransform} from './paired-throw-art'
import base from './art/ontherise.json'
import chain from './art/ontherise-chain.json'
import motionArt from './art/ontherise-motion.json'
import normals from './art/ontherise-normals.json'
import dimensions from './art/ontherise-sheets.json'

export interface RiseCell {sheet:string;x:number;y:number;w:number;h:number;pose?:number}
export interface RiseSprite {opacity?:number;cell:RiseCell;path:string;x:number;y:number;facing:1|-1;rootX?:number;rootY:number;pixelScale?:number;depth:number;angle:number;width:number;height:number}
export interface RiseLiveView {hero:RiseSprite;partner:RiseSprite;enemy?:RiseSprite;enemyDepth:number;contact?:{x:number;y:number}}
export const riseSheets=dimensions
/** One shared, fixed-tick presentation for the browser and native throne. */
export class RiseLive {
 private motion=new RiseMotion();private partner=new GananaPresentation();private cast=new CurtainSpriteSelector()
 private combat?:ThroneDuel['combat'];private tick=-1;private view?:RiseLiveView
 sample(d:ThroneDuel):RiseLiveView|undefined{
  if(d.fighter!=='ontherise')return
  if(this.combat!==d.combat){this.combat=d.combat;this.motion=new RiseMotion();this.partner=new GananaPresentation();this.cast=new CurtainSpriteSelector();this.tick=-1;this.view=undefined}
  const s=d.combat,h=s.fighters[0],e=s.fighters[1]
  if(this.tick===s.frame&&this.view)return this.view
  this.tick=s.frame
  const frozen=s.hitStop>0,enemy=this.cast.sample(d),neutral=this.motion.sample(h,s.frame,frozen),a=h.attack,n=riseNormal(a?.move)
  const normal=n&&a?normals.clips[n.clip][riseNormalFrame(a.move as RiseNormal,a.frame)]:undefined
  const rushing=a?.move==='prism-rush'?rushArt.clips.ontherise[prismRushFrame(a.frame)]:undefined
  const hypnotic=a?.move==='hypnosis'?hypnosisArt.clips.ontherise[hypnosisFrame(a.frame)]:undefined
  const grapple=h.clinchMotion?.role==='target'||h.grabbedBy!==null?undefined:riseGrappleView(s),m=h.twinMotion
  const cp=twinCompanion(s,perchAnchor(enemy.frame,e.x,e.y,enemy.facing))
  // Incoming holds and airborne throws use OTR's own reactions, never Tendai.
  const incoming=h.clinchMotion?.role==='target'||h.grabbedBy!==null
  const caught=h.caughtMotion
  const reaction=caught?motionArt.clips.knockdown[Math.min(9,Math.floor(caught.progress*9))]:incoming?motionArt.clips[h.impact?.zone==='head'?'hit-head':'hit-body'][h.impact&&h.impact.age<8?3:0]:undefined
  const entryTick=a?.frame??0,entryPose=entryTick<8?0:entryTick<16?1:entryTick<22?2:entryTick<30?3:entryTick<38?1:0
  // Upper-back landmarks read from the approved ground-chain atlas (sole origin 96,168).
  const entryBack=[[-9,103],[-10,76],[-18,76],[-10,80]][entryPose]
  const entrySocket=a?.move==='twin-tempest'&&!m?{back:entryBack,rotation:0}:undefined
  const socket=entrySocket??reaction??grapple?.frame??normal??rushing??hypnotic??(!a&&!m?neutral.frame:undefined)
  const p=this.partner.sample(h,s.frame,frozen,grapple?.partner??rushPartner(h)??hypnosisPartner(h)??(cp?{...cp,frame:cp.pose,chainPose:cp.pose}:undefined),socket?{x:socket.back[0],y:socket.back[1],rotation:'rotation' in socket?socket.rotation:0,backToAudience:'backToAudience' in socket?socket.backToAudience:false,bodyFacing:grapple?.frame.bodyFacing as 1|-1|undefined}:undefined)
  const sprite=(path:string,cell:RiseCell,x:number,y:number,facing:1|-1,rootY=168,depth=0,angle=0):RiseSprite=>{
   const size=(dimensions as Record<string,{width:number;height:number}>)[path]??{width:1024,height:1024}
   return {cell,path,x,y,facing,rootY,depth,angle,...size}
  }
  let cell:RiseCell=neutral.frame,path='ontherise-motion-v1/'+cell.sheet,dir=neutral.facing
  if(reaction){cell=reaction;path='ontherise-motion-v1/'+cell.sheet}
  else if(grapple){cell=grapple.frame;path='ontherise-grapple-v1/'+cell.sheet;dir=grapple.facing}
  else if(normal&&a){cell=normal;path='ontherise-normals-v1/'+cell.sheet;dir=a.facing}
  else if(rushing&&a){cell=rushing;path='ontherise-rush-v1/'+cell.sheet;dir=a.facing}
  else if(hypnotic&&a){cell=hypnotic;path='ontherise-hypnosis-v1/'+cell.sheet;dir=a.facing}
  else if(m||a?.move==='twin-tempest'){
   const t=a?.frame??0,entry=t<8?0:t<16?1:t<22?2:t<30?3:t<38?1:0
   cell=m?chain.clips[m.clip][m.pose]:chain.clips.ground[entry];path='ontherise-chain-v1/'+cell.sheet;dir=a?.facing??h.facing
  }else if(a?.move==='double-trouble'){cell={...base.clips.ontherise[doubleTroubleFrame(a.frame)],sheet:base.sheet};path='ontherise-v2/'+base.sheet;dir=a.facing}
  const inFront=grapple?.enemy?!grapple.enemy.front:a?.move==='double-trouble'&&a.frame<38||m?.clip==='ground'
  const enemyDepth=inFront||p.perched?1:-1
  const place=throwTransform(s,h)
  const hero=sprite(path,cell,reaction?place.x:h.x,reaction?place.y:h.y,dir,168,0,reaction&&'angle' in place?place.angle??0:0)
  const mounted=p.mountedView?base.mountedViews[p.mountedView]:undefined
  const gc=!mounted&&p.grappleClip&&p.grapplePose!==undefined?riseGrappleArt.clips[p.grappleClip][p.grapplePose]:undefined
  const cc=!mounted&&p.chainPose!==undefined?chain.clips.ganana[p.chainPose]:undefined
  const rc=!mounted&&p.rushPose!==undefined?rushArt.clips.ganana[p.rushPose]:undefined
  const hc=!mounted&&p.hypnosisPose!==undefined?hypnosisArt.clips.ganana[p.hypnosisPose]:undefined
  const pc={sheet:base.sheet,...(mounted??rc??hc??gc??cc??base.clips.ganana[p.frame])}
  const partner=sprite(rc?'ontherise-rush-v1/'+rc.sheet:hc?'ontherise-hypnosis-v1/'+hc.sheet:gc?'ontherise-grapple-v1/'+gc.sheet:cc?'ontherise-chain-v1/'+cc.sheet:'ontherise-v2/'+base.sheet,pc,p.x,p.y,p.facing,96,p.perched?.5:p.front?-2:2,-(p.rotation??0)*Math.PI/180)
  const r=grapple?.enemy
  this.view={hero,partner,enemy:r?sprite('marionette-sprites/'+r.frame.sheet,r.frame,r.x,r.y,r.facing,168,enemyDepth):undefined,enemyDepth,contact:grapple?.contact}
  return this.view
 }
}

export function riseGuide(native=true){return [
 'A/D or arrows: move · S/down: crouch · W/up: jump. Hold away to guard; down + away guards low.',
 '1: jab · 2: right cross · E: low kick · F: roundhouse. Hold S for crouching attacks.',
 'Standing Space: Twin Tempest. Release and tap for each hit. First six are forgiving; last six need the timing cue.',
 'Crouch + Space: Double Trouble — crouch punch, right swing, then Ganana hits twice.',
 'Forward + Space: Prism Rush — advancing palm, then Ganana knockback. 4s recharge. Forward means toward the opponent.',
 'Back + Space: Hypnosis — brief daze, broken by damage. 5s recharge. Back means away from the opponent.',
 '3 also triggers Double Trouble.',
 'Shift or walk close: Prism Clinch. Release direction, then A/D to throw.',
 'While holding: tap 1 / 2 for body → Ganana → body. Maximum three strikes.',
 'Tap Shift at BREAK FREE to escape an enemy grab.',
 'After Marionette falls: release, then tap Space to break the strings.'
 ]}
export function riseChainCue(d:ThroneDuel){
 if(d.fighter!=='ontherise'||d.phase!=='fighting')return null
 const s=d.combat,p=s.twinPair,last=[...s.events].reverse().find(e=>e.kind==='hit'&&e.actor===0&&e.move==='twin-tempest')
 if(!p&&(!last||s.frame-last.frame>66))return null
 const cue=p?twinCue(p):null,open=!!cue?.open&&!s.hitStop&&!p?.pending
 return {count:p?.hits??last?.strike??0,scale:s.hitStop?1.2:1,open,remaining:open?cue!.remaining/cue!.total:0,
 title:open?`TAP SPACE — HIT ${cue!.next}!`:p?.pending?'QUEUED!':p?.stage==='exit'?'BACK TOGETHER!':s.hitStop?'IMPACT!':'WATCH FOR SPACE',
 detail:open?(cue!.next<=6?'Release between taps · easy rhythm':'Timed finish · one tap on the cue'):p?.stage==='launch'?'Airborne! Get ready to tap Space':'Ganana returns back-to-back'}
}
