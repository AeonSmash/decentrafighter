import alignedPunchContacts from '../../data/hero-aligned-punch-contacts-v4.json'
import adultContacts from '../../data/tendai-adult-contacts-v1.json'
import { grounded } from '../combat/runtime'
import { isHeroPresentation, isSpecial, type PilotCharacter, MOVES, REACTION_IMPACT_TICKS, REACTION_FALL_TICKS, REACTION_DOWN_TICKS, REACTION_KNOCKDOWN_TICKS, attackRecovery, type PilotFighter } from './sim'
import { tendaiSpecialPose } from './special-motion'
import { throwPoseFrame, THROW_LIFT_START, THROW_RELEASE } from './throw-grip'

export interface SpriteFrame { x: number; y: number; w: number; h: number; durationMs: number }
export interface SpriteClip {
  frames: SpriteFrame[]; fps: number; loop: boolean; contentHash: string
  phaseFrames?: { startup?: number[]; active?: number[]; recovery?: number[] }
}
export interface SpriteAtlas {
  /** Historical untagged atlases belong to Tendai. */
  character?: PilotCharacter
  origin: { x: number; y: number }; animations: Record<string, SpriteClip>
}
export interface WalkContact { foot: 'lead' | 'rear'; x: number; y: number }
export interface WalkMetadata { strideDistance: number; contacts: WalkContact[]; direction?: 1 | -1 }
export interface ClipReview {
  contentHash: string; verdict: 'pilot-candidate' | 'rejected' | 'needs-revision'
  notes: string[]; phaseFrames?: SpriteClip['phaseFrames']; locomotion?: WalkMetadata
  phaseTiming?: 'reviewed-durations-v1'
  frameOffsets?: { x: number; y: number }[]
  holdFrame?: number
  climbing?: { strideDistance: number }
  transitionTicks?: number
  jumpFrames?: { rise: number; apex: number; fall: number; land: number }
  effectAnchors?: { x: number; y: number }[]
  effectLimb?: 'hand' | 'foot'
  flightFrames?: { rise: number; fall: number }
  reactionFrames?: { light?: number[]; heavy?: number[]; fall?: number[]; air?: number; down?: number; rise?: number[] }
  receiverFrames?: { capture: number[]; lift: number; release: number[]; impact: number[]; down: number; gripAnchors: {x:number;y:number}[] }
  blockFrames?: { contact: number; recoil: number; recover: number }
  reactionStage?: 'heavy' | 'air' | 'floor' | 'down' | 'defeat' | 'recover'
  traversalStage?: 'landing' | 'landing-committed' | 'passage-hop' | 'ladder-hold'
}
export interface SpriteReview { clips: Record<string, ClipReview> }
export interface SpriteSelection {
  clip: string; frame: number; offsetX: number; offsetY: number
  contact?: { foot: WalkContact['foot']; worldX: number; worldY: number }
}

const modulo = (value: number, period: number) => ((value % period) + period) % period
const MAX_WALK_OFFSET_X = 12, MAX_WALK_OFFSET_Y = 6
const ATTACK_CLIPS: Partial<Record<keyof typeof MOVES, string>> = {
  lp: 'jab', hp: 'cross', lk: 'weak-kick', hk: 'strong-kick', 'low-lk': 'low-lk', 'low-lp': 'low-lp', 'low-hp': 'low-hp', 'low-hk': 'low-hk',
  'air-lp': 'air-lp', 'air-hp': 'air-hp', 'air-lk': 'air-lk', 'air-hk': 'air-hk',
  'fireball-lp': 'fireball-lp', 'fireball-hp': 'fireball-hp',
  'uppercut-lp': 'uppercut-lp', 'uppercut-hp': 'uppercut-hp',
  'palm-lp': 'palm-lp', 'palm-hp': 'palm-hp',
}
interface WalkCycle { starts: number[]; supportStarts: number[]; stride: number; contacts: WalkContact[]; direction: 1 | -1 }

// Exposure tuning belongs to these inspected images, not every future clip with
// the same name. The contact exposures and simulation phase lengths stay intact.
const REVIEWED_PUNCH_HASHES = {
  jab: 'e37e5f3be819a8fd3b8cfa2806b515d05bcb39927546ed3adcede0dabcedc424',
  cross: 'f37c8d755cdedf2013c6114b85b3333a579dd9cc909f6c89d27ca236dac61cc1',
} as const

