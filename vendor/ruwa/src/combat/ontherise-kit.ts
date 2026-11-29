/** Ten authored exposures at 60 Hz. Contact is drawing 5, never an interpolated pose.
 * Pixel contacts measured in review/ontherise-normals-v1/contact-calibration.png. */
export const RISE_NORMALS = {
 lp:{clip:'jab',label:'Quick jab',ticks:[1,1,1,1,3,2,2,2,2,3],x:36,y:105,r:9,height:'mid'},
 hp:{clip:'cross',label:'Right cross',ticks:[2,3,3,1,4,4,4,5,5,5],x:44,y:103,r:9,height:'mid'},
 lk:{clip:'low-kick',label:'Checking low kick',ticks:[2,2,1,1,4,2,3,3,3,3],x:53,y:34,r:9,height:'low'},
 hk:{clip:'roundhouse',label:'Head roundhouse',ticks:[3,4,4,1,5,4,5,5,5,6],x:69,y:96,r:9,height:'mid'},
 'low-lp':{clip:'crouch-jab',label:'Crouching body jab',ticks:[1,1,1,1,3,2,2,2,3,3],x:54,y:51,r:8,height:'mid'},
 'low-hp':{clip:'crouch-cross',label:'Crouching body cross',ticks:[2,2,3,1,5,4,4,5,5,5],x:54,y:56,r:9,height:'mid'},
 'low-lk':{clip:'crouch-kick',label:'Crouching shin kick',ticks:[1,1,2,1,4,3,3,3,3,4],x:53,y:17,r:8,height:'low'},
 'low-hk':{clip:'sweep',label:'Low sweep',ticks:[3,4,4,1,5,5,5,6,6,7],x:76,y:10,r:8,height:'low'}
} as const
export type RiseNormal = keyof typeof RISE_NORMALS
export function riseNormal(move?:string){return move && Object.hasOwn(RISE_NORMALS,move)?RISE_NORMALS[move as RiseNormal]:undefined}
export function riseNormalFrame(move:RiseNormal,tick:number){
 let t=Math.max(0,tick)
 for(const [i,n] of RISE_NORMALS[move].ticks.entries()){if(t<n)return i;t-=n}
 return 9
}
