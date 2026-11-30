import {clearBlackHeart} from '../vendor/ruwa/src/combat/black-heart'
import {clearTwin} from '../vendor/ruwa/src/combat/twin-tempest'
import {enemyWarning} from './player-onboarding'
import {configurePlayable,type PlayableFighter} from './playable-fighter'
import {clearDescent} from '../vendor/ruwa/src/combat/descent'
import {clearFurnace} from '../vendor/ruwa/src/combat/pocket-furnace'
import {enemyIntroInput,enemyTaunting,ENEMY_TAUNTS,type EnemyIntro} from './enemy-intro'
import {updateFireReactions,type Burn} from './fire-reaction'
import {canBreakClinch} from '../vendor/ruwa/src/combat/clinch'
import {observeEnemy,tacticalFootwork,tacticalLowGuard,defendRepetition,waitForShotWindow,chooseEnemyMove,prepareCounter,type EnemyTactics} from './enemy-tactics'
import {directWithThrows} from './enemy-throws'
import {directMarionette} from './marionette-director'
import {directCounterweight} from './counterweight-director'
import {createHype,updateHype,type HypeState} from './hype'
import {createOpeningCoach,updateOpeningCoach,openingCoach,type OpeningCoachState,type CoachEdition} from './opening-coach'
import {clearDwarfAerial} from '../vendor/ruwa/src/combat/dwarf-aerial'
import {createCombat,stepCombat,clearPilotInputs,NO_INPUT,MOVES,moveFor,type PilotInput,type CombatState} from '../vendor/ruwa/src/combat/runtime'
export const RUN_LIMIT_SECONDS=300
export const OPENING_SECONDS=3
export const COMBAT_DEADLINE_SECONDS=292 // reserve 4s prompt + 3s flourish + 1s victory card
export const DUEL_WIDTH=360,HERO_ID=0,RIGGER_ID=2
export type RiggerAttack='jab'|'sweep'|'lunge'|'thread-shot'|'double-pull'|'weight-drop'|'floorbreaker'|'conductor-cut'|'curtain-scythe'|'stage-slam'
export type DuelPhase='countdown'|'arrival'|'fighting'|'transition'|'reveal'|'finisher'|'victory'|'defeat'
export const RIGGER_PATTERN:readonly RiggerAttack[]=['jab','sweep','lunge','thread-shot','jab','double-pull']
export const RIGGER_TUNING={guard:38,reset:24,rangedReset:6,rangedCycle:90,rangedHold:78,jabReach:94,sweepReach:62,lungeReach:120,walk:1,press:.8,recovery:{jab:16,sweep:28,lunge:42,'thread-shot':42,'double-pull':60,'weight-drop':60,floorbreaker:48,'conductor-cut':48,'curtain-scythe':48,'stage-slam':66}} as const
export interface ThroneDuel {
 fighter:PlayableFighter;openingDuration?:number;
 intro?:EnemyIntro;burns?:Burn[];fireSerial:number;
 onboardingSeconds:number;finale?:{started:number;released:boolean;requested:boolean;cast:boolean;burstAt:number|null}
 coach:OpeningCoachState
 hype:HypeState
 tactics?:EnemyTactics;
 enemyGrabCount?:number;enemyThrow?:{clinch?:boolean;stage:'tell'|'attack';ticks:number;aim:1|-1;serial:number};enemyThrowCooldown?:number;closeGuardTicks?:number
 scope:'first'|'underlings'|'run';encounter:1|2|3;slamTarget:number|null;revealTicks:number;completedRiggers:0|1|2;
 combat:CombatState;openingSeconds:number;elapsedSeconds:number;phase:DuelPhase;paused:boolean;ticks:number;finishTicks:number;
 director:{stage:'approach'|'guard'|'tell'|'attack'|'recover'|'riposte'|'reset';ticks:number;turn:number;aim:1|-1;move:RiggerAttack};
 pullBeat:0|1|2;rangedWait:number;specialCooldown:number;guardLow:boolean;rangedGuard:boolean;blockedPressure:number;arrivalTicks:number;lastFailure:string;
 lastEvent:number;message:string;messageTicks:number;bestCombo:number;punishes:number;blocks:number
 answers:{low:number;intercept:number;palm:number;space:number}
}
export const duelHero=(d:ThroneDuel)=>d.combat.fighters[0]
export const duelRigger=(d:ThroneDuel)=>d.combat.fighters[1]
export function createThroneDuel(retry=false,scope:'first'|'underlings'|'run'='first',onboardingSeconds=0,fighter:PlayableFighter='tendai',instantStart=false):ThroneDuel{
 const combat=createCombat([{id:HERO_ID,character:'tendai',team:0,x:110,hp:140},{id:RIGGER_ID,character:'tendai',presentation:'training',team:1,x:retry||scope==='run'?250:335,hp:180}],{width:DUEL_WIDTH,inputBufferTicks:6,comboSlowdown:0})
 combat.fighters[0].artProfile='adult-tendai-v1';combat.fighters[0].artRevision='unified-v1';combat.fighters[0].contextualControls=scope==='run'
 combat.fighters[0].grappleStyle='tendai';combat.fighters[1].grappleStyle='curtain-rigger'
 configurePlayable(combat.fighters[0],fighter,scope==='run')
 return {fighter,openingDuration:instantStart?0:OPENING_SECONDS,fireSerial:0,onboardingSeconds:Math.max(0,Number.isFinite(onboardingSeconds)?onboardingSeconds:0),coach:createOpeningCoach(),hype:createHype(),scope,slamTarget:null,revealTicks:0,encounter:1,completedRiggers:0,combat,openingSeconds:0,elapsedSeconds:0,phase:scope==='run'?'countdown':'arrival',paused:false,ticks:0,finishTicks:0,pullBeat:0,rangedWait:0,specialCooldown:240,guardLow:false,rangedGuard:false,blockedPressure:0,arrivalTicks:retry?30:150,lastFailure:'Watch the windup, then counter.',director:{stage:'approach',ticks:0,turn:0,aim:-1,move:'jab'},lastEvent:0,message:'Hold away to guard. Down + away guards low. Hit back after a miss.',messageTicks:240,bestCombo:0,punishes:0,blocks:0,answers:{low:0,intercept:0,palm:0,space:0}}
}
export function pauseThroneDuel(d:ThroneDuel,paused:boolean){d.paused=paused;clearPilotInputs(d.combat)}
function announce(d:ThroneDuel,text:string,ticks=100){d.message=text;d.messageTicks=ticks}
/** Wall time since taking the throne; arrival/preparation is carried in, not reset.
 * Returns true exactly on release so drivers discard pre-fight keys and catch-up. */