function reviewedPunch(name: string, atlas: SpriteAtlas, review: SpriteReview): boolean {
  if (name !== 'jab' && name !== 'cross') return false
  const clip = atlas.animations[name], checked = review.clips[name]
  const offsets = checked?.frameOffsets
  return (clip?.contentHash === REVIEWED_PUNCH_HASHES[name] || clip?.contentHash === adultContacts[name].contentHash || Object.values(alignedPunchContacts).some(hero => hero[name].contentHash === clip?.contentHash)) && checked?.contentHash === clip.contentHash && checked.verdict === 'pilot-candidate'
    && (!offsets || (offsets.length === clip.frames.length && offsets.every(p => p && Number.isFinite(p.x) && Number.isFinite(p.y) && Math.abs(p.x) <= 6 && Math.abs(p.y) <= 6)))
}

function attackExposure(name: string, phase: 'startup' | 'active' | 'recovery', elapsed: number, length: number, phaseFrames: number[], atlas: SpriteAtlas, review: SpriteReview): number | null {
  const checked = review.clips[name], clip = atlas.animations[name]
  // Kick pacing is opt-in metadata for a hash-matched reviewed candidate. Older
  // kicks and future unreviewed replacements retain their original mapping.
  const reviewedKick = (name === 'weak-kick' || name === 'strong-kick') && checked?.phaseTiming === 'reviewed-durations-v1'
    && checked.contentHash === clip?.contentHash && checked.verdict === 'pilot-candidate'
  if (phase === 'active' || (!reviewedKick && !reviewedPunch(name, atlas, review))) return null
  // Read the same per-exposure durations as the animation review page, then fit
  // that distribution inside the simulation-owned phase. Active contact remains
  // unchanged; combo slowdown and hitstop already govern the action frame.
  const durations = phaseFrames.map(frame => clip.frames[frame].durationMs)
  if (durations.some(duration => !Number.isFinite(duration) || duration <= 0)) return null
  const duration = durations.reduce((sum, n) => sum + n, 0)
  if (!Number.isFinite(duration)) return null
  const elapsedMs = elapsed / length * duration
  let end = 0
  for (let index = 0; index < durations.length; index++) {
    end += durations[index]
    if (elapsedMs < end - .000001) return phaseFrames[index]
  }
  return phaseFrames.at(-1)!
}

/** Reuse the outgoing jab's recoil for a confirmed punch cancel. No new time,
 * interpolated anatomy or guard reset is inserted between the two attacks. */
export class SpritePunchTransitions {
  private samples = new WeakMap<PilotFighter, { attack: NonNullable<PilotFighter['attack']>; tick: number; selection: SpriteSelection; bridge: number[] | null }>()
  clear() { this.samples = new WeakMap() }
  sample(f: PilotFighter, tick: number, atlas: SpriteAtlas, review: SpriteReview, selected: SpriteSelection | null): SpriteSelection | null {
    const attack = f.attack
    if (!selected || !attack || !isHeroPresentation(f) || f.hp <= 0 || !grounded(f) || f.stun || f.blockStun || f.knockdown || f.landing || f.grabbedBy !== null || !['jab', 'cross'].includes(selected.clip)) {
      this.samples.delete(f)
      return selected
    }
    const stored = this.samples.get(f), previous = stored && tick >= stored.tick ? stored : undefined
    let bridge = previous?.attack === attack ? previous.bridge : null
    if (previous && previous.attack !== attack && tick >= previous.tick && tick - previous.tick <= 6 && attack.frame < 2 && previous.attack.move === 'lp' && previous.attack.confirmed && previous.attack.facing === attack.facing && previous.selection.clip === 'jab' && reviewedPunch('jab', atlas, review) && reviewedPunch(selected.clip, atlas, review)) {
      // The last rendered pose may be contact or already partway through recoil.
      // Never re-extend a fist that has reached the later retract pose.
      if ([3, 4, 5].includes(previous.selection.frame)) bridge = [5, 6]
      else if (previous.selection.frame === 6) bridge = [6, 6]
    }
    if (bridge && (!reviewedPunch('jab', atlas, review) || !reviewedPunch(selected.clip, atlas, review))) bridge = null
    if (bridge && attack.frame < bridge.length) {
      const frame = bridge[attack.frame], offset = review.clips.jab.frameOffsets?.[frame]
      selected = { clip: 'jab', frame, offsetX: offset?.x ?? 0, offsetY: offset?.y ?? 0 }
    }
    this.samples.set(f, { attack, tick, selection: selected, bridge })
    return selected
  }
}

