/** Grounded, interruptible partner feint. Timers advance only on combat ticks. */
export const HYPNOSIS={startup:24,active:6,recovery:30,daze:90,cooldown:300,immunity:360} as const
export const HYPNOSIS_TICKS=[6,6,6,6,6,6,6,6,6,6] as const
export function hypnosisFrame(tick:number){return Math.min(9,Math.max(0,Math.floor(tick/6)))}
