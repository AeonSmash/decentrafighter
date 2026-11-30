import {chronoEffects} from './chrono-effects'
import {hypnosisEffects} from './hypnosis-effects'
import {riseGrappleView} from './ontherise-grapple-art'
import {dwarfArt} from './dwarf-fighter-art'
import {fireProjectileEffects} from './fire-projectiles'
import {enemyTaunting} from './enemy-intro'
import {TENDAI_HIT_SOUNDS,tendaiContactSound} from './tendai-hit-audio'
import {isFireContact} from './fire-reaction'
import {fireReactionEffects} from './fire-reaction'
import {canBreakClinch} from '../vendor/ruwa/src/combat/clinch'
import {grappleHand} from './grapple-presentation'
import {attackBox,moveFor,type PilotEvent} from '../vendor/ruwa/src/combat/runtime'
import {unifiedContact,unifiedTendaiContacts} from '../vendor/ruwa/src/combat/unified-tendai-contact'
import {throwTethers,throwTransform} from './paired-throw-art'
import {contactFeel} from '../vendor/ruwa/src/combat/impact-feel'
import {tendaiSpecialPose} from '../vendor/ruwa/src/pilot/special-motion'
import {duelHero,duelRigger,countdownCue,type ThroneDuel,DUEL_WIDTH} from './throne-duel'

