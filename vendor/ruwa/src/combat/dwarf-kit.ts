/** Approved 192px drawings: exposure budgets and measured hand/shoe contacts.
 * Shared by the production core and both renderers; no rehearsal simulation. */
export const DWARF_EXPOSURES = {
 'flying-kick':[3,3,3,3,3,3,3,3,4,4],
 'roundhouse':[4,4,4,3,3,4,3,4,4,5],
 'front-slam':[4,4,4,4,4,4,4,4,6,6],
 'skybreaker':[4,4,4,4,4,4,5,5,5,5],
 'air-punch':[3,3,3,3,3,3,3,3,3,3],
 'ground-finish':[4,4,4,4,5,5,8,8,8,8],
 'cinder-ram':[4,4,4,8,6,4,6,6,8,8],
 'backdraft':[5,5,6,8,6,6,4,8,8,10],
 'brawlers-call':[4,4,4,4,4,4,5,5,6,6],
 'pocket-furnace':[8,8,8,12,8,6,10,10,6,10],
 idle:[9,9,9,9,9,9,9,9,9,9], walk:[5,5,5,5,5,5,5,5,5,5], 'walk-back':[6,6,6,6,6,6,6,6,6,6],
 jab:[3,2,2,1,2,2,3,3,3,3], hook:[4,4,3,2,3,3,4,4,4,5],
 'light-kick':[3,3,3,2,2,2,3,3,3,3], 'heavy-kick':[4,4,4,3,3,4,3,4,4,5],
 smoke:[5,7,8,8,7,6,6,5,5,5], molotov:[5,6,10,6,6,4,3,5,5,6],
 grab:[3,3,3,3,4,4,4,4,4,5], throw:[4,5,5,6,5,3,4,5,5,6],
 crouch:[2,2,2,2,2,2,2,2,2,2],
 'block-high':[2,2,3,3,3,3,3,3,3,3], 'block-low':[2,2,3,3,3,3,3,3,3,3],
 jump:[3,5,3,5,7,5,5,3,4,4], 'hit-body':[1,2,4,3,3,3,3,3,3,3],
 'hit-head':[1,3,3,3,3,3,3,3,3,3], knockdown:[2,2,3,3,3,3,4,4,6,16],
 'get-up':[5,5,6,6,6,5,5,4,4,4]
} as const
export type DwarfClip=keyof typeof DWARF_EXPOSURES
export const DWARF_NORMALS={
 lp:{clip:'jab',x:57.46,y:62.37,damage:7,pushback:5,height:'mid'},
 hp:{clip:'hook',x:27.3,y:42.92,damage:15,pushback:23,height:'mid'},
 lk:{clip:'light-kick',x:46.65,y:21.46,damage:9,pushback:12,height:'low'},
 hk:{clip:'heavy-kick',x:89.99,y:42.96,damage:19,pushback:30,height:'mid'}
} as const
export function dwarfFrame(clip:DwarfClip,tick:number,loop=false){
 const ticks=DWARF_EXPOSURES[clip],total=ticks.reduce<number>((a,b)=>a+b,0)
 let t=loop?Math.max(0,tick)%total:Math.max(0,tick)
 for(let i=0;i<ticks.length;i++){if(t<ticks[i])return i;t-=ticks[i]}
 return 9
}
