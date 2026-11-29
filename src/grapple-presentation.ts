import {CLINCH_BREAKS,CLINCH_HITS,canBreakClinch,HOLD_LIMIT} from '../vendor/ruwa/src/combat/clinch'
import type {PilotFighter} from '../vendor/ruwa/src/combat/runtime'
import type {ThroneDuel} from './throne-duel'
import {CHRONO_STATURE} from '../vendor/ruwa/src/combat/chrono-kit'

// Visible knuckle and receiving-surface landmarks, in packed 192px cells relative
// to the common (96,168) sole origin. Read from the original grapple drawings;
// the torso/chin edges are surfaces, not the actor's simulation centre.
export const grappleLandmarks={
 'chrono-t':{body:{x:35*CHRONO_STATURE,y:62*CHRONO_STATURE},head:{x:38*CHRONO_STATURE,y:96*CHRONO_STATURE},receiveBody:14,receiveHead:10},
 ontherise:{body:{x:37,y:75},head:{x:37,y:109},receiveBody:14,receiveHead:10},
 'ember-dwarf':{body:{x:32,y:54},head:{x:32,y:54},receiveBody:18,receiveHead:12},
 tendai:{body:{x:12,y:58},head:{x:24,y:85},receiveBody:14,receiveHead:10},
 'curtain-rigger':{body:{x:10,y:61},head:{x:24,y:90},receiveBody:10,receiveHead:10},
 'counterweight-rigger':{body:{x:12,y:56},head:{x:22,y:83},receiveBody:18,receiveHead:18},
 'midnight-marionette':{body:{x:16,y:55},head:{x:24,y:91},receiveBody:10,receiveHead:12}
} as const

export function grappleHand(f:Pick<PilotFighter,'grappleStyle'|'artRevision'|'clinchMotion'>,zone:'body'|'head',frame=f.clinchMotion?.frame??0){
 if(f.artRevision==='unified-v1')return zone==='body'?{x:18,y:58}:frame>=128?{x:25,y:88}:{x:32,y:88}
 return grappleLandmarks[f.grappleStyle??'tendai'][zone]
}

/** Pull the captive into the compact strike, then settle back to restraint.
 * Whole-pose movement only: the drawings, their scale and grounded soles stay intact. */
export function grappleSpacing(holder:PilotFighter,target:PilotFighter,frame:number){
 if(!holder.grappleStyle||!target.grappleStyle)return 34
 const hit=CLINCH_HITS.find(t=>frame<=t+14)
 if(hit===undefined)return 34
 const age=frame-hit
 if(age< -12)return 34
 const a=grappleLandmarks[holder.grappleStyle],b=grappleLandmarks[target.grappleStyle]
 const reach=grappleHand(holder,hit===24?'body':'head',hit).x
 const gap=reach+(hit===24?b.receiveBody:b.receiveHead)
 const u=age<0?(age+12)/12:1-age/14,weight=Math.max(0,u*u*(3-2*u))
 return 34+(gap-34)*weight
}

/** Action-clock sampling keeps pose, recoil and cue stationary through hitstop. */
export function grappleContact(frame:number){
 let index=CLINCH_HITS.length-1
 while(index>=0&&frame<CLINCH_HITS[index])index--
 return index<0?null:{index,age:frame-CLINCH_HITS[index]}
}

/** A short impact-driven push, not a per-frame scale or a change to combat reach. */
export function grappleRecoil(f:PilotFighter){
 const m=f.clinchMotion
 if(!m||m.role!=='target'||m.frame>=144)return 0
 const hit=grappleContact(m.frame)
 if(!hit||hit.age>=14)return 0
 const travel=[3,4,5][hit.index]
 return hit.age<=3?travel*hit.age/3:travel*(1-(hit.age-3)/11)
}

export function grappleEscapePrompt(d:ThroneDuel,suspended=false){
 if(suspended||d.paused||d.phase!=='fighting')return null
 const g=d.combat.grab,hero=d.combat.fighters[0]
 if(g?.interactive&&g.attacker===hero.id&&hero.character==='ember-dwarf'){
  const ready=g.interactive.idle>=25&&!d.combat.hitStop
  return {mode:ready?'open' as const:'prepare' as const,title:ready?'CASKBREAKER TOSS!':'GRIP CAUGHT',key:ready?'SPACE / Q':'',detail:ready?'Release, then tap to throw behind you. The opponent can escape!':'Set the grip — get ready to throw.',progress:Math.max(0,1-g.interactive.age/97)}
 }
 if(g?.interactive&&g.attacker===hero.id){
  const ready=!g.interactive.strike&&!g.interactive.turn&&g.interactive.idle>=12&&d.combat.hitStop===0
  return {mode:ready?'open' as const:'prepare' as const,title:ready?'CHOOSE YOUR NEXT MOVE':'HOLD — CONTACT',key:ready?'PRESS':'',
   detail:ready?(d.fighter==='ontherise'?'Tap PUNCH: body → Ganana → body · A/D: throw':'S+PUNCH: body · W+PUNCH: head · A/D: throw'):'Let it connect. Release punch before the next strike.',
   progress:Math.max(0,1-g.interactive.age/HOLD_LIMIT)}
 }
 if(g?.clinch&&g.target===hero.id){
  if(g.interactive){const open=canBreakClinch(g)&&d.combat.hitStop===0;return {mode:open?'open' as const:'prepare' as const,title:open?'BREAK FREE!':'GRABBED — GET READY',key:'SHIFT',detail:open?'RELEASE, THEN TAP SHIFT NOW':'Release Shift. Tap when this turns gold.',progress:1}}
  const next=CLINCH_BREAKS.find(([,end])=>g.frame<end)
  if(!next)return null // No false invitation during the final strike.
  const [start,end]=next,open=g.frame>=start&&d.combat.hitStop===0
  return {mode:open?'open' as const:'prepare' as const,
   title:open?'BREAK FREE!':'GRABBED — GET READY',key:'SHIFT',
   detail:open?(g.escapeHeld?'RELEASE, THEN TAP SHIFT NOW':'TAP SHIFT NOW — ONCE'): 'Release Shift. Tap when this turns gold.',
   progress:open?(end-g.frame)/(end-start):1}
 }
 const last=[...d.combat.events].reverse().find(e=>e.kind==='grapple-break'&&e.actor===hero.id)
 if(!g&&last&&d.combat.frame-last.frame<40)return {mode:'success' as const,title:'GRIP BROKEN!',key:'',detail:'You are free — move or counter.',progress:0}
 return null
}