export function advanceThroneRunClock(d:ThroneDuel,secondsSinceStart:number):boolean{
 if(!Number.isFinite(secondsSinceStart)||d.phase==='victory'||d.phase==='defeat')return false
 d.openingSeconds=Math.max(d.openingSeconds,secondsSinceStart)
 const released=d.phase==='countdown'&&d.openingSeconds>=(d.openingDuration??OPENING_SECONDS)
 if(released){d.phase='fighting';clearPilotInputs(d.combat)}
 advanceThroneDeadline(d,d.onboardingSeconds+d.openingSeconds)
 return released
}
export function countdownCue(d:ThroneDuel):'3'|'2'|'1'|'fight'|null{
 if(d.phase==='countdown')return d.openingSeconds<1?'3':d.openingSeconds<2?'2':'1'
 return d.scope==='run'&&d.phase==='fighting'&&d.encounter===1&&d.openingSeconds>=(d.openingDuration??OPENING_SECONDS)&&d.openingSeconds<(d.openingDuration??OPENING_SECONDS)+.8?'fight':null
}
/** Absolute elapsed wall time from the interactive welcome, including the ending.
 * The drivers own the clock so simulation catch-up caps cannot extend the run. */
export function advanceThroneDeadline(d:ThroneDuel,elapsedSeconds:number){
 if(d.phase==='victory'||d.phase==='defeat'||!Number.isFinite(elapsedSeconds))return
 d.elapsedSeconds=Math.min(RUN_LIMIT_SECONDS,Math.max(d.elapsedSeconds,elapsedSeconds))
 if(d.phase==='finisher'&&d.finale){
  const f=d.finale
  if(f.burstAt===null&&d.elapsedSeconds-f.started>=4)f.burstAt=f.started+4
  if(f.burstAt!==null&&d.elapsedSeconds>=f.burstAt+3){
   // Completion precedes the deadline check: a stalled renderer cannot erase an earned win.
   d.elapsedSeconds=Math.min(RUN_LIMIT_SECONDS,f.burstAt+3);d.phase='victory';d.paused=false;d.finishTicks=150;clearPilotInputs(d.combat)
   announce(d,f.cast?'THREADBREAKER! — the theatre is free.':'VICTORY — the theatre is free.',9999)
  }
  return
 }
 const limit=d.scope==='run'?COMBAT_DEADLINE_SECONDS:RUN_LIMIT_SECONDS
 if(d.elapsedSeconds<limit)return
 for(const f of d.combat.fighters){if(f.grabbedBy!==null||f.throwMotion||f.clinchMotion||f.furnaceMotion){f.y=f.floorY??0;f.vy=0;f.attack=null}f.grabbedBy=null;delete f.caughtMotion;delete f.throwMotion;delete f.clinchMotion}
 for(const f of d.combat.fighters){if(f.timeFrozen){f.stun=0;delete f.reaction;delete f.impact}delete f.timeFrozen;delete f.timeSource;if(f.attack?.move.startsWith('chrono-'))f.attack=null;delete f.dwarfChain;if(f.hypnosisTicks){f.stun=0;delete f.reaction;delete f.impact}delete f.hypnosisTicks;delete f.dazedTicks;if(f.attack?.move==='hypnosis')f.attack=null}
 clearBlackHeart(d.combat,true)
 clearTwin(d.combat,true)
 clearDwarfAerial(d.combat,true)
 clearFurnace(d.combat)
 clearDescent(d.combat,true);d.combat.grab=null;d.enemyThrow=undefined
 duelHero(d).hp=0;d.phase='defeat';d.paused=false;d.combat.hitStop=0
 d.lastFailure='TIME UP — the theatre closes. Retry for a fresh run.'
 announce(d,d.lastFailure,9999);clearPilotInputs(d.combat)
}
export function duelTimeLabel(d:ThroneDuel){
 const seconds=Math.max(0,Math.ceil((d.scope==='run'?COMBAT_DEADLINE_SECONDS:RUN_LIMIT_SECONDS)-(d.finale?.started??d.elapsedSeconds)))
 return `${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`
}
export function riggerWindupTicks(d:ThroneDuel){
 const normal=d.director.move==='double-pull'?(d.pullBeat===2?24:60):({jab:22,sweep:36,lunge:48,'thread-shot':54,'weight-drop':66,floorbreaker:48,'conductor-cut':42,'curtain-scythe':48,'stage-slam':72} as const)[d.director.move]
 // The first ordinary warning gets extra reading time, whichever attack the
 // director chooses. Later pressure/specials retain their established budgets.
 return normal+(d.encounter===1&&d.director.turn===1&&['jab','sweep','lunge'].includes(d.director.move)?18:0)
}
function beginRiggerTell(d:ThroneDuel,move:RiggerAttack,aim:1|-1){
 d.director.move=move;d.director.aim=aim;d.director.stage='tell'
 d.pullBeat=move==='double-pull'?1:0;d.director.ticks=riggerWindupTicks(d)
 d.rangedWait=0;d.blockedPressure=0
 if(move==='thread-shot'||move==='double-pull')d.specialCooldown=420
}
function direct(d:ThroneDuel):PilotInput{
 if(d.encounter===3)return directMarionette(d)
 if(d.encounter===2)return directCounterweight(d)
 const f=duelRigger(d),hero=duelHero(d),ai=d.director,delta=hero.x-f.x,toward:1|-1=delta>=0?1:-1,distance=Math.abs(delta)
 const guard={...NO_INPUT,x:-toward,down:tacticalLowGuard(d)||ai.turn%3===2}
 f.stationaryGuard=true
 if(f.blockStun)return d.tactics?.shotResponse?{...guard,down:false}:guard
 // Guard on the first actionable tick after a reaction, without cancelling hitstun
 // or granting armor. True hit-confirm combos still connect before that tick.
 if(f.stun||f.knockdown||f.grabbedBy!==null){d.pullBeat=0;ai.stage='reset';ai.ticks=distance>120?RIGGER_TUNING.rangedReset:RIGGER_TUNING.reset;ai.aim=toward;return {...guard,down:d.guardLow}}
 if(f.attack)return {...NO_INPUT}
 const defense=defendRepetition(d);if(defense)return defense
 if(ai.ticks>0){
  ai.ticks--
  // The visible braced charge uses ordinary high guard: lows can interrupt it.
  if(ai.stage==='tell'&&ai.move==='thread-shot')return {...guard,down:false}
  // A visible, committed step-in: a timed rising punch
  // catches the approach. Never retarget a cross-up or inspect player inputs.
  if(ai.stage==='tell'&&ai.move==='jab'&&toward===ai.aim&&distance>44){f.stationaryGuard=false;return {...NO_INPUT,x:ai.aim*RIGGER_TUNING.press}}
  return ai.stage==='guard'||ai.stage==='reset'||ai.stage==='riposte'?guard:{...NO_INPUT}
 }
 if(ai.stage==='reset'){ai.stage='approach';return guard}
 if(ai.stage==='recover'){ai.stage='approach';return {...NO_INPUT}}
 if(ai.stage==='attack'&&ai.move==='double-pull'&&d.pullBeat===1){
  // Complete the first action normally. The second pull is separately warned,
  // interruptible and committed to the original direction. No recovery cancel.
  d.pullBeat=2;ai.stage='tell';ai.ticks=riggerWindupTicks(d);return {...NO_INPUT}
 }
 if(ai.stage==='attack'){ai.stage='recover';ai.ticks=RIGGER_TUNING.recovery[ai.move];return {...NO_INPUT}}
 if(ai.stage==='riposte'){
  if(toward!==ai.aim){ai.stage='recover';ai.ticks=24;return {...NO_INPUT}}
  ai.stage='attack'
  if(ai.move==='thread-shot'){f.specialBuffer={move:'fireball-lp',facing:ai.aim,remaining:2};d.specialCooldown=420;return {...NO_INPUT}}
  ai.move='jab';return {...NO_INPUT,lp:true}
 }
 if(ai.stage==='guard'){
  const move=chooseEnemyMove(d,RIGGER_PATTERN[ai.turn%RIGGER_PATTERN.length]);ai.turn++;beginRiggerTell(d,move,toward)
  return {...NO_INPUT}
 }
 if(ai.stage==='tell'){
  if(waitForShotWindow(d))return {...guard,down:false}
  // Cross-ups evade a committed windup. The lunge uses Ruwa's collision-safe palm travel.
  if(toward!==ai.aim){d.pullBeat=0;ai.stage='recover';ai.ticks=24;return {...NO_INPUT}}
  ai.stage='attack';f.facing=ai.aim
  if(ai.move==='thread-shot'){f.specialBuffer={move:'fireball-lp',facing:ai.aim,remaining:2};return {...NO_INPUT}}
  if(ai.move==='lunge'||ai.move==='double-pull'){f.specialBuffer={move:'palm-hp',facing:ai.aim,remaining:2};return {...NO_INPUT}}
  return {...NO_INPUT,lp:ai.move==='jab',down:ai.move==='sweep',hk:ai.move==='sweep'}
 }
 const footwork=tacticalFootwork(d);if(footwork)return footwork
 f.stationaryGuard=false
 const next=RIGGER_PATTERN[ai.turn%RIGGER_PATTERN.length]
 const reach=next==='thread-shot'?200:next==='lunge'||next==='double-pull'?RIGGER_TUNING.lungeReach:next==='sweep'?RIGGER_TUNING.sweepReach:RIGGER_TUNING.jabReach
 d.rangedWait=distance>150?d.rangedWait+1:0
 if(d.rangedWait>=90&&d.specialCooldown===0){beginRiggerTell(d,'thread-shot',toward);return {...NO_INPUT}}
 // After a received fireball, advance in predictable guard steps.
 // Never inspect pending player input or airborne projectile positions.
 if(distance>reach){
  if(d.rangedGuard&&distance>120&&d.combat.frame%RIGGER_TUNING.rangedCycle<RIGGER_TUNING.rangedHold){f.stationaryGuard=true;return {...guard,down:false}}
  return {...NO_INPUT,x:toward*RIGGER_TUNING.walk}
 }
 ai.stage='guard';ai.ticks=RIGGER_TUNING.guard;ai.aim=toward;f.stationaryGuard=true
 return {...NO_INPUT,x:-toward,down:tacticalLowGuard(d)||ai.turn%3===2}
}
function settleEnding(d:ThroneDuel){
 if(d.combat.hitStop>0){d.combat.hitStop--;return false}
 d.combat.projectiles=[]
 const moving=d.combat.blackHeartPair||d.combat.twinPair||d.combat.furnace||d.combat.grab||d.combat.fighters.some(f=>f.attack?.move==='prism-rush'||f.y>(f.floorY??0)||f.defeatLaunched&&(f.reaction?.groundAge??0)<24)
 if(moving)stepCombat(d.combat,{[HERO_ID]:{...NO_INPUT},[RIGGER_ID]:{...NO_INPUT}})
 return true
}
export function stepThroneDuel(d:ThroneDuel,input:PilotInput){
 if(d.paused||d.phase==='countdown')return
 if(d.phase==='finisher'){const frozen=d.combat.hitStop>0;stepFinale(d,input);updateFireReactions(d,frozen);return}
 if(['transition','victory','defeat'].includes(d.phase))updateFireReactions(d,d.combat.hitStop>0)
 if(['transition','victory','defeat'].includes(d.phase)&&!d.combat.hitStop)for(const f of d.combat.fighters)delete f.clinchMotion
 if(d.phase==='transition'){
  if(settleEnding(d)&&++d.finishTicks>=90&&d.combat.fighters.every(f=>f.y<=(f.floorY??0))&&!d.combat.furnace){if(d.encounter===1)enterCounterweight(d);else enterMarionette(d)}
  return
 }
 if(d.phase==='reveal'){
  if(++d.revealTicks>=120){d.phase='fighting';clearPilotInputs(d.combat)}
  return
 }
 if(d.phase==='victory'||d.phase==='defeat'){
  // The winning blow deserves the same contact hold before the ending starts.
  if(settleEnding(d))d.finishTicks=Math.min(180,d.finishTicks+1)
  return
 }
 const s=d.combat,hero=duelHero(d),enemy=duelRigger(d),frozen=s.hitStop>0
 d.ticks++
 let enemyInput:PilotInput={...NO_INPUT}
 if(d.phase==='arrival'){
  enemy.stationaryGuard=false
  if(enemy.x>250)enemyInput.x=-.45
  if(d.ticks>=d.arrivalTicks){d.phase='fighting';d.director.stage='approach'}
 }else if(!frozen&&!enemy.timeFrozen){observeEnemy(d);d.specialCooldown=Math.max(0,d.specialCooldown-1);enemyInput=enemyIntroInput(d)??directWithThrows(d,()=>direct(d))}
 const opening=d.director.stage==='recover'
 const highGuard=enemy.guarding&&!enemy.crouching
 const pressing=d.director.move==='jab'&&(d.director.stage==='tell'||enemy.attack?.move==='lp')
 const gap=Math.abs(hero.x-enemy.x)
 const recovering=new Set(s.fighters.filter(f=>f.landing>0||(f.attack&&f.attack.frame+1>=moveFor(f,f.attack.move).startup+moveFor(f,f.attack.move).active)).map(f=>f.id))
 const committed=new Set(s.fighters.filter(f=>!!f.attack&&!f.stun&&!f.knockdown).map(f=>f.id))
 const hypeBonus=new Set([...recovering,...committed,...(opening?[RIGGER_ID]:[])])
 hero.empowerSpecial=d.fighter==='tendai'&&d.phase==='fighting'&&d.hype.pips>0
 stepCombat(s,{[HERO_ID]:input,[RIGGER_ID]:enemyInput})
 updateFireReactions(d,frozen)
 if(d.fighter==='tendai'&&d.phase==='fighting')updateHype(d.hype,s.events,d.ticks,HERO_ID,hypeBonus)
 if(!frozen)d.messageTicks=Math.max(0,d.messageTicks-1)
 for(const event of s.events.filter(e=>e.id>d.lastEvent)){
  if(event.kind==='block'&&event.actor===HERO_ID){
   d.blockedPressure++
   announce(d,'BLOCKED — reset your spacing. Try a low against standing guard.')
   prepareCounter(d,event.move,gap)
  }
  if(event.kind==='block'&&event.target===HERO_ID){d.blocks++;announce(d,'GUARDED — wait for the recovery, then strike.')}
  if(event.kind==='grapple-break')announce(d,event.actor===HERO_ID?'BREAK FREE - reset and counter!':'GRIP BROKEN - reset your spacing.',80)
  if(event.kind==='hit'&&event.actor===HERO_ID){
   d.rangedGuard=!!event.move?.startsWith('fireball');d.guardLow=event.move?moveFor(hero,event.move).height==='low':false;d.blockedPressure=0
   d.bestCombo=Math.max(d.bestCombo,event.combo??1)
   if(recovering.has(RIGGER_ID)||opening){d.punishes++;announce(d,'PUNISH — you caught the opening!')}
   else announce(d,event.descent?`DESCENT ${event.strike} / 4 · ${event.strike===4?'GROUND FINISH!':'HIT!'}`:event.clinch?`GRAPPLE HIT ${event.strike} / 3`:event.strike?`${event.strike===event.strikes?'RISING FINISH':event.strike===1?'BODY HIT':'HEAD HIT'} · ${event.combo} HIT${(event.combo??1)>1?'S':''}`:(event.combo??1)>1?`COMBO ×${event.combo} — confirmed hits!`:'HIT — confirm before continuing.',70)
   if(event.move==='low-lk'&&highGuard){d.answers.low++;announce(d,'LOW OPENING — you caught the exposed legs.',65)}
   if(event.move?.startsWith('uppercut')&&event.strike===1&&pressing){d.answers.intercept++;announce(d,'INTERCEPT — you stopped the advance!',65)}
   if(event.move?.startsWith('palm')&&(opening||recovering.has(RIGGER_ID))){d.answers.palm++;announce(d,'PALM PUNISH — you caught the recovery!',65)}
   if(event.move?.startsWith('fireball')&&gap>=90){d.answers.space++;announce(d,'SPACE CONTROL — you stopped the approach.',65)}
  }
  if(event.kind==='hit'&&event.target===HERO_ID){d.lastFailure=event.move?.startsWith('throw-')?'Grab: jump, retreat or interrupt the open-hands warning. Guard does not stop throws.':d.encounter===3?(event.move==='stage-slam-hp'?'Stage Slam: leave the marked lane before the hands drop.':event.move==='fault-lk'?'Curtain Scythe: crouch-guard or jump the low wave.':'Conductor Cut: guard the string, then punish the recovery.'):d.encounter===2?(event.move==='weight-drop-hp'?'Weight Drop: stand-guard or step out, then punish.':'Floorbreaker: crouch-guard or jump the ground wave.'):event.move?.startsWith('fireball')?'Thread Shot: jump over it or guard, then close in.':d.director.move==='double-pull'?'Double Pull: guard both lunges, then punish the recovery.':recovering.has(HERO_ID)?'Let the heavy recover. Guard, then counter.':event.move==='low-hk'?'Sweep: crouch + away, or jump.':event.move==='palm-hp'?'Bait the lunge; hit its recovery.':'Guard away, then answer the strike.';announce(d,d.lastFailure)}
 }
 d.lastEvent=s.eventSerial
 updateOpeningCoach(d)
 if(hero.hp<=0){d.pullBeat=0;d.phase='defeat';announce(d,'The curtain falls. Retry and watch the windups.',9999);clearPilotInputs(s)}
 else if(enemy.hp<=0&&!s.descent&&!s.furnace&&!s.dwarfAerial&&!s.twinPair&&!s.blackHeartPair){d.pullBeat=0;d.completedRiggers=Math.min(2,d.encounter) as 1|2;d.phase=(d.encounter===1&&d.scope!=='first'||d.encounter===2&&d.scope==='run')?'transition':d.encounter===3&&d.scope==='run'?'finisher':'victory';d.finishTicks=0;if(d.phase==='finisher'){d.finale={started:d.elapsedSeconds,released:false,requested:false,cast:false,burstAt:null};d.enemyThrow=undefined;d.combat.projectiles=[];}announce(d,d.phase==='transition'?(d.encounter===1?'FIRST STRING BROKEN — Counterweight Rigger approaches.':'BOTH STRINGS BROKEN — the hidden master is revealed.'):d.encounter===3?'THE LAST STRING BREAKS — the theater is free!':d.encounter===2?'BOTH STRINGS BROKEN — underling rehearsal cleared.':'FIRST STRING BROKEN — the hidden master is still behind the curtain.',9999);clearPilotInputs(s)}
}
export function duelCue(d:ThroneDuel,edition:CoachEdition='generic'){
 if(d.phase==='countdown')return '2 RIGGERS → HIDDEN MASTER · One five-minute experience'
 if(d.phase==='finisher')return d.finale?.burstAt!==null?'THE LAST STRINGS BREAK — the theatre is free!':`BOSS DEFEATED · Release, then tap ${'SPACE'} — BREAK THE STRINGS!`
 if(d.paused)return 'PAUSED'
 if(countdownCue(d)==='fight')return 'FIGHT!'
 if(d.phase==='arrival')return 'THE FIRST RIGGER LEAVES ITS CONTROLS'
 if(d.phase==='reveal')return 'MIDNIGHT MARIONETTE · the master takes the stage'
 if(d.phase==='transition')return d.encounter===1?'FIRST STRING BROKEN · the Counterweight takes over':'BOTH STRINGS BROKEN · the mask is opening'
 if(d.phase==='victory')return d.encounter===3?'THE LAST STRING BREAKS · VICTORY':d.encounter===2?'BOTH STRINGS BROKEN · prototype cleared':'FIRST STRING BROKEN'
 if(d.phase==='defeat')return 'DEFEAT · '+d.lastFailure
 const grip=d.combat.grab
 if(grip?.interactive&&grip.attacker===HERO_ID&&d.fighter==='ember-dwarf')return `CASKBREAKER GRIP · Release, then tap ${'SPACE'} for Caskbreaker Toss`
 if(grip?.interactive&&grip.attacker===HERO_ID)return `HOLD ${grip.hits??0}/3 · Release movement; A/D throws · S + punch: body · W + punch: head`
 if(grip?.clinch){
  const escape=canBreakClinch(grip)&&d.combat.hitStop===0
  return grip.target===HERO_ID?(escape?'BREAK FREE - TAP SHIFT NOW!':`RESTRAINED - ${grip.hits??0}/3 hits - Release Shift; wait for BREAK FREE`):`GRAB & STRIKE - ${grip.hits??0}/3 hits${escape?' - opponent can escape':''}`
 }
 if(duelRigger(d).hypnosisTicks)return 'HYPNOTIZED! · Close in and strike · Damage breaks the daze'
 if(d.fighter==='chrono-t'&&duelRigger(d).timeFrozen)return 'TIME STOPPED · Strike before the clock restarts'
 if(d.enemyThrow?.stage==='tell')return (d.enemyThrow.clinch?'GRAB & STRIKE INCOMING':'GRAB INCOMING')+' · jump, move away, or strike before the hands close'
 if(d.fighter!=='tendai'){const danger=enemyWarning(d);if(danger)return danger}
 if(enemyTaunting(d))return `"${ENEMY_TAUNTS[d.encounter]}" · Move, try your buttons, or interrupt the taunt.`
 const coaching=openingCoach(d,edition);if(coaching)return coaching.text
 if(d.fighter==='empress-trash')return d.combat.blackHeartPair?'BLACK HEART BREAKDOWN · Release and tap SPACE at each cue':'SPACE: Black Heart Breakdown · S + SPACE: Raccoon Royalty · SHIFT: Royal Disposal'
 if(d.fighter==='chrono-t')return d.combat.twinPair?'CHRONO CASCADE · Release and tap SPACE at each cue':`SPACE: Cascade · S + SPACE: Meteor · ${edition==='browser'?'E':'3'}: Wonder Wall · See move guide for all specials`
 if(d.fighter==='ontherise')return d.combat.twinPair?'TWIN TEMPEST · Release and tap SPACE at each cue':'SPACE: Twin Tempest · S + SPACE: Double Trouble · See move guide for all specials'
 if(d.fighter==='ember-dwarf'){
  const ai=d.director
  if(ai.stage==='tell')return `${ai.move.toUpperCase().replace(/-/g,' ')} · ${ai.move==='stage-slam'?'Leave the marked lane':ai.move==='sweep'||ai.move==='floorbreaker'||ai.move==='curtain-scythe'?'Crouch-guard or jump':'Guard or retreat; counter the recovery'}`
  if(ai.stage==='attack')return 'Stay ready to guard. Wait for the committed attack to finish.'
  if(ai.stage==='recover')return 'OPENING · close body hook, Caskbreaker grab, or Molotov from range'
  if(duelRigger(d).dazedTicks)return 'SMOKE DAZE · close in and strike before they recover'
  return `LOW KICK defeats high guard · SMOKE stuns close · MOLOTOV controls range`
 }
 const answering=d.messageTicks&&/^(LOW OPENING|INTERCEPT|PALM PUNISH|SPACE CONTROL)/.test(d.message)
 if(answering&&(duelRigger(d).stun||duelRigger(d).knockdown))return d.message
 if(d.director.stage==='tell'&&d.tactics?.shotResponse)return d.encounter===1?'THREAD COUNTER · stop firing; jump or guard, then punish':d.encounter===2?'GROUND COUNTER · crouch-guard or jump, then punish':'STAGE COUNTER · leave the marked lane; it will not follow'
 if(d.director.stage==='tell')return {'conductor-cut':'CONDUCTOR CUT · guard the mid string, then punish','curtain-scythe':'CURTAIN SCYTHE · crouch-guard / jump the low wave','stage-slam':'STAGE SLAM · move clear of the marked lane',jab:'STEPPING IN · time your uppercut, or guard',sweep:'LOW SWEEP · down + away / jump',lunge:'LUNGE · retreat or guard, then answer with a palm','thread-shot':'THREAD SHOT · jump / guard; low kick a close charge','weight-drop':'WEIGHT DROP · stand-guard or step away, then punish',floorbreaker:'FLOORBREAKER · crouch-guard or jump the wave','double-pull':d.pullBeat===2?'SECOND PULL · keep guarding, then punish!':'DOUBLE PULL · two lunges — guard both, then palm'}[d.director.move]
 if(d.director.stage==='riposte')return d.encounter===2?(d.director.move==='weight-drop'?'HIGH COUNTER · stand-guard':'LOW COUNTER · down + away / jump'):d.director.move==='curtain-scythe'?'LOW STRING COUNTER · down + away / jump':'RIPOSTE · guard now'
 if(answering)return d.message
 if(d.director.stage==='reset')return 'GUARD RESET · vary your approach'
 if(d.director.move==='double-pull'&&d.director.stage==='attack')return d.pullBeat===1?'FIRST PULL · a second lunge is coming':'SECOND PULL · wait for the recoil, then palm'
 if(d.director.stage==='recover')return 'OPENING · close with Burning Palm, or confirm a jab'
 if(d.director.stage==='guard')return duelRigger(d).crouching?'LOW GUARD · jump in, or wait for an opening':'HIGH GUARD · low kick the exposed legs'
 if(d.director.stage==='approach'&&d.tactics?.plan?.kind==='retreat')return d.encounter===3?'MAKING SPACE · advance carefully; watch the strings':'BAITING · close carefully; do not swing out of range'
 if(d.director.stage==='approach'&&d.tactics?.defendUntil&&duelRigger(d).guarding)return 'READING YOUR RHYTHM · vary your attack or wait for an opening'
 if(d.director.stage==='approach'&&d.rangedGuard&&duelRigger(d).guarding)return 'RANGED GUARD · follow your fireball in, then attack low'
 if(d.director.stage==='approach'&&Math.abs(duelHero(d).x-duelRigger(d).x)>=130)return 'APPROACHING · use a fireball to hold your distance'
 return d.messageTicks?d.message:'Space your attacks. Confirm a light hit into a combo.'
}
export function victoryProgress(d:ThroneDuel|null){return d?.phase==='victory'?Math.min(1,d.finishTicks/150):d?.phase==='finisher'&&d.finale?.burstAt!=null?Math.min(1,(d.elapsedSeconds-d.finale.burstAt)/3):0}

