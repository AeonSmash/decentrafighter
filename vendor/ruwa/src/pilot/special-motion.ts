import { grounded } from '../combat/runtime'
import profiles from '../../data/tendai-specials-runtime.json'
import adultProfiles from '../../data/tendai-adult-specials-v1.json'
import phoenix from '../../data/tendai-phoenix-v1.json'
import type { PilotFighter } from './sim'

export interface SpecialMotion {
  artClip?: string
  contentHash: string
  phaseFrames: { startup: number[]; active: number[]; recovery: number[] }
  frames: { ticks: number; x: number; y: number; offsetX: number; offsetY: number; strike?: number }[]
  flight?: { apex: number; fall: number; landing: number[]; settle?: number }
  takeoffFrame?: number
  release?: { x: number; y: number }
}
export const tendaiSpecialMotions = profiles as Record<string, SpecialMotion>
const poweredProfiles={...adultProfiles,'uppercut-hp':phoenix.motion}
export function specialMotionsFor(f:Pick<PilotFighter,'artProfile'> & Partial<Pick<PilotFighter,'attack'|'specialLanding'>>):Record<string,SpecialMotion>{return f.artProfile==='adult-tendai-v1'?(f.attack?.empowered||!f.attack&&f.specialLanding?.empowered?poweredProfiles:adultProfiles):tendaiSpecialMotions}
function exposure(profile: SpecialMotion, frames: number[], elapsed: number, length?: number) {
  const duration = frames.reduce((sum, index) => sum + profile.frames[index].ticks, 0)
  const time = length ? elapsed / length * duration : elapsed
  let end = 0
  for (const index of frames) { end += profile.frames[index].ticks; if (time < end - 1e-6) return index }
  return frames.at(-1)!
}
/** Shared, reviewed pose clock for art, hand effects and projectile release. */
export function tendaiSpecialPose(f: PilotFighter) {
  if (f.presentation === 'training' || f.character !== 'tendai' || f.stun || f.knockdown || f.grabbedBy !== null || f.hp <= 0) return null
  const move = f.attack?.move ?? (f.landing ? f.specialLanding?.move : undefined)
  const profile = move && specialMotionsFor(f)[move]
  if (!profile) return null
  let index: number
  if (!f.attack) {
    if (!profile.flight || !f.specialLanding) return null
    index = exposure(profile, profile.flight.landing, f.specialLanding.duration - f.landing, f.specialLanding.duration)
  } else {
    const startup = profile.phaseFrames.startup.reduce((sum, i) => sum + profile.frames[i].ticks, 0)
    const active = profile.phaseFrames.active.reduce((sum, i) => sum + profile.frames[i].ticks, 0)
    const elapsed = f.attack.frame
    if (elapsed < startup) index = exposure(profile, profile.phaseFrames.startup, elapsed)
    else if (elapsed < startup + active) index = exposure(profile, profile.phaseFrames.active, elapsed - startup)
    else if (profile.flight && !grounded(f)) index = f.vy >= -180 ? Math.abs(f.vy)<180 ? profile.flight.settle ?? profile.flight.apex : profile.flight.apex : profile.flight.fall
    else index = exposure(profile, profile.phaseFrames.recovery, elapsed - startup - active)
  }
  const frame = profile.frames[index]
  return { clip: profile.artClip??move as string, frame: index, offsetX: frame.offsetX, offsetY: frame.offsetY, handX: frame.x + frame.offsetX, handY: frame.y + frame.offsetY, profile }
}