/** Reversible presentation only: collision stance and action input stay instant. */
export class SpriteCrouchTransitions {
  private samples = new WeakMap<PilotFighter, { tick: number; progress: number; frozen: boolean; facing: number }>()
  clear() { this.samples = new WeakMap() }
  sample(f: PilotFighter, tick: number, atlas: SpriteAtlas, review: SpriteReview, selected: SpriteSelection | null, frozen = false): SpriteSelection | null {
    const clip = atlas.animations['crouch-transition'], checked = review.clips['crouch-transition'], duration = checked?.transitionTicks ?? 0
    if (!selected || !clip?.frames.length || clip.loop || checked?.verdict !== 'pilot-candidate' || checked.contentHash !== clip.contentHash || !Number.isInteger(duration) || duration < 1 || duration > 60) { this.samples.delete(f); return selected }
    const target = f.crouching ? duration : 0, previous = this.samples.get(f)
    const interrupted = f.attack || f.reaction || f.stun || f.blockStun || f.knockdown || f.landing || f.climbing || f.inactive || f.hp <= 0 || f.grabbedBy !== null || !grounded(f) || (!f.crouching && Math.abs(f.vx) > 5)
    if (!previous || tick < previous.tick || previous.facing !== f.facing || interrupted) {
      this.samples.set(f, { tick, progress: target, frozen, facing: f.facing }); return selected
    }
    const elapsed = frozen || previous.frozen ? 0 : Math.max(0, tick - previous.tick)
    previous.progress += Math.sign(target - previous.progress) * Math.min(elapsed, Math.abs(target - previous.progress))
    previous.tick = tick; previous.frozen = frozen
    if (previous.progress === 0 || previous.progress === duration) return selected
    const frame = Math.floor(previous.progress / duration * (clip.frames.length - 1))
    return { clip: 'crouch-transition', frame, offsetX: 0, offsetY: 0 }
  }
}

function walkCycle(clip: SpriteClip, metadata: WalkMetadata | undefined): WalkCycle | string {
  if (!metadata || !Number.isFinite(metadata.strideDistance) || metadata.strideDistance <= 0) return 'Missing positive reviewed stride distance'
  const direction = metadata.direction ?? 1
  if (direction !== 1 && direction !== -1) return 'Invalid locomotion direction'
  if (!clip.loop || !clip.frames.length || metadata.contacts?.length !== clip.frames.length) return 'Walking requires one reviewed support contact per looping frame'
  if (clip.frames.some(frame => !Number.isFinite(frame.durationMs) || frame.durationMs <= 0)) return 'Walking frame durations must be finite and positive'
  if (metadata.contacts.some(contact => !contact || !['lead', 'rear'].includes(contact.foot) || !Number.isFinite(contact.x) || !Number.isFinite(contact.y))) return 'Walking support anchors must identify a foot and finite coordinates'
  if (new Set(metadata.contacts.map(contact => contact.foot)).size < 2) return 'Walking must transfer support between both feet'
  const stride = metadata.strideDistance, duration = clip.frames.reduce((sum, frame) => sum + frame.durationMs, 0)
  if (!Number.isFinite(duration)) return 'Walking cycle duration must be finite'
  const starts = [0]
  for (const frame of clip.frames) starts.push(starts.at(-1)! + frame.durationMs / duration * stride)
  starts[starts.length - 1] = stride
  const supportStarts = metadata.contacts.map((contact, index) => {
    let start = index
    while (metadata.contacts[(start + clip.frames.length - 1) % clip.frames.length].foot === contact.foot) start = (start + clip.frames.length - 1) % clip.frames.length
    return start
  })
  for (let index = 0; index < clip.frames.length; index++) {
    const contact = metadata.contacts[index], start = supportStarts[index]
    // Anchors are relative to the calibrated origin. A common bogus offset
    // cancels in the correction below, so also bound each anchor itself.
    const width = clip.frames[index].w
    if (!Number.isFinite(width) || width <= 0 || Math.abs(contact.x) > width) return `Walking frame ${index} has a support anchor outside its frame bounds`
    const travelled = modulo(starts[index] - starts[start], stride)
    const correction = metadata.contacts[start].x - direction * travelled - contact.x
    const endCorrection = correction - direction * (starts[index + 1] - starts[index])
    if (Math.max(Math.abs(correction), Math.abs(endCorrection)) > MAX_WALK_OFFSET_X + .001) return `Walking frame ${index} needs more than ${MAX_WALK_OFFSET_X}px horizontal foot correction`
    if (Math.abs(contact.y) > MAX_WALK_OFFSET_Y) return `Walking frame ${index} needs more than ${MAX_WALK_OFFSET_Y}px vertical foot correction`
  }
  return { starts, supportStarts, stride, contacts: metadata.contacts, direction }
}

/** Reject the whole walking candidate instead of alternating sprite/fallback frames. */
export function walkMetadataIssue(clip: SpriteClip, metadata: WalkMetadata | undefined): string | null {
  const result = walkCycle(clip, metadata)
  return typeof result === 'string' ? result : null
}