/** Only combat-local transient state is renewed; the run deadline and health carry through. */
function enterCounterweight(d:ThroneDuel){
 const hp=duelHero(d).hp,frame=d.combat.frame,serial=d.combat.eventSerial
 const next=createCombat([{id:HERO_ID,character:'tendai',team:0,x:110,hp:140},{id:RIGGER_ID,character:'rie',presentation:'training',team:1,x:250,hp:170}],{width:DUEL_WIDTH,inputBufferTicks:6,comboSlowdown:0})
 next.fighters[0].contextualControls=duelHero(d).contextualControls;next.fighters[0].hp=hp;next.fighters[0].artProfile='adult-tendai-v1';next.fighters[0].artRevision='unified-v1';next.frame=frame;next.eventSerial=serial
 next.fighters[0].grappleStyle='tendai';next.fighters[1].grappleStyle='counterweight-rigger'
 configurePlayable(next.fighters[0],d.fighter,duelHero(d).contextualControls)
 d.intro=undefined;d.burns=[];d.fireSerial=serial;d.tactics=undefined;d.enemyThrow=undefined;d.enemyThrowCooldown=240;d.closeGuardTicks=0
 d.combat=next;d.encounter=2;d.phase='fighting';d.finishTicks=0;d.lastEvent=serial
 d.guardLow=false;d.rangedGuard=false;d.blockedPressure=0;d.pullBeat=0;d.rangedWait=0
 d.director={stage:'approach',ticks:0,turn:0,aim:-1,move:'weight-drop'}
 announce(d,'COUNTERWEIGHT RIGGER · high slam / low wave. Guard the tell, punish the recovery.',180)
}
export function duelEnemyName(d:ThroneDuel){return d.encounter===3?'MIDNIGHT MARIONETTE':d.encounter===2?'COUNTERWEIGHT':'FIRST RIGGER'}