const BASE_SOUND_NAMES=['punch-light','punch-heavy','kick-light','kick-heavy','special','hit-light','hit-heavy','block','step','jump','land','cloth','guard','tell-jab','tell-sweep','tell-lunge','punish','ready','victory','defeat','countdown-three','countdown-two','countdown-one','fight-start','uppercut-load','uppercut-rise','hit-uppercut-body','hit-uppercut-chin','hit-uppercut-finish','block-uppercut','uppercut-land','hype-ready','hype-ignite','hype-hit','taunt-rigger','taunt-counterweight','taunt-marionette','flesh-body','wood-body','metal-body','porcelain-body','fire-contact','fire-out'] as const
export const DWARF_SOUNDS=['dwarf-light','dwarf-heavy','dwarf-block','dwarf-swing','dwarf-smoke','dwarf-molotov-ignite','dwarf-molotov-release','dwarf-molotov-impact'] as const
export const FIRE_SOUNDS=['fire-flight','fire-burst','fire-bottle-flight','fire-bottle-burst','fire-bottle-plant'] as const
export const HERO_VOICES=['chrono-taunt-time','chrono-taunt-clock','chrono-fight'] as const
export const SOUND_NAMES=[...BASE_SOUND_NAMES,...TENDAI_HIT_SOUNDS,...DWARF_SOUNDS,...FIRE_SOUNDS,...HERO_VOICES] as const
export type DuelSound=typeof SOUND_NAMES[number]
export function duelAudioFile(name:DuelSound){return `${name}.${name.startsWith('tendai-hit-')||name.startsWith('dwarf-')||name.startsWith('chrono-')||(FIRE_SOUNDS as readonly string[]).includes(name)?'ogg':'wav'}`}
export interface SoundCue {name:DuelSound;volume:number;pan:number;file?:DuelSound}
/** Benchmark only: enemy attacks and Tendai's other moves retain their current mix. */
const uppercutBenchmark=(e:PilotEvent)=>e.actor===0&&e.move==='uppercut-hp'&&!e.descent
/** Sample once per render, even while combat is locked. Never replay missed beats. */
export class OpeningFeedback {
 private last=-1
 update(d:ThroneDuel,enabled=true):SoundCue[]{
  const cue=countdownCue(d)
  if(!cue){if(d.openingSeconds>=3.8)this.last=3;return []}
  const beat=cue==='fight'?3:3-Number(cue)
  if(beat<=this.last)return []
  this.last=beat
  return enabled&&!d.paused?[{name:cue==='fight'?'fight-start':cue==='3'?'countdown-three':cue==='2'?'countdown-two':'countdown-one',volume:cue==='fight'?.95:.8,pan:0}]:[]
 }
}
export function actionSound(move:NonNullable<PilotEvent['move']>):DuelSound{
 if(move.startsWith('throw-'))return 'cloth'
 const normal=move.replace(/^(low|air)-/,'')
 if(!['lp','hp','lk','hk'].includes(normal))return 'special'
 return `${normal.endsWith('p')?'punch':'kick'}-${normal.startsWith('h')?'heavy':'light'}` as DuelSound
}
export function combatEventSounds(events:readonly PilotEvent[],width=DUEL_WIDTH,encounter?:1|2|3,dwarf=false,ontherise=false,chrono=false,empress=false):SoundCue[]{
 const sounds:SoundCue[]=[],emit=(name:DuelSound,e:PilotEvent,volume:number,file?:DuelSound)=>sounds.push({name,file,volume,pan:Math.max(-1,Math.min(1,(e.x/width-.5)*1.2))})
 for(const e of events){
  if(e.move==='black-heart'){if(e.kind==='action')emit('cloth',e,.4);if(e.kind==='hit'){emit('hit-heavy',e,(e.strike??1)>=10?.96:.8,(e.strike??1)>=10?'tendai-hit-08':(e.strike??1)===4?'tendai-hit-06':'tendai-hit-04');if(encounter)emit(encounter===1?'wood-body':encounter===2?'metal-body':'porcelain-body',e,.4)}if(e.kind==='block')emit('block',e,.6);continue}
  if(e.move==='raccoon-royalty'){
   if(e.kind==='action')emit('cloth',e,.4)
   if(e.kind==='hit'){emit('hit-heavy',e,e.strike===3?.94:.78);if(encounter)emit(encounter===1?'wood-body':encounter===2?'metal-body':'porcelain-body',e,.45)}
   if(e.kind==='block')emit('block',e,.6)
   continue
  }
  if(chrono&&e.actor===0){
   if(e.kind==='action')emit(e.move==='chrono-stop'?'hype-ready':'cloth',e,.38)
   if(e.kind==='launch'&&e.move==='chrono-warp')emit('hype-ignite',e,.48)
   if(e.kind==='projectile'&&e.move==='chrono-meteor')emit('fire-flight',e,.62)
   if(e.kind==='hit'){
    if(e.move==='chrono-stop')emit('guard',e,.75)
    else if(e.move==='chrono-meteor')emit('fire-bottle-burst',e,.9)
    else {const kick=e.move?.endsWith('k')||e.move==='chrono-warp'||e.move==='chrono-chain';emit('hit-heavy',e,.85,kick?'tendai-hit-06':e.move?.endsWith('hp')?'tendai-hit-09':'tendai-hit-04')}
   }
   if(e.kind==='block')emit('block',e,.65,'tendai-hit-04')
   if(e.kind==='slam'||e.kind==='ground-impact')emit('hit-heavy',e,.85,'tendai-hit-08')
   if(e.kind==='jump'||e.kind==='land'||e.kind==='grab'||e.kind==='grapple-break')emit(e.kind==='jump'?'jump':e.kind==='land'?'land':'cloth',e,.5)
   continue
  }
  if(empress&&e.actor===0){
   if(e.kind==='grab')emit('cloth',e,.6)
   if(e.kind==='slam')emit('land',e,.8)
   if(e.kind==='jump'||e.kind==='land')emit(e.kind,e,.45)
   if(e.kind==='ground-impact')emit('land',e,.7)
   if(e.kind==='action'&&e.move)emit(actionSound(e.move),e,.42)
   if(e.kind==='hit'){
    const heavy=e.move==='rainbow-riot'||e.move==='glitch-queen'||e.move?.endsWith('hp')||e.move?.endsWith('hk')
    emit(heavy?'hit-heavy':'hit-light',e,heavy?.9:.75)
    if(encounter)emit(encounter===1?'wood-body':encounter===2?'metal-body':'porcelain-body',e,.4)
   }
   if(e.kind==='block')emit('block',e,.6)
   continue
  }
  if(e.move==='prism-rush'){
   if(e.kind==='action')emit('cloth',e,.4)
   if(e.kind==='hit')emit('hit-heavy',e,e.strike===2?.96:.82,e.strike===2?'tendai-hit-08':'tendai-hit-09')
   if(e.kind==='block')emit('block',e,.6)
   continue
  }
  if(e.move==='hypnosis'){if(e.kind==='action')emit('hype-ready',e,.38);if(e.kind==='hit')emit('hype-ignite',e,.55);if(e.kind==='block')emit('guard',e,.5);continue}
  if(e.kind==='projectile'&&e.actor===0&&e.move?.startsWith('fireball'))emit('fire-flight',e,.7)
  if(e.actor===0&&e.move?.startsWith('fireball')&&(e.kind==='hit'||e.kind==='block'))emit('fire-burst',e,e.kind==='hit'?.8:.4)
  if(ontherise&&e.actor===0){
   if(e.kind==='action')emit('cloth',e,.35)
   if(e.kind==='hit'){
    const normal=e.move?.replace('low-',''),index=['lp','hp','lk','hk'].indexOf(normal??'')
    const file:DuelSound=e.move==='throw-hp'?'tendai-hit-08':index>=0?(['tendai-hit-04','tendai-hit-09','tendai-hit-07-short','tendai-hit-06'] as const)[index]:e.clinch?(['tendai-hit-04','tendai-hit-09','tendai-hit-06'] as const)[(e.strike??1)-1]:(['tendai-hit-04','tendai-hit-09','tendai-hit-07-short','tendai-hit-06'] as const)[((e.strike??1)-1)%4]
    emit('hit-heavy',e,.85,file)
   }
   if(e.kind==='block')emit('block',e,.6)
   if(e.kind==='grab'||e.kind==='grapple-break')emit('cloth',e,.5)
   if(e.kind==='jump'||e.kind==='land'||e.kind==='slam')emit(e.kind==='jump'?'jump':'land',e,.5)
   continue
  }
  if(dwarf&&(e.actor===0||e.target===0&&e.kind==='block')){
   if(e.kind==='action')emit(e.move==='dwarf-breath'?'cloth':'dwarf-swing',e,e.move==='dwarf-breath'?.35:.55)
   if(e.kind==='launch'&&e.move==='dwarf-breath')emit('fire-flight',e,.8)
   if(e.kind==='launch'&&(e.move==='dwarf-molotov'||e.move==='dwarf-furnace'))emit('dwarf-molotov-ignite',e,.6)
   if(e.kind==='projectile'&&(e.move==='dwarf-smoke'||e.move==='dwarf-molotov'))emit(e.move==='dwarf-smoke'?'dwarf-smoke':'fire-bottle-flight',e,.7)
   if(e.kind==='hit'&&e.move!=='dwarf-smoke')emit(e.move==='dwarf-breath'?'fire-burst':e.move==='dwarf-molotov'||e.move==='dwarf-furnace'?'fire-bottle-burst':e.move==='lp'||e.move==='lk'?'dwarf-light':'dwarf-heavy',e,.85)
   if(e.kind==='grab'&&e.move==='dwarf-furnace')emit('fire-bottle-plant',e,.7)
   if(e.kind==='block'&&e.move==='dwarf-molotov')emit('fire-bottle-burst',e,.4)
   if(e.kind==='block')emit('dwarf-block',e,.65)
   if(e.kind==='miss'&&e.move==='dwarf-molotov'&&e.y<10)emit('fire-bottle-burst',e,.45)
   if(e.kind==='grab'||e.kind==='grapple-break')emit('cloth',e,.65)
   if(e.kind==='jump'||e.kind==='land')emit(e.kind,e,.5)
   continue
  }
  const volume=e.actor===0?.65:.48
  const uppercut=uppercutBenchmark(e)
  const selected=tendaiContactSound(e)
  if(e.empowered&&e.kind==='action')emit('hype-ignite',e,.35)
  if(e.empowered&&e.kind==='hit')emit('hype-hit',e,.24)
  if(e.kind==='action'&&e.move)emit(uppercut?'uppercut-load':actionSound(e.move),e,uppercut?.42:volume)
  if(e.kind==='hit'){
   const feel=contactFeel(e.move??'',e.strike,e.strikes)
   const name=e.descent&&e.strike?(['hit-uppercut-body','hit-heavy','hit-uppercut-chin','hit-uppercut-finish'] as const)[e.strike-1]:e.contactZone?(e.contactZone==='body'?'hit-uppercut-body':'hit-uppercut-chin'):e.clinch&&e.strike?(['hit-uppercut-body','hit-uppercut-chin','hit-heavy'] as const)[e.strike-1]:uppercut&&e.strike?(e.strikes===4?['hit-uppercut-body','hit-uppercut-chin','hit-heavy','hit-uppercut-finish'] as const:['hit-uppercut-body','hit-uppercut-chin','hit-uppercut-finish'] as const)[e.strike-1]:undefined
   if(selected){emit(name??(feel.heavy?'hit-heavy':'hit-light'),e,feel.volume,selected)
    if(encounter&&isFireContact(e))emit('fire-contact',e,.4)
   }else if(encounter){
    const material:DuelSound=e.target===0?'flesh-body':encounter===1?'wood-body':encounter===2?'metal-body':'porcelain-body'
    emit(name??(feel.heavy?'hit-heavy':'hit-light'),e,feel.volume,name?undefined:material)
    if(name)emit(material,e,feel.volume*.35)
    if(isFireContact(e))emit('fire-contact',e,.4)
   }else emit(name??(feel.heavy?'hit-heavy':'hit-light'),e,feel.volume)
  }
  if(e.kind==='launch'&&e.move?.startsWith('uppercut'))emit(uppercut?'uppercut-rise':'jump',e,uppercut?.38:.5)
  if(e.kind==='grapple-break')emit('cloth',e,.85)
  if(e.kind==='grab')emit('guard',e,.6)
  if(e.kind==='jump')emit('jump',e,volume)
  if(e.kind==='block'||e.kind==='counter')emit(uppercut?'block-uppercut':'block',e,.65,selected)
  if(e.kind==='land'||e.kind==='ground-impact'||e.kind==='slam')emit(uppercut?'uppercut-land':'land',e,uppercut?.48:volume)
 }
 return sounds
}
/** Presentation only: consumes actual accepted actions, never raw button presses. */
export class DuelFeedback {
 private serial=0;private encounter=0;private phase='';private tell='';private punish=0;private ending=''
 private taunted=new Set<number>();private extinguished=new Set<number>()
 private hypeSerial=0;private escapeCue='';private finaleSound=false
 private descentCue=0
 private heroVoiceAt=-1000;private heroVoiceIndex=0;private heroOpened=false
 private actors=new Map<number,{x:number;travel:number;crouch:boolean;guard:boolean;lastFoley:number}>()
 update(d:ThroneDuel):SoundCue[]{
  if(d.paused)return []
  const width=d.combat.width??DUEL_WIDTH,sounds:SoundCue[]=[],emit=(name:DuelSound,x=width/2,volume=.6)=>sounds.push({name,volume,pan:Math.max(-1,Math.min(1,(x/width-.5)*1.2))})
  if(d.finale?.cast&&!this.finaleSound&&d.elapsedSeconds-(d.finale.burstAt??0)>=.5){emit('hit-uppercut-finish',width/2,.85);this.finaleSound=true}
  if(enemyTaunting(d)&&!this.taunted.has(d.encounter)){
   emit(d.encounter===1?'taunt-rigger':d.encounter===2?'taunt-counterweight':'taunt-marionette',duelRigger(d).x,.8);this.taunted.add(d.encounter)
  }
  for(const b of d.burns??[])if(b.smoke!==null&&!this.extinguished.has(b.event)){emit('fire-out',d.combat.fighters.find(f=>f.id===b.actor)?.x??width/2,.28);this.extinguished.add(b.event)}
  const grip=d.combat.grab
  const descent=d.combat.descentWindow
  if(descent&&!d.combat.hitStop&&descent.actionId!==this.descentCue){emit('guard',width/2,.85);this.descentCue=descent.actionId}
  const escape=grip?.clinch&&grip.target===duelHero(d).id&&canBreakClinch(grip)?`${grip.attacker}:${duelRigger(d).attack?.actionId}:${grip.hits}`:''
  // Centre the instructional cue so it cannot be lost with a fighter at an edge.
  if(escape&&escape!==this.escapeCue)emit('guard',width/2,.9)
  this.escapeCue=escape
  if(d.hype.readySerial>this.hypeSerial){emit('hype-ready',duelHero(d).x,.55);this.hypeSerial=d.hype.readySerial}
  if(this.phase!==d.phase){if(!this.phase&&d.scope!=='run')emit('ready');this.ending=d.phase==='victory'||d.phase==='defeat'?d.phase:'';this.phase=d.phase}
  if(this.encounter&&this.encounter!==d.encounter)emit('ready')
  this.encounter=d.encounter
  if(this.ending&&d.finishTicks>0){emit(this.ending as 'victory'|'defeat');this.ending=''}
  const fresh=d.combat.events.filter(e=>e.id>this.serial)
  if(d.fighter==='chrono-t'&&d.phase==='fighting'){
   if(!this.heroOpened){emit('chrono-fight',duelHero(d).x,.7);this.heroOpened=true;this.heroVoiceAt=d.ticks}
   else if(d.ticks-this.heroVoiceAt>=720&&fresh.some(e=>e.actor===0&&e.kind==='hit'&&(e.move==='chrono-meteor'||e.move==='chrono-warp'||(e.combo??0)>=4))){
    emit(this.heroVoiceIndex++%2?'chrono-taunt-clock':'chrono-taunt-time',duelHero(d).x,.72);this.heroVoiceAt=d.ticks
   }
  }
  sounds.push(...combatEventSounds(fresh,width,d.encounter,d.fighter==='ember-dwarf',d.fighter==='ontherise',d.fighter==='chrono-t',d.fighter==='empress-trash'))
  this.serial=d.combat.eventSerial
  const tell=d.enemyThrow?.stage==='tell'?'grab:'+d.enemyThrow.serial:d.director.stage==='tell'?d.director.move+':'+d.director.turn:d.director.stage==='riposte'?'riposte':''
  if(tell&&tell!==this.tell)emit(d.enemyThrow?.stage==='tell'?'tell-lunge':d.director.move==='stage-slam'?'tell-lunge':d.director.move==='curtain-scythe'?'tell-sweep':d.director.move==='conductor-cut'?'special':d.director.move==='weight-drop'?'tell-lunge':d.director.move==='floorbreaker'?'tell-sweep':d.director.move==='thread-shot'?'special':d.director.move==='double-pull'?'tell-lunge':`tell-${d.director.move}`,duelRigger(d).x,.6)
  this.tell=tell
  if(d.punishes>this.punish)emit('punish',duelHero(d).x,.45)
  this.punish=d.punishes
  if(d.phase==='victory'||d.phase==='defeat')return sounds
  for(const f of d.combat.fighters){
   const old=this.actors.get(f.id),grounded=f.y<.1&&!f.attack&&!f.stun&&!f.blockStun&&!f.knockdown
   if(old){
    old.travel=grounded?old.travel+Math.abs(f.x-old.x):0
    if(old.travel>=28){emit('step',f.x,.45);old.travel%=28}
    if(grounded&&d.combat.frame-old.lastFoley>=12){
     if(f.guarding&&!old.guard){emit('guard',f.x,.35);old.lastFoley=d.combat.frame}
     else if(f.crouching!==old.crouch){emit('cloth',f.x,.3);old.lastFoley=d.combat.frame}
    }
   }
   this.actors.set(f.id,{x:f.x,travel:old?.travel??0,crouch:f.crouching,guard:f.guarding,lastFoley:old?.lastFoley??0})
  }
  return sounds
 }
}
export interface DuelEffect {x:number;y:number;w:number;h:number;color:string;angle:number;path?:string;tile?:number;cell?:{sheet:string;x:number;y:number;w:number;h:number};opacity?:number;flip?:boolean}
/** Open fan, drawn behind its bright tips. The hand and receiver remain visible. */
function flameFan(out:DuelEffect[],x:number,y:number,facing:number,age:number){
 const fade=Math.max(0,1-age/12),reach=10+age*1.6
 for(let i=-2;i<=2;i++){
  const a=i*.24,len=(18-Math.abs(i)*3)*fade
  out.push({x:x+facing*(reach+len/2)*Math.cos(a),y:y+(reach+len/2)*Math.sin(a),w:len,h:(i%2?2:3)*fade,color:i===0?'#fff0ae':'#ff9b38',angle:facing*a})
 }
}
export function duelEffects(d:ThroneDuel):DuelEffect[]{
 const out:DuelEffect[]=[]
 for(const line of throwTethers(d.combat))out.push({x:(line.from.x+line.to.x)/2,y:(line.from.y+line.to.y)/2,w:Math.hypot(line.to.x-line.from.x,line.to.y-line.from.y),h:1,color:'#ffe1a4',angle:Math.atan2(line.to.y-line.from.y,line.to.x-line.from.x)})
 const enemy=duelRigger(d),ai=d.director
 const hero=duelHero(d),powered=hero.attack?.empowered
 if(d.fighter==='tendai'&&d.phase==='fighting'&&hero.hp>0&&(d.hype.pips||powered)){
  // Sparse embers stay outside the silhouette; no full-screen flash or camera shake.
  const phase=hero.attack?.frame??d.combat.frame
  for(let i=0;i<4;i++){
   const rise=(phase*.6+i*15)%60,side=i%2?1:-1
   out.push({x:hero.x+side*(24+i*2),y:hero.y+8+rise,w:2,h:4,color:'#ffb84f',angle:side*.3})
  }
  const hand=powered&&!hero.descentMotion?tendaiSpecialPose(hero):null
  if(hand){
   const c=unifiedContact(hero,hand.profile.frames[hand.frame].strike),a=hero.attack!,m=moveFor(hero,a.move)
   const release=a.move.startsWith('fireball')&&a.frame>=m.startup&&a.frame<m.startup+m.active?unifiedTendaiContacts.fireballRelease:null
   const shown=hero.artRevision!=='unified-v1'||!!attackBox(hero)||!!release
   const x=hero.x+a.facing*(c?.x??release?.x??hand.handX),y=hero.y+(c?.y??(release?-release.y:-hand.handY))
   if(shown)out.push({x,y,w:9,h:12,color:'#ff8c38',angle:.35},{x,y:y+2,w:4,h:7,color:'#fff0ae',angle:-.2})
   // Furnace Palm opens from the authored hand only in its real active window.
   if(hero.attack!.move.startsWith('palm')&&attackBox(hero))flameFan(out,x,y,hero.attack!.facing,2)
  }
 }
 if(d.phase==='fighting'&&ai.stage==='tell'&&d.tactics?.shotResponse&&!enemy.stun&&!enemy.knockdown){
  // A visible high guard, not armor: legs and throws remain real openings.
  const x=enemy.x+ai.aim*28,color=d.encounter===1?'#cba4ff':d.encounter===2?'#63dce1':'#e891d9'
  out.push({x,y:66,w:3,h:52,color,angle:0})
  for(const y of [40,92])out.push({x:x-ai.aim*5,y,w:13,h:3,color,angle:0})
 }

 if(d.enemyThrow?.stage==='tell'){out.push({x:enemy.x+d.enemyThrow.aim*30,y:65,w:14,h:14,color:'#ff876b',angle:Math.PI/4})}
 if(d.encounter===3&&d.phase==='fighting'&&!enemy.stun&&!enemy.knockdown){
  if(d.slamTarget!==null&&(ai.stage==='tell'||enemy.attack?.move==='stage-slam-hp'&&enemy.attack.frame<18)){
   // Identical width/centre to the eventual core hazard, including its edges.
   out.push({x:d.slamTarget,y:2,w:56,h:4,color:'#ffbc64',angle:0})
   for(const side of [-1,1])out.push({x:d.slamTarget+side*28,y:12,w:2,h:24,color:'#ffbc64',angle:0})
  }else if(ai.stage==='tell')out.push({x:enemy.x+ai.aim*40,y:ai.move==='curtain-scythe'?8:56,w:28,h:4,color:ai.move==='curtain-scythe'?'#e891d9':'#ffe1a4',angle:0})
  if(enemy.attack?.move==='conductor-hp'){
   const box=attackBox(enemy)
   if(box)out.push({x:box.x+box.width/2,y:box.y+box.height/2,w:box.width,h:box.height,color:'#ffe1a4',angle:0})
  }
 }
 if(d.encounter===2&&d.phase==='fighting'&&ai.stage==='tell'&&!enemy.stun&&!enemy.knockdown){
  const drop=ai.move==='weight-drop';out.push({x:enemy.x+ai.aim*40,y:drop?120:8,w:drop?18:60,h:drop?18:4,color:drop?'#ffb15c':'#63dce1',angle:drop?Math.PI/4:0})
 }
 if(d.phase==='fighting'&&ai.stage==='tell'&&!enemy.stun&&!enemy.knockdown&&(ai.move==='thread-shot'||ai.move==='double-pull')){
  const x=enemy.x+ai.aim*32,y=66,spool=ai.move==='thread-shot',pulse=2+Math.sin(ai.ticks*.25)
  out.push({x,y,w:spool?12+pulse:8,h:spool?12+pulse:8,color:spool?'#cba4ff':'#f6d35c',angle:Math.PI/4})
  if(!spool)out.push({x:x+ai.aim*12,y:y+12,w:8,h:8,color:d.pullBeat===2?'#fff8cf':'#f6d35c',angle:Math.PI/4})
 }
 // Preserve the lethal contact hold, then clear lingering hazards in an ending.
 if(d.phase==='fighting')out.push(...hypnosisEffects(d.combat))
 for(const f of d.combat.fighters)if(f.dazedTicks&&!f.hypnosisTicks){for(let i=0;i<3;i++){const a=d.combat.frame*.12+i*Math.PI*2/3;out.push({x:f.x+Math.cos(a)*19,y:f.y+105+Math.sin(a)*5,w:5,h:5,color:'#ffe39b',angle:Math.PI/4})}}
 const ending=d.phase==='victory'||d.phase==='defeat'||d.phase==='finisher'
 for(const p of ending&&d.finishTicks>0?[]:d.combat.projectiles){
  if(p.move==='chrono-meteor'||p.move==='dwarf-molotov'||p.owner===0&&p.move.startsWith('fireball'))continue
  if(p.move==='dwarf-smoke'){out.push({x:p.x,y:p.y,w:30+(7-p.life)*5,h:28,color:'#ffffff',angle:0,opacity:.8,cell:dwarfArt.smokeParticle});continue}
  if(p.move==='stage-slam-hp'){out.push({x:p.x,y:p.y,w:p.width,h:p.height,color:'#ffbc64',angle:0});continue}
  const thread=p.owner===2&&!p.move.startsWith('fault'),floor=p.owner===2&&p.move.startsWith('fault')
  if(!p.empowered)out.push({x:p.x,y:p.y,w:p.width,h:p.height,color:floor?(d.encounter===3?'#e891d9':'#63dce1'):thread?'#cba4ff':'#ffaf53',angle:0})
  if(p.empowered){
   // Solar Burst: compact faceted core within its collision size, trailing flame
   // only behind travel. The pulse uses simulation time and freezes with impact.
   const facing=Math.sign(p.vx),pulse=1+Math.sin(p.life*.5)*.06
   out.push({x:p.x,y:p.y,w:p.width*.65*pulse,h:p.height*.65*pulse,color:'#ff9a38',angle:Math.PI/4},
    {x:p.x+facing*3,y:p.y,w:p.width*.4,h:p.height*.4,color:'#fff2b2',angle:Math.PI/4})
   for(let i=0;i<3;i++){
    const side=i-1
    out.push({x:p.x-facing*(p.width*.5+5),y:p.y+side*6,w:18-Math.abs(side)*4,h:3,color:'#ffb84f',angle:facing*side*.16})
   }
  }
  if(thread)out.push({x:p.x-Math.sign(p.vx)*16,y:p.y,w:20,h:2,color:'#ffe3a3',angle:0})
 }
 for(const e of d.combat.events){
  const target=d.combat.fighters.find(f=>f.id===e.target)
  // Impact artwork and spark stay together during the pause, then release.
  const latest=target?.impact&&d.combat.events.find(x=>x.id===target.impact!.id)
  const age=e.kind==='slam'&&target?.reaction?.source==='throw'?target.reaction.age+d.finishTicks:latest&&target?.impact?target.impact.age+latest.frame-e.frame+d.finishTicks:d.combat.frame-e.frame+d.finishTicks
  if(e.move==='dwarf-molotov'||e.move==='dwarf-furnace'||e.actor===0&&e.move?.startsWith('fireball'))continue
  if((e.move==='chrono-stop'||e.move==='dwarf-smoke'||e.move==='hypnosis')&&e.kind==='hit')continue
  if(e.kind==='slam'&&age<12){out.push({x:e.x,y:2,w:32+age*4,h:4,color:'#ffd28b',angle:0});continue}
  if(e.kind==='ground-impact'&&(e.move==='weight-drop-hp'||e.move==='stage-slam-hp')&&age<12){out.push({x:e.x,y:2,w:24+age*3,h:3,color:'#ffcc78',angle:0});continue}
  if(!['hit','block','counter'].includes(e.kind)||age>=12)continue
  if(e.empowered&&e.kind==='hit'){
   for(const side of [-1,1])out.push({x:e.x+side*(10+age),y:e.y+age*.8,w:3,h:(10-age*.6),color:'#ff9345',angle:side*.65})
  }
  const block=e.kind!=='hit',feel=contactFeel(e.move??'',e.strike,e.strikes),radius=(block?6:feel.radius)+age*.6,fade=1-age/12
  if(!block&&(uppercutBenchmark(e)||e.clinch||e.descent)&&e.strike){
   // Each accepted contact gets a different silhouette, held with the real recoil.
   // Keep the centre clear so the fist/face remain readable. No flash on a miss.
   const final=e.strike===e.strikes,count=final?8:4,length=(e.strikes===4?[8,10,10,14]:[8,10,12])[e.strike-1]??8
   const striker=d.combat.fighters.find(f=>f.id===e.actor),hand=e.clinch&&striker?.grappleStyle?grappleHand(striker,e.contactZone??(e.strike===1?'body':'head')):null
   const riseContact=d.fighter==='ontherise'&&e.actor===0&&target?.impact?.id===e.id?riseGrappleView(d.combat)?.contact:undefined
   const contactX=riseContact?.x??(hand&&striker?throwTransform(d.combat,striker).x+(e.direction??striker.facing)*hand.x:e.x),contactY=riseContact?.y??(hand&&striker?striker.y+hand.y:e.y)
   for(let i=0;i<count;i++){
    const a=i*Math.PI*2/count+Math.PI/4,vertical=e.strike===2?1.35:1
    const accent=count===8&&i%2===1
    out.push({x:contactX+Math.cos(a)*radius,y:contactY+Math.sin(a)*radius*vertical,w:length*(accent?.55:1)*fade,h:(accent?1:1.6)*fade,color:final?'#ffbd63':'#fff1b5',angle:a})
   }
   continue
  }
  if(!block&&e.empowered&&e.move?.startsWith('palm'))flameFan(out,e.x,e.y,e.direction??1,age)
  for(let i=0;i<4;i++){const a=i*Math.PI/2+Math.PI/4;out.push({x:e.x+Math.cos(a)*radius,y:e.y+Math.sin(a)*radius,w:(block?8:feel.width)*fade,h:2*fade,color:block?'#68dce8':feel.heavy?'#ffbd63':'#fff1b5',angle:a})}
 }
 if(d.phase==='finisher'&&d.finale){
  const age=d.finale.burstAt===null?0:Math.max(0,d.elapsedSeconds-d.finale.burstAt-.5),split=Math.min(1,age*1.4)
  // Three lifted strings part around the defeated master; no full-screen flash.
  for(let i=-1;i<=1;i++){
   const x=enemy.x+i*22
   out.push({x:x+i*split*24,y:140+split*35,w:1.5,h:65*(1-split*.7),color:'#ffe1a4',angle:i*split*.5})
   if(age>0&&age<1.8)out.push({x:x+i*split*35,y:102-age*28,w:3,h:10,color:'#ffbd63',angle:i*.6+age})
  }
  if(d.finale.cast&&age>0&&age<1.2){
   const t=Math.min(1,age/.35),x=hero.x+(enemy.x-hero.x)*t,y=64+55*t
   flameFan(out,x,y,enemy.x>=hero.x?1:-1,Math.min(10,age*8))
  }
 }
 return [...chronoEffects(d),...fireProjectileEffects(d),...fireReactionEffects(d),...out.slice(-18)].slice(0,32)
}
