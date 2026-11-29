import type {PilotEvent} from '../vendor/ruwa/src/combat/runtime'

export const TENDAI_HIT_SOUNDS=['tendai-hit-04','tendai-hit-05','tendai-hit-06','tendai-hit-07','tendai-hit-07-short','tendai-hit-08','tendai-hit-08-double','tendai-hit-09'] as const
export type TendaiHitSound=typeof TENDAI_HIT_SOUNDS[number]
/** Owner-selected contacts only. Misses, windups and enemy hits retain their sounds. */
export function tendaiContactSound(e:PilotEvent):TendaiHitSound|undefined{
 if(e.kind==='block'&&e.target===0||e.kind==='counter'&&e.actor===0)return 'tendai-hit-04'
 if(e.kind!=='hit'||e.actor!==0)return undefined
 if(e.descent)return e.strike===1?'tendai-hit-07':e.strike===2?'tendai-hit-06':e.strike===3?'tendai-hit-08-double':undefined
 if(e.move==='uppercut-hp'&&e.strike)return (['tendai-hit-06','tendai-hit-07','tendai-hit-08'] as const)[e.strike-1]
 if(e.clinch||e.contactZone)return undefined
 if(e.move?.startsWith('throw-'))return 'tendai-hit-05'
 const normal=e.move?.replace(/^(low|air)-/,'')
 return normal==='lp'?'tendai-hit-04':normal==='hp'?'tendai-hit-09':normal==='lk'?'tendai-hit-07-short':normal==='hk'?'tendai-hit-06':undefined
}
