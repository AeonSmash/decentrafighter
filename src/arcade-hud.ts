import {duelEnemyVisible,type ThroneDuel} from './throne-duel'

/** One transparent 1024-square texture, shared by browser and native HUD. */
export const ARCADE_ATLAS='art/arcade-hud-v1/announcements.png'
export const ARCADE_BADGES={
 victory:{cell:0,label:'VICTORY!'},defeat:{cell:1,label:'DEFEAT'},
 paused:{cell:2,label:'PAUSED'},escape:{cell:3,label:'BREAK FREE!'},
 finish:{cell:4,label:'FINISH!'},hype:{cell:5,label:'HYPE READY!'},
 challenger:{cell:6,label:'NEXT CHALLENGER'},marionette:{cell:7,label:'MARIONETTE!'}
} as const
export type ArcadeBadge=keyof typeof ARCADE_BADGES
export function arcadeUvs(badge:ArcadeBadge){
 const cell=ARCADE_BADGES[badge].cell,l=(cell%2)/2,r=l+.5,t=1-Math.floor(cell/2)/4,b=t-.25
 return [l,b,l,t,r,t,r,b]
}
export function arcadePosition(badge:ArcadeBadge){const cell=ARCADE_BADGES[badge].cell;return `${cell%2*100}% ${Math.floor(cell/2)*100/3}%`}

/** Presentation only; never advance clocks, pause combat or announce a concealed boss. */
export function fightAnnouncement(d:ThroneDuel):{badge:ArcadeBadge;detail:string}|null{
 if(d.phase==='victory')return {badge:'victory',detail:`THE THEATRE IS FREE${d.finale?.cast?' · THREADBREAKER!':''}`}
 if(d.phase==='defeat')return {badge:'defeat',detail:d.elapsedSeconds>=292?'Time is up. Retry for another run.':'The strings still hold. Retry for another run.'}
 if(d.paused)return {badge:'paused',detail:'Resume when ready · the run timer keeps going'}
 if(d.phase==='finisher')return {badge:'finish',detail:d.finale?.burstAt===null?'Release Space, then tap once · break the strings!':'THE LAST STRINGS BREAK!'}
 if(d.phase==='transition')return {badge:'challenger',detail:d.encounter===1?'FIRST STRING BROKEN · Counterweight approaches':'BOTH STRINGS BROKEN · the curtain is opening'}
 if(d.phase==='reveal'&&duelEnemyVisible(d))return {badge:'marionette',detail:'THE HIDDEN MASTER TAKES THE STAGE'}
 return null
}
