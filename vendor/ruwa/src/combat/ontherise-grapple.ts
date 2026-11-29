/** OnTheRise's opt-in paired timing; presentation samples the same action clock. */
export const RISE_GRAPPLE={throwTicks:60,damage:22,landingPause:15,contact:12,recovery:32,releaseTick:36} as const
export function riseThrowPose(tick:number){return tick<6?0:tick<12?1:tick<20?2:tick<28?3:tick<36?4:tick<44?5:6}
export function riseClinchStrikePose(age:number){return age<4?2:age<12?3:age<15?4:age<18?5:age<22?6:7}
export function riseAssistPose(age:number){return age<2?0:age<4?1:age<7?2:age<12?3:age<15?4:age<18?5:age<20?6:age<23?7:age<25?8:9}