export function walkSelection(f: Pick<PilotFighter,'x'|'y'|'facing'>, clip: SpriteClip, metadata: WalkMetadata | undefined, distance: number, name = 'walk'): SpriteSelection | null {
  const cycle = walkCycle(clip, metadata)
  if (typeof cycle === 'string' || !Number.isFinite(distance)) return null
  const phase = modulo(distance * cycle.direction, cycle.stride)
  const frame = Math.max(0, cycle.starts.findIndex((end, index) => index > 0 && phase < end) - 1)
  const contact = cycle.contacts[frame], start = cycle.supportStarts[frame]
  const travelled = modulo(phase - cycle.starts[start], cycle.stride)
  const offsetX = cycle.contacts[start].x - cycle.direction * travelled - contact.x, offsetY = -contact.y
  return { clip: name, frame, offsetX, offsetY,
    contact: { foot: contact.foot, worldX: f.x + f.facing * (contact.x + offsetX), worldY: f.y - contact.y - offsetY } }
}

function groundSpriteEligible(f: PilotFighter) {
  // Retreat retains its guard; actual block reactions take priority over travel.
  return isHeroPresentation(f) && !f.climbing && !f.inactive && f.hp > 0 && grounded(f) && !f.stun && !f.blockStun && !f.knockdown && !f.landing && !f.crouching && (!f.guarding || Math.abs(f.vx) > 5) && f.grabbedBy === null
}

function backwardWalkReady(atlas: SpriteAtlas, review: SpriteReview): boolean {
  const clip = atlas.animations['walk-back'], checked = review.clips['walk-back']
  return !!clip && checked?.contentHash === clip.contentHash && checked.verdict === 'pilot-candidate'
    && checked.locomotion?.direction === -1 && !walkMetadataIssue(clip, checked.locomotion)
}

/** A short visual pivot. Facing, movement, guard and attack input remain instant. */
export class SpriteTurnTransitions {
  private samples = new WeakMap<PilotFighter, { tick: number; facing: number; age: number | null; frozen: boolean }>()
  clear() { this.samples = new WeakMap() }
  sample(f: PilotFighter, tick: number, atlas: SpriteAtlas, review: SpriteReview, selected: SpriteSelection | null, frozen = false): SpriteSelection | null {
    const previous = this.samples.get(f), clip = atlas.animations.turn, checked = review.clips.turn, duration = checked?.transitionTicks ?? 0
    const eligible = selected && isHeroPresentation(f) && grounded(f) && !f.attack && !f.stun && !f.blockStun && !f.knockdown && !f.crouching && !f.climbing && !f.inactive && f.hp > 0 && f.grabbedBy === null && !f.specialLanding
    const valid = clip?.frames.length && !clip.loop && checked?.verdict === 'pilot-candidate' && checked.contentHash === clip.contentHash && Number.isInteger(duration) && duration > 0 && duration <= 30
    let age = previous && tick >= previous.tick && eligible && valid ? previous.age : null
    if (previous && tick >= previous.tick && previous.facing !== f.facing && eligible && valid) age = 0
    else if (age !== null && previous && !frozen && !previous.frozen && !f.landing) age += Math.max(0, tick - previous.tick)
    if (age !== null && age >= duration) age = null
    this.samples.set(f, { tick, facing: f.facing, age, frozen })
    if (age === null || f.landing) return selected
    return { clip: 'turn', frame: Math.min(clip.frames.length - 1, Math.floor(age / duration * clip.frames.length)), offsetX: 0, offsetY: 0 }
  }
}

/** Presentation state follows displacement, never requested velocity or time. */
export class SpriteLocomotion {
  private samples = new WeakMap<PilotFighter, { x: number; tick: number; facing: number; distance: number; idleSince: number | null; blockedTicks: number; frozen: boolean }>()
  clear() { this.samples = new WeakMap() }
  isBlocked(f: PilotFighter): boolean { return (this.samples.get(f)?.blockedTicks ?? 0) >= 2 }
  sample(f: PilotFighter, tick: number, frozen = false): number {
    const previous = this.samples.get(f)
    const eligible = groundSpriteEligible(f) && !f.attack
    const walking = eligible && Math.abs(f.vx) > 5
    if (!previous || tick < previous.tick || previous.facing !== f.facing) {
      this.samples.set(f, { x: f.x, tick, facing: f.facing, distance: 0, idleSince: eligible && !walking ? tick : null, blockedTicks: 0, frozen })
      return 0
    }
    const dx = f.x - previous.x, elapsedTicks = tick - previous.tick
    // The final hitstop step decrements the counter to zero without moving.
    // Remember the prior sample so that thawing tick cannot look like a wall.
    const heldByHitstop = frozen || previous.frozen
    // Resets normally replace the fighter object. Also reject a same-object
    // teleport instead of mistaking it for a very long stride.
    if (Math.abs(dx) > Math.max(16, Math.abs(f.vx) * Math.max(1, elapsedTicks) / 60 + 4)) {
      previous.distance = 0; previous.blockedTicks = 0
    } else if (walking) {
      previous.distance += dx * f.facing
      if (Math.abs(dx) > .001) previous.blockedTicks = 0
      else if (!heldByHitstop) previous.blockedTicks += elapsedTicks
    } else previous.blockedTicks = 0
    const idle = eligible && (!walking || this.isBlocked(f))
    if (!idle) previous.idleSince = null
    else if (previous.idleSince === null) previous.idleSince = tick
    else if (heldByHitstop) previous.idleSince += elapsedTicks
    previous.x = f.x; previous.tick = tick; previous.facing = f.facing; previous.frozen = frozen
    return previous.distance
  }
  idleTick(f: PilotFighter, tick: number, frozen = false): number {
    this.sample(f, tick, frozen)
    const since = this.samples.get(f)!.idleSince
    return since === null ? 0 : Math.max(0, tick - since)
  }
}

