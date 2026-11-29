import manifest from './art/tendai-descent.json'
import unified from './art/tendai-unified.json'
import {unifiedPairedPose} from './tendai-unified-selection'
import {descentPose,descentEligible,DESCENT_WINDOW} from '../vendor/ruwa/src/combat/descent'
import type {PilotFighter} from '../vendor/ruwa/src/combat/runtime'
import type {ThroneDuel} from './throne-duel'
export const descentArt=manifest.characters
export function descentFrame(f:PilotFighter){
 if(f.blackHeartMotion?.role==='target'&&f.blackHeartMotion.air&&f.grappleStyle&&f.grappleStyle!=='chrono-t'&&f.grappleStyle!=='ember-dwarf'&&f.grappleStyle!=='ontherise')return descentArt[f.grappleStyle].frames[f.blackHeartMotion.receiver]
 if(f.twinMotion?.role==='target'&&(f.twinMotion.clip!=='ground'||f.twinMotion.airborneTarget)&&f.grappleStyle&&f.grappleStyle!=='chrono-t'&&f.grappleStyle!=='ember-dwarf'&&f.grappleStyle!=='ontherise')return descentArt[f.grappleStyle].frames[f.twinMotion.receiver]
 if(f.dwarfAerialMotion?.role==='target'&&f.grappleStyle&&f.grappleStyle!=='chrono-t'&&f.grappleStyle!=='ember-dwarf'&&f.grappleStyle!=='ontherise')return descentArt[f.grappleStyle].frames[f.dwarfAerialMotion.receiver]
 if(f.artRevision==='unified-v1'&&f.descentMotion){const p=unifiedPairedPose(f)!;return unified.animations[p.clip as keyof typeof unified.animations].frames[p.frame]}
 return f.descentMotion&&f.grappleStyle&&f.grappleStyle!=='chrono-t'&&f.grappleStyle!=='ember-dwarf'&&f.grappleStyle!=='ontherise'?descentArt[f.grappleStyle].frames[descentPose(f.descentMotion)]:null
}
export function descentPrompt(d:ThroneDuel,suspended=false,native=false){
 if(suspended||d.paused||d.phase!=='fighting')return null
 const s=d.combat,w=s.descentWindow,key='SPACE'
 // Clear the large instruction before contact: the aerial bodies pass through
 // this screen region. The accepted-hit HUD/audio carry the rest of the move.
 if(s.descent)return s.descent.frame<6?{mode:'success' as const,title:'FOLLOW-UP!',key:'',detail:'Three aerial hits → ground punch → jump off',progress:0}:null
 if(!w||!descentEligible(s))return null
 const held=s.fighters.find(f=>f.id===w.attacker)!.previous,ready=w.released&&!s.hitStop&&!held.down&&!held.uppercut
 return {mode:ready?'open' as const:'prepare' as const,title:ready?'PRESS NOW — FOLLOW UP!':'RELEASE CROUCH + SPECIAL',key,emphasis:'descent' as const,
  detail:ready?(held.down||held.uppercut?`Release S and ${key}, then tap ${key} now!`:`Tap ${key} now — do not hold S`):`Let go of S and ${key}. Tap ${key} when this turns gold.`,progress:Math.max(0,1-w.age/DESCENT_WINDOW)}
}
