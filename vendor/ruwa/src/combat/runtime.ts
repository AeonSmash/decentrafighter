import {sharedKickContact,sharedKickName} from './shared-kicks'
import {beginBlackHeart,sampleBlackHeart,updateBlackHeart,type BlackHeartPair,type BlackHeartMotion} from './black-heart'
import {beginTwin,sampleTwin,updateTwin,type TwinPair,type TwinMotion} from './twin-tempest'
import {PRISM_RUSH,prismRushStrike,PRISM_RUSH_CONTACTS} from './prism-rush'
import {EMPRESS_SPECIALS,isEmpressSpecial,empressSpecialContact,glitchWindow} from './empress-specials'
import {ROYALTY,royaltyStrike,ROYALTY_CONTACTS} from './raccoon-royalty'
import {empressAttack} from './empress-kit'
import {ROYAL_DISPOSAL} from './royal-disposal'
import {HYPNOSIS} from './hypnosis'
import {chronoNormal,chronoSpecialInput,chronoSwarmStrike,CHRONO_COOLDOWNS,CHRONO_STATURE,CHRONO_WARP_GAP,type ChronoSpecial} from './chrono-kit'
import {beginFurnace,updateFurnace,FURNACE_COOLDOWN,type FurnacePair,type FurnaceMotion} from './pocket-furnace'
import {DWARF_NORMALS,DWARF_EXPOSURES} from './dwarf-kit'
import {riseNormal} from './ontherise-kit'
import {RISE_GRAPPLE} from './ontherise-grapple'
import {beginDwarfAerial,sampleDwarfAerial,updateDwarfAerial,type DwarfAerial,type DwarfAerialMotion} from './dwarf-aerial'
import {chainCanCancel,confirmDwarfChain,tickDwarfChain,CHAIN_COOLDOWN,CHAIN_LIMIT,type DwarfChain} from './dwarf-chain'
import {sampleDescent,updateDescent,DESCENT_FLIGHT_RATE,type DescentWindow,type DescentPair,type DescentMotion} from './descent'
import {CLINCH_HITS,CLINCH_END,HOLD_LIMIT,canBreakClinch,type InteractiveClinch} from './clinch'
import alignedPunchContacts from '../../data/hero-aligned-punch-contacts-v4.json'
import adultContacts from '../../data/tendai-adult-contacts-v1.json'
import phoenix from '../../data/tendai-phoenix-v1.json'
import { specialMotionsFor, tendaiSpecialPose } from '../pilot/special-motion'
import {unifiedContact,unifiedTendaiContacts} from './unified-tendai-contact'
import { contactFeel } from './impact-feel'
import { doubleTroubleStrike, DOUBLE_TROUBLE_CONTACTS } from './double-trouble'
/** Shared 60 Hz combat rules. Campaign objectives, traversal and saves stay outside. */
export const STEP = 1 / 60
export type ComboSlowdown = 0 | 20 | 30 | 40
export const WIDTH = 960
export const BODY_WIDTH = 40
export const BODY_HEIGHT = 100
const WALK_SPEED = 190
const JUMP_SPEED = 700
const GRAVITY = 1800
const INPUT_BUFFER = 10
const MOTION_WINDOW = 24
const MOTION_FINISH_GRACE = 6
const ATTACK_BUTTONS = ['hp', 'hk', 'lp', 'lk'] as const

export type AttackButton = 'lp' | 'hp' | 'lk' | 'hk'
export type PressAction = 'jump'|'lp'|'hp'|'lk'|'hk'|'uppercut'|'fireball'|'palm'|'grab'
export interface PilotInput { x: number; down: boolean; jump: boolean; lp: boolean; hp: boolean; lk: boolean; hk: boolean; uppercut?: boolean; fireball?: boolean; palm?: boolean; grab?: boolean; /** Fresh physical re-presses whose release fell between fixed ticks. */ presses?: PressAction[]; /** Direction at a short action tap, if released before the fixed tick. Movement still uses live x/down. */ intents?: Partial<Record<PressAction,{x:number;down:boolean}>> }
export const NO_INPUT: Readonly<PilotInput> = { x: 0, down: false, jump: false, lp: false, hp: false, lk: false, hk: false }
export type PilotCharacter = 'ember-dwarf' | 'tendai' | 'blessing' | 'rie' | 'elias'
export type OpponentMode = 'idle' | 'guard' | 'low-guard' | 'attack' | 'anti-air' | 'jump' | 'counter' | 'reactions' | 'throws'
export type SpecialMoveId = 'rainbow-riot' | 'glitch-queen' | 'black-heart' | 'raccoon-royalty' | ChronoSpecial | 'prism-rush' | 'hypnosis' | 'twin-tempest' | 'double-trouble' | 'dwarf-launch' | 'dwarf-aerial' | 'dwarf-call' | 'dwarf-ram' | 'dwarf-breath' | 'dwarf-furnace' | 'dwarf-smoke' | 'dwarf-molotov' | 'conductor-hp' | 'stage-slam-hp' | 'weight-drop-hp' | 'fireball-lp' | 'fireball-hp' | 'uppercut-lp' | 'uppercut-hp' | 'palm-lp' | 'palm-hp' | 'gust-lp' | 'gust-hp' | 'reversal-lp' | 'reversal-hp' | 'dive-lk' | 'dive-hk' | 'clap-lp' | 'clap-hp' | 'fault-lk' | 'fault-hk' | 'throw-lp' | 'throw-hp' | 'dragon-lk' | 'dragon-hk' | 'wheel-lk' | 'wheel-hk' | 'vault-lk' | 'vault-hk'
export type MoveId = 'lp' | 'hp' | 'lk' | 'hk' | 'low-lp' | 'low-hp' | 'low-lk' | 'low-hk' | 'air-lp' | 'air-hp' | 'air-lk' | 'air-hk' | SpecialMoveId
export interface Move {
  label: string; startup: number; active: number; recovery: number; reach: number
  damage: number; height: 'mid' | 'low' | 'overhead'; hitstun: number; blockstun: number
  pushback: number; bottom: number; top: number; rear?: number; antiAir?: boolean; knockdown?: boolean; counterRecovery?: number
}
/** Durations are simulation frames. Reach is measured from the fighter's centre. */
export const MOVES: Record<MoveId, Move> = {
  'black-heart':{label:'Black Heart Breakdown',startup:5,active:3,recovery:11,reach:44,damage:4,height:'mid',hitstun:30,blockstun:10,pushback:1,bottom:80,top:94},
  'rainbow-riot':{label:'Rainbow Riot',startup:14,active:4,recovery:16,reach:35,damage:16,height:'mid',hitstun:30,blockstun:12,pushback:22,bottom:76,top:93},
  'glitch-queen':{label:'Glitch Queen',startup:28,active:4,recovery:16,reach:39,damage:20,height:'mid',hitstun:34,blockstun:12,pushback:26,bottom:80,top:96},
  'raccoon-royalty':{label:'Raccoon Royalty',startup:ROYALTY.startup,active:ROYALTY.active,recovery:ROYALTY.recovery,reach:111,damage:28,height:'mid',hitstun:30,blockstun:13,pushback:1,bottom:33,top:83},
  'chrono-warp':{label:'Second Hand',startup:32,active:4,recovery:20,reach:98,damage:19,height:'mid',hitstun:28,blockstun:14,pushback:26,bottom:83,top:103},
  'chrono-stop':{label:'Still Moment',startup:24,active:5,recovery:31,reach:122,damage:0,height:'mid',hitstun:72,blockstun:10,pushback:0,bottom:80,top:112},
  'chrono-meteor':{label:'Wonderfall Meteor',startup:32,active:1,recovery:23,reach:0,damage:26,height:'mid',hitstun:32,blockstun:18,pushback:24,bottom:30,top:110,knockdown:true},
  'chrono-swarm':{label:'Wonder Wall Rally',startup:28,active:31,recovery:27,reach:98,damage:17,height:'mid',hitstun:26,blockstun:12,pushback:1,bottom:34,top:98},
  'chrono-chain':{label:'Twelve O Clock',startup:18,active:4,recovery:24,reach:66,damage:4,height:'mid',hitstun:30,blockstun:12,pushback:1,bottom:58,top:76},
  'prism-rush':{label:'Prism Rush',startup:PRISM_RUSH.startup,active:PRISM_RUSH.active,recovery:PRISM_RUSH.recovery,reach:61,damage:25,height:'mid',hitstun:34,blockstun:13,pushback:1,bottom:84,top:103},
  hypnosis:{label:'Hypnosis',startup:HYPNOSIS.startup,active:HYPNOSIS.active,recovery:HYPNOSIS.recovery,reach:110,damage:0,height:'mid',hitstun:HYPNOSIS.daze,blockstun:10,pushback:0,bottom:80,top:115},
  'twin-tempest':{label:'Twin Tempest',startup:18,active:4,recovery:24,reach:55,damage:4,height:'mid',hitstun:30,blockstun:12,pushback:1,bottom:59,top:73},
  'double-trouble':{label:'Double Trouble',startup:14,active:64,recovery:30,reach:64,damage:24,height:'mid',hitstun:30,blockstun:12,pushback:1,bottom:59,top:103},
  'dwarf-launch':{label:'Skybreaker',startup:16,active:4,recovery:24,reach:68,damage:12,height:'mid',hitstun:42,blockstun:12,pushback:0,bottom:43,top:86},
  'dwarf-aerial':{label:'Skybreaker Follow-through',startup:12,active:1,recovery:17,reach:60,damage:3,height:'mid',hitstun:30,blockstun:12,pushback:0,bottom:40,top:80},
  'dwarf-call':{label:"Brawler's Call",startup:16,active:4,recovery:26,reach:52,damage:8,height:'mid',hitstun:18,blockstun:10,pushback:2,bottom:43,top:67},
  'dwarf-ram':{label:'Cinder Ram',startup:20,active:10,recovery:28,reach:49,damage:24,height:'mid',hitstun:30,blockstun:15,pushback:36,bottom:40,top:76,knockdown:true},
  'dwarf-breath':{label:'Backdraft Breath',startup:24,active:16,recovery:26,reach:144,damage:21,height:'mid',hitstun:30,blockstun:16,pushback:26,bottom:46,top:74,knockdown:true},
  'dwarf-furnace':{label:'Pocket Furnace',startup:24,active:3,recovery:59,reach:52,damage:0,height:'mid',hitstun:0,blockstun:12,pushback:4,bottom:48,top:68},
  'dwarf-smoke':{label:'Cigar Smoke',startup:28,active:1,recovery:33,reach:0,damage:0,height:'mid',hitstun:60,blockstun:10,pushback:0,bottom:63,top:83},
  'dwarf-molotov':{label:'Cigar-lit Molotov',startup:37,active:1,recovery:18,reach:0,damage:22,height:'mid',hitstun:28,blockstun:18,pushback:16,bottom:0,top:100,knockdown:true},
  'conductor-hp': {label:'Conductor Cut',startup:14,active:5,recovery:32,reach:106,damage:14,height:'mid',hitstun:24,blockstun:16,pushback:22,bottom:46,top:66},
  'stage-slam-hp': {label:'Stage Slam',startup:18,active:6,recovery:42,reach:0,damage:20,height:'overhead',hitstun:28,blockstun:18,pushback:22,bottom:0,top:150},
  'weight-drop-hp': {label:'Counterweight Drop',startup:18,active:5,recovery:43,reach:36,damage:18,height:'overhead',hitstun:28,blockstun:18,pushback:26,bottom:0,top:104},
  lp: { label: 'Lead jab', startup: 4, active: 3, recovery: 11, reach: 60, damage: 6, height: 'mid', hitstun: 18, blockstun: 10, pushback: 8, bottom: 48, top: 81 },
  hp: { label: 'Rising cross', startup: 9, active: 4, recovery: 23, reach: 82, damage: 14, height: 'mid', hitstun: 22, blockstun: 14, pushback: 27, bottom: 42, top: 158, antiAir: true },
  lk: { label: 'Checking kick', startup: 6, active: 4, recovery: 14, reach: 88, damage: 8, height: 'mid', hitstun: 17, blockstun: 11, pushback: 15, bottom: 25, top: 59 },
  hk: { label: 'Power roundhouse', startup: 12, active: 5, recovery: 25, reach: 112, damage: 18, height: 'mid', hitstun: 25, blockstun: 17, pushback: 40, bottom: 52, top: 96 },
  'low-lp': { label: 'Crouching body jab', startup: 4, active: 3, recovery: 12, reach: 64, damage: 5, height: 'mid', hitstun: 17, blockstun: 10, pushback: 8, bottom: 44, top: 57 },
  'low-hp': { label: 'Crouching rising punch', startup: 8, active: 5, recovery: 23, reach: 22, rear: -4, damage: 13, height: 'mid', hitstun: 22, blockstun: 15, pushback: 22, bottom: 74, top: 96, antiAir: true },
  'low-hk': { label: 'Low sweep', startup: 12, active: 5, recovery: 29, reach: 67, damage: 15, height: 'low', hitstun: 25, blockstun: 18, pushback: 24, bottom: 8, top: 24, knockdown: true },
  'low-lk': { label: 'Low shin kick', startup: 5, active: 4, recovery: 16, reach: 85, damage: 7, height: 'low', hitstun: 16, blockstun: 10, pushback: 14, bottom: 4, top: 26 },
  'air-lp': { label: 'Air jab', startup: 4, active: 4, recovery: 12, reach: 54, damage: 5, height: 'overhead', hitstun: 18, blockstun: 10, pushback: 10, bottom: 33, top: 68 },
  'air-hp': { label: 'Descending punch', startup: 8, active: 5, recovery: 18, reach: 67, damage: 11, height: 'overhead', hitstun: 22, blockstun: 13, pushback: 14, bottom: 17, top: 62 },
  'air-lk': { label: 'Air checking kick', startup: 5, active: 5, recovery: 14, reach: 80, damage: 7, height: 'overhead', hitstun: 21, blockstun: 11, pushback: 12, bottom: 12, top: 46 },
  'air-hk': { label: 'Crossing heel', startup: 7, active: 8, recovery: 18, reach: 82, rear: 62, damage: 12, height: 'overhead', hitstun: 29, blockstun: 15, pushback: 5, bottom: 6, top: 49 },
  'fireball-lp': { label: 'Weak fireball', startup: 10, active: 1, recovery: 20, reach: 0, damage: 10, height: 'mid', hitstun: 23, blockstun: 15, pushback: 20, bottom: 46, top: 70 },
  'fireball-hp': { label: 'Strong fireball', startup: 15, active: 1, recovery: 27, reach: 0, damage: 16, height: 'mid', hitstun: 26, blockstun: 18, pushback: 27, bottom: 43, top: 73 },
  'uppercut-lp': { label: 'Weak rising uppercut', startup: 6, active: 11, recovery: 18, reach: 58, damage: 13, height: 'mid', hitstun: 25, blockstun: 17, pushback: 21, bottom: 30, top: 118, antiAir: true },
  'uppercut-hp': { label: 'Strong rising uppercut', startup: 9, active: 15, recovery: 25, reach: 70, damage: 20, height: 'mid', hitstun: 29, blockstun: 21, pushback: 31, bottom: 28, top: 118, antiAir: true },
  'palm-lp': { label: 'Weak Burning Palm', startup: 7, active: 5, recovery: 19, reach: 64, damage: 11, height: 'mid', hitstun: 22, blockstun: 13, pushback: 20, bottom: 35, top: 88 },
  'palm-hp': { label: 'Strong Burning Palm', startup: 11, active: 8, recovery: 29, reach: 74, damage: 18, height: 'mid', hitstun: 27, blockstun: 17, pushback: 36, bottom: 35, top: 88 },
  'gust-lp': { label: 'Weak Crescent Gust', startup: 9, active: 1, recovery: 19, reach: 0, damage: 9, height: 'mid', hitstun: 21, blockstun: 13, pushback: 19, bottom: 45, top: 71 },
  'gust-hp': { label: 'Strong Crescent Gust', startup: 14, active: 1, recovery: 26, reach: 0, damage: 15, height: 'mid', hitstun: 25, blockstun: 17, pushback: 27, bottom: 41, top: 75 },
  'reversal-lp': { label: 'Weak Wind Reversal', startup: 3, active: 9, recovery: 22, counterRecovery: 10, reach: 140, damage: 12, height: 'mid', hitstun: 22, blockstun: 13, pushback: 44, bottom: 30, top: 95 },
  'reversal-hp': { label: 'Strong Wind Reversal', startup: 6, active: 7, recovery: 32, counterRecovery: 17, reach: 148, damage: 19, height: 'mid', hitstun: 27, blockstun: 17, pushback: 72, bottom: 30, top: 95 },
  'dive-lk': { label: 'Weak Crane Dive', startup: 5, active: 90, recovery: 12, reach: 62, rear: -8, damage: 11, height: 'overhead', hitstun: 22, blockstun: 15, pushback: 17, bottom: 0, top: 46 },
  'dive-hk': { label: 'Strong Crane Dive', startup: 7, active: 90, recovery: 22, reach: 78, rear: -8, damage: 17, height: 'overhead', hitstun: 27, blockstun: 18, pushback: 29, bottom: 0, top: 46 },
  'clap-lp': { label: 'Weak Thunderclap', startup: 6, active: 4, recovery: 18, reach: 68, damage: 11, height: 'mid', hitstun: 22, blockstun: 12, pushback: 33, bottom: 33, top: 90 },
  'clap-hp': { label: 'Strong Thunderclap', startup: 12, active: 6, recovery: 28, reach: 94, damage: 18, height: 'mid', hitstun: 27, blockstun: 17, pushback: 58, bottom: 30, top: 96 },
  'fault-lk': { label: 'Weak Fault Line', startup: 12, active: 1, recovery: 22, reach: 0, damage: 10, height: 'low', hitstun: 23, blockstun: 14, pushback: 20, bottom: 0, top: 22 },
  'fault-hk': { label: 'Strong Fault Line', startup: 20, active: 1, recovery: 32, reach: 0, damage: 16, height: 'low', hitstun: 27, blockstun: 19, pushback: 30, bottom: 0, top: 28 },
  'throw-lp': { label: 'Weak Storm Throw', startup: 6, active: 3, recovery: 22, reach: 56, damage: 17, height: 'mid', hitstun: 42, blockstun: 0, pushback: 0, bottom: 0, top: 80 },
  'throw-hp': { label: 'Strong Storm Throw', startup: 11, active: 3, recovery: 34, reach: 60, damage: 24, height: 'mid', hitstun: 42, blockstun: 0, pushback: 0, bottom: 0, top: 80 },
  'dragon-lk': { label: 'Weak Dragon Kick', startup: 8, active: 90, recovery: 16, reach: 74, damage: 11, height: 'mid', hitstun: 23, blockstun: 13, pushback: 22, bottom: 20, top: 55 },
  'dragon-hk': { label: 'Strong Dragon Kick', startup: 13, active: 90, recovery: 26, reach: 88, damage: 18, height: 'mid', hitstun: 28, blockstun: 18, pushback: 35, bottom: 20, top: 60 },
  'wheel-lk': { label: 'Weak Tidal Wheel', startup: 7, active: 6, recovery: 22, reach: 72, damage: 12, height: 'mid', hitstun: 24, blockstun: 14, pushback: 30, bottom: 28, top: 140, antiAir: true },
  'wheel-hk': { label: 'Strong Tidal Wheel', startup: 12, active: 8, recovery: 32, reach: 102, damage: 19, height: 'mid', hitstun: 28, blockstun: 19, pushback: 45, bottom: 28, top: 164, antiAir: true },
  'vault-lk': { label: 'Weak Vaulting Heel', startup: 9, active: 90, recovery: 18, reach: 76, damage: 12, height: 'overhead', hitstun: 24, blockstun: 14, pushback: 18, bottom: 4, top: 45 },
  'vault-hk': { label: 'Strong Vaulting Heel', startup: 14, active: 90, recovery: 30, reach: 72, rear: 70, damage: 19, height: 'overhead', hitstun: 28, blockstun: 18, pushback: 24, bottom: 4, top: 45 },
}