export function clipFrameAt(clip: SpriteClip, elapsedMs: number): number {
  const durations = clip.frames.map(frame => Math.max(1, frame.durationMs))
  const duration = durations.reduce((sum, value) => sum + value, 0)
  let time = clip.loop ? Math.max(0, elapsedMs) % duration : Math.min(Math.max(0, elapsedMs), duration - 1)
  for (let i = 0; i < durations.length; i++) { if (time < durations[i]) return i; time -= durations[i] }
  return durations.length - 1
}

function receiverSelection(f: PilotFighter, atlas: SpriteAtlas, review: SpriteReview): SpriteSelection | null {
  const caught = f.grabbedBy !== null ? f.caughtMotion : undefined, reaction = f.reaction
  const landed = reaction?.kind === 'knockdown' && reaction.source === 'throw' && grounded(f)
    && (f.hp <= 0 || reaction.groundAge < REACTION_DOWN_TICKS)
  if (!caught && !landed) return null
  const clip = atlas.animations['grabbed-thrown'], checked = review.clips['grabbed-thrown'], poses = checked?.receiverFrames
  if (!clip || checked?.verdict !== 'pilot-candidate' || checked.contentHash !== clip.contentHash || !poses) return null
  if (![poses.capture, poses.release, poses.impact].every(list => Array.isArray(list) && list.length)
    || ![...poses.capture, poses.lift, ...poses.release, ...poses.impact, poses.down].every(n => Number.isInteger(n) && n >= 0 && n < clip.frames.length)) return null
  const at = (list: number[], progress: number) => list[Math.min(list.length - 1, Math.floor(Math.max(0, progress) * list.length))]
  const t = caught?.progress ?? 0
  const frame = caught ? t < THROW_LIFT_START ? at(poses.capture, t / THROW_LIFT_START)
    : t < THROW_RELEASE ? poses.lift : at(poses.release, (t - THROW_RELEASE) / (1 - THROW_RELEASE))
    : reaction!.groundAge < REACTION_FALL_TICKS ? at(poses.impact, (reaction!.groundAge - REACTION_IMPACT_TICKS) / (REACTION_FALL_TICKS - REACTION_IMPACT_TICKS)) : poses.down
  return {clip:'grabbed-thrown',frame,offsetX:0,offsetY:0}
}

function reactionSelection(f: PilotFighter, atlas: SpriteAtlas, review: SpriteReview): SpriteSelection | null {
  // Paired capture/lift/release uses the grab clock below, not the generic
  // airborne reaction hold. In particular, capture still needs an upright pose.
  if(f.grabbedBy!==null && f.caughtMotion) return null
  const r = f.reaction
  if (!r && f.grabbedBy === null) return null
  const airborne = !grounded(f) || f.grabbedBy !== null
  const gettingUp = r?.kind === 'knockdown' && !airborne && f.hp > 0 && r.groundAge >= REACTION_DOWN_TICKS
  const name = airborne ? 'knockdown' : gettingUp ? 'getup' : r?.kind === 'hurt' ? 'hurt' : 'knockdown'
  const clip = atlas.animations[name], checked = review.clips[name], poses = checked?.reactionFrames
  if (!clip || checked?.verdict !== 'pilot-candidate' || checked.contentHash !== clip.contentHash || !poses) return null
  const select = (list: number[] | undefined, elapsed: number, ticks: number) => list?.[Math.min(list.length - 1, Math.floor(Math.max(0, elapsed) / ticks * list.length))]
  const frame = airborne ? poses.air
    : gettingUp ? select(poses.rise, r!.groundAge - REACTION_DOWN_TICKS, REACTION_KNOCKDOWN_TICKS - REACTION_DOWN_TICKS)
    : r?.kind === 'hurt' ? select(r.heavy ? poses.heavy : poses.light, r.age, r.duration)
    : r!.groundAge < REACTION_FALL_TICKS ? select(poses.fall, r!.groundAge, REACTION_FALL_TICKS) : poses.down
  if (frame === undefined || !Number.isInteger(frame) || frame < 0 || frame >= clip.frames.length) return null
  const offset = checked.frameOffsets?.[frame]
  if (offset && (!Number.isFinite(offset.x) || !Number.isFinite(offset.y) || Math.abs(offset.x) > 6 || Math.abs(offset.y) > 6)) return null
  return { clip: name, frame, offsetX: offset?.x ?? 0, offsetY: offset?.y ?? 0 }
}

