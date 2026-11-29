import {NO_INPUT,type PilotInput,type MoveId} from '../vendor/ruwa/src/combat/runtime'
import type {ThroneDuel,RiggerAttack} from './throne-duel'

export const ENEMY_STYLES={
 1:{name:'Skirmisher',reaction:18,memory:360,near:64,far:112,step:14,speed:.85},
 2:{name:'Pressure fighter',reaction:24,memory:420,near:48,far:82,step:20,speed:.55},
 3:{name:'Stage controller',reaction:16,memory:360,near:116,far:180,step:18,speed:.75}
} as const
export const SHOT_RESPONSE={warning:{1:54,2:60,3:72},readyWindow:20,maxWait:48,cooldown:240} as const
export interface EnemyTactics{
 encounter:number;clock:number;lastEvent:number;seed:number;decisions:number;
 pending:{at:number;move:MoveId}[];history:{at:number;move:MoveId}[];
 plan?:{kind:'advance'|'retreat'|'guard'|'wait';ticks:number;aim:1|-1};
 ready:boolean;lastMove?:RiggerAttack;repeats:number;defendUntil?:number;commitUntil?:number;lastBlockedShot?:number;counterReadyAt?:number;shotResponse?:boolean;shotWait?:number;
}
/** Observe accepted action events, never the input being submitted this tick.
 * Awareness arrives after a reaction delay and expires; combo hitstun is untouched. */
export function observeEnemy(d:ThroneDuel){
 const profile=ENEMY_STYLES[d.encounter]
 const t=d.tactics??(d.tactics={encounter:d.encounter,clock:0,lastEvent:d.lastEvent,seed:0x93a1+d.encounter*997,decisions:0,pending:[],history:[],ready:false,repeats:0})
 t.clock++
 for(const e of d.combat.events)if(e.id>t.lastEvent&&e.actor===0&&e.kind==='action'&&e.move)t.pending.push({at:t.clock+profile.reaction,move:e.move})
 for(const e of d.combat.events)if(e.id>t.lastEvent&&e.actor===0&&e.kind==='block'&&(e.move?.startsWith('fireball')||e.move==='dwarf-molotov'))t.lastBlockedShot=t.clock
 t.lastEvent=d.combat.eventSerial
 const heard=t.pending.filter(e=>e.at<=t.clock);t.history.push(...heard);t.pending=t.pending.filter(e=>e.at>t.clock)
 t.history=t.history.filter(e=>t.clock-e.at<profile.memory).slice(-16)
 const enemy=d.combat.fighters[1]
 if(d.director.stage!=='tell'||enemy.stun||enemy.knockdown||enemy.grabbedBy!==null){t.shotResponse=false;t.shotWait=0}
 if(d.director.stage!=='approach'||enemy.attack||enemy.stun||enemy.blockStun||enemy.knockdown||enemy.grabbedBy!==null){t.plan=undefined;t.ready=false}
}
export function habits(d:ThroneDuel){
 const history=d.tactics?.history??[]
 const count=(prefix:string)=>history.filter(e=>e.move.startsWith(prefix)).length
 return {fireballs:count('fireball')+count('dwarf-molotov'),uppercuts:count('uppercut'),palms:count('palm'),lows:count('low-')+(d.fighter==='ember-dwarf'?count('lk'):0),throws:count('throw-')}
}
function roll(t:EnemyTactics){t.seed=(Math.imul(t.seed,1664525)+1013904223)>>>0;return t.seed/4294967296}
export function tacticalLowGuard(d:ThroneDuel){return d.guardLow||habits(d).lows>=2}

/** A block is public evidence of an unsafe commitment. Telegraph a response,
 * then let the director wait out real blockstun before starting the core move. */