export function isFireball(move: MoveId): move is 'fireball-lp' | 'fireball-hp' { return move === 'fireball-lp' || move === 'fireball-hp' }
export function isUppercut(move: MoveId): move is 'uppercut-lp' | 'uppercut-hp' { return move === 'uppercut-lp' || move === 'uppercut-hp' }
export function isPalm(move: MoveId): move is 'palm-lp' | 'palm-hp' { return move === 'palm-lp' || move === 'palm-hp' }
export function isGust(move: MoveId): move is 'gust-lp' | 'gust-hp' { return move === 'gust-lp' || move === 'gust-hp' }
export function isReversal(move: MoveId): move is 'reversal-lp' | 'reversal-hp' { return move === 'reversal-lp' || move === 'reversal-hp' }
export function isDive(move: MoveId): move is 'dive-lk' | 'dive-hk' { return move === 'dive-lk' || move === 'dive-hk' }
export function isClap(move: MoveId): move is 'clap-lp' | 'clap-hp' { return move === 'clap-lp' || move === 'clap-hp' }
export function isFault(move: MoveId): move is 'fault-lk' | 'fault-hk' { return move === 'fault-lk' || move === 'fault-hk' }
export function isThrow(move: MoveId): move is 'throw-lp' | 'throw-hp' { return move === 'throw-lp' || move === 'throw-hp' }
export function isDragon(move: MoveId): move is 'dragon-lk' | 'dragon-hk' { return move === 'dragon-lk' || move === 'dragon-hk' }
export function isWheel(move: MoveId): move is 'wheel-lk' | 'wheel-hk' { return move === 'wheel-lk' || move === 'wheel-hk' }
export function isVault(move: MoveId): move is 'vault-lk' | 'vault-hk' { return move === 'vault-lk' || move === 'vault-hk' }
export function isFlightSpecial(move: MoveId) { return isUppercut(move) || isDive(move) || isDragon(move) || isVault(move) }
export function isSpecial(move: MoveId): move is SpecialMoveId { return isEmpressSpecial(move) || move==='black-heart' || move==='raccoon-royalty' || move.startsWith('chrono-') || move==='prism-rush' || move==='hypnosis' || move==='twin-tempest' || move==='double-trouble' || move==='dwarf-launch' || move==='dwarf-aerial' || move==='dwarf-call' || move==='dwarf-ram' || move==='dwarf-breath' || move==='dwarf-furnace' || move==='dwarf-smoke' || move==='dwarf-molotov' || move==='conductor-hp' || move==='stage-slam-hp' || move==='weight-drop-hp' || isFireball(move) || isUppercut(move) || isPalm(move) || isGust(move) || isReversal(move) || isDive(move) || isClap(move) || isFault(move) || isThrow(move) || isDragon(move) || isWheel(move) || isVault(move) }

/** All boxes use bottom-left world coordinates: y increases UP from the floor. */
export interface Box { x: number; y: number; width: number; height: number }
export interface PilotAttack { spaceKick?: boolean; partnerHits?: number; partnerTarget?: number; actionId?: number; empowered?: boolean; targetX?: number; move: MoveId; frame: number; connected: boolean; confirmed: boolean; facing: 1 | -1; missed: boolean; countered?: boolean; approachFacing?: 1 | -1; hitTargets?: number[]; vaultRear?: boolean; strikeTargets?: Record<number, number[]> }
export function attackRecovery(attack: PilotAttack): number {
  const move = MOVES[attack.move]
  return attack.countered ? move.counterRecovery ?? move.recovery : move.recovery
}
interface DirectionSample { x: number; down: boolean; frame: number; facing: 1 | -1 }
/** Projectile x/y are CENTRES; use projectileBox to obtain a bottom-left box. */
export interface PilotProjectile {
  actionId?: number; empowered?: boolean
  id: number; owner: number; move: 'chrono-meteor' | 'dwarf-smoke' | 'dwarf-molotov' | 'stage-slam-hp' | 'fireball-lp' | 'fireball-hp' | 'gust-lp' | 'gust-hp' | 'fault-lk' | 'fault-hk'
  x: number; y: number; vx: number; width: number; height: number; life: number
  vy?: number; ay?: number; releasedAt?: number; facing?: 1 | -1
  plane?: string; team?: number; hitTargets?: number[]
}
export interface PilotFighter {
  /** Opt-in partner move pilot; not a complete selectable roster entry yet. */
  partnerStyle?: 'ganana'
  /** Rehearsal-only opt-in; does not add a selectable fighter or borrow Tendai normals. */
  empressStyle?: boolean
  royaltyCooldown?: number
  rainbowCooldown?: number
  glitchCooldown?: number
  partnerCombo?:boolean
  chronoStyle?:boolean
  chronoCooldowns?:Partial<Record<ChronoSpecial,number>>
  timeFrozen?:number; timeImmunity?:number; timeSource?:number
  warpOrigin?:number; warpDestination?:number
  blackHeartMotion?:BlackHeartMotion
  blackHeartCooldown?:number
  twinMotion?:TwinMotion
  twinCooldown?:number
  dwarfChain?:DwarfChain; chainCooldown?:number; chainImmunity?:number; ramCooldown?:number; breathCooldown?:number
  defeatLaunched?:boolean
  furnaceCooldown?:number; furnaceMotion?:FurnaceMotion
  rushCooldown?:number; hypnosisCooldown?:number; hypnosisImmunity?:number; hypnosisTicks?:number;
  smokeCooldown?:number; molotovCooldown?:number; smokeImmunity?:number; dazedTicks?:number
  dwarfAerialMotion?:DwarfAerialMotion
  descentMotion?:DescentMotion
  /** Fighter edition opt-in; preserved Ruwa and isolated rehearsals stay unchanged. */
  universalSpace?:boolean
  contextualControls?:boolean
  autoGrabTicks?:number
  /** Duel-owned banked charge, consumed only when an eligible special starts. */
  empowerSpecial?: boolean
  /** Explicit training art/contact profile; hero behavior never depends on actor ID. */
  presentation?: 'hero' | 'training'
  contractorVariant?: number
  /** World elevation of the current supporting surface (zero in flat arenas). */
  floorY?: number
  climbing?: boolean
  /** Traversal owns these clocks/coordinates while combat is inactive. */
  climbFacing?: 1 | -1
  climbMoving?: boolean
  /** Presentation clocks mirror traversal; they never change simulation timing. */
  traversalPose?: { clip: 'passage-hop'; progress: number }
  landingDuration?: number
  ladderTransition?: { clip: 'ladder-mount' | 'ladder-dismount'; frame: number; duration: number; reverse: boolean; exiting: boolean; fromX: number; toX: number }
  stationaryGuard?: boolean
  /** Opt-in measured adult art contacts; preserved Ruwa fixtures keep their profiles. */
  artProfile?: 'adult-tendai-v1'
  artRevision?: 'unified-v1'
  /** Opt-in fighter throw choreography; legacy Ruwa throws keep their timing. */
  clinchMotion?: {frame:number;role:'holder'|'target';style:NonNullable<PilotFighter['grappleStyle']>}
  grappleImmunity?:number
  grappleStyle?: 'chrono-t' | 'ontherise' | 'ember-dwarf' | 'tendai' | 'curtain-rigger' | 'counterweight-rigger' | 'midnight-marionette'
  /** Presentation-only receipt, reset on each hit or opted-in block, including training art. */
  impact?: { id: number; age: number; zone: 'body' | 'head' | 'launch'; facing: 1 | -1; blocked?: boolean }
  id: number; character: PilotCharacter; x: number; y: number; vx: number; vy: number; facing: 1 | -1
  team: number; plane: string; focusId: number | null
  /** The world owns coordinates while inactive; combat neither samples nor advances this actor. */
  inactive?: boolean
  hp: number; maxHp: number; attack: PilotAttack | null; stun: number; blockStun: number
  invulnerable: number; crouching: boolean; guarding: boolean; combo: number
  knockdown: number; landing: number; airAttackUsed: boolean; jumpDrift: number
  buffer: { button: AttackButton; remaining: number; crouching?: boolean; spaceKick?: boolean } | null; jumpBuffer: number
  previous: PilotInput; hitsTaken: number; lastAttacker: number | null
  motion: DirectionSample[]; specialBuffer: { move: SpecialMoveId; facing: 1 | -1; remaining: number; targetX?: number } | null
  grabbedBy: number | null
  recoil?: { remaining: number; ticks: number }
  reaction?: { kind: 'hurt' | 'knockdown'; age: number; duration: number; heavy: boolean; groundAge: number; facing: 1 | -1; source?: 'throw'; throwStyle?: PilotFighter['grappleStyle'] }
  /** Presentation metadata only; blockStun remains the sole recovery clock. */
  blockReaction?: { duration: number; facing: 1 | -1 }
  /** Presentation mirrors the paired grab clock, including the wall-safe destination. */
  throwMotion?: { frame: number; duration: number; behind: boolean }
  caughtMotion?: { progress: number; sacrifice?: boolean; style?: PilotFighter['grappleStyle']; holder?: { x: number; y: number; facing: 1 | -1; behind: boolean } }
  specialLanding?: { empowered?: boolean; move: 'uppercut-lp' | 'uppercut-hp' | 'dive-lk' | 'dive-hk' | 'dragon-lk' | 'dragon-hk' | 'vault-lk' | 'vault-hk'; duration: number; facing: 1 | -1 }
}
export function grounded(f: PilotFighter) { return f.y <= (f.floorY ?? 0) }
export function supportHeight(s: PilotState, x: number, ceiling: number, plane: string): number {
  return Math.max(0, ...(s.surfaces ?? []).filter(p => (!p.plane || p.plane === plane) && x >= p.left && x <= p.right && p.y <= ceiling + .01).map(p => p.y))
}
export const REACTION_FALL_TICKS = 12
export const REACTION_IMPACT_TICKS = 6
export const REACTION_DOWN_TICKS = 18
export const REACTION_KNOCKDOWN_TICKS = 42
export function isHeroPresentation(f: PilotFighter) { return f.presentation !== 'training' }
export function usesTendaiContacts(f: PilotFighter) { return !f.empressStyle && !f.chronoStyle && isHeroPresentation(f) && f.character === 'tendai' }
/** The expanded adult uppercut owns its exposure budget; legacy moves keep theirs. */
export function moveFor(f: PilotFighter, move: MoveId): Move {
  const base = MOVES[move]
  if(sharedKickName(f,move)?.endsWith('-air'))return {...MOVES['air-hk'],label:'Flying side kick',startup:12,active:3,recovery:17,damage:12,height:'overhead',antiAir:false}
  const normal=f.empressStyle?empressAttack(move):f.chronoStyle?chronoNormal(move):f.partnerStyle==='ganana'?riseNormal(move):undefined
  if(normal){const n=normal,ticks=n.ticks;return {...base,label:n.label,
    startup:ticks.slice(0,4).reduce<number>((a,b)=>a+b,0),active:ticks[4],
    recovery:ticks.slice(5).reduce<number>((a,b)=>a+b,0),reach:n.x+n.r,
    bottom:n.y-n.r,top:n.y+n.r,height:n.height,antiAir:false}}
  if(f.character==='ember-dwarf'){
    const n=DWARF_NORMALS[move as keyof typeof DWARF_NORMALS]
    if(n){const ticks=DWARF_EXPOSURES[n.clip],startup=ticks.slice(0,4).reduce<number>((a,b)=>a+b,0),active=ticks[4]
      return {...base,startup,active,recovery:ticks.slice(5).reduce<number>((a,b)=>a+b,0),reach:n.x+9,damage:n.damage,height:n.height,pushback:n.pushback,bottom:n.y-9,top:n.y+9,antiAir:false}}
    if(isThrow(move))return {...base,startup:12,active:3,recovery:12,reach:55,damage:20}
  }
  if(f.empressStyle&&f.universalSpace&&move==='throw-lp')return {...base,startup:12,active:3,recovery:25,reach:48,damage:0}
  if(f.empressStyle && isThrow(move)) return {...base,...ROYAL_DISPOSAL,label:'Royal Disposal'}
  if(f.grappleStyle && isThrow(move)) return {...base,startup:12,active:3,reach:48,damage:f.grappleStyle==='ontherise'?RISE_GRAPPLE.damage:f.grappleStyle==='tendai'?18:20,...(f.grappleStyle==='ontherise'?{recovery:RISE_GRAPPLE.recovery}:{})}
  if (f.artProfile !== 'adult-tendai-v1' || !usesTendaiContacts(f) || !isUppercut(move)) return base
  const p = specialMotionsFor(f)[move]
  return { ...base, startup: p.phaseFrames.startup.reduce((n,i)=>n+p.frames[i].ticks,0), active: p.phaseFrames.active.reduce((n,i)=>n+p.frames[i].ticks,0) }
}
function animatedReactions(f: PilotFighter) { return isHeroPresentation(f) }
function beginReaction(f: PilotFighter, kind: 'hurt' | 'knockdown', duration: number, heavy: boolean, landed = false) {
  if (!animatedReactions(f)) return
  f.reaction = { kind, age: 0, duration, heavy, groundAge: !grounded(f) ? -1 : landed ? REACTION_IMPACT_TICKS : 0, facing: f.facing }
}
export interface PilotGrab { interactive?:InteractiveClinch; damageOverride?:number; clinch?:boolean; escapeHeld?:boolean; escapePressed?:boolean; hits?:number; attacker: number; target: number; move: 'throw-lp' | 'throw-hp'; facing: 1 | -1; frame: number; duration: number; startX: number; endX: number; attackerStartX?: number; pivotX?: number }
export interface PilotEvent {
  descent?:boolean
  /** Accepted action identity survives independent projectile travel. */
  actionId?: number; empowered?: boolean
  id: number; frame: number; kind: 'action' | 'hit' | 'block' | 'miss' | 'land' | 'jump' | 'knockdown' | 'ground-impact' | 'projectile' | 'expire' | 'launch' | 'counter' | 'grab' | 'slam' | 'grapple-break'
  chain?:boolean; actor: number; target?: number; move?: MoveId; x: number; y: number; damage?: number; combo?: number; crossUp?: boolean; direction?: 1 | -1
  plane?: string
  /** One-based confirmed strike within a multi-hit move; presentation only. */
  clinch?:boolean
  contactZone?:'body'|'head'
  strike?: number; strikes?: number
}
export interface CombatSurface { left: number; right: number; y: number; plane?: string }
export interface PilotState {
  blackHeartPair?:BlackHeartPair
  twinPair?:TwinPair
  dwarfAerial?:DwarfAerial
  furnace?:FurnacePair
  descentWindow?:DescentWindow
  descent?:DescentPair
  /** Optional duel input leniency, measured on the action clock (hitstop pauses it). */
  inputBufferTicks?: number
  surfaces?: CombatSurface[]
  frame: number; hitStop: number; fighters: PilotFighter[]
  comboActionUnits: number; comboSlowdown: ComboSlowdown
  events: PilotEvent[]; eventSerial: number; opponentMode: OpponentMode
  projectiles: PilotProjectile[]; projectileSerial: number
  grab: PilotGrab | null
  width?: number
  primaryId?: number
  /** Arena mode uses stable focus and one common action cadence for every actor. */
  arena?: boolean
}
export type CombatState = PilotState
export interface CombatActorSpec { presentation?: 'hero' | 'training'; id: number; character: PilotCharacter; team?: number; plane?: string; x: number; hp?: number }
export interface CombatOptions { width?: number; comboSlowdown?: ComboSlowdown; surfaces?: CombatSurface[]; inputBufferTicks?: number }

function fighter(id: number, character: PilotCharacter): PilotFighter {
  return {
    id, character, team: id, plane: 'street', focusId: null, x: id === 0 ? 350 : 470, y: 0, vx: 0, vy: 0, facing: id === 0 ? 1 : -1,
    hp: 100, maxHp: 100, attack: null, stun: 0, blockStun: 0, invulnerable: 0,
    crouching: false, guarding: false, combo: 0, knockdown: 0, landing: 0,
    airAttackUsed: false, jumpDrift: 0, buffer: null, jumpBuffer: 0,
    previous: { ...NO_INPUT }, hitsTaken: 0, lastAttacker: null,
    motion: [], specialBuffer: null, grabbedBy: null,
  }
}
export function createPilot(opponentMode: OpponentMode = 'idle', character: PilotCharacter = 'tendai'): PilotState {
  const partner = opponentMode === 'throws' ? fighter(1, 'rie') : { ...fighter(1, 'tendai'), presentation: 'training' as const }
  return { frame: 0, hitStop: 0, comboActionUnits: 0, comboSlowdown: 30, fighters: [fighter(0, character), partner], events: [], eventSerial: 0, opponentMode, projectiles: [], projectileSerial: 0, grab: null }
}
/** The first actor controls the shared combo cadence. Planes have a floor at zero and optional one-way raised surfaces.
 * Heroes use character-specific presentation in any actor slot. Training enemies
 * opt into their existing prototype presentation explicitly. At most one command-grab
 * runs per encounter. Traversal, objectives and checkpoint persistence are external. */
