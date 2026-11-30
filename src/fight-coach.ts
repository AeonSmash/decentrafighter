import {duelHero,duelRigger,type ThroneDuel} from './throne-duel'
import {moveFor} from '../vendor/ruwa/src/combat/runtime'
import {dwarfChainCue} from './dwarf-chain-presentation'
import {descentPrompt} from './descent-art'
import {grappleEscapePrompt} from './grapple-presentation'

export const COACH_KEYS=['1','2','E','F','SPACE','A','D','W','S','3','4','SHIFT','PAUSE','A / D','T','+'] as const
export type CoachKey=typeof COACH_KEYS[number]
export interface FightTip {keys:CoachKey[];title:string;why:string;urgent?:boolean;count?:number;remaining?:number}
/** Presentation only: actual public combat state, never future AI input. */
export function fightTip(d:ThroneDuel):FightTip|null{
 if(d.paused||d.phase!=='fighting')return null
 const h=duelHero(d),e=duelRigger(d),s=d.combat,forward:CoachKey=h.facing===1?'D':'A',back:CoachKey=h.facing===1?'A':'D',gap=Math.abs(h.x-e.x)
 const escape=descentPrompt(d,false,true)??grappleEscapePrompt(d,false)
 if(escape?.mode==='open')return {keys:[escape.key?.includes('SHIFT')?'SHIFT':'SPACE'],title:escape.title,why:'Release, then tap on the gold cue.',urgent:true}
 if(s.grab?.attacker===h.id)return {keys:['A / D'],title:'CHOOSE YOUR THROW',why:'Release direction. Tap A for left or D for right.',urgent:true}
 const chain=dwarfChainCue(d,true)
 if(chain?.open)return {count:chain.count,remaining:chain.remaining,keys:chain.key==='3'?['3']:chain.key.includes('SPACE')?['SPACE']:chain.key.includes('E')?['1','2','E','F']:['1','2'],title:chain.title,why:chain.detail,urgent:true}
 if(chain&&!chain.open&&(s.twinPair||s.dwarfAerial||h.blackHeartMotion))return {count:chain.count,keys:[],title:chain.title,why:'Watch the rhythm. Tap only when the gold key appears.'}
 if(h.stun||h.blockStun||h.knockdown)return {keys:[back],title:'RESET YOUR GUARD',why:'Hold away. Wait for the recovery, then answer.'}
 if(e.attack&&!e.stun&&e.attack.frame<moveFor(e,e.attack.move).startup+moveFor(e,e.attack.move).active)return {keys:e.crouching?['S',back]:[back],title:e.crouching?'LOW ATTACK!':'GUARD NOW!',why:e.crouching?'Hold down + away to block low.':'Hold away from the enemy; punish after the swing.',urgent:true}
 if(h.y>(h.floorY??0)+1&&!h.airAttackUsed)return {keys:['SPACE'],title:'FLYING SIDE KICK',why:'Tap in the air. Aim your jump before you strike.'}
 if(h.attack)return {keys:[back],title:s.hitStop?'CLEAN CONTACT!':'RETURN TO GUARD',why:'Release the attack key; watch for your next opening.'}
 if(e.guarding&&!e.crouching&&gap<90)return {keys:['S','E'],title:'GO UNDER THEIR GUARD',why:'Down + light kick catches a standing guard.'}
 if(gap>150)return {keys:[forward],title:'CLOSE THE GAP',why:'Move toward them. Stop within striking distance.'}
 if(d.director.stage==='recover'&&gap<100)return {keys:['2'],title:'PUNISH THE RECOVERY',why:'Heavy punch now; return to guard after contact.',urgent:true}
 const tips:FightTip[]=[
  {keys:['1'],title:'QUICK JAB',why:'Fast check at close range. Release between taps.'},
  {keys:['E'],title:'LIGHT KICK',why:'Interrupt an approach; keep your spacing.'},
  {keys:['2'],title:'HEAVY PUNCH',why:'Commit when the opponent leaves an opening.'},
  {keys:['F'],title:'HEAVY KICK',why:'Reach farther. Leave time to recover.'},
  {keys:[back,'SPACE'],title:'ROUNDHOUSE',why:'Hold away + tap Space. Face the opponent.'},
  {keys:[forward,'SPACE'],title:'GRAB → CHOOSE A SIDE',why:'Close range. Then release and tap A or D to throw.'},
  {keys:['W','SPACE'],title:'JUMP → FLYING KICK',why:'Jump first, then tap Space while airborne.'},
  {keys:['S','SPACE'],title:'CROUCH SPECIAL',why:'Hold down, then tap Space. Watch its reach.'},
  {keys:['3'],title:'CHARACTER SPECIAL',why:'3 uses your signature. Direction + 3 offers more.'},
  {keys:['4'],title:'SECOND SPECIAL',why:'Use the opening; recharge and recovery still matter.'},
  {keys:['SPACE'],title:d.fighter==='tendai'?'RISING UPPERCUT':'START YOUR CHAIN',why:'Stand still and tap. Follow the gold timing cues.'},
 ]
 const cooldown=(kind:'crouch'|'primary'|'secondary'|'chain')=>{
  if(d.fighter==='chrono-t')return h.chronoCooldowns?.[kind==='chain'?'chrono-chain':kind==='primary'?'chrono-swarm':'chrono-meteor']??0
  if(d.fighter==='ontherise')return kind==='chain'?h.twinCooldown:kind==='secondary'?h.hypnosisCooldown:0
  if(d.fighter==='empress-trash')return kind==='chain'||kind==='secondary'?h.blackHeartCooldown:h.royaltyCooldown
  if(d.fighter==='ember-dwarf')return kind==='chain'?h.chainCooldown:kind==='crouch'?h.furnaceCooldown:kind==='primary'?h.smokeCooldown:h.molotovCooldown
  return 0
 }
 const available=tips.filter(t=>t.title==='CROUCH SPECIAL'?!cooldown('crouch'):t.title==='CHARACTER SPECIAL'?!cooldown('primary'):t.title==='SECOND SPECIAL'?!cooldown('secondary'):t.title==='START YOUR CHAIN'?!cooldown('chain'):true)
 return available[Math.floor(d.ticks/240)%available.length]
}
export function coachKeyUvs(key:CoachKey){const i=COACH_KEYS.indexOf(key),x=(i%8)/8,y=Math.floor(i/8)/2;return [x,1-y-.5,x,1-y,x+.125,1-y,x+.125,1-y-.5]}
