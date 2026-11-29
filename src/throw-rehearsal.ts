import {grappleLayers} from './grapple-layers'
import {grappleEscapePrompt} from './grapple-presentation'
import {createThroneDuel} from './throne-duel'
import {stepCombat,NO_INPUT,type PilotInput} from '../vendor/ruwa/src/combat/runtime'
import {LegacyFighterArt,legacyArt,UnifiedFighterArt,unifiedArt} from './art'
import {CurtainSpriteSelector} from './cast-sprites'
import {throwTransform,throwPose} from './paired-throw-art'
import {combatEventSounds,duelEffects} from './duel-feedback'
export function rehearseThrow(enemy:'curtain-rigger'|'counterweight-rigger'|'midnight-marionette'='curtain-rigger',role='hero',facing:1|-1=1,scenario='hit',mode='throw',unified=true){
 const d=createThroneDuel();d.phase='fighting';d.encounter=enemy==='curtain-rigger'?1:enemy==='counterweight-rigger'?2:3
 const s=d.combat,[h,e]=s.fighters;e.grappleStyle=enemy
 if(unified)h.artRevision='unified-v1';else delete h.artRevision
 const holder=role==='hero'?h:e,target=role==='hero'?e:h
 const interactive=mode==='interactive';if(interactive)holder.contextualControls=true
 holder.x=scenario==='wall'?(facing===1?25:335):scenario==='front-wall'?(facing===1?295:65):180
 target.x=holder.x+facing*(scenario==='miss'?100:40);holder.facing=facing;target.facing=facing===1?-1:1
 target.stationaryGuard=true
 const heroArt=unified?new UnifiedFighterArt():new LegacyFighterArt(),atlas=unified?unifiedArt:legacyArt,enemyArt=new CurtainSpriteSelector(),frames=[];let serial=0
 for(let tick=0;tick<(interactive?350:mode==='grapple'?240:180);tick++){
  const attack:PilotInput={...NO_INPUT,grab:tick===12,down:mode==='grapple'||interactive},receive:PilotInput={...NO_INPUT}
  if(interactive&&s.grab?.interactive){
   const g=s.grab,hold=g.interactive!
   if(!s.hitStop&&!hold.strike&&!hold.turn&&hold.idle>=18){
    attack.down=false
    if((scenario==='forward'||scenario==='backward')&&(g.hits??0)>0)attack.x=scenario==='forward'?facing:-facing
    else {attack.lp=true;attack.down=(g.hits??0)%2===0}
   }
   if(scenario==='escape-first'&&(g.hits??0)>0&&!hold.strike&&hold.idle>=15)receive.grab=true
  }
  if(mode==='grapple'){
   const age=s.grab?.frame??-1
   receive.grab=scenario==='escape-first'?age===40:scenario==='escape-second'?age===92:scenario==='held-escape'?tick>=14:scenario==='early-escape'?age===28:false
  }
  if(scenario==='guard')receive.x=-facing
  if(scenario==='jump'&&tick===17)receive.jump=true
  if(scenario==='interrupt'&&tick===12)receive.lp=true
  stepCombat(s,{[holder.id]:attack,[target.id]:receive})
  const hp=heroArt.sample(h,s.frame,s.hitStop>0)!,ep=enemyArt.sample(d),hc=atlas.animations[hp.clip as keyof typeof atlas.animations].frames[hp.frame]
  const cells=[{...throwTransform(s,h),parts:grappleLayers(h),sheet:(unified?'/art/tendai-unified-v1/':'/art/scene/')+hc.sheet,cell:hc,pose:throwPose(h),ox:hp.offsetX,oy:hp.offsetY},
   {...throwTransform(s,e),parts:grappleLayers(e),sheet:'/art/marionette-sprites/'+ep.frame.sheet,cell:ep.frame,pose:throwPose(e),ox:0,oy:0}]
  const events=s.events.filter(ev=>ev.id>serial);serial=s.eventSerial
  frames.push({tick,cells,escape:grappleEscapePrompt(d),hp:[h.hp,e.hp],clinch:[h.clinchMotion?{...h.clinchMotion}:null,e.clinchMotion?{...e.clinchMotion}:null],grab:s.grab?structuredClone(s.grab):null,hitStop:s.hitStop,sounds:combatEventSounds(events),effects:duelEffects(d)})
 }
 return {frames,events:s.events}
}