export function createCombat(actors: CombatActorSpec[], options: CombatOptions = {}): CombatState {
  const width = options.width ?? WIDTH
  if (options.inputBufferTicks !== undefined && (!Number.isInteger(options.inputBufferTicks) || options.inputBufferTicks < 1 || options.inputBufferTicks > INPUT_BUFFER)) throw new Error('Input buffer must be 1–10 action ticks')
  if (!Number.isFinite(width) || width < BODY_WIDTH * 2) throw new Error('Combat width must fit at least two bodies')
  if (options.surfaces?.some(p => ![p.left,p.right,p.y].every(Number.isFinite) || p.left >= p.right || p.y < 0)) throw new Error('Invalid combat surface')
  const ids = new Set<number>()
  const fighters = actors.map(actor => {
    if (!Number.isSafeInteger(actor.id) || ids.has(actor.id)) throw new Error('Combat actor IDs must be unique safe integers')
    if (!Number.isFinite(actor.x) || !Number.isFinite(actor.hp ?? 100) || (actor.hp ?? 100) <= 0) throw new Error('Combat actors need a finite position and positive HP')
    if (!['tendai', 'blessing', 'rie', 'elias', 'ember-dwarf'].includes(actor.character) || !Number.isSafeInteger(actor.team ?? actor.id) || !(actor.plane ?? 'street').length) throw new Error('Invalid combat actor identity')
    if (actor.presentation !== undefined && !['hero', 'training'].includes(actor.presentation)) throw new Error('Invalid actor presentation')
    ids.add(actor.id)
    return { ...fighter(actor.id, actor.character), presentation: actor.presentation ?? 'hero', team: actor.team ?? actor.id, plane: actor.plane ?? 'street',
      x: Math.max(BODY_WIDTH / 2, Math.min(width - BODY_WIDTH / 2, actor.x)), hp: actor.hp ?? 100, maxHp: actor.hp ?? 100 }
  })
  const state: CombatState = { frame: 0, hitStop: 0, comboActionUnits: 0, comboSlowdown: 30, fighters,
    events: [], eventSerial: 0, opponentMode: 'idle', projectiles: [], projectileSerial: 0, grab: null, width, primaryId: fighters[0]?.id, arena: true, surfaces: options.surfaces?.map(surface => ({ ...surface })) }
  setComboSlowdown(state, options.comboSlowdown ?? 30)
  state.inputBufferTicks = options.inputBufferTicks ?? INPUT_BUFFER
  for (const f of fighters) { const target = combatFocus(state, f); if (target) f.facing = sign(target.x - f.x) }
  return state
}
const arenaWidth = (s: PilotState) => s.width ?? WIDTH
export function combatActor(s: CombatState, id: number): PilotFighter | undefined { return s.fighters.find(f => f.id === id) }
function opponents(a: PilotFighter, b: PilotFighter): boolean {
  return a.id !== b.id && !a.inactive && !b.inactive && a.team !== b.team && a.plane === b.plane
}
function combatFocus(s: CombatState, f: PilotFighter): PilotFighter | undefined {
  if (f.inactive) return undefined
  if (f.hp <= 0) { f.focusId = null; return undefined }
  const current = f.focusId === null ? undefined : combatActor(s, f.focusId)
  if (current && current.hp > 0 && opponents(f, current)) return current
  const target = s.fighters.filter(other => other.hp > 0 && opponents(f, other))
    .sort((a, b) => Math.abs(a.x - f.x) - Math.abs(b.x - f.x) || a.id - b.id)[0]
  f.focusId = target?.id ?? null
  // Cancel eligibility belongs to this victim's existing chain, not the last
  // opponent's count. One wide strike can leave two victims at different counts.
  f.combo = target && target.stun > 0 && !target.knockdown && target.lastAttacker === f.id ? target.hitsTaken : 0
  return target
}
export function pilotRoundComplete(s: PilotState): boolean {
  if(s.descent||s.dwarfAerial||s.twinPair||s.blackHeartPair)return false
  return s.fighters.some(f => f.hp <= 0) && s.hitStop === 0 && s.fighters.every(f => !f.recoil &&
    !(f.hp <= 0 && f.reaction?.kind === 'knockdown' && (!grounded(f) || f.reaction.groundAge < REACTION_DOWN_TICKS)))
}
export function comboSpeed(s: PilotState): number { return (100 - s.comboSlowdown) / 100 }
export function setComboSlowdown(s: PilotState, percent: number): void {
  s.comboSlowdown = percent === 0 || percent === 20 || percent === 40 ? percent : 30
  s.comboActionUnits = 0
}
/** The first clean hit opens a continuation window; blocks and misses never do. */
export function comboFocus(s: PilotState): boolean {
  const hero = s.arena ? combatActor(s, s.primaryId ?? NaN) : s.fighters[0], target = s.arena && hero ? combatActor(s, hero.focusId ?? NaN) : s.fighters[1]
  return !!hero && !!target && !hero.inactive && !target.inactive && hero.plane === target.plane && hero.combo > 0 && hero.combo < 3 && hero.hp > 0 && !hero.stun && !hero.blockStun && !hero.knockdown
    && hero.grabbedBy === null && !s.grab && target.hp > 0 && target.stun > 0 && !target.knockdown && target.lastAttacker === hero.id
}
/** Forget controls across pause/focus changes without resetting combat state. */
export function clearPilotInputs(s: PilotState) {
  if(s.blackHeartPair)s.blackHeartPair.pending=false
  if(s.twinPair)s.twinPair.pending=false
  if(s.dwarfAerial){s.dwarfAerial.released=false;s.dwarfAerial.pending=false}
  if(s.descentWindow)s.descentWindow.released=false
  if(s.grab?.interactive){s.grab.interactive.command=undefined;s.grab.interactive.directionArmed=false}
  for (const f of s.fighters) {
    f.autoGrabTicks=0
    f.previous = { ...NO_INPUT }; f.buffer = null; f.specialBuffer = null
    f.jumpBuffer = 0; f.motion = []
  }
}
function sign(value: number): 1 | -1 { return value >= 0 ? 1 : -1 }
function actionReceipt(a: {actionId?: number; empowered?: boolean}) {
  return {...(a.actionId!==undefined?{actionId:a.actionId}:{}),...(a.empowered?{empowered:true}:{})}
}
function emit(s: PilotState, event: Omit<PilotEvent, 'id' | 'frame'>) {
  const attack=combatActor(s,event.actor)?.attack
  if(event.kind==='action'&&attack)attack.actionId=s.eventSerial+1
  // Explicit projectile receipts take precedence over the caster's current move.
  if(event.actionId===undefined&&attack&&event.move===attack.move)event={...actionReceipt(attack),...event}
  s.events.push({ ...(s.arena ? { plane: event.plane ?? combatActor(s, event.actor)?.plane } : {}), ...event, id: ++s.eventSerial, frame: s.frame })
  if (s.events.length > 96) s.events.splice(0, s.events.length - 96)
}
export function hurtBox(f: PilotFighter): Box {
  return { x: f.x - BODY_WIDTH / 2, y: f.y, width: BODY_WIDTH, height: f.character==='ember-dwarf'?(f.crouching?54:96):f.crouching ? 66 : BODY_HEIGHT }
}
// Measured from the selected aligned-punches-v4 distal hand pixels.
// The practice dummy keeps its prototype rising punch for the anti-air drill.
function isTendaiPunch(f: PilotFighter, move: MoveId): boolean {
  return usesTendaiContacts(f) && (move === 'lp' || move === 'hp')
}
function isTendaiNormalKick(f: PilotFighter, move: MoveId): boolean {
  return usesTendaiContacts(f) &&
    (move === 'lk' || move === 'hk' || move === 'low-lk' || move === 'air-lk' || move === 'air-hk')
}
function punchProfile(f: PilotFighter) {
  const a = f.attack
  if (f.character==='ember-dwarf' || !a || !isHeroPresentation(f) || (a.move !== 'lp' && a.move !== 'hp')) return null
  const m = MOVES[a.move], elapsed = a.frame - m.startup
  if (elapsed < 0 || elapsed >= m.active) return null
  const clip = a.move === 'lp' ? 'jab' : 'cross'
  const profiles=f.artProfile==='adult-tendai-v1'&&f.character==='tendai'?adultContacts:alignedPunchContacts[f.character]
  return profiles[clip].frames[elapsed < m.active / 2 ? 0 : 1]
}
export function tendaiPunchContact(f: PilotFighter): { x: number; y: number } | null {
  if(f.attack){const m=moveFor(f,f.attack.move);if(f.attack.frame<m.startup||f.attack.frame>=m.startup+m.active)return null}
  const profile = f.attack&&(f.attack.move==='lp'||f.attack.move==='hp')&&unifiedContact(f)||punchProfile(f)
  return profile ? { x: f.x + f.attack!.facing * profile.x, y: f.y + profile.y } : null
}
export function attackBox(f: PilotFighter): Box | null {
  if(f.timeFrozen||f.blackHeartMotion||f.twinMotion||f.descentMotion||f.furnaceMotion||f.dwarfAerialMotion)return null
  const a = f.attack
  if(a?.move==='raccoon-royalty'){
    const strike=royaltyStrike(a.frame,a.confirmed)
    return strike?{x:f.x+a.facing*strike.x-7,y:f.y+strike.y-7,width:14,height:14}:null
  }
  if(a?.move==='chrono-swarm'||a?.move==='double-trouble'||a?.move==='prism-rush'){
    const strike=a.move==='chrono-swarm'?chronoSwarmStrike(a.frame,a.confirmed):a.move==='prism-rush'?prismRushStrike(a.frame,a.confirmed):doubleTroubleStrike(a.frame,a.confirmed)
    return strike?{x:f.x+a.facing*strike.x-7,y:f.y+strike.y-7,width:14,height:14}:null
  }
  if (!a || a.move==='chrono-meteor' || a.move==='dwarf-smoke' || a.move==='dwarf-molotov' || a.move==='stage-slam-hp' || isFireball(a.move) || isGust(a.move) || isFault(a.move) || isThrow(a.move) || (isReversal(a.move) && !a.countered)) return null
  const m = moveFor(f,a.move)
  if (a.frame < m.startup || a.frame >= m.startup + m.active) return null
  const kick=sharedKickContact(f,a.move)
  if(kick)return {x:f.x+a.facing*kick.x-kick.r,y:f.y+kick.y-kick.r,width:kick.r*2,height:kick.r*2}
  const normal=f.empressStyle?empressAttack(a.move):f.chronoStyle?chronoNormal(a.move):f.partnerStyle==='ganana'?riseNormal(a.move):undefined
  if(isEmpressSpecial(a.move)){if(a.move==='glitch-queen'&&!a.countered)return null;const n=empressSpecialContact(a.move);return {x:f.x+a.facing*n.x-n.r,y:f.y+n.y-n.r,width:n.r*2,height:n.r*2}}
  if(a.move==='black-heart'){const n=empressAttack('lp')!;return {x:f.x+a.facing*n.x-n.r,y:f.y+n.y-n.r,width:n.r*2,height:n.r*2}}
  if(normal){const n=normal;return {x:f.x+a.facing*n.x-n.r,y:f.y+n.y-n.r,width:n.r*2,height:n.r*2}}
  if(f.chronoStyle&&a.move==='chrono-warp')return {x:f.x+a.facing*87*CHRONO_STATURE-11,y:f.y+93*CHRONO_STATURE-10,width:22,height:20}
  if(f.character==='ember-dwarf'){
    if(a.move==='dwarf-launch')return {x:f.x+a.facing*39-20,y:f.y+43,width:40,height:43}
    if(a.move==='dwarf-call')return {x:f.x+a.facing*38-12,y:f.y+43,width:24,height:24}
    if(a.move==='dwarf-ram')return {x:f.x+a.facing*35-14,y:f.y+40,width:28,height:36}
    if(a.move==='dwarf-breath')return {x:f.x+(a.facing===1?38:-144),y:f.y+46,width:106,height:28}
    if(a.move==='dwarf-furnace')return {x:f.x+(a.facing===1?30:-52),y:f.y+48,width:22,height:20}
    const n=DWARF_NORMALS[a.move as keyof typeof DWARF_NORMALS]
    return n?{x:f.x+a.facing*n.x-9,y:f.y+n.y-9,width:18,height:18}:null
  }
  if(f.artRevision==='unified-v1'&&f.character==='tendai'){
    const pose=tendaiSpecialPose(f),strike=pose?.profile.frames[pose.frame].strike,c=unifiedContact(f,strike)
    if(c){const near=a.move==='lk'||a.move==='hk'?Math.min(12,c.near):c.near;return {x:f.x+(a.facing===1?near:-c.far),y:f.y+c.bottom,width:c.far-near,height:c.top-c.bottom}}
    if(isUppercut(a.move))return null
  }
  const punch = punchProfile(f)
  if (punch) return { x: f.x + (a.facing === 1 ? punch.near : -punch.far), y: f.y + punch.bottom, width: punch.far - punch.near, height: punch.top - punch.bottom }
  if(f.artProfile==='adult-tendai-v1'&&f.character==='tendai'&&isHeroPresentation(f)){
    const name=a.move==='lk'?'weak-kick':a.move==='hk'?'strong-kick':a.move
    const profile=a.empowered&&name==='uppercut-hp'?phoenix.contacts:adultContacts[name as keyof typeof adultContacts]
    if(profile){
      const pose=tendaiSpecialPose(f),frames=profile.frames
      const contact=pose?frames.find(c=>c.frame===pose.frame):frames[Math.min(frames.length-1,Math.floor((a.frame-m.startup)/m.active*frames.length))]
      if(contact){
        // Standing kicks contact along the attacking leg; aerial attacks retain
        // a distal shoe volume with no folded-leg rear contact.
        const near=a.move==='lk'||a.move==='hk'?Math.min(12,contact.near):contact.near
        return{x:f.x+(a.facing===1?near:-contact.far),y:f.y+contact.bottom,width:contact.far-near,height:contact.top-contact.bottom}
      }
      // In-between poses are travel between contacts, not broad fallback damage.
      if(isUppercut(a.move))return null
    }
  }
  // Blessing v1 extended fist/shoe bounds, in pixels relative to her foot origin.
  // A small contact margin preserves readable strikes without phantom rear hits.
  const blessingContacts: Partial<Record<MoveId, { reach: number; bottom: number; top: number }>> = {
    lp:{reach:52,bottom:72,top:88}, hp:{reach:72,bottom:72,top:90},
    lk:{reach:52,bottom:51,top:78}, hk:{reach:72,bottom:64,top:84},
    'low-lp':{reach:58,bottom:46,top:58}, 'low-hp':{reach:47,bottom:84,top:111},
    'low-lk':{reach:62,bottom:4,top:25}, 'low-hk':{reach:74,bottom:4,top:21},
    'air-lp':{reach:52,bottom:74,top:91}, 'air-hp':{reach:63,bottom:62,top:78},
    'air-lk':{reach:60,bottom:48,top:72},
  }
  if (isHeroPresentation(f) && f.character === 'blessing' && a.move === 'low-lp') return {x:f.x+(a.facing===1?38:-58),y:f.y+46,width:20,height:12}
  const blessing = isHeroPresentation(f) && f.character === 'blessing' && blessingContacts[a.move]
  if (blessing) return { x: f.x + (a.facing === 1 ? 12 : -blessing.reach), y: f.y + blessing.bottom, width: blessing.reach - 12, height: blessing.top - blessing.bottom }
  if (isHeroPresentation(f) && f.character === 'blessing' && a.move === 'air-hk') {
    const rear = a.frame - m.startup < m.active / 2
    const near = rear ? -86 : 12, far = rear ? -12 : 76
    return { x: f.x + (a.facing === 1 ? near : -far), y: f.y + 10, width: far - near, height: 44 }
  }
  if (isHeroPresentation(f) && (f.character === 'rie' || f.character === 'elias') && a.move === 'hp') {
    return {x:f.x+(a.facing===1?12:-60),y:f.y+67,width:48,height:18}
  }
  if (isHeroPresentation(f) && f.character === 'rie' && a.move === 'air-hk') {
    const rear=a.frame-m.startup<m.active/2,near=rear?-42:12,far=rear?-12:56
    return {x:f.x+(a.facing===1?near:-far),y:f.y,width:far-near,height:24}
  }
  if (isHeroPresentation(f) && f.character === 'elias' && a.move === 'air-hk') {
    const rear=a.frame-m.startup<m.active/2,near=rear?-64:12,far=rear?-12:68
    return {x:f.x+(a.facing===1?near:-far),y:f.y+(rear?4:28),width:far-near,height:24}
  }
  if (isHeroPresentation(f) && f.character === 'elias' && a.move === 'low-hp') {
    return {x:f.x+(a.facing===1?22:-42),y:f.y+64,width:20,height:18}
  }
  // One extended shoe attacks; the folded leg has no rear contact volume.
  if (f.character === 'tendai' && (a.move === 'air-lk' || a.move === 'air-hk')) {
    const strong = a.move === 'air-hk', near = 48, far = 69
    return { x: f.x + (a.facing === 1 ? near : -far), y: f.y + (strong ? 47 : 25), width: far - near, height: strong ? 24 : 18 }
  }
  // The vault's takeoff and ascent never attack; only the descending heel does.
  if (isVault(a.move) && (f.y <= (f.floorY ?? 0) || f.vy >= 0)) return null
  if (isHeroPresentation(f) && f.character === 'elias' && isVault(a.move)) {
    const rear=a.move==='vault-hk' && a.vaultRear!==false, near=rear?-64:32, far=rear?-36:60
    return {x:f.x+(a.facing===1?near:-far),y:f.y,width:far-near,height:22}
  }
  // Tendai's generated lead shoe reaches ~52px from his body origin. Keep a
  // small contact margin instead of letting the old prototype hit across air.
  const contact = f.character === 'tendai' && a.move === 'lk' ? { reach: 56, bottom: 36, top: 60 }
    : f.character === 'tendai' && a.move === 'hk' ? { reach: 84, bottom: 58, top: 80 } : m
  const rear = m.rear ?? -12
  return { x: f.x + (a.facing === 1 ? -rear : -contact.reach), y: f.y + contact.bottom, width: contact.reach + rear, height: contact.top - contact.bottom }
}
export function projectileBox(p: PilotProjectile): Box {
  return { x: p.x - p.width / 2, y: p.y - p.height / 2, width: p.width, height: p.height }
}
function overlaps(a: Box, b: Box) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y
}
function free(f: PilotFighter) { return !f.timeFrozen && !f.inactive && f.hp > 0 && f.grabbedBy === null && f.stun === 0 && f.blockStun === 0 && f.knockdown === 0 && f.landing === 0 }
function normalize(input: PilotInput): PilotInput {
  return { ...input, x: Number.isFinite(input.x) ? Math.max(-1, Math.min(1, input.x)) : 0 }
}
function command(f: PilotFighter, frame: number, button: AttackButton, speed = 1): { move: SpecialMoveId; facing: 1 | -1 } | null {
  if(f.empressStyle||f.chronoStyle||f.character==='ember-dwarf'||f.partnerStyle==='ganana')return null
  const history = f.motion
  const last = history.at(-1)
  if (!last || frame - last.frame > Math.ceil(MOTION_FINISH_GRACE / speed)) return null
  const punch = button === 'lp' || button === 'hp'
  const patterns: [string, readonly number[]][] = f.character === 'tendai'
    ? (grounded(f) && punch ? [['uppercut', [6, 2, 3, 6]], ['uppercut', [6, 2, 3]], ['fireball', [2, 3, 6]], ['palm', [2, 1, 4]]] : [])
    : f.character === 'blessing' ? (grounded(f) && punch ? [['gust', [2, 3, 6]], ['reversal', [2, 1, 4]]] : !grounded(f) && !punch ? [['dive', [2, 3, 6]]] : [])
    : f.character === 'rie' ? (grounded(f) ? punch ? [['clap', [2, 3, 6]], ['throw', [2, 1, 4]]] : [['fault', [2, 3, 6]]] : [])
    : (grounded(f) && !punch ? [['vault', [6, 2, 3, 6]], ['vault', [6, 2, 3]], ['dragon', [2, 3, 6]], ['wheel', [2, 1, 4]]] : [])
  // Exact direction changes (neutral gaps omitted) avoid accepting back-and-forth
  // movement. The FIRST step fixes forward, even if the opponent crosses sides.
  for (const [kind, sequence] of patterns) {
    if (history.length < sequence.length) continue
    const steps = history.slice(-sequence.length)
    const start = steps[0]
    if (frame - start.frame > Math.ceil(MOTION_WINDOW / speed)) continue
    const directions = steps.map(step => step.down ? 2 + step.x * start.facing : 5 + step.x * start.facing)
    if (directions.every((direction, index) => direction === sequence[index])) return { move: `${kind}-${button}` as SpecialMoveId, facing: start.facing }
  }
  return null
}
function sample(s: PilotState, f: PilotFighter, input: PilotInput) {
  if(f.timeFrozen){f.previous={...input};f.buffer=null;f.specialBuffer=null;f.jumpBuffer=0;f.motion=[];return}
  const pressedNow=(key:PressAction)=>!!input[key]&&(!f.previous[key]||!!input.presses?.includes(key))
  const responsive=f.artRevision==='unified-v1'&&!!f.contextualControls&&!f.partnerStyle&&!f.chronoStyle
  const bufferTicks=responsive?8:s.inputBufferTicks??INPUT_BUFFER
  if(sampleBlackHeart(s,f,input,pressedNow)){f.previous={...input};return}
  if(sampleTwin(s,f,input,pressedNow)){f.previous={...input};return}
  if(sampleDwarfAerial(s,f,input,pressedNow)){f.previous={...input};return}
  if(sampleDescent(s,f,input,pressedNow('uppercut'))){f.previous={...input};return}
  if(s.grab?.clinch&&s.grab.target===f.id){
    const g=s.grab
    if(input.grab&&(!g.escapeHeld||input.presses?.includes('grab'))&&canBreakClinch(g)&&s.hitStop===0)g.escapePressed=true
    g.escapeHeld=!!input.grab
  }
  const held=s.grab
  if(held?.interactive&&held.attacker===f.id){
    const h=held.interactive
    // Release the approach direction first; holding forward to enter a grab
    // must not immediately throw. Commands cannot queue through contact pauses.
    if(!input.x)h.directionArmed=true
    if(!s.hitStop&&!h.strike&&!h.turn&&h.idle>=12){
      if(f.character==='ember-dwarf'&&!f.universalSpace){if(pressedNow('uppercut'))h.command={direction:-held.facing as 1|-1}}
      else if(pressedNow('lp')||pressedNow('hp'))h.command={zone:f.grappleStyle==='ontherise'?(held.hits===1?'head':'body'):input.down?'body':'head'}
      else if(h.directionArmed&&Math.abs(input.x)>.25&&!input.down){h.command={direction:sign(input.x)};h.directionArmed=false}
    }
  }
  if (f.furnaceMotion || f.grabbedBy !== null || s.grab?.attacker === f.id) {
    f.motion = []; f.buffer = null; f.specialBuffer = null; f.jumpBuffer = 0; f.previous = { ...input }; return
  }
  const speed = (s.arena || f.id === 0) && comboFocus(s) ? comboSpeed(s) : 1
  f.motion = f.motion.filter(step => s.frame - step.frame <= Math.ceil(MOTION_WINDOW / speed))
  const x = Math.abs(input.x) > 0.25 ? sign(input.x) : 0
  const previousX = Math.abs(f.previous.x) > 0.25 ? sign(f.previous.x) : 0
  if ((!grounded(f) && f.character !== 'blessing') || f.stun > 0 || f.knockdown > 0 || f.hp <= 0 || (input.jump && grounded(f))) {
    f.motion = []; f.specialBuffer = null
  } else if ((x !== 0 || input.down) && (x !== previousX || input.down !== f.previous.down)) {
    f.motion.push({ x, down: input.down, frame: s.frame, facing: f.facing })
    if (f.motion.length > 16) f.motion.shift()
  }
  const pressed = ATTACK_BUTTONS.find(button => pressedNow(button))
  if (pressed) {
    const special = f.stun === 0 && f.knockdown === 0 ? command(f, s.frame, pressed, speed) : null
    if (special) {
      f.specialBuffer = { ...special, remaining: bufferTicks }; f.buffer = null; f.motion = []
    } else { f.buffer = { button: pressed, remaining: bufferTicks, ...(responsive||f.empressStyle?{crouching:(input.intents?.[pressed]??input).down}:{}) }; f.specialBuffer = null }
  }
  // Visible single-press commands share the ordinary buffer, commitment and
  // recovery rules. No synthetic direction history or repeating held attacks.
  let easy = (['uppercut','fireball','palm'] as const).find(key => pressedNow(key))
  const spaceIntent=input.intents?.uppercut??input
  // Shared physical Space contract; paired combo continuation cues above retain
  // their explicit timing. A fresh press is required; held Space never repeats.
  if(f.universalSpace&&easy==='uppercut'&&f.dwarfChain?.hits!==5){
    if(!grounded(f)){
      if(free(f)&&!f.airAttackUsed){f.buffer={button:f.empressStyle?'lk':'hk',remaining:bufferTicks,spaceKick:true};f.specialBuffer=null}
      easy=undefined
    }else if(!spaceIntent.down&&Math.abs(spaceIntent.x)>.25){
      if(free(f)&&!input.jump){
        if(spaceIntent.x*f.facing>0){f.specialBuffer={move:'throw-lp',facing:f.facing,remaining:bufferTicks};f.buffer=null}
        else {f.buffer={button:'hk',remaining:bufferTicks,crouching:false};f.specialBuffer=null}
        f.motion=[]
      }
      easy=undefined
    }
  }
  const empressIntent=input.intents?.uppercut??input
  if(f.empressStyle&&easy==='uppercut'&&!empressIntent.down&&grounded(f)&&free(f)&&!input.jump){
    const a=f.attack
    if(a?.move==='glitch-queen'){
      if(glitchWindow(a.frame)&&!s.hitStop)a.countered=true
    }else if(!a){
      const intent=empressIntent
      const move=intent.x*f.facing>.25?'rainbow-riot':intent.x*f.facing<-.25?'glitch-queen':'black-heart'
      const cooldown=move==='rainbow-riot'?f.rainbowCooldown:move==='glitch-queen'?f.glitchCooldown:f.blackHeartCooldown
      if(!cooldown){f.specialBuffer={move,facing:f.facing,remaining:INPUT_BUFFER};f.buffer=null;f.motion=[]}
    }
  }
  if(f.empressStyle&&easy==='uppercut'&&empressIntent.down&&grounded(f)&&free(f)&&!input.jump&&!f.royaltyCooldown){
    f.specialBuffer={move:'raccoon-royalty',facing:f.facing,remaining:INPUT_BUFFER};f.buffer=null;f.motion=[]
  }
  if(f.partnerStyle==='ganana'&&((easy==='fireball'&&!f.universalSpace)||easy==='uppercut')&&grounded(f)&&free(f)&&!input.jump){
    // Down wins over horizontal intent; each Space action requires a fresh press.
    const move:SpecialMoveId|undefined=easy==='fireball'||input.down?'double-trouble':input.x*f.facing<-.25?'hypnosis':input.x*f.facing>.25?'prism-rush':Math.abs(input.x)<.25?(f.partnerCombo?'twin-tempest':'double-trouble'):undefined
    const cooldown=move==='prism-rush'?f.rushCooldown:move==='hypnosis'?f.hypnosisCooldown:move==='twin-tempest'?f.twinCooldown:0
    if(move&&!cooldown){f.specialBuffer={move,facing:f.facing,remaining:s.inputBufferTicks??INPUT_BUFFER};f.buffer=null;f.motion=[]}
  }
  if(f.chronoStyle&&easy&&!(f.universalSpace&&easy==='fireball')&&grounded(f)&&free(f)&&!input.jump){
    const move=chronoSpecialInput(easy,input.down,input.x,f.facing)
    if(!f.chronoCooldowns?.[move]&&(move!=='chrono-meteor'||!s.projectiles.some(p=>p.owner===f.id))) {f.specialBuffer={move,facing:f.facing,remaining:s.inputBufferTicks??INPUT_BUFFER};f.buffer=null;f.motion=[]}
  }
  if(f.universalSpace&&easy==='fireball'&&grounded(f)&&free(f)&&!input.jump){
    if(f.empressStyle&&f.attack?.move==='glitch-queen'&&glitchWindow(f.attack.frame)&&!s.hitStop)f.attack.countered=true
    const v=input.intents?.fireball??input,dir=v.x*f.facing
    const move:SpecialMoveId|undefined=f.empressStyle?(dir>.25?'rainbow-riot':dir<-.25?'glitch-queen':'raccoon-royalty'):f.partnerStyle?(dir>.25?'prism-rush':dir<-.25?'hypnosis':'double-trouble'):f.chronoStyle?(dir>.25?'chrono-warp':dir<-.25?'chrono-stop':'chrono-swarm'):undefined
    const cooldown=move==='rainbow-riot'?f.rainbowCooldown:move==='glitch-queen'?f.glitchCooldown:move==='raccoon-royalty'?f.royaltyCooldown:move==='prism-rush'?f.rushCooldown:move==='hypnosis'?f.hypnosisCooldown:move?.startsWith('chrono-')?f.chronoCooldowns?.[move as ChronoSpecial]:0
    if(move&&!cooldown&&!f.attack){f.specialBuffer={move,facing:f.facing,remaining:bufferTicks};f.buffer=null;f.motion=[]}
  }
  if(f.universalSpace&&f.empressStyle&&easy==='palm'&&grounded(f)&&free(f)&&!f.blackHeartCooldown){f.specialBuffer={move:'black-heart',facing:f.facing,remaining:bufferTicks};f.buffer=null}
  if(f.universalSpace&&f.partnerStyle&&easy==='palm'&&grounded(f)&&free(f)&&!f.hypnosisCooldown){f.specialBuffer={move:'hypnosis',facing:f.facing,remaining:bufferTicks};f.buffer=null}
  const contextual=easy==='uppercut'&&f.contextualControls
  const intent=responsive&&easy?input.intents?.[easy]??input:input
  const specialMove=easy==='uppercut'?(contextual&&!f.universalSpace&&!intent.down?(intent.x*f.facing<-.25?'fireball-lp':'palm-hp'):'uppercut-hp'):easy==='fireball'?'fireball-lp':'palm-hp'
  if (!f.partnerStyle && easy && (!contextual||f.universalSpace||intent.down||Math.abs(intent.x)>.25) && usesTendaiContacts(f) && f.artProfile === 'adult-tendai-v1' && grounded(f) && !input.jump && !f.stun && !f.knockdown && f.hp > 0) {
    f.specialBuffer = { move:specialMove, facing: f.facing, remaining: bufferTicks }
    f.buffer = null; f.motion = []
  }
  if(f.character==='ember-dwarf'&&easy&&grounded(f)&&free(f)&&!input.jump){
    const move:SpecialMoveId=easy==='fireball'?(f.universalSpace&&input.x*f.facing>.25?'dwarf-ram':f.universalSpace&&input.x*f.facing<-.25?'dwarf-breath':'dwarf-smoke'):easy==='palm'?'dwarf-molotov':f.dwarfChain?.hits===5?'dwarf-launch':input.down?'dwarf-furnace':input.x*f.facing>.25?'dwarf-ram':input.x*f.facing<-.25?'dwarf-breath':'dwarf-call'
    const cooldown=move==='dwarf-launch'?0:move==='dwarf-call'?f.chainCooldown:move==='dwarf-ram'?f.ramCooldown:move==='dwarf-breath'?f.breathCooldown:move==='dwarf-furnace'?f.furnaceCooldown:move==='dwarf-smoke'?f.smokeCooldown:f.molotovCooldown
    if(!cooldown&&(!['dwarf-smoke','dwarf-molotov'].includes(move)||!s.projectiles.some(p=>p.owner===f.id))){f.specialBuffer={move,facing:f.facing,remaining:s.inputBufferTicks??INPUT_BUFFER};f.buffer=null;f.motion=[]}
  }
  if(pressedNow('grab') && (f.grappleStyle||f.empressStyle) && grounded(f) && !input.jump && free(f)){
    f.specialBuffer={move:f.empressStyle?'throw-hp':f.chronoStyle||f.grappleStyle==='ontherise'||f.character==='ember-dwarf'||input.down?'throw-lp':'throw-hp',facing:f.facing,remaining:s.inputBufferTicks??INPUT_BUFFER};f.buffer=null;f.motion=[]
  }
  if (pressedNow('jump')) f.jumpBuffer = 6
  f.previous = { ...input }
}
function dummyInput(s: PilotState): PilotInput {
  const [hero, dummy] = s.fighters
  const toward = sign(hero.x - dummy.x)
  if (s.opponentMode === 'guard' || s.opponentMode === 'low-guard') return { ...NO_INPUT, x: -toward, down: s.opponentMode === 'low-guard' }
  const distance = Math.abs(hero.x - dummy.x)
  if (s.opponentMode === 'throws') {
    if (hero.knockdown || hero.invulnerable || hero.hp <= 0 || s.grab || dummy.attack) return { ...NO_INPUT }
    // Feed ordinary quarter-circle inputs; the drill uses the same command,
    // range, interruption and wall-fallback rules as a player's throw.
    const phase = s.frame % 180, strong = Math.floor(s.frame / 180) % 2 === 1
    if (distance <= 64 && phase >= 90 && phase < 96) return {
      ...NO_INPUT, down: phase < 94, x: phase >= 92 ? -toward : 0,
      lp: phase >= 94 && !strong, hp: phase >= 94 && strong,
    }
    return { ...NO_INPUT, x: distance > 42 ? toward : 0 }
  }
  if (s.opponentMode === 'reactions') {
    if (hero.knockdown || hero.invulnerable || hero.hp <= 0) return { ...NO_INPUT }
    const chain = dummy.attack?.move === 'lp' && dummy.attack.confirmed && dummy.attack.frame >= MOVES.lp.startup + MOVES.lp.active
    return { ...NO_INPUT, x: !dummy.attack && distance > 58 ? toward : 0,
      lp: chain ? dummy.combo === 1 : !dummy.attack && distance <= 64 && s.frame % 150 === 0,
      hp: !!chain && dummy.combo === 2 }
  }
  if (s.opponentMode === 'counter') return { ...NO_INPUT, x: distance > 70 ? toward : 0, hp: distance < 115 && s.frame % 120 === 90 }
  if (s.opponentMode === 'jump') return { ...NO_INPUT, x: distance > 100 ? toward : 0, jump: distance <= 100 && s.frame % 90 === 1 }
  if (s.opponentMode === 'anti-air') return { ...NO_INPUT, hp: hero.y > 12 && distance < 125 && s.frame % 2 === 0 }
  if (s.opponentMode === 'attack') return { ...NO_INPUT, x: distance > 73 ? toward : 0, hp: s.frame % 54 === 0, lk: s.frame % 54 === 25, down: s.frame % 54 >= 25 && s.frame % 54 < 49 }
  return { ...NO_INPUT }
}
function canCancel(f: PilotFighter, button: AttackButton): boolean {
  if(f.empressStyle)return false // Finish the authored guard return; short taps can buffer recovery.
  const a = f.attack
  if(chainCanCancel(f,button)&&a!.frame>=moveFor(f,a!.move).startup+moveFor(f,a!.move).active)return true
  if (!a || a.move !== 'lp' || !a.confirmed || a.frame < moveFor(f,'lp').startup + moveFor(f,'lp').active) return false
  return (button === 'lp' && f.combo === 1) || (button === 'hp' && f.combo > 0 && f.combo < 3)
}
function canSpecialCancel(f: PilotFighter): boolean {
  if(f.empressStyle)return false
  if(f.character==='ember-dwarf')return !!f.specialBuffer&&chainCanCancel(f,f.specialBuffer.move)&&!!f.attack&&f.attack.frame>=moveFor(f,f.attack.move).startup+moveFor(f,f.attack.move).active
  const a = f.attack
  return !!a && a.move === 'lp' && a.confirmed && f.combo > 0 && f.combo < 3 && a.frame >= MOVES.lp.startup && a.frame <= MOVES.lp.startup + MOVES.lp.active + 4
}
function beginAttack(s: PilotState, f: PilotFighter, button: AttackButton) {
  const airborne = !grounded(f)
  if(!airborne&&f.buffer?.crouching!==undefined)f.crouching=f.buffer.crouching
  if((f.character==='ember-dwarf'||f.partnerStyle==='ganana')&&airborne&&!f.buffer?.spaceKick){f.buffer=null;return}
  if(f.character==='ember-dwarf')f.crouching=false
  const move: MoveId = f.character==='ember-dwarf'&&f.dwarfChain?.hits===5?'dwarf-launch':airborne ? `air-${button}` : f.crouching ? `low-${button}` : button
  const approachFacing = f.facing
  // A jump-over kick chambers toward the opponent at commitment, then keeps
  // that direction. It no longer needs an invisible backward split-leg hit.
  const target = s.arena ? combatFocus(s, f) : s.fighters.find(other => other.id !== f.id)
  if (target && airborne && f.character === 'tendai' && (button === 'lk' || button === 'hk')) f.facing = sign(target.x - f.x)
  f.attack = { move, spaceKick:!!f.buffer?.spaceKick, frame: 0, connected: false, confirmed: false, facing: f.facing, missed: false, hitTargets: [], ...(airborne ? { approachFacing } : {}) }
  f.buffer = null
  f.motion = []
  f.guarding = false
  if (airborne) f.airAttackUsed = true
  emit(s, { kind: 'action', actor: f.id, move, x: f.x, y: f.y + 60 })
}
function beginSpecial(s: PilotState, f: PilotFighter) {
  const command = f.specialBuffer!
  if(command.move==='rainbow-riot')f.rainbowCooldown=EMPRESS_SPECIALS['rainbow-riot'].cooldown
  if(command.move==='glitch-queen')f.glitchCooldown=EMPRESS_SPECIALS['glitch-queen'].cooldown
  if(command.move==='raccoon-royalty')f.royaltyCooldown=ROYALTY.cooldown
  if(command.move.startsWith('chrono-')){f.chronoCooldowns??={};f.chronoCooldowns[command.move as ChronoSpecial]=CHRONO_COOLDOWNS[command.move as ChronoSpecial]}
  if(command.move==='chrono-warp'){
    const target=s.fighters.find(v=>v.id===f.focusId&&v.hp>0&&!v.inactive)
    f.warpOrigin=f.x
    f.warpDestination=target?Math.max(34,Math.min(arenaWidth(s)-34,target.x+command.facing*CHRONO_WARP_GAP)):f.x
  }
  if(command.move==='prism-rush')f.rushCooldown=PRISM_RUSH.cooldown
  if(command.move==='hypnosis')f.hypnosisCooldown=HYPNOSIS.cooldown
  if(command.move==='dwarf-call')f.chainCooldown=CHAIN_COOLDOWN
  if(command.move==='dwarf-ram')f.ramCooldown=210
  if(command.move==='dwarf-breath')f.breathCooldown=270
  if(command.move==='dwarf-furnace')f.furnaceCooldown=FURNACE_COOLDOWN
  if(command.move==='dwarf-smoke')f.smokeCooldown=180
  if(command.move==='dwarf-molotov')f.molotovCooldown=180
  f.attack = { move: command.move, targetX: command.targetX, frame: 0, connected: false, confirmed: false, facing: command.facing, missed: false, hitTargets: [] }
  f.attack.empowered=!!f.empowerSpecial&&usesTendaiContacts(f)&&f.artProfile==='adult-tendai-v1'&&(isUppercut(command.move)||isFireball(command.move)||isPalm(command.move))
  if(f.attack.empowered)f.empowerSpecial=false
  f.facing = command.facing
  f.specialBuffer = null; f.buffer = null; f.motion = []; f.jumpBuffer = 0
  f.guarding = false; f.crouching = false
  if (isDive(command.move)) f.airAttackUsed = true
  emit(s, { kind: 'action', actor: f.id, move: command.move, x: f.x, y: f.y + 60 })
}
function releaseSpecial(s: PilotState, f: PilotFighter) {
  const a = f.attack!
  if(a.move==='chrono-meteor'){
    const p:PilotProjectile={...actionReceipt(a),id:++s.projectileSerial,owner:f.id,move:a.move,x:f.x+a.facing*48*CHRONO_STATURE,y:f.y+86*CHRONO_STATURE,vx:a.facing*280,vy:48,ay:-220,width:16,height:16,life:90,releasedAt:s.frame,facing:a.facing,plane:f.plane,team:f.team,hitTargets:[]}
    s.projectiles.push(p);a.connected=true
    emit(s,{kind:'projectile',actor:f.id,move:a.move,x:p.x,y:p.y})
  }else if(a.move==='dwarf-smoke'||a.move==='dwarf-molotov'){
    const smoke=a.move==='dwarf-smoke'
    const p:PilotProjectile={...actionReceipt(a),id:++s.projectileSerial,owner:f.id,move:a.move,
      x:f.x+a.facing*(smoke?21.56:45.74),y:f.y+(smoke?72.46:90.27),vx:a.facing*(smoke?420:180),
      ...(smoke?{}:{vy:144,ay:-648}),width:smoke?18:12,height:smoke?12:12,life:smoke?7:120,
      releasedAt:s.frame,facing:a.facing,plane:f.plane,team:f.team,hitTargets:[]}
    s.projectiles.push(p);a.connected=true
    emit(s,{kind:'projectile',actor:f.id,move:a.move,x:p.x,y:p.y})
  }else if(a.move==='stage-slam-hp'){
    const p: PilotProjectile={id:++s.projectileSerial,owner:f.id,move:a.move,x:Math.max(28,Math.min(arenaWidth(s)-28,a.targetX??f.x)),y:(f.floorY??0)+75,vx:0,width:56,height:150,life:7,releasedAt:s.frame,facing:a.facing,plane:f.plane,team:f.team,hitTargets:[]}
    Object.assign(p,actionReceipt(a));s.projectiles.push(p);a.connected=true
    emit(s,{kind:'ground-impact',actor:f.id,move:a.move,x:p.x,y:f.floorY??0})
  } else if(a.move==='weight-drop-hp'){
    emit(s,{kind:'ground-impact',actor:f.id,move:a.move,x:f.x+a.facing*30,y:f.floorY??0})
  } else if (isFireball(a.move)) {
    const strong = a.move === 'fireball-hp'
    const width = strong ? 38 : 30, height = strong ? 30 : 24
    const release = f.artRevision==='unified-v1'?unifiedTendaiContacts.fireballRelease:f.character === 'tendai' ? specialMotionsFor(f)[a.move]?.release : undefined
    const p: PilotProjectile = { id: ++s.projectileSerial, owner: f.id, move: a.move, x: f.x + a.facing * (release ? release.x + width / 2 : BODY_WIDTH / 2 + width / 2 + 2), y: f.y + (release ? -release.y : 58), vx: a.facing * (strong ? 470 : 310), width, height, life: 180, releasedAt: s.frame }
    Object.assign(p,actionReceipt(a))
    p.plane = f.plane; p.team = f.team; p.hitTargets = []
    s.projectiles.push(p)
    // A released fireball owns its independent contact lifetime; it is no
    // longer a missed melee attack when the caster's active frame ends.
    a.connected = true
    emit(s, { kind: 'projectile', actor: f.id, move: a.move, x: p.x, y: p.y })
  } else if (isGust(a.move)) {
    const strong = a.move === 'gust-hp'
    const width = strong ? 42 : 34, height = strong ? 34 : 26
    const p: PilotProjectile = { id: ++s.projectileSerial, owner: f.id, move: a.move, x: f.x + a.facing * (BODY_WIDTH / 2 + width / 2 + 2), y: f.y + 58, vx: a.facing * (strong ? 230 : 300), vy: strong ? 145 : 45, ay: strong ? 320 : 180, width, height, life: strong ? 48 : 55 }
    Object.assign(p,actionReceipt(a))
    p.plane = f.plane; p.team = f.team; p.hitTargets = []
    s.projectiles.push(p)
    a.connected = true
    emit(s, { kind: 'projectile', actor: f.id, move: a.move, x: p.x, y: p.y })
  } else if (isFault(a.move)) {
    const strong = a.move === 'fault-hk', width = strong ? 48 : 36, height = strong ? 28 : 22
    // Each combat plane has a continuous floor at y=0. A wave stays on its
    // release plane and expires at its boundary, never follows an airborne caster.
    const p: PilotProjectile = { id: ++s.projectileSerial, owner: f.id, move: a.move, x: f.x + a.facing * (BODY_WIDTH / 2 + width / 2 + 2), y: (f.floorY ?? 0) + height / 2, vx: a.facing * (strong ? 360 : 300), width, height, life: strong ? 60 : 32 }
    Object.assign(p,actionReceipt(a))
    p.plane = f.plane; p.team = f.team; p.hitTargets = []
    s.projectiles.push(p); a.connected = true
    emit(s, { kind: 'projectile', actor: f.id, move: a.move, x: p.x, y: p.y })
  } else if (isUppercut(a.move)) {
    const strong = a.move === 'uppercut-hp'
    f.vy = strong ? 650 : 560
    f.vx = f.jumpDrift = a.facing * (strong ? 165 : 105)
    f.y = (f.floorY ?? 0) + 0.01; f.airAttackUsed = true
    emit(s, { kind: 'launch', actor: f.id, move: a.move, x: f.x, y: f.y + 60 })
  } else if (isDragon(a.move) || isVault(a.move)) {
    const strong = a.move.endsWith('hk')
    f.vy = isDragon(a.move) ? strong ? 330 : 240 : strong ? 650 : 540
    f.vx = f.jumpDrift = a.facing * (isDragon(a.move) ? strong ? 540 : 360 : strong ? 285 : 110)
    f.y = (f.floorY ?? 0) + 0.01; f.airAttackUsed = true
    emit(s, { kind: 'launch', actor: f.id, move: a.move, x: f.x, y: f.y + 40 })
  } else if (isPalm(a.move) || isClap(a.move) || isWheel(a.move)) {
    emit(s, { kind: 'launch', actor: f.id, move: a.move, x: f.x, y: f.y + 60 })
  } else if (isDive(a.move)) {
    const strong = a.move === 'dive-hk'
    f.vy = strong ? -430 : -650
    f.vx = f.jumpDrift = a.facing * (strong ? 330 : 180)
    emit(s, { kind: 'launch', actor: f.id, move: a.move, x: f.x, y: f.y + 30 })
  }
}
function miss(s: PilotState, f: PilotFighter) {
  const a = f.attack
  if (a && !a.connected && !a.missed) {
    a.missed = true
    emit(s, { kind: 'miss', actor: f.id, move: a.move, x: f.x, y: f.y + 55 })
  }
}
function updateFighter(s: PilotState, f: PilotFighter, other: PilotFighter | undefined, input: PilotInput, stationaryGuard: boolean, advanceStun = true) {
  for(const key of ['rainbowCooldown','glitchCooldown','blackHeartCooldown','royaltyCooldown','rushCooldown','hypnosisCooldown','hypnosisImmunity','hypnosisTicks','twinCooldown','chainCooldown','chainImmunity','ramCooldown','breathCooldown','furnaceCooldown','smokeCooldown','molotovCooldown','smokeImmunity','dazedTicks'] as const)if(f[key])f[key]!--
  if(f.chronoCooldowns)for(const key of Object.keys(f.chronoCooldowns) as ChronoSpecial[])f.chronoCooldowns[key]=Math.max(0,(f.chronoCooldowns[key]??0)-1)
  if(f.timeImmunity)f.timeImmunity--
  if(f.timeFrozen){
    const source=s.fighters.find(v=>v.id===f.timeSource)
    if(!source||source.hp<=0||source.inactive||f.hp<=0){delete f.timeFrozen;delete f.timeSource}
    else {f.timeFrozen--;if(f.timeFrozen)return;delete f.timeFrozen;delete f.timeSource;f.stun=0;f.attack=null}
  }
  tickDwarfChain(s,f)
  if(f.impact&&advanceStun){f.impact.age++;if(f.impact.age>48&&!f.twinMotion&&!f.blackHeartMotion)delete f.impact}
  if(f.blackHeartMotion||f.twinMotion||f.descentMotion||f.furnaceMotion||f.dwarfAerialMotion)return
  for (const timer of ['stun', 'blockStun', 'invulnerable', 'knockdown', 'landing'] as const) {
    if (timer !== 'stun' || advanceStun) f[timer] = Math.max(0, f[timer] - 1)
  }
  if (!f.blockStun) delete f.blockReaction
  if(f.grappleImmunity)f.grappleImmunity--
  if(!s.grab?.clinch&&f.clinchMotion){if(f.landing>0&&f.hp>0)f.clinchMotion.frame++;else delete f.clinchMotion}
  if (f.grabbedBy !== null || s.grab?.attacker === f.id) return
  if (!f.attack || !isThrow(f.attack.move)) delete f.throwMotion
  if (!f.landing) delete f.specialLanding
  const reaction = f.reaction
  if (reaction && advanceStun) {
    reaction.age++
    if (reaction.kind === 'knockdown') {
      // Falling through the air cannot consume a grounded get-up sequence.
      if (!grounded(f)) {
        f.knockdown = REACTION_KNOCKDOWN_TICKS; f.stun = REACTION_KNOCKDOWN_TICKS
        f.invulnerable = Math.max(f.invulnerable, REACTION_KNOCKDOWN_TICKS + 12)
      } else {
        reaction.groundAge++
        f.knockdown = Math.max(0, REACTION_KNOCKDOWN_TICKS - reaction.groundAge)
        f.stun = f.knockdown
        if (reaction.groundAge === REACTION_IMPACT_TICKS) emit(s, { kind: 'ground-impact', actor: f.id, x: f.x, y: f.floorY ?? 0 })
        if (!f.knockdown && f.hp > 0) delete f.reaction
      }
    } else if (!f.stun) delete f.reaction
  }
  // Apply committed recoil only after hitstop, on the same action clock
  // as the combo. Repeated contacts add their remaining impulse, never teleport.
  if (f.recoil && advanceStun) {
    const amount = f.recoil.remaining / f.recoil.ticks
    f.x += amount; f.recoil.remaining -= amount
    if (--f.recoil.ticks <= 0) delete f.recoil
  }
  if (f.stun === 0 && f.knockdown === 0) { f.hitsTaken = 0; f.lastAttacker = null }
  if (!other || (other.stun === 0 && other.knockdown === 0)) f.combo = 0
  if (f.attack) {
    f.attack.frame++
    if(f.attack.move==='glitch-queen'){
      if(f.attack.frame>=3&&f.attack.frame<10)f.invulnerable=Math.max(f.invulnerable,1)
      // A missed cue recovers directly, never producing an unrequested punch.
      if(f.attack.frame===28&&!f.attack.countered)f.attack.frame=35
    }
    if(f.attack.move==='chrono-warp'&&f.attack.frame===18){
      const old=f.x,dest=f.warpDestination??f.x
      // Never materialize inside a body. A wall-blocked warp remains in front.
      if(!s.fighters.some(v=>v.id!==f.id&&!v.inactive&&v.hp>0&&v.plane===f.plane&&Math.abs(v.x-dest)<44))f.x=dest
      if(other){f.facing=sign(other.x-f.x);f.attack.facing=f.facing}
      emit(s,{kind:'launch',actor:f.id,move:'chrono-warp',x:old,y:f.y+60})
    }
    const m = moveFor(f,f.attack.move)
    const recovery = f.empressStyle||f.chronoStyle||f.character==='ember-dwarf'||f.partnerStyle==='ganana'?m.recovery:attackRecovery(f.attack)
    if(f.attack.move==='dwarf-breath'&&f.attack.frame===24)emit(s,{kind:'launch',actor:f.id,move:f.attack.move,x:f.x+f.attack.facing*34,y:f.y+59})
    if((f.attack.move==='dwarf-molotov'||f.attack.move==='dwarf-furnace')&&f.attack.frame===11)emit(s,{kind:'launch',actor:f.id,move:f.attack.move,x:f.x,y:f.y+75})
    // Adult uppercut lands body and chin contacts while grounded. Takeoff
    // follows the authored leg drive after the second contact window.
    const takeoff = adultUppercut(f) ? specialMotionsFor(f)[f.attack.move].takeoffFrame ?? m.startup+6 : m.startup
    if (f.attack.frame === takeoff) releaseSpecial(s, f)
    if (f.attack.frame >= m.startup + m.active) miss(s, f)
    if (!isFlightSpecial(f.attack.move) && f.attack.frame >= m.startup + m.active + recovery) f.attack = null
  }
  if (grounded(f) && !f.attack && free(f)) {
    if (other) f.facing = sign(other.x - f.x)
    else if (input.x) f.facing = sign(input.x)
  }
  // The committed pose owns its hurtbox until recovery ends; down cannot duck
  // a counterattack midway through a standing heavy strike.
  f.crouching = grounded(f) && f.stun === 0 && f.knockdown === 0 && (f.attack ? f.crouching : input.down)
  f.guarding = false
  // A short deliberate walk-in at contact range. A held guard, normal attack,
  // airborne body, hitstun or recovery never turns into an automatic capture.
  if(f.contextualControls&&!f.universalSpace){
    const closing=!!other&&!s.grab&&!f.attack&&free(f)&&free(other)&&!other.attack&&grounded(f)&&grounded(other)&&
      Math.abs(f.y-other.y)<1&&Math.abs(f.x-other.x)<=44&&!(other.grappleImmunity??0)&&!other.invulnerable&&
      input.x*f.facing>.25&&!input.down&&!input.jump&&!input.lp&&!input.hp&&!input.lk&&!input.hk&&!input.uppercut&&!input.fireball&&!input.palm&&!input.grab&&!f.buffer&&!f.specialBuffer
    f.autoGrabTicks=closing?(f.autoGrabTicks??0)+1:0
    if(f.autoGrabTicks===8){f.specialBuffer={move:'throw-lp',facing:f.facing,remaining:1};f.autoGrabTicks=0}
  }
  if (f.specialBuffer && free(f) && (isDive(f.specialBuffer.move) ? !grounded(f) && !f.airAttackUsed : grounded(f)) && (!f.attack || (!isReversal(f.specialBuffer.move) && !isDive(f.specialBuffer.move) && !isThrow(f.specialBuffer.move) && canSpecialCancel(f)))) {
    if ((isFireball(f.specialBuffer.move) || isGust(f.specialBuffer.move) || isFault(f.specialBuffer.move)) && s.projectiles.some(p => p.owner === f.id)) f.specialBuffer = null
    else beginSpecial(s, f)
  }
  if (f.jumpBuffer > 0 && grounded(f) && !f.attack && free(f) && !input.down) {
    f.vy = f.empressStyle?560:f.character==='ember-dwarf'?480:JUMP_SPEED
    f.jumpDrift = input.x * 195
    f.vx = f.jumpDrift
    f.y = (f.floorY ?? 0) + 0.01
    f.airAttackUsed = false
    f.jumpBuffer = 0
    f.motion = []; f.specialBuffer = null
    emit(s, { kind: 'jump', actor: f.id, x: f.x, y: f.floorY ?? 0 })
  }
  if (f.buffer && free(f) && (!f.attack || canCancel(f, f.buffer.button)) && (grounded(f) || !f.airAttackUsed)) beginAttack(s, f, f.buffer.button)
  if (!grounded(f)) {
    // Steering adjusts the committed launch by at most 35 px/s; it cannot reverse it.
    if (f.stun === 0) f.vx = f.jumpDrift + (f.attack && isFlightSpecial(f.attack.move) ? 0 : input.x * 35)
    if (f.attack && (isDragon(f.attack.move) || isVault(f.attack.move)) && f.stun === 0) {
      const direction = f.attack.facing, obstacle = movementObstacle(s, f, direction, other)
      if (obstacle) {
        const gap = (obstacle.x - f.x) * direction
        // A low traveling kick stops at a solid body. A vault may only pass over
        // once its feet clear that body's pushbox, without shoving it during ascent.
        const farSide = obstacle.x + direction * BODY_WIDTH
        const blockedLanding = isVault(f.attack.move) && grounded(obstacle) && (farSide < BODY_WIDTH / 2 || farSide > arenaWidth(s) - BODY_WIDTH / 2)
        if ((Math.abs(f.y - obstacle.y) < 60 || blockedLanding) && gap >= 0) f.vx = direction * Math.min(Math.abs(f.vx), Math.max(0, gap - BODY_WIDTH) / STEP)
      }
    }
    const confirm=s.descentWindow
    const flightStep=STEP*(confirm&&(confirm.attacker===f.id||confirm.target===f.id)?DESCENT_FLIGHT_RATE:1)
    f.x += f.vx * flightStep
    f.floorY = supportHeight(s, f.x, f.y, f.plane)
    f.vy -= GRAVITY * flightStep
    f.y += f.vy * flightStep
    if (f.attack?.move==='vault-hk' && f.vy<0 && f.y<=(other?.y ?? f.floorY ?? 0)+BODY_HEIGHT && f.attack.vaultRear===undefined) f.attack.vaultRear=!!other && (other.x-f.x)*f.attack.facing<0
    if (f.y <= (f.floorY ?? 0)) {
      const landingMove = f.attack && isFlightSpecial(f.attack.move) ? f.attack.move : undefined
      f.y = f.floorY ?? 0; f.vy = 0; f.vx = 0
      if (f.reaction?.kind === 'knockdown') {
        f.reaction.groundAge = REACTION_IMPACT_TICKS
        f.knockdown = REACTION_KNOCKDOWN_TICKS - REACTION_IMPACT_TICKS; f.stun = f.knockdown
        f.invulnerable = Math.max(f.invulnerable, f.knockdown + 12)
        emit(s, { kind: 'ground-impact', actor: f.id, x: f.x, y: f.floorY ?? 0 })
      }
      if (f.attack) miss(s, f)
      if (landingMove && !f.stun && ((usesTendaiContacts(f) && isUppercut(landingMove)) || (isHeroPresentation(f) && f.character === 'blessing' && isDive(landingMove)) || (isHeroPresentation(f) && f.character === 'elias' && (isDragon(landingMove) || isVault(landingMove))))) {
        f.specialLanding = { empowered: f.attack!.empowered, move: landingMove, duration: MOVES[landingMove].recovery, facing: f.attack!.facing }
      }
      f.attack = null
      f.landing = f.stun > 0 ? 0 : landingMove ? MOVES[landingMove].recovery : f.empressStyle?9:3
      f.landingDuration = f.landing
      f.airAttackUsed = false
      f.motion = []; f.specialBuffer = null
      // Turn after landing before any buffered grounded continuation can begin.
      if (f.stun === 0 && other) f.facing = sign(other.x - f.x)
      emit(s, { kind: 'land', actor: f.id, move: landingMove, x: f.x, y: f.floorY ?? 0 })
    }
  } else {
    f.vx = 0
    const a = f.attack
    if(free(f)&&a&&isEmpressSpecial(a.move)){
      let amount=a.move==='rainbow-riot'&&a.frame>=3&&a.frame<14?4:a.move==='glitch-queen'&&a.frame>=3&&a.frame<10?-2.25:a.move==='glitch-queen'&&a.countered&&a.frame>=20&&a.frame<28?3.8:0
      if(amount>0){const obstacle=movementObstacle(s,f,a.facing,other),gap=obstacle?(obstacle.x-f.x)*a.facing:Infinity;amount=Math.min(amount,Math.max(0,gap-44))}
      f.vx=a.facing*amount/STEP;f.x+=a.facing*amount
    } else if(free(f)&&a&&a.move==='prism-rush'&&a.frame>=PRISM_RUSH.stepStart&&a.frame<PRISM_RUSH.stepEnd){
      const obstacle=movementObstacle(s,f,a.facing,other),gap=obstacle?(obstacle.x-f.x)*a.facing:Infinity
      const advance=Math.min(PRISM_RUSH.step,Math.max(0,gap-PRISM_RUSH.spacing));f.vx=a.facing*advance/STEP;f.x+=a.facing*advance
    } else if(free(f)&&a&&a.move==='dwarf-breath'&&a.frame>=5&&a.frame<16){
      f.vx=-a.facing*150;f.x+=f.vx*STEP
    } else if(free(f)&&a&&a.move==='dwarf-ram'&&!a.connected&&a.frame>=12&&a.frame<30){
      const obstacle=movementObstacle(s,f,a.facing,other),gap=obstacle?(obstacle.x-f.x)*a.facing:Infinity
      const advance=Math.min(5,Math.max(0,gap-BODY_WIDTH));f.vx=a.facing*advance/STEP;f.x+=a.facing*advance
    } else if (free(f) && a && isPalm(a.move) && !a.connected && a.frame >= MOVES[a.move].startup && a.frame < MOVES[a.move].startup + MOVES[a.move].active) {
      let advance = (a.move === 'palm-hp' ? 720 : 420) * STEP
      const obstacle = movementObstacle(s, f, a.facing, other)
      const gap = obstacle ? (obstacle.x - f.x) * a.facing : Infinity
      // Stop the committed step at a solid body before separation runs; the
      // lunge itself must not shove an untouched opponent across the arena.
      if (obstacle && Math.abs(f.y - obstacle.y) < 60 && gap >= 0) advance = Math.min(advance, Math.max(0, gap - BODY_WIDTH))
      f.vx = a.facing * advance / STEP
      f.x += a.facing * advance
    } else if (free(f) && !f.attack && !f.crouching && !stationaryGuard) {
      f.vx = input.x * (f.character==='ember-dwarf'?155:WALK_SPEED)
      f.x += f.vx * STEP
    }
  }
  f.x = Math.max(BODY_WIDTH / 2, Math.min(arenaWidth(s) - BODY_WIDTH / 2, f.x))
  if (s.surfaces && grounded(f)) {
    const support = supportHeight(s, f.x, f.y, f.plane)
    if (support < f.y) { f.floorY = support; f.jumpDrift = f.vx; f.airAttackUsed = false }
  }
  f.guarding = !!other && f.hp > 0 && grounded(f) && f.stun === 0 && f.knockdown === 0 && !f.attack && f.landing === 0 && input.x * sign(f.x - other.x) > 0.25
  if (f.buffer && --f.buffer.remaining <= 0) f.buffer = null
  if (f.specialBuffer && --f.specialBuffer.remaining <= 0) f.specialBuffer = null
  f.jumpBuffer = Math.max(0, f.jumpBuffer - 1)
}
function movementObstacle(s: PilotState, f: PilotFighter, direction: 1 | -1, duelOpponent: PilotFighter | undefined): PilotFighter | undefined {
  if (!s.arena) return duelOpponent
  return s.fighters.filter(other => other.id !== f.id && !other.inactive && other.hp > 0 && other.plane === f.plane && other.grabbedBy === null && (other.x - f.x) * direction >= 0)
    .sort((a, b) => Math.abs(a.x - f.x) - Math.abs(b.x - f.x) || a.id - b.id)[0]
}
function separateBodies(a: PilotFighter, b: PilotFighter, width = WIDTH) {
  if(a.blackHeartMotion||b.blackHeartMotion||a.twinMotion||b.twinMotion||a.dwarfAerialMotion||b.dwarfAerialMotion)return
  if(a.furnaceMotion||b.furnaceMotion)return
  if(a.descentMotion||b.descentMotion)return
  if (a.inactive || b.inactive || a.plane !== b.plane || a.grabbedBy !== null || b.grabbedBy !== null) return
  // Solid lower-body pushboxes allow a kick to cross the shoulder. The separate
  // full-height hurtbox still lets upward attacks intercept that same jumper.
  if (a.y >= b.y + 60 || b.y >= a.y + 60) return
  const gap = Math.abs(b.x - a.x)
  if (gap >= BODY_WIDTH) return
  const direction = sign(b.x - a.x)
  const correction = (BODY_WIDTH - gap) / 2
  a.x = Math.max(BODY_WIDTH / 2, Math.min(width - BODY_WIDTH / 2, a.x - direction * correction))
  b.x = Math.max(BODY_WIDTH / 2, Math.min(width - BODY_WIDTH / 2, b.x + direction * correction))
  // If the wall stopped one correction, apply the rest to the other body.
  const remaining = BODY_WIDTH - Math.abs(b.x - a.x)
  if (remaining > 0) {
    if (a.x === BODY_WIDTH / 2 || a.x === width - BODY_WIDTH / 2) b.x = a.x + direction * BODY_WIDTH
    else a.x = b.x - direction * BODY_WIDTH
  }
}
interface Contact {
  attacker: PilotFighter; defender: PilotFighter; attack: PilotAttack; move: Move
  away: 1 | -1; crossUp: boolean; guarded: boolean; point: { x: number; y: number }
  airborneDefender: boolean
  projectile?: PilotProjectile
  counter?: PilotAttack
  strike?: { index: number; count: number }
}
function adultUppercut(f: PilotFighter) {
  return f.artProfile === 'adult-tendai-v1' && usesTendaiContacts(f) && !!f.attack && isUppercut(f.attack.move)
}
/** Stages follow the same reviewed poses as the visible fist/contact box. */
function uppercutStrike(f: PilotFighter) {
  if (!adultUppercut(f)) return undefined
  const pose = tendaiSpecialPose(f), a = f.attack!
  const m=moveFor(f,a.move)
  if (!pose || a.frame < m.startup || a.frame >= m.startup + m.active) return undefined
  const strong = a.move === 'uppercut-hp'
  const index=pose.profile.frames[pose.frame].strike
  return index===undefined ? undefined : { index, count: strong ? a.empowered?4:3 : 2 }
}
/** Visual contact telemetry is fixed before recoil; it never changes eligibility. */
function contactPoint(attack: Box, hurt: Box) {
  return {
    x: (Math.max(attack.x, hurt.x) + Math.min(attack.x + attack.width, hurt.x + hurt.width)) / 2,
    y: (Math.max(attack.y, hurt.y) + Math.min(attack.y + attack.height, hurt.y + hurt.height)) / 2,
  }
}
/** Snapshot eligibility before either contact can change attacks, guard or position. */
function prepareContact(attacker: PilotFighter, defender: PilotFighter, defenderInput: PilotInput): Contact | null {
  const a = attacker.attack, box = attackBox(attacker)
  if(a?.move==='chrono-stop'&&(defender.crouching||!grounded(defender)||defender.timeImmunity||defender.stun||defender.knockdown))return null
  if(a?.move==='hypnosis'&&(defender.crouching||!grounded(defender)||defender.hypnosisImmunity||defender.stun||defender.knockdown))return null
  if(a?.move==='dwarf-breath'&&defender.crouching)return null
  const partnerStrike=a?.move==='raccoon-royalty'?royaltyStrike(a.frame,a.confirmed):a?.move==='chrono-swarm'?chronoSwarmStrike(a.frame,a.confirmed):a?.move==='prism-rush'?prismRushStrike(a.frame,a.confirmed):a?.move==='double-trouble'?doubleTroubleStrike(a.frame,a.confirmed):undefined
  const strike = partnerStrike ?? uppercutStrike(attacker)
  if(partnerStrike&&partnerStrike.index>0&&(a?.partnerTarget!==defender.id||a.partnerHits!==partnerStrike.index))return null
  const alreadyHit = a && (strike ? a.strikeTargets?.[strike.index]?.includes(defender.id) : a.hitTargets ? a.hitTargets.includes(defender.id) : a.connected)
  if (!a || !box || !opponents(attacker, defender) || alreadyHit || attacker.hp <= 0 || defender.hp <= 0 || defender.grabbedBy !== null || defender.invulnerable > 0 || !overlaps(box, hurtBox(defender))) return null
  const finalStrike = strike && strike.index === strike.count - 1
  const m = partnerStrike ? {...MOVES[a.move],damage:partnerStrike.damage,pushback:partnerStrike.pushback,knockdown:(a.move==='prism-rush'||a.move==='raccoon-royalty')&&!!finalStrike} : strike ? { ...MOVES[a.move], damage: (a.empowered?(strike.count===4?[5,5,6,8]:[6,10]):(strike.count===3?[5,6,9]:[5,8]))[strike.index], pushback: finalStrike ? 16 : 1, antiAir: false, knockdown: !!finalStrike } : a.empowered?{...MOVES[a.move],damage:Math.round(MOVES[a.move].damage*1.2)}:moveFor(attacker,a.move)
  const away = sign(defender.x - attacker.x)
  const crossUp = away !== (a.approachFacing ?? a.facing)
  // Guard is based on the current source side, independently of visual facing/focus.
  const canGuard = grounded(defender) && defender.stun === 0 && defender.knockdown === 0 && !defender.attack && defender.landing === 0 && defenderInput.x * away > 0.25
  const correctHeight = m.height === 'mid' || (m.height === 'low' ? defender.crouching : !defender.crouching)
  const point = contactPoint(box, hurtBox(defender))
  // Palm sparks follow the reviewed hand height, clamped to real overlap.
  // This adjusts presentation only; eligibility, damage and reach stay fixed.
  const palmPose = isPalm(a.move) ? tendaiSpecialPose(attacker) : null
  if (palmPose) {
    const hurt = hurtBox(defender)
    point.y = Math.max(Math.max(box.y, hurt.y), Math.min(attacker.y - palmPose.handY, Math.min(box.y + box.height, hurt.y + hurt.height)))
  }
  const stance = defender.attack
  // A committed grounded mid strike may be redirected from the front only.
  // Counter retaliation itself cannot be countered, so two reads cannot loop.
  const counter = stance && isReversal(stance.move) && !stance.countered && grounded(defender) && defender.stun === 0 && defender.knockdown === 0
    && stance.frame >= MOVES[stance.move].startup && stance.frame < MOVES[stance.move].startup + MOVES[stance.move].active
    && grounded(attacker) && !attacker.crouching && m.height === 'mid' && !isReversal(a.move)
    && sign(attacker.x - defender.x) === stance.facing ? stance : undefined
  return { attacker, defender, attack: a, move: m, away, crossUp, guarded: canGuard && correctHeight, point, airborneDefender: !grounded(defender), counter, strike }
}
function prepareProjectileContact(s: PilotState, p: PilotProjectile, defenderInput: PilotInput, defender = s.fighters.find(f => f.id !== p.owner)): Contact | null {
  const attacker = combatActor(s, p.owner)
  const box = projectileBox(p)
  if(p.move==='dwarf-smoke'&&defender&&(defender.crouching||defender.smokeImmunity||defender.stun||defender.knockdown))return null
  if (!attacker || attacker.timeFrozen || !defender || defender.inactive || defender.id === p.owner || defender.team === (p.team ?? attacker.team) || defender.plane !== (p.plane ?? attacker.plane) || p.hitTargets?.includes(defender.id) || defender.hp <= 0 || defender.grabbedBy !== null || defender.invulnerable > 0 || !overlaps(box, hurtBox(defender))) return null
  const m = p.empowered?{...MOVES[p.move],damage:Math.round(MOVES[p.move].damage*1.2)}:MOVES[p.move]
  // The approaching projectile determines away, including when the caster
  // has already jumped past the target or has been interrupted/knocked out.
  const away = p.facing ?? sign(p.vx)
  const correctHeight = m.height === 'mid' || (m.height === 'low' ? defender.crouching : !defender.crouching)
  const guarded = grounded(defender) && defender.stun === 0 && defender.knockdown === 0 && !defender.attack && defender.landing === 0 && defenderInput.x * away > 0.25 && correctHeight
  return {
    attacker, defender, attack: { ...actionReceipt(p), move: p.move, frame: m.startup, connected: false, confirmed: false, facing: away, missed: false },
    move: m, away, crossUp: away !== sign(defender.x - attacker.x), guarded, projectile: p,
    point: contactPoint(box, hurtBox(defender)), airborneDefender: !grounded(defender),
  }
}
function expireProjectile(s: PilotState, p: PilotProjectile, missed: boolean) {
  emit(s, { kind: 'expire', actor: p.owner, move: p.move, x: p.x, y: p.y, ...(s.arena ? { plane: p.plane } : {}) })
  if (missed) emit(s, { kind: 'miss', actor: p.owner, move: p.move, x: p.x, y: p.y, ...(s.arena ? { plane: p.plane } : {}) })
}
function updateProjectiles(s: PilotState) {
  s.projectiles = s.projectiles.filter(p => {
    if(s.fighters.find(f=>f.id===p.owner)?.timeFrozen)return true
    if(p.move==='chrono-meteor'){const age=90-p.life;p.width=p.height=Math.min(66,16+age*1.7)}
    // Test the release position before the first travel step. Moving the
    // stronger orb immediately can skip a point-blank target's far edge.
    if (p.releasedAt !== s.frame) p.x += p.vx * STEP
    if (p.vy !== undefined) {
      p.vy += (p.ay ?? 0) * STEP
      p.y += p.vy * STEP
    }
    p.life--
    const onSurface = (p.move==='chrono-meteor'||p.move==='dwarf-molotov')?p.y>p.height/2:!isFault(p.move) || (p.x - p.width / 2 >= 0 && p.x + p.width / 2 <= arenaWidth(s))
    if (p.life > 0 && onSurface && p.x + p.width / 2 >= 0 && p.x - p.width / 2 <= arenaWidth(s)) return true
    expireProjectile(s, p, true)
    return false
  })
}
function resolveCounter(s: PilotState, contact: Contact) {
  const { attacker, defender, attack, counter, point } = contact
  if (!counter || defender.attack !== counter || defender.hp <= 0) return
  attack.connected = true
  attack.hitTargets ??= []; attack.hitTargets.push(defender.id)
  counter.countered = true
  counter.frame = 0
  // The caught limb is briefly committed while the palm begins. This is not
  // invulnerability: an independent projectile can still interrupt Blessing.
  attacker.attack = null
  attacker.buffer = null; attacker.specialBuffer = null; attacker.motion = []; attacker.jumpBuffer = 0
  attacker.stun = Math.max(attacker.stun, MOVES[counter.move].startup + MOVES[counter.move].active + 2)
  beginReaction(attacker, 'hurt', attacker.stun, false)
  attacker.guarding = false
  defender.buffer = null; defender.specialBuffer = null; defender.motion = []; defender.jumpBuffer = 0
  s.hitStop = Math.max(s.hitStop, 3)
  emit(s, { kind: 'counter', actor: defender.id, target: attacker.id, move: counter.move, ...point })
}
function punchRecoil(f: PilotFighter, distance: number) {
  f.recoil = { remaining: (f.recoil?.remaining ?? 0) + distance, ticks: 4 }
}
function resolveContact(s: PilotState, contact: Contact, holdContact = false) {
  const { attacker, defender, attack: a, move: m, away, crossUp, guarded, point, airborneDefender, projectile, strike } = contact
  const finalStrike = !!strike && strike.index === strike.count - 1
  const strikeEvent = strike ? { strike: strike.index + 1, strikes: strike.count } : (a.move==='black-heart'||a.move==='chrono-chain'||a.move==='twin-tempest')?{strike:1,strikes:12}:{}
  const fighterFeel=!!attacker.empressStyle||!!defender.empressStyle||!!attacker.chronoStyle||!!defender.chronoStyle||!!attacker.partnerStyle||!!defender.partnerStyle||attacker.character==='ember-dwarf'||defender.character==='ember-dwarf'||attacker.artProfile==='adult-tendai-v1'||defender.artProfile==='adult-tendai-v1'
  const feel=contactFeel(a.move,strikeEvent.strike,strikeEvent.strikes)
  // Every hero's standing punches need bounded, post-hitstop recoil. Using
  // prototype pushback for Rie/Elias separated the pair beyond their cross
  // after two jabs, breaking the same confirmed chain that Tendai supports.
  const measuredPunch = !projectile && isHeroPresentation(attacker) && (a.move === 'lp' || a.move === 'hp')
  // Eligibility/guard stay snapshotted so opposite attacks still trade. A new
  // knockdown from another contact this frame ends the same target's combo.
  if (defender.invulnerable > 0 || defender.hp <= 0) return
  a.connected = true
  a.hitTargets ??= []; a.hitTargets.push(defender.id)
  if (strike) { a.strikeTargets ??= {}; (a.strikeTargets[strike.index] ??= []).push(defender.id) }
  if (projectile) (projectile.hitTargets ??= []).push(defender.id)
  if (!projectile && isDragon(a.move)) {
    // Contact ends the side kick's forward drive, including on block. The
    // remaining vertical arc and mandatory landing recovery still finish.
    attacker.vx = 0; attacker.jumpDrift = 0
  }
  if (guarded) {
    defender.blockStun = m.blockstun
    if (isHeroPresentation(defender)) defender.blockReaction = { duration: m.blockstun, facing: away === 1 ? -1 : 1 }
    defender.guarding = true
    if (measuredPunch || holdContact || fighterFeel) {
      punchRecoil(defender, away * (m.pushback * 0.65 + 5))
      if (!projectile) punchRecoil(attacker, -away * 3)
    } else {
      defender.x += away * (m.pushback * 0.65 + 5)
      if (!projectile) attacker.x -= away * 3
    }
    s.hitStop = Math.max(s.hitStop, fighterFeel ? feel.blockPause : 3)
    emit(s, { kind: 'block', ...actionReceipt(a), actor: attacker.id, target: defender.id, move: a.move, ...point, crossUp, direction: away, ...strikeEvent, ...(s.arena ? { plane: defender.plane } : {}) })
    if(fighterFeel)defender.impact={id:s.eventSerial,age:0,zone:point.y-defender.y>=78?'head':'body',facing:away===1?-1:1,blocked:true}
    return
  }
  a.confirmed = true
  if((a.move==='raccoon-royalty'||a.move==='chrono-swarm'||a.move==='double-trouble'||a.move==='prism-rush')&&strike){a.partnerTarget=defender.id;a.partnerHits=strike.index+1}
  if(a.move==='dwarf-furnace'){beginFurnace(s,attacker,defender,emit);return}
  if(a.move==='chrono-stop'){
    defender.timeFrozen=72;defender.timeSource=attacker.id;defender.timeImmunity=420
    defender.buffer=null;defender.specialBuffer=null;defender.jumpBuffer=0;defender.motion=[]
    s.hitStop=Math.max(s.hitStop,8)
    emit(s,{kind:'hit',...actionReceipt(a),actor:attacker.id,target:defender.id,move:a.move,...point,damage:0,direction:away});return
  }
  delete defender.timeFrozen;delete defender.timeSource
  if(a.move==='dwarf-smoke'||a.move==='hypnosis'){
    const duration=a.move==='hypnosis'?HYPNOSIS.daze:60
    defender.stun=duration;defender.dazedTicks=duration
    if(a.move==='hypnosis'){defender.hypnosisTicks=duration;defender.hypnosisImmunity=HYPNOSIS.immunity}
    else defender.smokeImmunity=150
    defender.attack=null;defender.buffer=null;defender.specialBuffer=null;defender.jumpBuffer=0;defender.motion=[];defender.guarding=false
    beginReaction(defender,'hurt',duration,false);s.hitStop=Math.max(s.hitStop,a.move==='hypnosis'?8:3)
    emit(s,{kind:'hit',...actionReceipt(a),actor:attacker.id,target:defender.id,move:a.move,...point,damage:0,direction:away})
    defender.impact={id:s.eventSerial,age:0,zone:'head',facing:away===1?-1:1};return
  }
  delete defender.dazedTicks
  delete defender.hypnosisTicks
  const chain=confirmDwarfChain(attacker,defender,a.move)
  const dealt=chain?Math.ceil(m.damage*Math.max(.6,1-(chain.hits-1)*.08)):m.damage
  const stun=chain?(chain.hits===1?52:42):m.hitstun
  const combo = defender.stun > 0 && defender.lastAttacker === attacker.id ? defender.hitsTaken + 1 : 1
  defender.hitsTaken = combo
  defender.lastAttacker = attacker.id
  if (!s.arena || attacker.focusId === defender.id) attacker.combo = defender.hitsTaken
  defender.hp = Math.max(0, defender.hp - dealt)
  defender.stun = stun
  defender.blockStun = 0
  delete defender.blockReaction
  defender.attack = null
  defender.buffer = null
  defender.specialBuffer = null
  defender.motion = []
  defender.jumpBuffer = 0
  defender.guarding = false
  defender.crouching = false
  delete defender.specialLanding
  beginReaction(defender, 'hurt', stun, m.damage >= 11 || finalStrike)
  if (measuredPunch || holdContact || strike || fighterFeel) {
    // A quick jab keeps the opponent in reach of a properly sized follow-up.
    punchRecoil(defender, away * (chain&&!m.knockdown?2:measuredPunch && a.move === 'lp' ? 5 : m.pushback))
    if (!projectile && !strike) punchRecoil(attacker, -away * (chain?0:a.move === 'air-hk' || (measuredPunch && a.move === 'lp') ? 1 : 2))
  } else {
    defender.x += away * m.pushback
    if (!projectile) attacker.x -= away * (a.move === 'air-hk' ? 1 : 2)
  }
  s.hitStop = Math.max(s.hitStop, fighterFeel ? feel.pause : m.damage >= 11 ? 6 : 4)
  emit(s, { kind: 'hit', ...actionReceipt(a), actor: attacker.id, target: defender.id, move: a.move, ...point, damage: dealt, combo: defender.hitsTaken, ...(chain?{chain:true}:{}), crossUp, direction: away, ...strikeEvent, ...(s.arena ? { plane: defender.plane } : {}) })
  defender.impact={id:s.eventSerial,age:0,zone:a.move==='raccoon-royalty'?ROYALTY_CONTACTS[strike?.index??0].zone:a.move==='prism-rush'?PRISM_RUSH_CONTACTS[strike?.index??0].zone:a.move==='double-trouble'?DOUBLE_TROUBLE_CONTACTS[strike?.index??0].zone:finalStrike?'launch':strike?strike.index===0?'body':'head':point.y-defender.y>=78?'head':'body',facing:away===1?-1:1}
  if (isUppercut(a.move) && strike && strike.count >= 3 && strike.index === 1) {
    // A real chin contact supplies the juggle impulse. No snap-to-target or
    // guaranteed follow-up: the airborne fist must intersect again later.
    defender.y = Math.max(defender.y, (defender.floorY ?? 0) + .01)
    defender.vy = 560; defender.vx = away * 55
  }
  if (isUppercut(a.move) && strike?.count === 4 && strike.index === 2) {
    // Only a real third impact renews lift for the alternating fourth punch.
    // Keep position/spacing physical; a missed third contact gives no assistance.
    defender.vy = Math.max(defender.vy, 540)
  }
  if (m.knockdown || (!strike && defender.hitsTaken >= (chain?CHAIN_LIMIT:3)) || (m.antiAir && !measuredPunch && airborneDefender) || defender.hp === 0) {
    delete attacker.dwarfChain
    defender.knockdown = 42
    defender.stun = 42
    defender.invulnerable = 54
    if (measuredPunch || holdContact || fighterFeel) punchRecoil(defender, away * 28)
    else defender.x += away * 28
    if (airborneDefender) { defender.vx = away * 170; defender.vy = 180 }
    if(defender.hp===0&&(attacker.grappleStyle||defender.grappleStyle)||a.move==='dwarf-molotov'||a.move==='chrono-meteor'){
      defender.y=Math.max(defender.y,(defender.floorY??0)+.01);defender.vx=away*170;defender.vy=Math.max(defender.vy,defender.hp===0?590:460);delete defender.recoil
    }
    beginReaction(defender, 'knockdown', REACTION_KNOCKDOWN_TICKS, true)
    if(a.move==='dwarf-molotov'&&!defender.reaction)defender.reaction={kind:'knockdown',age:0,duration:42,heavy:true,groundAge:-1,facing:defender.facing}
    emit(s, { kind: 'knockdown', actor: attacker.id, target: defender.id, move: a.move, x: defender.x, y: defender.y, combo: attacker.combo })
  }
  if(a.move==='black-heart'&&beginBlackHeart(s,attacker,defender))s.hitStop=Math.max(s.hitStop,9)
  if((a.move==='chrono-chain'||a.move==='twin-tempest')&&beginTwin(s,attacker,defender))s.hitStop=Math.max(s.hitStop,9)
  if(chain?.hits===6&&a.move==='dwarf-launch')beginDwarfAerial(s,attacker,defender)
  if(finalStrike&&a.move==='uppercut-hp'&&attacker.contextualControls&&attacker.grappleStyle==='tendai'&&defender.grappleStyle&&defender.hp>0&&!grounded(attacker)&&!grounded(defender)){
    // Keep the launched body in a readable aerial confirm lane. A miss,
    // block or lethal hit never receives this optional continuation window.
    defender.vx=away*55;defender.vy=300
    s.descentWindow={attacker:attacker.id,target:defender.id,actionId:a.actionId!,age:0,released:!attacker.previous.down&&!attacker.previous.uppercut}
  }
}
function beginClinch(s:PilotState,attacker:PilotFighter,target:PilotFighter){
  const a=attacker.attack!
  s.grab={attacker:attacker.id,target:target.id,move:'throw-lp',facing:a.facing,frame:0,duration:CLINCH_END,startX:target.x,endX:target.x,clinch:true,hits:0,escapeHeld:!!target.previous.grab}
  if(attacker.contextualControls||attacker.universalSpace)s.grab.interactive={age:0,idle:0,damage:0,directionArmed:false}
  a.connected=true
  target.grabbedBy=attacker.id;target.attack=null;target.guarding=false;target.crouching=false
  for(const f of [attacker,target]){f.vx=0;f.vy=0;delete f.reaction;delete f.recoil;delete f.throwMotion;delete f.caughtMotion;f.buffer=null;f.specialBuffer=null;f.jumpBuffer=0;f.motion=[]}
  attacker.clinchMotion={frame:0,role:'holder',style:attacker.grappleStyle!}
  target.clinchMotion={frame:0,role:'target',style:attacker.grappleStyle!}
  if(attacker.character==='ember-dwarf')s.hitStop=Math.max(s.hitStop,3)
  emit(s,{kind:'grab',...actionReceipt(a),clinch:true,actor:attacker.id,target:target.id,move:'throw-lp',x:target.x,y:target.y+65})
}
function releaseClinch(s:PilotState,escaped=false){
  const g=s.grab!,a=combatActor(s,g.attacker),b=combatActor(s,g.target)
  if(a){
    if(a.attack?.move===g.move){a.attack=null;a.landing=24;a.landingDuration=24}
    a.facing=g.facing;a.grappleImmunity=90;if(!a.stun&&!a.knockdown)a.recoil={remaining:-g.facing*12,ticks:10}
    if(a.stun||a.knockdown||a.hp<=0)delete a.clinchMotion;else if(a.clinchMotion)a.clinchMotion.frame=CLINCH_END
  }
  if(b){
    b.grabbedBy=null;b.facing=-g.facing as 1|-1;b.vx=0;b.vy=0
    b.landing=escaped?8:16;b.landingDuration=b.landing;b.grappleImmunity=90
    b.recoil={remaining:g.facing*18,ticks:10};if(b.clinchMotion)b.clinchMotion.frame=CLINCH_END
    if(escaped)b.invulnerable=Math.max(b.invulnerable,12)
  }
  s.grab=null
  if(escaped&&a&&b)emit(s,{kind:'grapple-break',actor:b.id,target:a.id,move:'throw-lp',clinch:true,x:b.x,y:b.y+65,direction:g.facing})
}
function updateClinch(s:PilotState){
  const g=s.grab!,a=combatActor(s,g.attacker),b=combatActor(s,g.target)
  if(!a||!b||!a.attack||a.attack.move!==g.move||!free(a)||b.inactive||a.plane!==b.plane||b.hp<=0){releaseClinch(s);return}
  if(g.escapePressed&&canBreakClinch(g)){releaseClinch(s,true);return}
  if(g.interactive){updateInteractiveClinch(s,g,a,b);return}
  g.escapePressed=false;g.frame++
  a.clinchMotion={frame:g.frame,role:'holder',style:a.grappleStyle!}
  b.clinchMotion={frame:g.frame,role:'target',style:a.grappleStyle!}
  a.facing=g.facing;b.facing=-g.facing as 1|-1
  const index=CLINCH_HITS.findIndex(t=>t===g.frame)
  if(index>=0)clinchHit(s,g,a,b,index,index===0?'body':'head')
  if(s.grab===g&&g.frame>=CLINCH_END)releaseClinch(s)
}
function clinchHit(s:PilotState,g:PilotGrab,a:PilotFighter,b:PilotFighter,index:number,zone:'body'|'head'){
  {
    const damage=(a.grappleStyle==='tendai'?[5,6,7]:[5,5,7])[index]
    b.hp=Math.max(0,b.hp-damage);b.lastAttacker=a.id;b.hitsTaken=index+1;a.combo=index+1;g.hits=index+1
    s.hitStop=Math.max(s.hitStop,(a.grappleStyle==='ontherise'?[9,11,13]:[8,10,12])[index])
    if(g.interactive)g.interactive.damage+=damage
    emit(s,{kind:'hit',...actionReceipt(a.attack!),clinch:true,...(g.interactive?{contactZone:zone}:{}),actor:a.id,target:b.id,move:g.move,x:b.x-g.facing*12,y:b.y+(zone==='body'?58:88),damage,combo:index+1,strike:index+1,strikes:3,direction:g.facing})
    b.impact={id:s.eventSerial,age:0,zone,facing:b.facing}
    if(b.hp===0){
      // Keep the contact pair through the fatal freeze; no orphaned grab remains.
      const am=a.clinchMotion,bm=b.clinchMotion
      releaseClinch(s);a.clinchMotion=am;b.clinchMotion=bm
      b.knockdown=42;b.stun=42;beginReaction(b,'knockdown',42,true,true)
      emit(s,{kind:'knockdown',actor:a.id,target:b.id,move:g.move,x:b.x,y:b.y,combo:index+1})
      return
    }
  }
}
function updateInteractiveClinch(s:PilotState,g:PilotGrab,a:PilotFighter,b:PilotFighter){
  const h=g.interactive!
  g.escapePressed=false
  if(a.character==='ember-dwarf'&&!a.universalSpace){
    h.age++;h.idle++;g.frame=h.age;a.clinchMotion!.frame=g.frame;b.clinchMotion!.frame=0
    if(h.command&&h.idle>=25){h.command=undefined;finishInteractiveThrow(s,g,a,b);return}
    if(h.age>=97)releaseClinch(s)
    return
  }
  if(h.turn){
    const t=h.turn,u=Math.min(1,++t.frame/12),v=u*u*(3-2*u)
    a.x=t.ax+(t.bx-t.ax)*v;b.x=t.bx+(t.ax-t.bx)*v;g.startX=b.x
    if(t.frame===6){g.facing=-t.facing as 1|-1;a.attack!.facing=g.facing}
    a.facing=g.facing;b.facing=-g.facing as 1|-1
    if(u===1)finishInteractiveThrow(s,g,a,b)
    return
  }
  h.age++
  if(h.strike){
    const strike=h.strike;strike.age++
    g.frame=(strike.zone==='body'?12:64)+strike.age
    a.clinchMotion!.frame=b.clinchMotion!.frame=g.frame
    if(strike.age===12){clinchHit(s,g,a,b,g.hits??0,strike.zone);if(s.grab!==g)return}
    if(strike.age>=26){
      h.strike=undefined;h.idle=0;g.frame=0
      a.clinchMotion!.frame=b.clinchMotion!.frame=0
      if((g.hits??0)>=3){releaseClinch(s);return}
    }
  }else{
    h.idle++
    const command=h.command;h.command=undefined
    if(command&&h.idle>=12){
      if('zone' in command){h.strike={zone:command.zone,age:0};g.frame=command.zone==='body'?12:64;a.clinchMotion!.frame=b.clinchMotion!.frame=g.frame}
      else if(command.direction===(a.chronoStyle?g.facing:-g.facing))finishInteractiveThrow(s,g,a,b)
      else h.turn={frame:0,ax:a.x,bx:b.x,facing:g.facing}
    }
  }
  if(s.grab===g&&h.age>=HOLD_LIMIT&&!h.strike&&!h.turn)releaseClinch(s)
}
function finishInteractiveThrow(s:PilotState,g:PilotGrab,a:PilotFighter,b:PilotFighter){
  const remaining=Math.max(0,(a.grappleStyle==='ontherise'?RISE_GRAPPLE.damage:a.character==='ember-dwarf'?20:18)-g.interactive!.damage)
  delete a.clinchMotion;delete b.clinchMotion
  a.attack={...a.attack!,move:'throw-hp',facing:g.facing,frame:12,connected:false}
  beginGrab(s,a,b)
  if(s.grab)s.grab.damageOverride=remaining
}
function canGrab(attacker: PilotFighter, target: PilotFighter): boolean {
  if(attacker.blackHeartMotion||target.blackHeartMotion||attacker.twinMotion||target.twinMotion||attacker.descentMotion||target.descentMotion||attacker.dwarfAerialMotion||target.dwarfAerialMotion)return false
  const a = attacker.attack
  if (!a || !isThrow(a.move) || a.connected || !opponents(attacker, target) || !free(attacker) || !grounded(attacker) || !free(target) || !grounded(target) || target.invulnerable > 0 || (target.grappleImmunity??0)>0) return false
  if(attacker.character==='ember-dwarf'&&target.crouching)return false
  if (Math.abs(target.y - attacker.y) > 1) return false
  const distance = (target.x - attacker.x) * a.facing, m = moveFor(attacker,a.move)
  return a.frame >= m.startup && a.frame < m.startup + m.active && distance >= 0 && distance <= m.reach
}
function beginGrab(s: PilotState, attacker: PilotFighter, target: PilotFighter) {
  const a = attacker.attack!
  if (!isThrow(a.move)) return
  if((attacker.grappleStyle||attacker.universalSpace)&&a.move==='throw-lp'){beginClinch(s,attacker,target);return}
  const strong = a.move === 'throw-hp'
  const sacrifice=attacker.grappleStyle==='tendai',backward=sacrifice||attacker.empressStyle||attacker.character==='ember-dwarf'||attacker.grappleStyle==='ontherise',forward=!!attacker.grappleStyle&&!backward
  // Tendai slides inward at the rear boundary for his backward roll. Enemy
  // profiles make room at the front boundary for their forward releases.
  const pivotX=backward?(a.facing===1?Math.max(attacker.x,90):Math.min(attacker.x,arenaWidth(s)-90)):forward?(a.facing===1?Math.min(attacker.x,arenaWidth(s)-90):Math.max(attacker.x,90)):attacker.x
  const behind = pivotX - a.facing * 70
  // Keep each authored direction and the complete landing pushbox in bounds.
  // Unprofiled legacy throws retain their original rear/forward fallback.
  const endX = forward ? pivotX+a.facing*70 : strong && behind >= BODY_WIDTH / 2 && behind <= arenaWidth(s) - BODY_WIDTH / 2
    ? behind : Math.max(BODY_WIDTH / 2, Math.min(arenaWidth(s) - BODY_WIDTH / 2, attacker.x + a.facing * 70))
  s.grab = { attacker: attacker.id, target: target.id, move: a.move, facing: a.facing, frame: 0, duration: attacker.empressStyle?ROYAL_DISPOSAL.holdTicks:attacker.grappleStyle==='ontherise'?RISE_GRAPPLE.throwTicks:attacker.grappleStyle ? 48 : strong ? 30 : 20, startX: target.x, endX, ...(attacker.grappleStyle||attacker.empressStyle?{attackerStartX:attacker.x,pivotX}:{}) }
  a.connected = true
  attacker.throwMotion = { frame: 0, duration: s.grab!.duration, behind: (endX - attacker.x) * a.facing < 0 }
  target.caughtMotion = {progress:0, sacrifice, style:attacker.grappleStyle, holder:{x:attacker.x,y:attacker.y,facing:a.facing,behind:attacker.throwMotion.behind}}; target.grabbedBy = attacker.id; target.attack = null; target.guarding = false; target.crouching = false
  delete target.reaction; delete target.recoil
  target.vx = 0; target.vy = 0
  if (s.arena) {
    for (const f of [attacker, target]) { f.previous = { ...NO_INPUT }; f.buffer = null; f.specialBuffer = null; f.jumpBuffer = 0; f.motion = [] }
  } else clearPilotInputs(s)
  emit(s, { kind: 'grab', actor: attacker.id, target: target.id, move: a.move, x: target.x, y: target.y + 65 })
}
function updateGrab(s: PilotState) {
  const grab = s.grab
  if (!grab) return
  if(grab.clinch){updateClinch(s);return}
  const attacker = combatActor(s, grab.attacker), target = combatActor(s, grab.target)
  if (!attacker || !target) {
    if (target) { delete target.caughtMotion; target.grabbedBy = null; target.y = target.floorY ?? 0; target.vy = 0; target.landing = 6; target.landingDuration = 6 }
    s.grab = null; return
  }
  if (!attacker.attack || attacker.attack.move !== grab.move || !free(attacker) || target.inactive || attacker.plane !== target.plane || target.hp <= 0) {
    // A released enemy projectile may interrupt the thrower during the lift.
    // Restore the captive to the original side without leaving a stuck pair.
    delete target.caughtMotion; target.grabbedBy = null; target.x = grab.startX; target.y = target.floorY ?? 0; target.vx = 0; target.vy = 0
    target.landing = 6; target.landingDuration = 6; target.invulnerable = Math.max(target.invulnerable, 12)
    delete attacker.throwMotion
    if (attacker.attack?.move === grab.move) attacker.attack.frame = moveFor(attacker,grab.move).startup + moveFor(attacker,grab.move).active
    s.grab = null
    emit(s, { kind: 'miss', actor: attacker.id, target: target.id, move: grab.move, x: target.x, y: 40 })
    return
  }
  const t = ++grab.frame / grab.duration
  if(grab.pivotX!==undefined&&grab.attackerStartX!==undefined){const u=Math.min(1,t/.27);attacker.x=grab.attackerStartX+(grab.pivotX-grab.attackerStartX)*u*u*(3-2*u)}
  attacker.throwMotion = { frame: grab.frame, duration: grab.duration, behind: (grab.endX - attacker.x) * grab.facing < 0 }
  const travel=t*t*(3-2*t)
  // The renderer registers the captive to the held hands, then releases that
  // registration onto this unchanged simulation-owned flight and landing.
  target.caughtMotion={progress:t,sacrifice:attacker.grappleStyle==='tendai',style:attacker.grappleStyle,holder:{x:attacker.x,y:attacker.y,facing:grab.facing,behind:attacker.throwMotion.behind}}
  target.x = grab.startX + (grab.endX - grab.startX) * travel
  target.y = (attacker.floorY ?? 0) + Math.sin(Math.PI * Math.max(0,(t-.2)/.8)) * (attacker.grappleStyle ? 42 : grab.move === 'throw-hp' ? 105 : 75)
  if (t < 1) return
  delete target.caughtMotion; target.grabbedBy = null; target.x = grab.endX; target.y = target.floorY ?? 0; target.vx = 0; target.vy = 0
  const damage = grab.damageOverride??moveFor(attacker,grab.move).damage
  if(grab.damageOverride!==undefined){attacker.grappleImmunity=90;target.grappleImmunity=90}
  target.hp = Math.max(0, target.hp - damage); target.stun = 42; target.knockdown = 42; target.invulnerable = 54
  target.hitsTaken = 1; target.lastAttacker = attacker.id; attacker.combo = 1
  beginReaction(target, 'knockdown', REACTION_KNOCKDOWN_TICKS, true, true)
  if(target.grappleStyle && !target.reaction)target.reaction={kind:'knockdown',age:0,duration:REACTION_KNOCKDOWN_TICKS,heavy:true,groundAge:REACTION_IMPACT_TICKS,facing:target.facing}
  if (target.reaction) { target.reaction.source = 'throw'; target.reaction.throwStyle = attacker.grappleStyle; target.knockdown = REACTION_KNOCKDOWN_TICKS - REACTION_IMPACT_TICKS; target.stun = target.knockdown }
  attacker.attack.confirmed = true; attacker.attack.frame = moveFor(attacker,grab.move).startup + moveFor(attacker,grab.move).active
  s.hitStop = Math.max(s.hitStop, attacker.empressStyle?ROYAL_DISPOSAL.hitPause:attacker.grappleStyle==='ontherise'?RISE_GRAPPLE.landingPause:attacker.character==='ember-dwarf'?12:attacker.grappleStyle?11:7); s.grab = null
  const direction = sign(grab.endX - attacker.x)
  if(attacker.grappleStyle==='ontherise'||attacker.empressStyle)attacker.facing=direction
  emit(s, { kind: 'hit', actor: attacker.id, target: target.id, move: grab.move, x: target.x, y: target.y + (attacker.empressStyle?36:12), damage, combo: 1, direction })
  if(target.grappleStyle)target.impact={id:s.eventSerial,age:0,zone:'body',facing:target.facing}
  emit(s, { kind: 'slam', actor: attacker.id, target: target.id, move: grab.move, x: target.x, y: target.floorY ?? 0, direction })
  emit(s, { kind: 'knockdown', actor: attacker.id, target: target.id, move: grab.move, x: target.x, y: target.floorY ?? 0, combo: 1 })
}
/** Inputs are sampled even in hit-stop. Attack/jump buttons use rising edges. */
export function stepPilot(s: PilotState, input: PilotInput, opponentInput?: PilotInput): PilotState {
  s.frame++
  const inputs: [PilotInput, PilotInput] = [normalize(input), normalize(opponentInput ?? dummyInput(s))]
  for (const f of s.fighters) sample(s, f, inputs[f.id])
  if (s.hitStop > 0) { s.hitStop--; return s }
  const [hero, dummy] = s.fighters
  const focus = comboFocus(s)
  // Six, seven or eight player simulation steps per ten world ticks. Integer attack frames
  // preserve one-tick releases and exact contact poses; controls still sample
  // every world tick, including held action frames and ordinary hitstop.
  s.comboActionUnits = focus ? s.comboActionUnits + (100 - s.comboSlowdown) / 10 : 0
  const advanceHero = !focus || s.comboActionUnits >= 10
  if (focus && advanceHero) s.comboActionUnits -= 10
  if (advanceHero) updateFighter(s, hero, dummy, inputs[0], false)
  // Keep the confirmed target's escape window on the same action clock. Merely
  // slowing the attacker would otherwise make the combination harder to enter.
  updateFighter(s, dummy, hero, inputs[1], opponentInput === undefined && (s.opponentMode === 'guard' || s.opponentMode === 'low-guard'), advanceHero)
  separateBodies(hero, dummy)
  updateProjectiles(s)
  // Attacks already active together trade. An attack still in startup has no
  // contact to snapshot and can be interrupted normally by the earlier strike.
  const contacts = s.fighters.map(f => {
    const target = s.fighters.find(other => other.id !== f.id)!
    return prepareContact(f, target, inputs[target.id])
  })
  contacts.push(...s.projectiles.map(p => {
    const target = s.fighters.find(other => other.id !== p.owner)!
    return prepareProjectileContact(s, p, inputs[target.id], target)
  }))
  for (const contact of contacts) if (contact?.counter) resolveCounter(s, contact)
  // A reciprocal strike/projectile must not teleport either body out of the
  // same held impact. Normal kicks retain their full impulse after the freeze.
  // Geometry and simultaneous damage remain independent.
  const holdContactBatch = contacts.some(contact => contact && !contact.counter &&
    ((!contact.projectile && (isTendaiPunch(contact.attacker, contact.attack.move) || isTendaiNormalKick(contact.attacker, contact.attack.move))) || animatedReactions(contact.defender)
      || (usesTendaiContacts(contact.attacker) && (isFireball(contact.attack.move) || isUppercut(contact.attack.move) || isPalm(contact.attack.move)))))
  for (const contact of contacts) if (contact && !contact.counter) resolveContact(s, contact, holdContactBatch)
  if(advanceHero){updateDescent(s,emit);updateFurnace(s,emit);updateTwin(s,emit);updateBlackHeart(s,emit)}
  // Resolve strikes first: a real hit on the grab's active frame interrupts it.
  // Evaluate both grabs together so simultaneous entries have no player-index bias.
  if (s.grab) updateGrab(s)
  else {
    const grabs = s.fighters.filter(f => canGrab(f, s.fighters.find(other => other.id !== f.id)!))
    if (grabs.length === 2) {
      for (const f of grabs) { miss(s, f); f.attack!.frame = moveFor(f,f.attack!.move).startup + moveFor(f,f.attack!.move).active }
    } else if (grabs.length === 1) beginGrab(s, grabs[0], s.fighters.find(other => other.id !== grabs[0].id)!)
  }
  const consumed = new Set(contacts.flatMap(contact => contact?.projectile ? [contact.projectile.id] : []))
  s.projectiles = s.projectiles.filter(p => {
    if (!consumed.has(p.id)) return true
    expireProjectile(s, p, false)
    return false
  })
  for (const f of s.fighters) f.x = Math.max(BODY_WIDTH / 2, Math.min(WIDTH - BODY_WIDTH / 2, f.x))
  separateBodies(hero, dummy)
  return s
}

