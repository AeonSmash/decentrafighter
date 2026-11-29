import {createThroneDuel} from './throne-duel'
import {stepCombat,NO_INPUT} from '../vendor/ruwa/src/combat/runtime'
import {descentEligible} from '../vendor/ruwa/src/combat/descent'
import {descentFrame,descentPrompt} from './descent-art'
import {LegacyFighterArt,legacyArt,UnifiedFighterArt,unifiedArt} from './art'
import {CurtainSpriteSelector} from './cast-sprites'
import {throwTransform} from './paired-throw-art'
import {combatEventSounds,duelEffects} from './duel-feedback'
export function rehearseDescent(enemy:'curtain-rigger'|'counterweight-rigger'|'midnight-marionette'='curtain-rigger',facing:1|-1=1,powered=false,scenario='hit',unified=true){
 const d=createThroneDuel(false,'run');d.phase='fighting';d.encounter=enemy==='curtain-rigger'?1:enemy==='counterweight-rigger'?2:3
 const s=d.combat,[a,b]=s.fighters;a.x=180;b.x=180+facing*(scenario==='miss'?120:45);a.facing=facing;b.facing=-facing as 1|-1;b.grappleStyle=enemy;a.empowerSpecial=powered
 if(unified)a.artRevision='unified-v1';else delete a.artRevision
 const hero=unified?new UnifiedFighterArt():new LegacyFighterArt(),atlas=unified?unifiedArt:legacyArt,cast=new CurtainSpriteSelector(),frames=[];let serial=0,accepted=false
 for(let tick=0;tick<380;tick++){
  const input={...NO_INPUT,down:tick===12,uppercut:tick===12}
  if(scenario==='held'&&tick>=12)input.uppercut=true
  if(!accepted&&scenario!=='held'&&scenario!=='miss'&&scenario!=='block'&&descentEligible(s)&&!s.hitStop&&s.descentWindow!.age>=(scenario==='late'?40:8)){input.uppercut=true;accepted=true}
  stepCombat(s,{0:input,2:{...NO_INPUT,x:scenario==='block'?facing:0}})
  const hp=hero.sample(a,s.frame,s.hitStop>0)!,ep=cast.sample(d),hc=atlas.animations[hp.clip as keyof typeof atlas.animations].frames[hp.frame]
  const cells=[{...throwTransform(s,a),sheet:(unified?'/art/tendai-unified-v1/':'/art/scene/')+hc.sheet,cell:hc,pose:descentFrame(a)?.pose??null,ox:hp.offsetX,oy:hp.offsetY},
   {...throwTransform(s,b),sheet:'/art/marionette-sprites/'+ep.frame.sheet,cell:ep.frame,pose:descentFrame(b)?.pose??null,ox:0,oy:0}]
  const events=s.events.filter(e=>e.id>serial);serial=s.eventSerial
  frames.push({tick,cells,prompt:descentPrompt(d),hp:[a.hp,b.hp],pair:s.descent?{...s.descent}:null,window:s.descentWindow?{...s.descentWindow}:null,hitStop:s.hitStop,events,sounds:combatEventSounds(events,s.width,d.encounter),effects:duelEffects(d)})
 }
 return {frames,events:s.events}
}
