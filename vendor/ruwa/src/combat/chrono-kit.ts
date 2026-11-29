/** Chrono T's opt-in ten-pose kit. Physics and receipts stay in the shared core. */
export const CHRONO_STATURE=113/134
export const CHRONO_WARP_GAP=98*CHRONO_STATURE
export const CHRONO_NORMALS = {
 lp:{clip:'jab',label:'Quick straight',ticks:[1,1,1,1,3,2,2,2,2,3],x:48,y:94,r:9,height:'mid'},
 hp:{clip:'cross',label:'Rear straight',ticks:[2,2,3,2,4,4,4,4,5,5],x:57,y:98,r:9,height:'mid'},
 lk:{clip:'front-kick',label:'Front snap kick',ticks:[2,2,2,1,4,2,3,3,3,4],x:62,y:59,r:9,height:'mid'},
 hk:{clip:'roundhouse',label:'Turning head kick',ticks:[3,3,4,2,5,4,5,5,5,6],x:73,y:102,r:10,height:'mid'},
 'low-lp':{clip:'crouch-jab',label:'Low body straight',ticks:[1,1,1,1,3,2,2,2,3,3],x:54,y:68,r:9,height:'mid'},
 'low-hp':{clip:'crouch-cross',label:'Low rear cross',ticks:[2,2,2,2,5,4,4,5,5,5],x:52,y:63,r:9,height:'mid'},
 'low-lk':{clip:'crouch-kick',label:'Low checking kick',ticks:[1,1,2,1,4,3,3,3,3,4],x:62,y:28,r:8,height:'low'},
 'low-hk':{clip:'sweep',label:'Turning heel sweep',ticks:[3,4,4,1,5,5,5,6,6,7],x:73,y:12,r:8,height:'low'},
 'air-lp':{clip:'air-punch',label:'Air straight',ticks:[1,1,1,1,4,2,2,2,3,3],x:48,y:70,r:9,height:'overhead'},
 'air-hp':{clip:'air-punch',label:'Descending straight',ticks:[2,2,2,2,5,3,3,4,4,4],x:48,y:70,r:9,height:'overhead'},
 'air-lk':{clip:'air-kick',label:'Air side kick',ticks:[1,1,2,1,5,2,3,3,3,3],x:69,y:60,r:10,height:'overhead'},
 'air-hk':{clip:'air-kick',label:'Flying side kick',ticks:[2,2,2,1,8,3,3,4,4,4],x:69,y:60,r:10,height:'overhead'}
} as const
export type ChronoNormal=keyof typeof CHRONO_NORMALS
export type ChronoSpecial='chrono-warp'|'chrono-stop'|'chrono-meteor'|'chrono-swarm'|'chrono-chain'
export const CHRONO_COOLDOWNS:Record<ChronoSpecial,number>={'chrono-warp':210,'chrono-stop':420,'chrono-meteor':240,'chrono-swarm':360,'chrono-chain':300}
export const CHRONO_EXPOSURES={
 warp:[5,5,8,8,6,4,5,5,5,5],
 'time-stop':[5,5,7,7,1,8,7,6,7,7],
 meteor:[5,6,6,7,8,1,5,6,6,6],
 swarm:[5,5,6,6,6,14,16,8,8,8],
 grab:[3,3,3,3,4,4,4,4,4,5],throw:[4,5,5,6,5,3,4,5,5,6]
} as const
// Original measured landmarks above stay auditable; align contacts with the
// uniformly smaller artwork without changing damage, exposure or input windows.
const scaledNormals=Object.fromEntries(Object.entries(CHRONO_NORMALS).map(([key,n])=>[key,{...n,x:n.x*CHRONO_STATURE,y:n.y*CHRONO_STATURE}])) as {[K in ChronoNormal]:Omit<(typeof CHRONO_NORMALS)[K],'x'|'y'>&{x:number;y:number}}
export function chronoNormal(move?:string){return move&&Object.hasOwn(scaledNormals,move)?scaledNormals[move as ChronoNormal]:undefined}
export function chronoFrame(ticks:readonly number[],tick:number){let t=Math.max(0,tick);for(const [i,n] of ticks.entries()){if(t<n)return i;t-=n}return 9}
export function chronoSpecialInput(easy:'uppercut'|'fireball'|'palm',down:boolean,x:number,facing:1|-1):ChronoSpecial{
 return easy==='fireball'?'chrono-swarm':easy==='palm'||down?'chrono-meteor':x*facing<-.25?'chrono-stop':x*facing>.25?'chrono-warp':'chrono-chain'
}
/** Three distinct swarm contacts, each subsequent contact requires the same clean target. */
export function chronoSwarmStrike(tick:number,confirmed:boolean){
 const index=tick>=28&&tick<31?0:confirmed&&tick>=42&&tick<45?1:confirmed&&tick>=56&&tick<59?2:-1
 return index<0?undefined:{index,count:3,x:[85,89,86][index],y:[59,90,42][index],damage:[5,5,7][index],pushback:index===2?15:1}
}
