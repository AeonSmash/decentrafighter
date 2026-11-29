import type { PilotFighter } from './sim'

export const THROW_LIFT_START = .2
export const THROW_RELEASE = .65
export const throwPoseFrame = (progress: number) => progress < THROW_LIFT_START ? 0 : progress < THROW_RELEASE ? 1 : 2

/** Whole-body registration during the paired hold; no stretched limbs and no
 * changes to damage, simulation travel, grab duration or landing position. */
export function pairedThrowOffset(f: PilotFighter, hand: {x:number;y:number}, anchor: {x:number;y:number}) {
  const caught=f.caughtMotion, holder=caught?.holder
  if (f.grabbedBy===null || !caught || !holder) return {x:0,y:0,weight:0}
  const release=Math.max(0,Math.min(1,(caught.progress-THROW_RELEASE)/(1-THROW_RELEASE)))
  const weight=1-release*release*(3-2*release)
  return {
    x:(holder.x+holder.facing*hand.x-f.x-f.facing*anchor.x)*weight,
    y:(f.y-holder.y+hand.y-anchor.y)*weight,
    weight,
  }
}