/** Advance a whole encounter exactly once. Actor IDs are identities, never array indices. */
export function stepCombat(s: CombatState, requested: Record<number, PilotInput>): CombatState {
  s.frame++
  const actors = [...s.fighters].sort((a, b) => a.id - b.id)
  const inputs = new Map(actors.map(f => [f.id, normalize(requested[f.id] ?? NO_INPUT)]))
  for (const f of actors) if (!f.inactive) { combatFocus(s, f); sample(s, f, inputs.get(f.id)!) }
  if (s.hitStop > 0) { s.hitStop--; return s }
  const focus = comboFocus(s)
  s.comboActionUnits = focus ? s.comboActionUnits + (100 - s.comboSlowdown) / 10 : 0
  if (focus && s.comboActionUnits < 10) return s
  if (focus) s.comboActionUnits -= 10
  // Everyone, including projectiles, shares the confirmed combo's action clock.
  // Input sampling and the world frame above always run at the full 60 Hz.
  for (const f of actors) if (!f.inactive) updateFighter(s, f, combatFocus(s, f), inputs.get(f.id)!, !!f.stationaryGuard)
  const separate = () => {
    for (let i = 0; i < actors.length; i++) for (let j = i + 1; j < actors.length; j++) {
      if (actors[i].hp > 0 && actors[j].hp > 0) separateBodies(actors[i], actors[j], arenaWidth(s))
    }
  }
  separate()
  updateProjectiles(s)
  const contacts: Contact[] = []
  // Snapshot all active geometry before any damage/recoil so reciprocal strikes
  // trade. Each attack remembers contacted actor IDs for its whole lifetime.
  for (const attacker of actors) for (const defender of actors) {
    const contact = prepareContact(attacker, defender, inputs.get(defender.id)!)
    if (contact) contacts.push(contact)
  }
  for (const projectile of [...s.projectiles].sort((a, b) => a.id - b.id)) {
    const candidates = actors.map(defender => prepareProjectileContact(s, projectile, inputs.get(defender.id)!, defender))
      .filter((contact): contact is Contact => !!contact)
      .sort((a, b) => Math.abs(a.defender.x - projectile.x) - Math.abs(b.defender.x - projectile.x) || a.defender.id - b.defender.id)
    if (candidates[0]) contacts.push(candidates[0])
  }
  for (const contact of contacts) if (contact.counter) {
    // A reversal catches one limb. Another attacker in the same snapshot can
    // still strike the committed defender instead of being silently absorbed.
    if (contact.counter.countered) contact.counter = undefined
    else resolveCounter(s, contact)
  }
  const holdContact = contacts.some(contact => !contact.counter &&
    ((!contact.projectile && (isTendaiPunch(contact.attacker, contact.attack.move) || isTendaiNormalKick(contact.attacker, contact.attack.move))) || animatedReactions(contact.defender)
      || (usesTendaiContacts(contact.attacker) && (isFireball(contact.attack.move) || isUppercut(contact.attack.move) || isPalm(contact.attack.move)))))
  for (const contact of contacts) if (!contact.counter) resolveContact(s, contact, holdContact)
  updateDescent(s,emit)
  updateFurnace(s,emit)
  updateDwarfAerial(s,emit)
  updateTwin(s,emit);updateBlackHeart(s,emit)
  if (s.grab) updateGrab(s)
  else {
    // The first encounter retains one active command-grab at a time. Reciprocal
    // grabs clash; unrelated actors retain their own controls throughout a lift.
    const proposals = actors.flatMap(attacker => {
      const targets = actors.filter(target => canGrab(attacker, target))
        .sort((a, b) => Math.abs(a.x - attacker.x) - Math.abs(b.x - attacker.x) || a.id - b.id)
      return targets[0] ? [{ attacker, target: targets[0] }] : []
    })
    const clashes = new Set<number>()
    for (const proposal of proposals) if (proposals.some(other => other.attacker.id === proposal.target.id && other.target.id === proposal.attacker.id)) {
      clashes.add(proposal.attacker.id)
      miss(s, proposal.attacker)
      proposal.attacker.attack!.frame = moveFor(proposal.attacker,proposal.attacker.attack!.move).startup + moveFor(proposal.attacker,proposal.attacker.attack!.move).active
    }
    const chosen = proposals.find(proposal => !clashes.has(proposal.attacker.id) && !clashes.has(proposal.target.id))
    if (chosen) beginGrab(s, chosen.attacker, chosen.target)
  }
  const consumed = new Set(contacts.flatMap(contact => contact.projectile ? [contact.projectile.id] : []))
  s.projectiles = s.projectiles.filter(projectile => {
    if (!consumed.has(projectile.id)) return true
    expireProjectile(s, projectile, false); return false
  })
  for (const f of actors) if (!f.inactive) f.x = Math.max(BODY_WIDTH / 2, Math.min(arenaWidth(s) - BODY_WIDTH / 2, f.x))
  separate()
  launchDefeated(s)
  return s
}

