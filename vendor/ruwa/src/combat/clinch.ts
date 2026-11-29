/** Shared grapple clock. Windows exclude hitstop and use fresh grab presses. */
export const CLINCH_HITS=[24,76,128] as const
export const CLINCH_END=144
export const CLINCH_BREAKS=[[32,62],[84,114]] as const
export function clinchBreakWindow(frame:number){return CLINCH_BREAKS.some(([a,b])=>frame>=a&&frame<b)}
export function clinchBeat(frame:number){return frame<CLINCH_HITS[1]?0:frame<CLINCH_HITS[2]?1:2}

/** Interactive holds use an independent, bounded decision clock. Sprite frames
 * still sample the established body/head contact choreography. */
export interface InteractiveClinch {
 age:number; idle:number; damage:number; directionArmed:boolean;
 strike?:{zone:'body'|'head';age:number};
 command?:{zone:'body'|'head'}|{direction:1|-1};
 turn?:{frame:number;ax:number;bx:number;facing:1|-1};
}
export const HOLD_LIMIT=180
export function canBreakClinch(g:{frame:number;interactive?:InteractiveClinch}){
 return g.interactive ? !g.interactive.turn&&!g.interactive.strike&&g.interactive.idle>=12 : clinchBreakWindow(g.frame)
}
