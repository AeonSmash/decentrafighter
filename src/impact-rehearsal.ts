import {FighterArt,LegacyFighterArt} from './art'
import {TendaiUnifiedSelection} from './tendai-unified-selection'
import {CurtainSpriteSelector} from './cast-sprites'
import {createThroneDuel,duelHero,duelRigger} from './throne-duel'
import {NO_INPUT,stepCombat,type MoveId,type PilotEvent,type PilotInput,type SpecialMoveId} from '../vendor/ruwa/src/combat/runtime'
import {duelEffects,DuelFeedback} from './duel-feedback'

export const TENDAI_MOVES:MoveId[]=['lp','hp','lk','hk','low-lp','low-hp','low-lk','low-hk','air-lp','air-hp','air-lk','air-hk','uppercut-lp','uppercut-hp','fireball-lp','fireball-hp','palm-lp','palm-hp']
/** Cooperative inspection only: actual input/physics/contact logic, no enemy director. */
export function rehearseImpact(move:MoveId,facing:1|-1=1,scenario='hit',empowered=false,encounter:1|2|3=1,unified=true){
 const d=createThroneDuel(true),hero=duelHero(d),enemy=duelRigger(d)
 d.encounter=encounter;enemy.character=encounter===3?'elias':encounter===2?'rie':'tendai'
 const air=move.startsWith('air-'),normal=/^(low-|air-)?[lh][pk]$/.test(move)
 const gap=scenario==='whiff'?1600:move.startsWith('fireball')?120:move==='hk'?(unified?54:72):44
 // The wider inspection arena allows a genuine projectile miss; the World layout is unchanged.
 d.combat.width=2400;d.phase='fighting';hero.x=facing===1?400:2000;enemy.x=hero.x+gap*facing
 hero.facing=facing;enemy.facing=facing===1?-1:1;enemy.stationaryGuard=true
 hero.empowerSpecial=empowered
 if(unified)hero.artRevision='unified-v1';else delete hero.artRevision
 const fighterArt=unified?new FighterArt():new LegacyFighterArt(),candidate=new TendaiUnifiedSelection(),cast=new CurtainSpriteSelector(),feedback=new DuelFeedback(),frames=[],events:PilotEvent[]=[];let serial=0
 for(let i=0;i<160;i++){
  const input:PilotInput={...NO_INPUT,jump:air&&i===16}
  if(i===(move==='air-lp'||unified&&move==='air-lk'?54:air?48:16)){
   if(normal){input[move.replace(/^(low|air)-/,'') as 'lp'|'hp'|'lk'|'hk']=true;input.down=move.startsWith('low-')}
   else hero.specialBuffer={move:move as SpecialMoveId,facing,remaining:6}
  }
  // The archived rising crouch punch uses an airborne fixture. Unified art is a body punch.
  const antiAir=!unified&&move==='low-hp'&&scenario==='hit'
  stepCombat(d.combat,{0:input,2:{...NO_INPUT,x:antiAir&&i>=16&&i<25?-facing:scenario==='guard'?facing:0,jump:antiAir&&i===16,down:scenario==='guard'&&move.startsWith('low-')}});d.ticks++
  const fresh=d.combat.events.filter(e=>e.id>serial);events.push(...fresh);serial=d.combat.eventSerial
  const pose=fighterArt.sample(hero,d.combat.frame,d.combat.hitStop>0)!,rigger=cast.sample(d),unifiedPose=candidate.sample(hero,d.combat.frame,pose,d.combat.hitStop>0)
  frames.push({pose,unifiedPose,hero:{x:hero.x,y:hero.y,facing:hero.attack?.facing??hero.facing},rigger,enemy:{x:enemy.x,y:enemy.y,hp:enemy.hp,stun:enemy.stun,blockStun:enemy.blockStun,knockdown:enemy.knockdown},effects:duelEffects(d),sounds:feedback.update(d),events:fresh,hits:events.filter(e=>e.kind==='hit').length,hitStop:d.combat.hitStop,move:hero.attack?.move??'',impact:enemy.impact?{...enemy.impact}:null,actionFrame:hero.attack?.frame??-1})
 }
 return {frames,events}
}