export function prepareCounter(d:ThroneDuel,move:MoveId|undefined,gap:number){
 const t=d.tactics,[h,e]=d.combat.fighters
 if(!t||!['approach','guard','reset'].includes(d.director.stage)||e.attack||e.stun||e.knockdown||d.combat.grab||d.enemyThrow?.stage==='tell'||t.clock<(t.counterReadyAt??0))return
 const heavy=!!move&&(['hp','hk','low-hp','low-hk'].includes(move)||/^(palm|uppercut)/.test(move))
 const shot=(!!move?.startsWith('fireball')||move==='dwarf-molotov')&&habits(d).fireballs>=2
 if(gap>(shot?320:d.encounter===3?165:230)||(!shot&&gap>120)||(!heavy&&d.blockedPressure<2))return
 if(shot){
  const aim:1|-1=h.x>=e.x?1:-1
  const move:RiggerAttack=d.encounter===1?'thread-shot':d.encounter===2?'floorbreaker':'stage-slam'
  d.director={...d.director,stage:'tell',move,ticks:SHOT_RESPONSE.warning[d.encounter],aim,turn:d.director.turn+1}
  d.pullBeat=0;d.slamTarget=d.encounter===3?Math.max(28,Math.min(332,h.x)):null
  d.blockedPressure=0;t.counterReadyAt=t.clock+SHOT_RESPONSE.cooldown;t.shotResponse=true;t.shotWait=0;t.plan=undefined;t.ready=false
  return
 }
 const aim:1|-1=h.x>=e.x?1:-1
 const counter:RiggerAttack=d.encounter===1?'jab':d.encounter===2?(gap<=55?'weight-drop':'floorbreaker'):(gap<=105?'conductor-cut':'curtain-scythe')
 d.pullBeat=0;d.slamTarget=null;d.director={...d.director,stage:'riposte',move:counter,ticks:d.encounter===2?4:6,aim}
 d.blockedPressure=0;t.counterReadyAt=t.clock+150;t.plan=undefined;t.ready=false
}

/** A learned defensive beat, bounded so it never becomes permanent turtling.
 * Triggered by past actions only, not a current attack's button or trajectory. */
export function defendRepetition(d:ThroneDuel):PilotInput|null{
 const t=d.tactics,[h,e]=d.combat.fighters,m=habits(d)
 if(!t||!['approach','guard','reset'].includes(d.director.stage)||e.attack||e.stun||e.knockdown||e.grabbedBy!==null)return null
 const gap=Math.abs(h.x-e.x),toward:1|-1=h.x>=e.x?1:-1
 const learned=m.fireballs>=2||m.uppercuts>=2||m.palms>=2||m.lows>=3
 if(!learned){t.defendUntil=undefined;t.commitUntil=undefined;return null}
 if(t.commitUntil!==undefined&&t.clock<t.commitUntil)return null
 if(t.defendUntil===undefined)t.defendUntil=t.clock+(d.encounter===1?86:d.encounter===2?100:78)
 if(t.clock>=t.defendUntil){t.defendUntil=undefined;t.commitUntil=t.clock+55;return null}
 t.plan=undefined;t.ready=false;e.stationaryGuard=true
 // After a confirmed blocked projectile, step forward briefly before the next
 // defensive beat. This uses a contact receipt, never projectile coordinates.
 const sinceBlock=t.clock-(t.lastBlockedShot??-999)
 if(m.fireballs>=2&&gap>110&&sinceBlock>=16&&sinceBlock<28&&!e.blockStun){e.stationaryGuard=false;return {...NO_INPUT,x:toward*ENEMY_STYLES[d.encounter].speed}}
 const room=toward===1?e.x>48:e.x<312
 if(m.uppercuts>=2&&gap<100&&room&&!e.blockStun){e.stationaryGuard=false;return {...NO_INPUT,x:-toward*ENEMY_STYLES[d.encounter].speed}}
 return {...NO_INPUT,x:-toward,down:tacticalLowGuard(d)}
}

/** Finite footwork before choosing a new attack. Never runs in a tell, attack,
 * recovery, blockstun or hitstun. Retreat is bounded and stops near a wall. */