/** Dedicated reactions use the simulation's existing clocks, never wall time. */
function detailedReactionSelection(f: PilotFighter, atlas: SpriteAtlas, review: SpriteReview): SpriteSelection | null {
  const r = f.reaction
  if (!r || f.grabbedBy !== null || f.climbing || f.inactive) return null
  let name: string, stage: ClipReview['reactionStage'], frame: number
  if (!grounded(f)) {
    name = 'hurt-air'; stage = 'air'; frame = r.age < 4 ? 0 : f.vy > 0 ? 1 : 2
  } else if (r.kind === 'hurt' && r.heavy && f.hp > 0) {
    name = 'hurt-heavy'; stage = 'heavy'; frame = Math.min(2, Math.floor(Math.max(0, r.age) / Math.max(1, r.duration) * 3))
  } else if (r.kind === 'knockdown') {
    // Approved paired throw capture/impact remains intact; defeat still reaches its terminal pose.
    if (r.source === 'throw' && (f.hp > 0 || r.groundAge < REACTION_FALL_TICKS)) return null
    if (r.groundAge < REACTION_FALL_TICKS) {
      name = 'floor-impact'; stage = 'floor'
      frame = r.groundAge < REACTION_IMPACT_TICKS ? 0 : r.groundAge < REACTION_IMPACT_TICKS + 3 ? 1 : 2
    } else if (f.hp <= 0) {
      name = 'defeat'; stage = 'defeat'
      frame = Math.min(2, Math.floor((r.groundAge - REACTION_FALL_TICKS) / 2))
    } else if (r.groundAge < REACTION_DOWN_TICKS) {
      name = 'downed'; stage = 'down'; frame = r.groundAge < REACTION_FALL_TICKS + 3 ? 0 : 1
    } else {
      name = 'getup-impact'; stage = 'recover'
      frame = Math.min(4, Math.floor((r.groundAge - REACTION_DOWN_TICKS) / (REACTION_KNOCKDOWN_TICKS - REACTION_DOWN_TICKS) * 5))
    }
  } else return null
  const clip = atlas.animations[name], checked = review.clips[name]
  if (!clip || clip.loop || checked?.verdict !== 'pilot-candidate' || checked.contentHash !== clip.contentHash
    || checked.reactionStage !== stage || clip.frames.length !== (stage === 'recover' ? 5 : stage === 'down' ? 2 : 3)) return null
  return { clip: name, frame, offsetX: 0, offsetY: 0 }
}