function enterMarionette(d:ThroneDuel){
 const hp=duelHero(d).hp,frame=d.combat.frame,serial=d.combat.eventSerial
 const next=createCombat([{id:HERO_ID,character:'tendai',team:0,x:110,hp:140},{id:RIGGER_ID,character:'elias',presentation:'training',team:1,x:250,hp:240}],{width:DUEL_WIDTH,inputBufferTicks:6,comboSlowdown:0})
 next.fighters[0].contextualControls=duelHero(d).contextualControls;next.fighters[0].hp=hp;next.fighters[0].artProfile='adult-tendai-v1';next.fighters[0].artRevision='unified-v1';next.frame=frame;next.eventSerial=serial
 next.fighters[0].grappleStyle='tendai';next.fighters[1].grappleStyle='midnight-marionette'
 configurePlayable(next.fighters[0],d.fighter,duelHero(d).contextualControls)
 d.intro=undefined;d.burns=[];d.fireSerial=serial;d.tactics=undefined;d.enemyThrow=undefined;d.enemyThrowCooldown=240;d.closeGuardTicks=0
 d.combat=next;d.encounter=3;d.phase='reveal';d.finishTicks=0;d.revealTicks=0;d.lastEvent=serial
 d.guardLow=false;d.rangedGuard=false;d.blockedPressure=0;d.pullBeat=0;d.rangedWait=0;d.slamTarget=null
 d.director={stage:'approach',ticks:0,turn:0,aim:-1,move:'conductor-cut'}
 announce(d,'MIDNIGHT MARIONETTE · guard the cut, jump the wave, leave the marked lane.',180)
}
export function bossRevealProgress(d:ThroneDuel|null){return d?.encounter===3?Math.min(1,d.revealTicks/120):0}
export function duelEnemyVisible(d:ThroneDuel){return d.encounter!==3||d.revealTicks>=60}