/** A lethal contact gets one final launch, including a throw/grounded combo end.
 * Opt-in fighter actors only; no additional damage and no relaunch each frame. */
function launchDefeated(s:PilotState){
 for(const f of s.fighters){
  if(f.hp>0||f.defeatLaunched||!f.grappleStyle||f.grabbedBy!==null||f.blackHeartMotion||f.twinMotion||f.descentMotion||f.furnaceMotion||f.dwarfAerialMotion)continue
  // Timeout is not a hit. Only a real damaging receipt earns the final knockback.
  const e=[...s.events].reverse().find(e=>e.target===f.id&&(e.kind==='hit'||e.kind==='slam')&&(e.damage??0)>0)
  if(!e)continue
  f.defeatLaunched=true
  const attacker=s.fighters.find(a=>a.id===e.actor),away=e.direction??(f.x>=(attacker?.x??f.x-1)?1:-1)
  f.attack=null;delete f.caughtMotion;delete f.clinchMotion;delete f.recoil
  f.y=Math.max(f.y,(f.floorY??0)+.01);f.vy=Math.max(590,f.vy);f.vx=away*170;f.knockdown=42;f.stun=42;f.invulnerable=54
  f.reaction={kind:'knockdown',age:0,duration:42,heavy:true,groundAge:-1,facing:f.facing}
 }
}