/** Candidate rendering never changes simulation coordinates or attack timing. */
export function selectPilotSprite(f: PilotFighter, tick: number, atlas: SpriteAtlas, review: SpriteReview, walkDistance = 0, idleTick = tick, walkBlocked = false): SpriteSelection | null {
  if (!isHeroPresentation(f) || (atlas.character ?? 'tendai') !== f.character) return null
  const detailedReaction = detailedReactionSelection(f, atlas, review)
  if (detailedReaction) return detailedReaction
  const receiver = receiverSelection(f, atlas, review)
  if (receiver) return receiver
  const animatedReaction = reactionSelection(f, atlas, review)
  if (animatedReaction) return animatedReaction
  if (f.blockStun > 0 && f.blockReaction && f.hp > 0 && !f.stun && !f.knockdown && f.grabbedBy === null && grounded(f)) {
    const name = f.crouching ? 'block-low' : 'block-high', clip = atlas.animations[name], checked = review.clips[name], poses = checked?.blockFrames
    const duration = f.blockReaction.duration
    if (clip && checked?.verdict === 'pilot-candidate' && checked.contentHash === clip.contentHash && poses
      && Number.isFinite(duration) && duration > 0 && f.blockStun <= duration
      && [poses.contact, poses.recoil, poses.recover].every(n => Number.isInteger(n) && n >= 0 && n < clip.frames.length)) {
      const progress = (duration - f.blockStun) / duration
      return { clip: name, frame: progress < .3 ? poses.contact : progress < .7 ? poses.recoil : poses.recover, offsetX: 0, offsetY: 0 }
    }
  }
  const special = tendaiSpecialPose(f)
  if (special && atlas.animations[special.clip]?.contentHash === special.profile.contentHash && review.clips[special.clip]?.contentHash === special.profile.contentHash && review.clips[special.clip]?.verdict === 'pilot-candidate') {
    return { clip: special.clip, frame: special.frame, offsetX: special.offsetX, offsetY: special.offsetY }
  }
  if (f.climbing) {
    const transition = f.ladderTransition
    if (transition) {
      const clip = atlas.animations[transition.clip], checked = review.clips[transition.clip]
      if (clip?.frames.length && !clip.loop && checked?.verdict === 'pilot-candidate' && checked.contentHash === clip.contentHash && transition.duration > 0) {
        const index = Math.min(clip.frames.length - 1, Math.floor(Math.max(0, transition.frame) / transition.duration * clip.frames.length))
        return { clip: transition.clip, frame: transition.reverse ? clip.frames.length - 1 - index : index, offsetX: 0, offsetY: 0 }
      }
    }
    if (f.climbMoving === false) {
      const hold = atlas.animations['ladder-hold'], checked = review.clips['ladder-hold']
      if (hold?.frames.length && checked?.verdict === 'pilot-candidate' && checked.contentHash === hold.contentHash && checked.traversalStage === 'ladder-hold') return { clip: 'ladder-hold', frame: 0, offsetX: 0, offsetY: 0 }
    }
    const clip = atlas.animations.climb, checked = review.clips.climb
    const stride = checked?.climbing?.strideDistance
    if (!clip?.loop || !clip.frames.length || checked?.verdict !== 'pilot-candidate' || checked.contentHash !== clip.contentHash || !stride || !Number.isFinite(stride) || stride <= 0 || !Number.isFinite(f.y)) return null
    // Height, rather than elapsed time, makes a rung hold still and descent
    // retrace ascent. Rear-view art must not flip when the target changes sides.
    return { clip: 'climb', frame: Math.floor(modulo(f.y, stride) / stride * clip.frames.length), offsetX: 0, offsetY: 0 }
  }
  if (f.traversalPose && Number.isFinite(f.traversalPose.progress)) {
    const name = f.traversalPose.clip, clip = atlas.animations[name], checked = review.clips[name]
    if (clip?.frames.length && checked?.verdict === 'pilot-candidate' && checked.contentHash === clip.contentHash && checked.traversalStage === name) return { clip: name, frame: Math.min(clip.frames.length - 1, Math.floor(Math.max(0, f.traversalPose.progress) * clip.frames.length)), offsetX: 0, offsetY: 0 }
  }
  const reaction = f.hp <= 0 || f.knockdown ? 'knockdown' : f.grabbedBy !== null ? (f.caughtMotion && f.caughtMotion.progress<.2 ? 'hurt' : 'knockdown')
    : f.stun ? 'hurt' : f.blockStun ? f.crouching ? 'low-guard' : 'guard' : null
  const diveLanding = !reaction && !f.attack && f.landing && f.specialLanding && ((f.character === 'blessing' && f.specialLanding.move.startsWith('dive-')) || (f.character === 'elias' && /^(dragon|vault)-/.test(f.specialLanding.move))) ? f.specialLanding : null
  // Existing dedicated special landings keep priority; the committed source
  // remains a fallback for an otherwise uncovered special landing.
  if (!reaction && !f.attack && f.landing > 0 && grounded(f) && !diveLanding) {
    const name = f.specialLanding ? 'landing-committed' : 'landing', clip = atlas.animations[name], checked = review.clips[name]
    const duration = f.specialLanding?.duration ?? f.landingDuration ?? 3
    if (clip?.frames.length && checked?.verdict === 'pilot-candidate' && checked.contentHash === clip.contentHash && checked.traversalStage === name && Number.isFinite(duration) && duration > 0) return { clip: name, frame: Math.min(clip.frames.length - 1, Math.floor(Math.max(0, duration - f.landing) / duration * clip.frames.length)), offsetX: 0, offsetY: 0 }
  }
  const reversalReturn = f.character === 'blessing' && f.attack?.countered && f.attack.move.startsWith('reversal-')
  const throwing = !reaction && f.character === 'rie' && f.attack?.move.startsWith('throw-') && f.attack.connected && f.throwMotion
  const throwClip = throwing ? f.throwMotion!.behind ? 'throw-back-success' : 'throw-forward-success' : null
  const vaultForward = f.character==='elias' && f.attack?.move==='vault-hk' && f.attack.vaultRear===false ? 'vault-lk' : null
  const name = reaction ?? (vaultForward ?? throwClip ?? (diveLanding ? `${diveLanding.move}-land` : f.attack ? (reversalReturn ? `${f.attack.move}-return` : isSpecial(f.attack.move) ? f.attack.move : ATTACK_CLIPS[f.attack.move])
    : !grounded(f) || f.landing ? 'jump'
    : f.crouching ? f.guarding ? 'low-guard' : 'crouch'
    : f.guarding && Math.abs(f.vx) <= 5 ? 'guard'
    : Math.abs(f.vx) > 5 && !walkBlocked ? f.vx * f.facing < 0 && backwardWalkReady(atlas, review) ? 'walk-back' : 'walk' : 'idle'))
  if (!name) return null
  const clip = atlas.animations[name], checked = review.clips[name]
  // A re-generated image must be re-reviewed; a stale approval cannot select it.
  if (!clip?.frames.length || checked?.contentHash !== clip.contentHash || checked.verdict !== 'pilot-candidate') return null
  const offsets = checked.frameOffsets
  if (offsets && (offsets.length !== clip.frames.length || offsets.some(p => !p || !Number.isFinite(p.x) || !Number.isFinite(p.y) || Math.abs(p.x) > 6 || Math.abs(p.y) > 6))) return null
  if (!reaction && f.character === 'elias' && f.attack?.move.startsWith('vault-') && checked.flightFrames) {
    const frame = f.attack.frame < MOVES[f.attack.move].startup || f.vy >= 0 ? checked.flightFrames.rise : checked.flightFrames.fall
    if (!Number.isInteger(frame) || frame < 0 || frame >= clip.frames.length) return null
    return {clip:name,frame,offsetX:0,offsetY:0}
  }
  if (throwing && !f.attack!.confirmed) {
    return { clip: name, frame: throwPoseFrame(f.throwMotion!.frame/f.throwMotion!.duration), offsetX: 0, offsetY: 0 }
  }
  if (name === 'walk' || name === 'walk-back') return walkSelection(f, clip, checked.locomotion, walkDistance, name)
  if (diveLanding) {
    const frame = Math.min(clip.frames.length - 1, Math.floor((diveLanding.duration - f.landing) / diveLanding.duration * clip.frames.length))
    return { clip: name, frame, offsetX: offsets?.[frame]?.x ?? 0, offsetY: offsets?.[frame]?.y ?? 0 }
  }
  if (reaction || ['jump', 'crouch', 'guard', 'low-guard'].includes(name)) {
    // These poses follow physical state, not the page clock, so hitstop cannot
    // advance a held block, airborne apex or knockdown exposure.
    const jump = checked.jumpFrames ?? { rise: 2, apex: 3, fall: 5, land: 6 }
    const caught = f.grabbedBy!==null && f.caughtMotion
    const air=checked.reactionFrames?.air??0,fall=checked.reactionFrames?.fall
    const released=fall?.[Math.min(fall.length-1,Math.max(0,fall.indexOf(air))+1)]??air
    const index = caught ? (name==='hurt'?0:caught.progress<.8?air:released) : name === 'knockdown' ? checked.holdFrame ?? clip.frames.length - 1
      : name === 'jump' ? f.landing ? jump.land : f.vy > 180 ? jump.rise : f.vy < -180 ? jump.fall : jump.apex
      : checked.holdFrame ?? 3
    if (!Number.isInteger(index) || index < 0 || index >= clip.frames.length) return null
    return { clip: name, frame: index, offsetX: offsets?.[index]?.x ?? 0, offsetY: offsets?.[index]?.y ?? 0 }
  }
  if (!f.attack) return { clip: name, frame: walkBlocked ? 0 : clipFrameAt(clip, idleTick * 1000 / 60), offsetX: 0, offsetY: 0 }
  const move = MOVES[f.attack.move], frame = f.attack.frame
  const phase = frame < move.startup ? 'startup' : frame < move.startup + move.active ? 'active' : 'recovery'
  const phaseFrames = (checked.phaseFrames ?? clip.phaseFrames)?.[phase]
  if (!phaseFrames?.length || phaseFrames.some(n => !Number.isInteger(n) || n < 0 || n >= clip.frames.length)) return null
  const start = phase === 'startup' ? 0 : phase === 'active' ? move.startup : move.startup + move.active
  const length = phase === 'startup' ? move.startup : phase === 'active' ? move.active : attackRecovery(f.attack)
  const index = Math.min(phaseFrames.length - 1, Math.floor((frame - start) / length * phaseFrames.length))
  const exposure = attackExposure(name, phase, frame - start, length, phaseFrames, atlas, review) ?? phaseFrames[index], offset = offsets?.[exposure]
  return { clip: name, frame: exposure, offsetX: offset?.x ?? 0, offsetY: offset?.y ?? 0 }
}