/** Optional victory flourish reuses the existing energy-cast animation, without
 * resurrecting the boss, inventing damage, or requiring more Hype. */
function stepFinale(d:ThroneDuel,input:PilotInput){
 const f=d.finale!,h=duelHero(d),e=duelRigger(d)
 if(!input.uppercut)f.released=true
 if(input.uppercut&&f.released&&f.burstAt===null&&d.elapsedSeconds-f.started<4){f.requested=true;f.released=false}
 // Let the winning move and paired release recover normally before the cast.
 const ready=!h.attack&&!h.stun&&!h.blockStun&&!h.knockdown&&!h.landing&&h.y<=0&&h.grabbedBy===null
 const cast=f.requested&&f.burstAt===null&&ready
 if(cast){h.facing=e.x>=h.x?1:-1;h.empowerSpecial=d.fighter==='tendai';h.molotovCooldown=0;h.royaltyCooldown=0;if(h.chronoCooldowns)h.chronoCooldowns['chrono-meteor']=0}
 stepCombat(d.combat,{[HERO_ID]:{...NO_INPUT,uppercut:cast&&d.fighter==='empress-trash',down:cast&&d.fighter==='empress-trash',fireball:cast&&(d.fighter==='tendai'||d.fighter==='ontherise'),palm:cast&&(d.fighter==='ember-dwarf'||d.fighter==='chrono-t')},[RIGGER_ID]:{...NO_INPUT}})
 if(cast&&(h.attack?.move.startsWith('fireball')||h.attack?.move==='dwarf-molotov'||h.attack?.move==='chrono-meteor'||h.attack?.move==='double-trouble'||h.attack?.move==='raccoon-royalty')){f.cast=true;f.burstAt=d.elapsedSeconds;f.requested=false}
 if(!d.combat.hitStop)d.finishTicks++
}