export function tacticalFootwork(d:ThroneDuel):PilotInput|null{
 const t=d.tactics;if(!t||d.director.stage!=='approach')return null
 const [h,e]=d.combat.fighters,p=ENEMY_STYLES[d.encounter],gap=Math.abs(h.x-e.x),toward:1|-1=h.x>=e.x?1:-1,memory=habits(d)
 if(e.attack||e.stun||e.blockStun||e.knockdown||e.landing||e.grabbedBy!==null)return null
 if(t.ready){t.ready=false;return null}
 if(!t.plan){
  const r=roll(t),room=toward===1?e.x>48:e.x<312
  let kind:NonNullable<EnemyTactics['plan']>['kind']='wait'
  if(memory.fireballs>=2&&gap>90&&t.decisions%2===0)kind='guard'
  else if(room&&(gap<p.near||memory.uppercuts>=2&&gap<125||memory.throws>=2&&gap<70))kind='retreat'
  else if(gap>p.far)kind='advance'
  else if(d.encounter===2)kind=r<.6?'guard':'advance'
  else kind=r<.42&&room?'retreat':r<.72?'advance':'wait'
  t.plan={kind,ticks:kind==='guard'?30:p.step,aim:toward};t.decisions++
 }
 const plan=t.plan
 // Do not pursue across a side switch or walk into the corner during a plan.
 if(toward!==plan.aim||plan.kind==='retreat'&&(plan.aim===1?e.x<=42:e.x>=318)){t.plan=undefined;t.ready=true;return {...NO_INPUT}}
 if(--plan.ticks<=0){t.plan=undefined;t.ready=true}
 e.stationaryGuard=plan.kind==='guard'||plan.kind==='wait'
 return {...NO_INPUT,x:plan.kind==='advance'?plan.aim*p.speed:plan.kind==='retreat'?-plan.aim*p.speed:plan.kind==='guard'?-plan.aim:0,down:plan.kind==='guard'&&tacticalLowGuard(d)}
}

/** Range/habit-based choice with seeded variation; avoid a third identical move when alternatives fit.
 * Once the director starts its warning, this choice is no longer consulted. */
export function chooseEnemyMove(d:ThroneDuel,fallback:RiggerAttack):RiggerAttack{
 const t=d.tactics;if(!t)return fallback
 const [h,e]=d.combat.fighters,gap=Math.abs(h.x-e.x),m=habits(d)
 let moves:RiggerAttack[]
 if(d.encounter===1){
  moves=gap>145?['thread-shot','lunge']:gap>90?['jab','lunge','double-pull']:['jab','jab','sweep','lunge']
  if(m.uppercuts>=2&&gap>75)moves=['thread-shot','lunge','sweep']
  if(m.lows>=2&&gap<75)moves=['jab','lunge']
  if(d.specialCooldown>0)moves=moves.filter(x=>x!=='thread-shot'&&x!=='double-pull')
 }else if(d.encounter===2){
  moves=gap>80?['floorbreaker']:gap>48?['floorbreaker','weight-drop']:['weight-drop','weight-drop','floorbreaker']
 }else{
  moves=gap>150?['curtain-scythe','stage-slam']:gap>95?['conductor-cut','curtain-scythe','stage-slam']:['conductor-cut','conductor-cut','curtain-scythe']
  if(m.fireballs>=2&&gap>100)moves.push('stage-slam')
 }
 const alternatives=moves.filter(m=>m!==t.lastMove)
 if(t.repeats>=2&&alternatives.length)moves=alternatives
 const chosen=moves[Math.floor(roll(t)*moves.length)]??fallback
 t.repeats=chosen===t.lastMove?t.repeats+1:1;t.lastMove=chosen
 return chosen
}

/** Once the full visible warning has elapsed, use a recent BLOCK receipt to
 * choose a release window. No projectile tracking. Stop waiting after 48 free
 * ticks if the player changes tactics; ordinary attack/recovery then commits. */
export function waitForShotWindow(d:ThroneDuel):boolean{
 const t=d.tactics;if(!t?.shotResponse)return false
 const since=t.clock-(t.lastBlockedShot??-999)
 if(since<=SHOT_RESPONSE.readyWindow||(t.shotWait??0)>=SHOT_RESPONSE.maxWait){t.shotResponse=false;t.shotWait=0;return false}
 t.shotWait=(t.shotWait??0)+1;return true
}
