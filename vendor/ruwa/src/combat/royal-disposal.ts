/** One confirmed hip toss; no projectile or second damage source. */
export const ROYAL_DISPOSAL={startup:12,active:3,recovery:30,reach:48,damage:24,holdTicks:54,hitPause:15,release:33/54} as const
export function disposalHeldPose(frame:number){return frame<11?2:frame<22?3:frame<33?4:frame<41?5:6}
export function disposalRecoveryPose(frame:number){return frame<8?7:frame<18?8:9}
